const CEP_TOBIAS_BARRETO = '49300000';
const CEP_CAMPINAS = '13054971';
const LOCAL_TOBIAS_DELIVERY_FEE = 5.0;
const MELHOR_ENVIO_CALC_URL = 'https://www.melhorenvio.com.br/api/v2/me/shipment/calculate';

function formatBusinessDays(days) {
  const n = Number(days) || 1;
  return n === 1 ? '1 dia útil' : `${n} dias úteis`;
}

function sanitizeCep(cep, fallback) {
  const digits = String(cep || '').replace(/\D/g, '');
  return digits.length === 8 ? digits : fallback;
}

function buildPackageDimensions(items = []) {
  const totalQty = items.reduce((acc, item) => acc + Math.max(1, Number(item?.quantity) || 1), 0);
  const qty = Math.max(1, totalQty);
  return {
    width: 20,
    length: 25,
    height: Math.min(40, Math.max(4, qty * 3)),
    weight: Math.round(Math.max(0.3, qty * 0.3) * 100) / 100,
  };
}

function getFallbackRates(cepOrigem, cepDestino, pkg) {
  const orig = sanitizeCep(cepOrigem, CEP_TOBIAS_BARRETO);
  const dest = sanitizeCep(cepDestino, CEP_TOBIAS_BARRETO);
  const origFirst = orig.charAt(0);
  const destFirst = dest.charAt(0);
  const weightFactor = pkg && pkg.weight > 1 ? 1 + (pkg.weight - 1) * 0.18 : 1;

  let rates;

  // Trecho dedicado: Campinas/SP (13054-971) -> Tobias Barreto/SE (49300-000) e Sergipe (49xxx)
  if (orig.startsWith('13') && dest.startsWith('49')) {
    rates = { pacPrice: 31.9, pacDays: 7, sedexPrice: 54.9, sedexDays: 3 };
  } else if (origFirst === '4') {
    // Origem Sergipe / Bahia (Tobias Barreto - 49300-000)
    if (dest === orig) {
      rates = { pacPrice: 18.9, pacDays: 2, sedexPrice: 29.9, sedexDays: 1 };
    } else if (destFirst === '4') {
      rates = { pacPrice: 21.9, pacDays: 4, sedexPrice: 36.5, sedexDays: 2 };
    } else if (['0', '1', '2', '3'].includes(destFirst)) {
      rates = { pacPrice: 27.9, pacDays: 6, sedexPrice: 48.0, sedexDays: 3 };
    } else if (['5', '6', '7'].includes(destFirst)) {
      rates = { pacPrice: 33.9, pacDays: 8, sedexPrice: 58.0, sedexDays: 4 };
    } else {
      rates = { pacPrice: 35.9, pacDays: 9, sedexPrice: 64.0, sedexDays: 4 };
    }
  } else if (['0', '1', '2', '3'].includes(origFirst)) {
    // Origem São Paulo / Sudeste (Campinas/SP - 13054-971)
    if (['0', '1', '2', '3'].includes(destFirst)) {
      rates = { pacPrice: 20.9, pacDays: 3, sedexPrice: 31.5, sedexDays: 1 };
    } else if (['8', '9'].includes(destFirst)) {
      rates = { pacPrice: 25.9, pacDays: 5, sedexPrice: 41.0, sedexDays: 2 };
    } else if (['4', '5'].includes(destFirst)) {
      rates = { pacPrice: 31.9, pacDays: 7, sedexPrice: 54.9, sedexDays: 3 };
    } else {
      rates = { pacPrice: 36.9, pacDays: 9, sedexPrice: 64.0, sedexDays: 4 };
    }
  } else {
    rates = { pacPrice: 29.9, pacDays: 7, sedexPrice: 52.0, sedexDays: 3 };
  }

  return {
    pacPrice: Math.round(rates.pacPrice * weightFactor * 100) / 100,
    pacDays: rates.pacDays,
    sedexPrice: Math.round(rates.sedexPrice * weightFactor * 100) / 100,
    sedexDays: rates.sedexDays,
    provider: 'tabela_estimada',
  };
}

