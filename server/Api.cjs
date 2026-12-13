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
const shippingService = require('./services/shippingService.cjs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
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

// Rota de Cálculo de Frete (Melhor Envio + Fallback calibrado Multi-Origem: Tobias Barreto/SE e Campinas/SP)
app.post('/calcular-frete', async (req, res) => {
  try {
    const { to, cart = [], items = [], package: customPackage = null } = req.body || {};
    const cartList = Array.isArray(cart) && cart.length > 0 ? cart : (Array.isArray(items) ? items : []);

    const options = await shippingService.calculateMultiOriginShipping({
      toPostalCode: to?.postal_code,
      cart: cartList,
      customPackage,
    });

    res.status(200).json(options);
  } catch (error) {
    const status = error.statusCode || 500;
    if (status >= 500) {
      console.error('Erro no cálculo de frete:', error);
    }
    res.status(status).json({ msg: error.message || 'Erro ao calcular frete' });
  }
});

// Rota rápida para cotar trecho padrão Campinas/SP (13054-971) -> Tobias Barreto/SE (49300-000)
app.get('/calcular-frete/campinas-tobias', async (req, res) => {
  try {
    const qty = Math.max(1, Number(req.query.quantity) || 1);
    const options = await shippingService.calculateMultiOriginShipping({
      toPostalCode: process.env.CEP_ORIGEM_PRONTA_ENTREGA || shippingService.CEP_TOBIAS_BARRETO,
      cart: [{ toOrder: true, quantity: qty }],
    });
    res.status(200).json({
      from: process.env.CEP_ORIGEM_ENCOMENDA || shippingService.CEP_CAMPINAS,
      to: process.env.CEP_ORIGEM_PRONTA_ENTREGA || shippingService.CEP_TOBIAS_BARRETO,
      quantity: qty,
      options,
    });
  } catch (error) {
    console.error('Erro ao cotar Campinas -> Tobias Barreto:', error);
    res.status(500).json({ msg: 'Erro ao cotar trecho Campinas -> Tobias Barreto' });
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
