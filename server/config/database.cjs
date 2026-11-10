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
  } catch (error) {
    console.error('❌ Erro ao conectar ao MongoDB:', error.message);
    console.error('🔄 Tentando reconectar ao MongoDB em 15 segundos... (Verifique o IP Whitelist no MongoDB Atlas -> Network Access -> 0.0.0.0/0)');
    setTimeout(connectDB, 15000);
  }
};

module.exports = connectDB;