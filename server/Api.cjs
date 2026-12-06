require('dotenv').config();
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/database.cjs');
const authRoutes = require('./routes/authRoutes.cjs');
const productRoutes = require('./routes/productRoutes.cjs');
const orderRoutes = require('./routes/orderRoutes.cjs');
const authController = require('./controllers/authController.cjs');
const orderController = require('./controllers/orderController.cjs');
const { checkToken, checkAdmin } = require('./middlewares/authMiddleware.cjs');
const Banner = require('./models/Banner.cjs');
const rubySyncService = require('./services/rubySyncService.cjs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));

// Health Check / Rota Raiz
app.get('/', (req, res) => {
  res.status(200).json({ status: 'online', name: 'BeerGod API', timestamp: new Date().toISOString() });
});

// Conexão com MongoDB
connectDB();

// Rotas de Autenticação
app.use('/auth', authRoutes);

// Aliases de usuário para compatibilidade com o frontend (/user/:id e /auth/user/:id)
app.get('/user/:id', checkToken, authController.getUserProfile);
app.put('/user/:id', checkToken, authController.updateUserProfile);

// Rotas de Produtos (/products e alias /product)
app.use('/products', productRoutes);
app.use('/product', productRoutes);

// Rotas de Pedidos (/orders e alias /order)
app.use('/orders', orderRoutes);
app.use('/order', orderRoutes);

// Alias para meus pedidos direto na raiz (/my-orders)
app.get('/my-orders', checkToken, orderController.getMyOrders);

// Rota de Personalização de produto (suporte a rota legada)
app.put(['/api/products/:id/personalizacao', '/products/:id/personalizacao'], (req, res) => {
  res.status(200).json({ msg: 'Personalização registrada com sucesso' });
});

// Rotas de Banners
app.get('/banners', async (req, res) => {
  try {
    const banners = await Banner.find();
    const urls = banners.reduce((acc, b) => {
      if (Array.isArray(b.urls)) {
        return acc.concat(b.urls);
      }
      return acc;
    }, []);

    // Retorna tanto formato { urls: [...] } quanto array para compatibilidade universal
    res.status(200).json({ urls });
  } catch (error) {
    console.error('Erro ao buscar banners:', error);
    res.status(500).json({ msg: 'Erro ao buscar banners', urls: [] });
  }
});

app.post('/banners', checkToken, checkAdmin, async (req, res) => {
  try {
    const { urls } = req.body;
    if (!Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({ msg: 'Nenhuma URL de banner informada.' });
    }

    let bannerDoc = await Banner.findOne();
    if (!bannerDoc) {
      bannerDoc = new Banner({ urls });
    } else {
      bannerDoc.urls = Array.from(new Set([...bannerDoc.urls, ...urls]));
    }

    await bannerDoc.save();
    res.status(201).json({ msg: 'Banners adicionados com sucesso', urls: bannerDoc.urls });
  } catch (error) {
    console.error('Erro ao salvar banners:', error);
    res.status(500).json({ msg: 'Erro ao salvar banners' });
  }
});

app.delete('/banners', checkToken, checkAdmin, async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ msg: 'URL não fornecida para remoção.' });
    }

    const bannerDoc = await Banner.findOne();
    if (bannerDoc) {
      bannerDoc.urls = bannerDoc.urls.filter((u) => u !== url);
      await bannerDoc.save();
    }

    res.status(200).json({ msg: 'Banner removido com sucesso' });
  } catch (error) {
    console.error('Erro ao remover banner:', error);
    res.status(500).json({ msg: 'Erro ao remover banner' });
  }
});