async function quoteMelhorEnvio(cepOrigem, cepDestino, pkg) {
  const token = process.env.MELHOR_ENVIO_TOKEN;
  if (!token || !token.trim()) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(MELHOR_ENVIO_CALC_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.trim()}`,
        'User-Agent': process.env.USER_AGENT_EMAIL || 'BeerGod Shipping (suporte@beergod.com.br)',
      },
      body: JSON.stringify({
        from: { postal_code: cepOrigem },
        to: { postal_code: cepDestino },
        package: pkg,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Melhor Envio status ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) return null;

    const valid = data.filter((opt) => !opt.error && opt.price && Number(opt.price) > 0);
    const pac = valid.find((opt) => /pac/i.test(opt.name || ''));
    const sedex = valid.find((opt) => /sedex/i.test(opt.name || ''));

    if (!pac && !sedex) return null;

    const fallback = getFallbackRates(cepOrigem, cepDestino, pkg);
    return {
      pacPrice: pac ? Math.round(Number(pac.price) * 100) / 100 : fallback.pacPrice,
      pacDays: pac ? Number(pac.delivery_time) || fallback.pacDays : fallback.pacDays,
      sedexPrice: sedex ? Math.round(Number(sedex.price) * 100) / 100 : fallback.sedexPrice,
      sedexDays: sedex ? Number(sedex.delivery_time) || fallback.sedexDays : fallback.sedexDays,
      provider: 'melhor_envio',
    };
  } catch (err) {
    console.warn(`⚠️ Melhor Envio indisponível (${cepOrigem} -> ${cepDestino}), usando fallback:`, err.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function quoteLeg(cepOrigem, cepDestino, pkg) {
  const realQuote = await quoteMelhorEnvio(cepOrigem, cepDestino, pkg);
  if (realQuote) return realQuote;
  return getFallbackRates(cepOrigem, cepDestino, pkg);
}

async function calculateMultiOriginShipping({ toPostalCode, cart = [], customPackage = null }) {
  const destCep = sanitizeCep(toPostalCode, '');
  if (!destCep) {
    const err = new Error('CEP de destino inválido');
    err.statusCode = 400;
    throw err;
  }

  const cepTobias = sanitizeCep(process.env.CEP_ORIGEM_PRONTA_ENTREGA, CEP_TOBIAS_BARRETO);
  const cepCampinas = sanitizeCep(process.env.CEP_ORIGEM_ENCOMENDA, CEP_CAMPINAS);
  const extraDays = Math.max(0, Number(process.env.DIAS_ADICIONAIS_ENCOMENDA ?? 0) || 0);

  const itemsList = Array.isArray(cart) ? cart : [];
  const localItems = itemsList.filter((i) => !i.toOrder);
  const campinasItems = itemsList.filter((i) => i.toOrder === true);

  const hasLocal = itemsList.length === 0 || localItems.length > 0;
  const hasCampinas = campinasItems.length > 0;

  const isDestTobias = destCep === cepTobias || destCep.startsWith('49300');
  const destLabel = isDestTobias ? 'Tobias Barreto/SE' : `CEP ${destCep}`;

  if (hasLocal && hasCampinas) {
    if (isDestTobias) {
      const quoteCampinas = await quoteLeg(cepCampinas, destCep, buildPackageDimensions(campinasItems));
      const campinasPacDays = quoteCampinas.pacDays + extraDays;
      const campinasSedexDays = quoteCampinas.sedexDays + extraDays;
      const pacWithLocal = Math.round((quoteCampinas.pacPrice + LOCAL_TOBIAS_DELIVERY_FEE) * 100) / 100;
      const sedexWithLocal = Math.round((quoteCampinas.sedexPrice + LOCAL_TOBIAS_DELIVERY_FEE) * 100) / 100;

      return [
        {
          name: 'Retirar na Loja (Pronta Entrega) + PAC (CD Campinas/SP)',
          price: quoteCampinas.pacPrice,
          delivery_time: `0 a ${campinasPacDays}`,
          prazoDetalhado: `Pronta Entrega: Retirada na loja (Grátis) · CD Campinas/SP → Tobias Barreto/SE: ${formatBusinessDays(campinasPacDays)}`,
          isSplit: true,
          provider: quoteCampinas.provider,
          remessas: [
            {
              tipo: 'Pronta Entrega · Retirar na Loja',
              origem: 'Tobias Barreto/SE',
              origemCep: cepTobias,
              price: 0,
              prazo: 0,
            },
            {
              tipo: 'Estoque Campinas/SP (PAC)',
              origem: 'Campinas/SP',
              origemCep: cepCampinas,
              price: quoteCampinas.pacPrice,
              prazo: campinasPacDays,
            },
          ],
        },
        {
          name: 'Entrega Local Tobias Barreto (R$ 5,00) + PAC (CD Campinas/SP)',
          price: pacWithLocal,
          delivery_time: `1 a ${campinasPacDays}`,
          prazoDetalhado: `Pronta Entrega: Entrega local (R$ 5,00 · 1 dia útil) · CD Campinas/SP → Tobias Barreto/SE: ${formatBusinessDays(campinasPacDays)}`,
          isSplit: true,
          provider: quoteCampinas.provider,
          remessas: [
            {
              tipo: 'Pronta Entrega · Entrega Local',
              origem: 'Tobias Barreto/SE',
              origemCep: cepTobias,
              price: LOCAL_TOBIAS_DELIVERY_FEE,
              prazo: 1,
            },
            {
              tipo: 'Estoque Campinas/SP (PAC)',
              origem: 'Campinas/SP',
              origemCep: cepCampinas,
              price: quoteCampinas.pacPrice,
              prazo: campinasPacDays,
            },
          ],
        },
        {
          name: 'Retirar na Loja (Pronta Entrega) + SEDEX (CD Campinas/SP)',
          price: quoteCampinas.sedexPrice,
          delivery_time: `0 a ${campinasSedexDays}`,
          prazoDetalhado: `Pronta Entrega: Retirada na loja (Grátis) · CD Campinas/SP → Tobias Barreto/SE: ${formatBusinessDays(campinasSedexDays)}`,
          isSplit: true,
          provider: quoteCampinas.provider,
          remessas: [
            {
              tipo: 'Pronta Entrega · Retirar na Loja',
              origem: 'Tobias Barreto/SE',
              origemCep: cepTobias,
              price: 0,
              prazo: 0,
            },
            {
              tipo: 'Estoque Campinas/SP (SEDEX)',
              origem: 'Campinas/SP',
              origemCep: cepCampinas,
              price: quoteCampinas.sedexPrice,
              prazo: campinasSedexDays,
            },
          ],
        },
        {
          name: 'Entrega Local Tobias Barreto (R$ 5,00) + SEDEX (CD Campinas/SP)',
          price: sedexWithLocal,
          delivery_time: `1 a ${campinasSedexDays}`,
          prazoDetalhado: `Pronta Entrega: Entrega local (R$ 5,00 · 1 dia útil) · CD Campinas/SP → Tobias Barreto/SE: ${formatBusinessDays(campinasSedexDays)}`,
          isSplit: true,
          provider: quoteCampinas.provider,
          remessas: [
            {
              tipo: 'Pronta Entrega · Entrega Local',
              origem: 'Tobias Barreto/SE',
              origemCep: cepTobias,
              price: LOCAL_TOBIAS_DELIVERY_FEE,
              prazo: 1,
            },
            {
              tipo: 'Estoque Campinas/SP (SEDEX)',
              origem: 'Campinas/SP',
              origemCep: cepCampinas,
              price: quoteCampinas.sedexPrice,
              prazo: campinasSedexDays,
            },
          ],
        },
      ];
    }

    const [quoteLocal, quoteCampinas] = await Promise.all([
      quoteLeg(cepTobias, destCep, buildPackageDimensions(localItems)),
      quoteLeg(cepCampinas, destCep, buildPackageDimensions(campinasItems)),
    ]);

    const pacTotal = Math.round((quoteLocal.pacPrice + quoteCampinas.pacPrice) * 100) / 100;
    const sedexTotal = Math.round((quoteLocal.sedexPrice + quoteCampinas.sedexPrice) * 100) / 100;
    const campinasPacDays = quoteCampinas.pacDays + extraDays;
    const campinasSedexDays = quoteCampinas.sedexDays + extraDays;

    return [
      {
        name: 'PAC - Envio em 2 Remessas',
        price: pacTotal,
        delivery_time: `${quoteLocal.pacDays} a ${Math.max(quoteLocal.pacDays, campinasPacDays)}`,
        prazoDetalhado: `Tobias Barreto/SE: ${formatBusinessDays(quoteLocal.pacDays)} · Campinas/SP → ${destLabel}: ${formatBusinessDays(campinasPacDays)}`,
        isSplit: true,
        provider: quoteCampinas.provider,
        remessas: [
          {
            tipo: 'Pronta Entrega',
            origem: 'Tobias Barreto/SE',
            origemCep: cepTobias,
            price: quoteLocal.pacPrice,
            prazo: quoteLocal.pacDays,
          },
          {
            tipo: 'Estoque Campinas/SP',
            origem: 'Campinas/SP',
            origemCep: cepCampinas,
            price: quoteCampinas.pacPrice,
            prazo: campinasPacDays,
          },
        ],
      },
      {
        name: 'SEDEX - Envio em 2 Remessas',
        price: sedexTotal,
        delivery_time: `${quoteLocal.sedexDays} a ${Math.max(quoteLocal.sedexDays, campinasSedexDays)}`,
        prazoDetalhado: `Tobias Barreto/SE: ${formatBusinessDays(quoteLocal.sedexDays)} · Campinas/SP → ${destLabel}: ${formatBusinessDays(campinasSedexDays)}`,
        isSplit: true,
        provider: quoteCampinas.provider,
        remessas: [
          {
            tipo: 'Pronta Entrega',
            origem: 'Tobias Barreto/SE',
            origemCep: cepTobias,
            price: quoteLocal.sedexPrice,
            prazo: quoteLocal.sedexDays,
          },
          {
            tipo: 'Estoque Campinas/SP',
            origem: 'Campinas/SP',
            origemCep: cepCampinas,
            price: quoteCampinas.sedexPrice,
            prazo: campinasSedexDays,
          },
        ],
      },
    ];
  }

  if (hasCampinas) {
    const pkg = customPackage || buildPackageDimensions(campinasItems);
    const quoteCampinas = await quoteLeg(cepCampinas, destCep, pkg);
    const pacDays = quoteCampinas.pacDays + extraDays;
    const sedexDays = quoteCampinas.sedexDays + extraDays;

    return [
      {
        name: 'PAC - Correios (Envio de Campinas/SP)',
        price: quoteCampinas.pacPrice,
        delivery_time: pacDays,
        prazoDetalhado: `${formatBusinessDays(pacDays)} · Envio de Campinas/SP para ${destLabel}`,
        isSplit: false,
        tipoOrigem: 'Estoque Campinas/SP',
        origemCep: cepCampinas,
        provider: quoteCampinas.provider,
      },
      {
        name: 'SEDEX - Correios (Envio de Campinas/SP)',
        price: quoteCampinas.sedexPrice,
        delivery_time: sedexDays,
        prazoDetalhado: `${formatBusinessDays(sedexDays)} · Envio de Campinas/SP para ${destLabel}`,
        isSplit: false,
        tipoOrigem: 'Estoque Campinas/SP',
        origemCep: cepCampinas,
        provider: quoteCampinas.provider,
      },
    ];
  }

  // Apenas Pronta Entrega dentro de Tobias Barreto/SE: Retirar na Loja (Grátis) ou Taxa Local (R$ 5,00)
  if (isDestTobias) {
    return [
      {
        name: 'Retirar na Loja (Tobias Barreto/SE)',
        price: 0,
        delivery_time: 0,
        prazoDetalhado: 'Retirada presencial na loja · Grátis (sem taxa)',
        isSplit: false,
        isPickup: true,
        tipoOrigem: 'Pronta Entrega',
        origemCep: cepTobias,
        provider: 'local_tobias',
      },
      {
        name: 'Entrega Local - Tobias Barreto/SE',
        price: LOCAL_TOBIAS_DELIVERY_FEE,
        delivery_time: 1,
        prazoDetalhado: 'Entrega na cidade de Tobias Barreto/SE · Taxa fixa R$ 5,00 (até 1 dia útil)',
        isSplit: false,
        isLocalDelivery: true,
        tipoOrigem: 'Pronta Entrega',
        origemCep: cepTobias,
        provider: 'local_tobias',
      },
    ];
  }

  const pkg = customPackage || buildPackageDimensions(localItems);
  const quoteLocal = await quoteLeg(cepTobias, destCep, pkg);

  return [
    {
      name: 'PAC - Correios (Pronta Entrega)',
      price: quoteLocal.pacPrice,
      delivery_time: quoteLocal.pacDays,
      prazoDetalhado: `${formatBusinessDays(quoteLocal.pacDays)} · Envio de Tobias Barreto/SE`,
      isSplit: false,
      tipoOrigem: 'Pronta Entrega',
      origemCep: cepTobias,
      provider: quoteLocal.provider,
    },
    {
      name: 'SEDEX - Correios (Pronta Entrega)',
      price: quoteLocal.sedexPrice,
      delivery_time: quoteLocal.sedexDays,
      prazoDetalhado: `${formatBusinessDays(quoteLocal.sedexDays)} · Envio de Tobias Barreto/SE`,
      isSplit: false,
      tipoOrigem: 'Pronta Entrega',
      origemCep: cepTobias,
      provider: quoteLocal.provider,
    },
  ];
}

module.exports = {
  CEP_TOBIAS_BARRETO,
  CEP_CAMPINAS,
  buildPackageDimensions,
  getFallbackRates,
  calculateMultiOriginShipping,
};
