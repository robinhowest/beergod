const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const dbUser = process.env.DB_USER;
    const dbPass = process.env.DB_PASS;
    const uri =
      process.env.MONGO_URI ||
      (dbUser && dbPass
        ? `mongodb+srv://${dbUser}:${dbPass}@cluster0.fdtwo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`
        : null);

    if (!uri) {
      throw new Error('MONGO_URI (ou DB_USER/DB_PASS) não encontrada nas variáveis de ambiente');
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log('📦 Conectado ao MongoDB com sucesso!');

    // Auto-seed inicial caso o banco esteja recém-criado e vazio
    try {
      const Product = require('../models/Product.cjs');
      const Banner = require('../models/Banner.cjs');
      const User = require('../models/User.cjs');
      const bcrypt = require('bcryptjs');

      const productCount = await Product.countDocuments();
      if (productCount === 0) {
        console.log('🌱 Banco novo detectado (0 produtos). Populando produtos e banners iniciais...');
        await Product.insertMany([
          {
            name: 'Camisa Real Madrid I 24/25 Edição Especial',
            description: 'Manto titular do Real Madrid versão torcedor 1:1, tecido com tecnologia respirável e detalhes dourados.',
            price: 159.9,
            promotion: 139.9,
            image: '/produtos/imagem1.jpg',
            images: ['/produtos/imagem1.jpg', '/produtos/imagem2.jpg'],
            category: 'Camisas',
            stock: { P: 5, M: 8, G: 10, GG: 4, XG: 2 },
            personalizacao: { active: true },
            launch: true,
            selection: false,
            toOrder: false,
            active: true,
            isWholesaleAvailable: true,
            wholesalePrice: 85.0,
            minWholesaleQty: 10,
          },
          {
            name: 'Camisa Brasil Retrô 1998 - Ronaldo 9',
            description: 'Manto clássico da Seleção Brasileira na Copa do Mundo de 1998 com personalização histórica.',
            price: 179.9,
            promotion: null,
            image: '/produtos/imagem4.jpg',
            images: ['/produtos/imagem4.jpg', '/produtos/imagem5.jpg'],
            category: 'Camisas',
            stock: { P: 3, M: 6, G: 6, GG: 3, XG: 0 },
            personalizacao: { active: true },
            launch: false,
            selection: true,
            toOrder: false,
            active: true,
            isWholesaleAvailable: false,
          },
          {
            name: 'Camisa Flamengo Titular 24/25',
            description: 'Manto rubro-negro oficial versão jogador, padrão premium tailandês com tecnologia aeroready.',
            price: 149.9,
            promotion: 129.9,
            image: '/produtos/imagem6.jpg',
            images: ['/produtos/imagem6.jpg', '/produtos/imagem7.jpg'],
            category: 'Camisas',
            stock: { P: 10, M: 12, G: 15, GG: 8, XG: 3 },
            personalizacao: { active: true },
            launch: true,
            selection: false,
            toOrder: false,
            active: true,
            isWholesaleAvailable: true,
            wholesalePrice: 80.0,
            minWholesaleQty: 10,
          },
          {
            name: 'Camisa Barcelona Retrô 2008/09 - Messi 10',
            description: 'Manto comemorativo do sextete histórico do Barcelona sob o comando de Pep Guardiola.',
            price: 189.9,
            promotion: null,
            image: '/produtos/imagem12.jpg',
            images: ['/produtos/imagem12.jpg', '/produtos/imagem13.jpg'],
            category: 'Camisas',
            stock: { P: 2, M: 4, G: 5, GG: 2, XG: 0 },
            personalizacao: { active: true },
            launch: false,
            selection: false,
            toOrder: true,
            active: true,
          },
        ]);

        const bannerExists = await Banner.findOne();
        if (!bannerExists) {
          await Banner.create({
            urls: [
              'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1600&auto=format&fit=crop',
              'https://images.unsplash.com/photo-1517466787929-bc90951d0974?q=80&w=1600&auto=format&fit=crop',
            ],
          });
        }
        console.log('✅ Catálogo inicial populado automaticamente!');
      }

      const adminExists = await User.findOne({ email: 'admin@beergod.com' });
      if (!adminExists) {
        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash('admin123', salt);
        await User.create({
          firstName: 'Administrador',
          lastName: 'BeerGod',
          email: 'admin@beergod.com',
          password: passwordHash,
          role: 'admin',
          phone: '11999999999',
        });
        console.log('✅ Conta admin criada: admin@beergod.com / admin123');
      }
    } catch (seedErr) {
      console.warn('⚠️ Aviso no auto-seed inicial:', seedErr.message);
    }
  } catch (error) {
    console.error('❌ Erro ao conectar ao MongoDB:', error.message);
    console.error('🔄 Tentando reconectar ao MongoDB em 15 segundos... (Verifique o IP Whitelist no MongoDB Atlas -> Network Access -> 0.0.0.0/0)');
    setTimeout(connectDB, 15000);
  }
};

module.exports = connectDB;