// Função auxiliar para tarifação baseada em CEP de origem e destino
function calcularTarifaPorTrecho(cepOrigem, cepDestino) {
  const orig = String(cepOrigem || '49300000').replace(/\D/g, '');
  const dest = String(cepDestino || '').replace(/\D/g, '');
  const origFirst = orig.charAt(0);
  const destFirst = dest.charAt(0);

  // Se a origem for Sergipe / Nordeste (iniciando com 4)
  if (origFirst === '4') {
    if (['4'].includes(destFirst)) {
      return { pacPrice: 21.9, pacDays: 4, sedexPrice: 36.5, sedexDays: 2 };
    } else if (['0', '1', '2', '3'].includes(destFirst)) {
      return { pacPrice: 27.9, pacDays: 6, sedexPrice: 48.0, sedexDays: 3 };
    } else if (['5', '6', '7'].includes(destFirst)) {
      return { pacPrice: 33.9, pacDays: 8, sedexPrice: 58.0, sedexDays: 4 };
    } else {
      return { pacPrice: 35.9, pacDays: 9, sedexPrice: 64.0, sedexDays: 4 };
    }
  }

  // Se a origem for São Paulo / Sudeste (iniciando com 0, 1, 2 ou 3)
  if (['0', '1', '2', '3'].includes(origFirst)) {
    if (['0', '1', '2', '3'].includes(destFirst)) {
      return { pacPrice: 20.9, pacDays: 3, sedexPrice: 31.5, sedexDays: 1 };
    } else if (['8', '9'].includes(destFirst)) {
      return { pacPrice: 25.9, pacDays: 5, sedexPrice: 41.0, sedexDays: 2 };
    } else if (['4', '5'].includes(destFirst)) {
      return { pacPrice: 29.9, pacDays: 7, sedexPrice: 51.0, sedexDays: 3 };
    } else {
      return { pacPrice: 36.9, pacDays: 9, sedexPrice: 66.0, sedexDays: 4 };
    }
  }

  // Padrão interestadual
  return { pacPrice: 29.9, pacDays: 7, sedexPrice: 52.0, sedexDays: 3 };
}

