require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product.cjs');
const Banner = require('./models/Banner.cjs');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/beergod';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Conectado ao MongoDB para seeding:', MONGO_URI);

    const existingCount = await Product.countDocuments();
    if (existingCount > 0) {
      console.log(`Banco já contém ${existingCount} produtos. Pulando seed para não duplicar.`);
      await mongoose.disconnect();
      return;
    }

    console.log('Populando banco com produtos de demonstração...');

    const sampleProducts = [
      {
        name: 'Camisa Real Madrid I 24/25 Edição Especial',
        description: 'Manto titular do Real Madrid versão torcedor 1:1, tecido com tecnologia respirável e detalhes dourados.',
        price: 159.90,
        promotion: 139.90,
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
        price: 179.90,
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
        price: 149.90,
        promotion: 129.90,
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
        name: 'Camisa Argentina I Três Estrelas 2024',
        description: 'Camisa titular da Seleção Argentina campeã do mundo com as 3 estrelas bordadas no escudo.',
        price: 169.90,
        promotion: null,
        image: '/produtos/imagem8.jpg',
        images: ['/produtos/imagem8.jpg', '/produtos/imagem9.jpg'],
        category: 'Camisas',
        stock: { P: 4, M: 7, G: 9, GG: 5, XG: 1 },
        personalizacao: { active: true },
        launch: false,
        selection: true,
        toOrder: false,
        active: true,
      },
      {
        name: 'Chuteira Mercurial Superfly Elite FG',
        description: 'Chuteira de campo profissional para máxima tração, velocidade e precisão em gramados naturais.',
        price: 349.90,
        promotion: 299.90,
        image: '/produtos/imagem10.jpg',
        images: ['/produtos/imagem10.jpg', '/produtos/imagem11.jpg'],
        category: { chuteiras: true },
        stock: { '38': 2, '39': 4, '40': 5, '41': 6, '42': 3, '43': 2 },
        personalizacao: { active: false },
        launch: true,
        selection: false,
        toOrder: false,
        active: true,
      },
      {
        name: 'Camisa Barcelona Retrô 2008/09 - Messi 10',
        description: 'Manto comemorativo do sextete histórico do Barcelona sob o comando de Pep Guardiola.',
        price: 189.90,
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
    ];

    await Product.insertMany(sampleProducts);
    console.log(`✅ ${sampleProducts.length} produtos de demonstração inseridos.`);

    // Banner de demonstração
    let bannerDoc = await Banner.findOne();
    if (!bannerDoc) {
      await Banner.create({
        urls: [
          'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1600&auto=format&fit=crop',
          'https://images.unsplash.com/photo-1517466787929-bc90951d0974?q=80&w=1600&auto=format&fit=crop',
        ],
      });
      console.log('✅ Banners de demonstração inseridos.');
    }

    await mongoose.disconnect();
    console.log('Conexão encerrada com sucesso.');
  } catch (err) {
    console.error('Erro ao executar seed:', err);
    process.exit(1);
  }
}

seed();

