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

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));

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

// Rota de Cálculo de Frete
app.post('/calcular-frete', (req, res) => {
  try {
    const { to } = req.body || {};
    const postalCode = String(to?.postal_code || '').replace(/\D/g, '');

    if (!postalCode || postalCode.length !== 8) {
      return res.status(400).json({ msg: 'CEP de destino inválido' });
    }

    // Tabela referencial por macrorregião (baseada no 1º dígito do CEP)
    const firstDigit = postalCode.charAt(0);
    let pacPrice = 28.5;
    let pacDays = 7;
    let sedexPrice = 49.9;
    let sedexDays = 3;

    if (['4'].includes(firstDigit)) {
      // SE / BA
      pacPrice = 21.9;
      pacDays = 4;
      sedexPrice = 36.5;
      sedexDays = 2;
    } else if (['0', '1', '2', '3'].includes(firstDigit)) {
      // SP / RJ / ES / MG
      pacPrice = 27.9;
      pacDays = 6;
      sedexPrice = 48.0;
      sedexDays = 3;
    } else if (['5', '6', '7'].includes(firstDigit)) {
      // Nordeste / Norte / Centro-Oeste
      pacPrice = 33.9;
      pacDays = 8;
      sedexPrice = 58.0;
      sedexDays = 4;
    } else if (['8', '9'].includes(firstDigit)) {
      // Sul (PR, SC, RS)
      pacPrice = 35.9;
      pacDays = 9;
      sedexPrice = 64.0;
      sedexDays = 4;
    }

    res.status(200).json([
      { name: 'PAC - Correios', price: pacPrice, delivery_time: pacDays },
      { name: 'SEDEX - Correios', price: sedexPrice, delivery_time: sedexDays },
    ]);
  } catch (error) {
    console.error('Erro no cálculo de frete:', error);
    res.status(500).json({ msg: 'Erro ao calcular frete' });
  }
});

// Inicialização do Servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
