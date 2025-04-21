require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User.cjs');

async function createAdmin() {
  const dbUser = process.env.DB_USER;
  const dbPassword = process.env.DB_PASS;

  await mongoose.connect(`mongodb+srv://${dbUser}:${dbPassword}@cluster0.fdtwo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`);

  const email = 'joaofelipeavila@icloud.com';
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    console.log('Já existe um admin com esse email.');
    return;
  }

  const hashedPassword = await bcrypt.hash('jf5035501234!', 12);

  const adminUser = new User({
    firstName: 'Admin',
    lastName: 'Master',
    email: email,
    password: hashedPassword,
    confirmpassword: hashedPassword,
    phone: '00000000000',
    address: 'Admin Street',
    houseNumber: '1',
    state: 'SP',
    city: 'São Paulo',
    postalCode: '00000-000',
    role: 'admin'
  });

  await adminUser.save();
  console.log('✅ Usuário admin criado com sucesso!');
  mongoose.disconnect();
}

createAdmin();
