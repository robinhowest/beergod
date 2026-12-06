require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User.cjs');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/beergod';

async function createAdmin() {
  try {
    await mongoose.connect(MONGO_URI);
    const existing = await User.findOne({ email: 'admin@beergod.com' });
    if (existing) {
      existing.role = 'admin';
      const salt = await bcrypt.genSalt(12);
      existing.password = await bcrypt.hash('admin123', salt);
      await existing.save();
      console.log('✅ Usuário admin atualizado: admin@beergod.com / admin123');
    } else {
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
      console.log('✅ Usuário admin criado: admin@beergod.com / admin123');
    }
    await mongoose.disconnect();
  } catch (err) {
    console.error('Erro ao criar admin:', err);
    process.exit(1);
  }
}

createAdmin();

