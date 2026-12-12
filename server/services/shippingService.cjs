const CEP_TOBIAS_BARRETO = '49300000';
const CEP_CAMPINAS = '13054971';
const LOCAL_TOBIAS_DELIVERY_FEE = 5.0;
const MELHOR_ENVIO_CALC_URL = 'https://www.melhorenvio.com.br/api/v2/me/shipment/calculate';
const DEFAULT_CD_SHIPPING_URL =
  process.env.CD_SHIPPING_API_URL || 'https://www.rubybr.com.br/api/shipping/calculate';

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
    quantity: qty,
    width: 20,
    length: 25,
    height: Math.min(40, Math.max(4, qty * 3)),
    weight: Math.round(Math.max(0.3, qty * 0.3) * 100) / 100,
  };
}

/**
 * Tabela calibrada pelos custos reais dos Correios / Melhor Envio (padrão CD Campinas/SP & Tobias Barreto/SE).
 * Evita qualquer cobrança abaixo do custo real dos Correios, especialmente em rotas de interior (ex: Tobias Barreto).
 */
function getFallbackRates(cepOrigem, cepDestino, pkg) {
  const orig = sanitizeCep(cepOrigem, CEP_TOBIAS_BARRETO);
  const dest = sanitizeCep(cepDestino, CEP_TOBIAS_BARRETO);
  const origFirst = orig.charAt(0);
  const destFirst = dest.charAt(0);
  const weightFactor = pkg && pkg.weight > 1 ? 1 + (pkg.weight - 1) * 0.18 : 1;

  let rates;

  // Trecho dedicado: Campinas/SP (13xxx) -> Tobias Barreto/SE (49300) / interior SE
  if (orig.startsWith('13') && dest.startsWith('49300')) {
    rates = { pacPrice: 67.17, pacDays: 10, sedexPrice: 86.59, sedexDays: 6 };
  } else if (orig.startsWith('13') && dest.startsWith('49')) {
    // Campinas/SP -> Sergipe (capital / demais cidades SE)
    rates = { pacPrice: 36.9, pacDays: 8, sedexPrice: 68.9, sedexDays: 4 };
  } else if (origFirst === '4') {
    // Origem Tobias Barreto/SE (interior de Sergipe — tarifa real Correios)
    if (destFirst === '4') {
      // Sergipe / Bahia
      rates = { pacPrice: 34.9, pacDays: 5, sedexPrice: 54.9, sedexDays: 3 };
    } else if (destFirst === '5') {
      // Demais estados do Nordeste
      rates = { pacPrice: 44.9, pacDays: 7, sedexPrice: 72.9, sedexDays: 4 };
    } else if (['0', '1', '2', '3'].includes(destFirst)) {
      // Tobias Barreto/SE -> Sudeste (espelho da rota real Correios SE interior <-> SP)
      rates = { pacPrice: 67.17, pacDays: 10, sedexPrice: 86.59, sedexDays: 6 };
    } else {
      // Sul / Norte / Centro-Oeste
      rates = { pacPrice: 72.9, pacDays: 12, sedexPrice: 98.9, sedexDays: 6 };
    }
  } else if (['0', '1', '2', '3'].includes(origFirst)) {
    // Origem Campinas/SP -> demais regiões do Brasil (calibrado com Melhor Envio)
    if (['0', '1'].includes(destFirst)) {
      // Estado de São Paulo
      rates = { pacPrice: 24.9, pacDays: 5, sedexPrice: 28.9, sedexDays: 3 };
    } else if (['2', '3', '8', '9'].includes(destFirst)) {
      // RJ, ES, MG e Sul
      rates = { pacPrice: 28.9, pacDays: 6, sedexPrice: 42.9, sedexDays: 3 };
    } else if (['4', '5'].includes(destFirst)) {
      // Nordeste
      rates = { pacPrice: 38.9, pacDays: 8, sedexPrice: 66.33, sedexDays: 4 };
    } else {
      // Norte / Centro-Oeste
      rates = { pacPrice: 42.9, pacDays: 12, sedexPrice: 72.9, sedexDays: 5 };
    }
  } else {
    rates = { pacPrice: 45.9, pacDays: 8, sedexPrice: 74.9, sedexDays: 4 };
  }

  return {
    pacPrice: Math.round(rates.pacPrice * weightFactor * 100) / 100,
    pacDays: rates.pacDays,
    sedexPrice: Math.round(rates.sedexPrice * weightFactor * 100) / 100,
    sedexDays: rates.sedexDays,
    provider: 'tabela_calibrada',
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
        package: {
          width: pkg.width,
          length: pkg.length,
          height: pkg.height,
          weight: pkg.weight,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Melhor Envio status ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) return null;

    const valid = data.filter((opt) => !opt.error && opt.price && Number(opt.price) > 0);
    const pac = valid.find((opt) => /^pac$/i.test(String(opt.name || '').trim()) || /pac/i.test(opt.name || ''));
    const sedex = valid.find((opt) => /^sedex$/i.test(String(opt.name || '').trim()) || /sedex/i.test(opt.name || ''));

    if (!pac && !sedex) return null;

    return {
      pacPrice: pac ? Math.round(Number(pac.price) * 100) / 100 : null,
      pacDays: pac ? Number(pac.delivery_time) || 8 : null,
      sedexPrice: sedex ? Math.round(Number(sedex.price) * 100) / 100 : null,
      sedexDays: sedex ? Number(sedex.delivery_time) || 4 : null,
      provider: 'melhor_envio',
    };
  } catch (err) {
    console.warn(`⚠️ Melhor Envio indisponível (${cepOrigem} -> ${cepDestino}):`, err.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Consulta ao vivo o motor de cotação Melhor Envio do Centro de Distribuição em Campinas/SP
 * para garantir o mesmo padrão exato de custo dos Correios (PAC e SEDEX).
 */
async function quoteCdCampinasShipping(cepDestino, pkg) {
  if (!DEFAULT_CD_SHIPPING_URL) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(DEFAULT_CD_SHIPPING_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'BeerGod-Shipping/1.0',
      },
      body: JSON.stringify({
        zipCode: cepDestino,
        quantity: pkg?.quantity || 1,
        weight: pkg?.weight || 0.3,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`CD Shipping status ${response.status}`);
    }

    const data = await response.json();
    const options = Array.isArray(data?.options) ? data.options : [];
    const pac = options.find((o) => /^pac$/i.test(String(o.name || '').trim()));
    const sedex = options.find((o) => /^sedex$/i.test(String(o.name || '').trim()));

    if (!pac && !sedex) return null;

    return {
      pacPrice: pac && Number(pac.price) > 0 ? Math.round(Number(pac.price) * 100) / 100 : null,
      pacDays: pac ? Number(pac.deliveryTime ?? pac.delivery_time) || 10 : null,
      sedexPrice: sedex && Number(sedex.price) > 0 ? Math.round(Number(sedex.price) * 100) / 100 : null,
      sedexDays: sedex ? Number(sedex.deliveryTime ?? sedex.delivery_time) || 6 : null,
      provider: 'melhor_envio_cd',
    };
  } catch (err) {
    console.warn(`⚠️ Cotação ao vivo CD Campinas indisponível (${cepDestino}):`, err.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function quoteLeg(cepOrigem, cepDestino, pkg, isCampinasOrigin = false) {
  const realQuote = await quoteMelhorEnvio(cepOrigem, cepDestino, pkg);
  if (realQuote) return realQuote;

  if (isCampinasOrigin) {
    const cdQuote = await quoteCdCampinasShipping(cepDestino, pkg);
    if (cdQuote) return cdQuote;
  }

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

  // 1) CARRINHO MISTO (Pronta Entrega em Tobias Barreto + Estoque CD Campinas/SP)
  if (hasLocal && hasCampinas) {
    if (isDestTobias) {
      const quoteCampinas = await quoteLeg(cepCampinas, destCep, buildPackageDimensions(campinasItems), true);
      const result = [];

      if (quoteCampinas.pacPrice !== null) {
        const campinasPacDays = quoteCampinas.pacDays + extraDays;
        const pacWithLocal = Math.round((quoteCampinas.pacPrice + LOCAL_TOBIAS_DELIVERY_FEE) * 100) / 100;
        result.push(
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
          }
        );
      }

      if (quoteCampinas.sedexPrice !== null) {
        const campinasSedexDays = quoteCampinas.sedexDays + extraDays;
        const sedexWithLocal = Math.round((quoteCampinas.sedexPrice + LOCAL_TOBIAS_DELIVERY_FEE) * 100) / 100;
        result.push(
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
          }
        );
      }

      return result;
    }

    // Misto fora de Tobias Barreto/SE
    const [quoteLocal, quoteCampinas] = await Promise.all([
      quoteLeg(cepTobias, destCep, buildPackageDimensions(localItems), false),
      quoteLeg(cepCampinas, destCep, buildPackageDimensions(campinasItems), true),
    ]);

    const result = [];
    if (quoteLocal.pacPrice !== null && quoteCampinas.pacPrice !== null) {
      const pacTotal = Math.round((quoteLocal.pacPrice + quoteCampinas.pacPrice) * 100) / 100;
      const campinasPacDays = quoteCampinas.pacDays + extraDays;
      result.push({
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
      });
    }

    if (quoteLocal.sedexPrice !== null && quoteCampinas.sedexPrice !== null) {
      const sedexTotal = Math.round((quoteLocal.sedexPrice + quoteCampinas.sedexPrice) * 100) / 100;
      const campinasSedexDays = quoteCampinas.sedexDays + extraDays;
      result.push({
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
      });
    }

    return result;
  }

  // 2) APENAS ESTOQUE CD CAMPINAS/SP
  if (hasCampinas) {
    const pkg = customPackage || buildPackageDimensions(campinasItems);
    const quoteCampinas = await quoteLeg(cepCampinas, destCep, pkg, true);
    const result = [];

    if (quoteCampinas.pacPrice !== null) {
      const pacDays = quoteCampinas.pacDays + extraDays;
      result.push({
        name: 'PAC - Correios (Envio de Campinas/SP)',
        price: quoteCampinas.pacPrice,
        delivery_time: pacDays,
        prazoDetalhado: `${formatBusinessDays(pacDays)} · Envio de Campinas/SP para ${destLabel}`,
        isSplit: false,
        tipoOrigem: 'Estoque Campinas/SP',
        origemCep: cepCampinas,
        provider: quoteCampinas.provider,
      });
    }

    if (quoteCampinas.sedexPrice !== null) {
      const sedexDays = quoteCampinas.sedexDays + extraDays;
      result.push({
        name: 'SEDEX - Correios (Envio de Campinas/SP)',
        price: quoteCampinas.sedexPrice,
        delivery_time: sedexDays,
        prazoDetalhado: `${formatBusinessDays(sedexDays)} · Envio de Campinas/SP para ${destLabel}`,
        isSplit: false,
        tipoOrigem: 'Estoque Campinas/SP',
        origemCep: cepCampinas,
        provider: quoteCampinas.provider,
      });
    }

    return result;
  }

  // 3) APENAS PRONTA ENTREGA EM TOBIAS BARRETO/SE (Retirada Grátis ou Entrega Local R$ 5,00)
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

  // 4) APENAS PRONTA ENTREGA FORA DE TOBIAS BARRETO/SE
  const pkg = customPackage || buildPackageDimensions(localItems);
  const quoteLocal = await quoteLeg(cepTobias, destCep, pkg, false);
  const result = [];

  if (quoteLocal.pacPrice !== null) {
    result.push({
      name: 'PAC - Correios (Pronta Entrega)',
      price: quoteLocal.pacPrice,
      delivery_time: quoteLocal.pacDays,
      prazoDetalhado: `${formatBusinessDays(quoteLocal.pacDays)} · Envio de Tobias Barreto/SE`,
      isSplit: false,
      tipoOrigem: 'Pronta Entrega',
      origemCep: cepTobias,
      provider: quoteLocal.provider,
    });
  }

  if (quoteLocal.sedexPrice !== null) {
    result.push({
      name: 'SEDEX - Correios (Pronta Entrega)',
      price: quoteLocal.sedexPrice,
      delivery_time: quoteLocal.sedexDays,
      prazoDetalhado: `${formatBusinessDays(quoteLocal.sedexDays)} · Envio de Tobias Barreto/SE`,
      isSplit: false,
      tipoOrigem: 'Pronta Entrega',
      origemCep: cepTobias,
      provider: quoteLocal.provider,
    });
  }

  return result;
}

module.exports = {
  CEP_TOBIAS_BARRETO,
  CEP_CAMPINAS,
  LOCAL_TOBIAS_DELIVERY_FEE,
  buildPackageDimensions,
  getFallbackRates,
  calculateMultiOriginShipping,
};