// Rota de Cálculo de Frete (com suporte a Multi-Origem: Pronta Entrega + Sob Encomenda)
app.post('/calcular-frete', (req, res) => {
  try {
    const { to, cart = [], items = [] } = req.body || {};
    const postalCode = String(to?.postal_code || '').replace(/\D/g, '');

    if (!postalCode || postalCode.length !== 8) {
      return res.status(400).json({ msg: 'CEP de destino inválido' });
    }

    const cepOrigemPronta = process.env.CEP_ORIGEM_PRONTA_ENTREGA || '49300000';
    const cepOrigemEncomenda = process.env.CEP_ORIGEM_ENCOMENDA || '13054971';
    const diasProducao = Number(process.env.DIAS_ADICIONAIS_ENCOMENDA) || 15;

    const cartList = Array.isArray(cart) && cart.length > 0 ? cart : (Array.isArray(items) ? items : []);
    const hasProntaEntrega = cartList.length === 0 || cartList.some((i) => !i.toOrder);
    const hasSobEncomenda = cartList.some((i) => i.toOrder === true);

    const fretePronta = calcularTarifaPorTrecho(cepOrigemPronta, postalCode);
    const freteEncomenda = calcularTarifaPorTrecho(cepOrigemEncomenda, postalCode);

    if (hasProntaEntrega && hasSobEncomenda) {
      // 📦 CARRINHO MISTO (Split de Remessa: 2 pacotes independentes)
      const pacTotal = Math.round((fretePronta.pacPrice + freteEncomenda.pacPrice) * 100) / 100;
      const sedexTotal = Math.round((fretePronta.sedexPrice + freteEncomenda.sedexPrice) * 100) / 100;
      const pacPrazoEncomenda = freteEncomenda.pacDays + diasProducao;
      const sedexPrazoEncomenda = freteEncomenda.sedexDays + diasProducao;

      return res.status(200).json([
        {
          name: 'PAC - Envio em 2 Remessas',
          price: pacTotal,
          delivery_time: `${fretePronta.pacDays} e ${pacPrazoEncomenda}`,
          prazoDetalhado: `Remessa 1 (Pronta Entrega): ${fretePronta.pacDays} dias úteis | Remessa 2 (Sob Encomenda): ${pacPrazoEncomenda} dias úteis`,
          isSplit: true,
          remessas: [
            { tipo: 'Pronta Entrega', origem: 'Estoque Próprio', price: fretePronta.pacPrice, prazo: fretePronta.pacDays },
            { tipo: 'Sob Encomenda', origem: 'Fornecedor Parceiro', price: freteEncomenda.pacPrice, prazo: pacPrazoEncomenda },
          ],
        },
        {
          name: 'SEDEX - Envio em 2 Remessas',
          price: sedexTotal,
          delivery_time: `${fretePronta.sedexDays} e ${sedexPrazoEncomenda}`,
          prazoDetalhado: `Remessa 1 (Pronta Entrega): ${fretePronta.sedexDays} dias úteis | Remessa 2 (Sob Encomenda): ${sedexPrazoEncomenda} dias úteis`,
          isSplit: true,
          remessas: [
            { tipo: 'Pronta Entrega', origem: 'Estoque Próprio', price: fretePronta.sedexPrice, prazo: fretePronta.sedexDays },
            { tipo: 'Sob Encomenda', origem: 'Fornecedor Parceiro', price: freteEncomenda.sedexPrice, prazo: sedexPrazoEncomenda },
          ],
        },
      ]);
    } else if (hasSobEncomenda) {
      // 📦 APENAS SOB ENCOMENDA
      const pacPrazo = freteEncomenda.pacDays + diasProducao;
      const sedexPrazo = freteEncomenda.sedexDays + diasProducao;

      return res.status(200).json([
        {
          name: 'PAC - Correios (Sob Encomenda)',
          price: freteEncomenda.pacPrice,
          delivery_time: pacPrazo,
          prazoDetalhado: `${pacPrazo} dias úteis (${diasProducao} dias de produção + ${freteEncomenda.pacDays} dias de envio)`,
          isSplit: false,
          tipoOrigem: 'Sob Encomenda',
        },
        {
          name: 'SEDEX - Correios (Sob Encomenda)',
          price: freteEncomenda.sedexPrice,
          delivery_time: sedexPrazo,
          prazoDetalhado: `${sedexPrazo} dias úteis (${diasProducao} dias de produção + ${freteEncomenda.sedexDays} dias de envio)`,
          isSplit: false,
          tipoOrigem: 'Sob Encomenda',
        },
      ]);
    } else {
      // 📦 APENAS PRONTA ENTREGA
      return res.status(200).json([
        {
          name: 'PAC - Correios (Pronta Entrega)',
          price: fretePronta.pacPrice,
          delivery_time: fretePronta.pacDays,
          prazoDetalhado: `${fretePronta.pacDays} dias úteis`,
          isSplit: false,
          tipoOrigem: 'Pronta Entrega',
        },
        {
          name: 'SEDEX - Correios (Pronta Entrega)',
          price: fretePronta.sedexPrice,
          delivery_time: fretePronta.sedexDays,
          prazoDetalhado: `${fretePronta.sedexDays} dias úteis`,
          isSplit: false,
          tipoOrigem: 'Pronta Entrega',
        },
      ]);
    }
  } catch (error) {
    console.error('Erro no cálculo de frete:', error);
    res.status(500).json({ msg: 'Erro ao calcular frete' });
  }
});

// Inicialização do Servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);

  const autoSyncMinutes = Number(process.env.RUBY_AUTO_SYNC_MINUTES) || 0;
  if (autoSyncMinutes > 0) {
    console.log(`🔄 Auto-sync Ruby Brasil ativado a cada ${autoSyncMinutes} min`);
    setInterval(async () => {
      try {
        const report = await rubySyncService.syncFromRubyBrasil({
          preserveCustomPrices: true,
        });
        console.log(
          `✅ Auto-sync Ruby Brasil concluído: +${report.created} novos, ${report.updated} atualizados, ${report.deactivated} desativados`
        );
      } catch (err) {
        console.error('⚠️ Falha no auto-sync Ruby Brasil:', err.message);
      }
    }, autoSyncMinutes * 60 * 1000);
  }
});
