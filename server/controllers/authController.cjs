const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User.cjs');

// Registrar novo usuário
const register = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      phone,
      address,
      houseNumber,
      state,
      city,
      postalCode,
      email,
      password,
      confirmpassword,
      document,
    } = req.body;

    if (!firstName || !firstName.trim()) return res.status(422).json({ msg: 'O nome é obrigatório' });
    if (!email || !email.trim()) return res.status(422).json({ msg: 'O email é obrigatório' });
    if (!password) return res.status(422).json({ msg: 'A senha é obrigatória' });
    if (password.length < 6) return res.status(422).json({ msg: 'A senha deve ter no mínimo 6 caracteres' });
    if (password !== confirmpassword) return res.status(422).json({ msg: 'As senhas não coincidem' });

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(422).json({ msg: 'Formato de email inválido' });
    }

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) return res.status(422).json({ msg: 'Por favor, utilize outro email' });

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = new User({
      firstName: firstName.trim(),
      lastName: lastName ? lastName.trim() : '',
      phone: phone ? phone.trim() : '',
      address: address ? address.trim() : '',
      houseNumber: houseNumber ? houseNumber.trim() : '',
      state: state ? state.trim() : '',
      city: city ? city.trim() : '',
      postalCode: postalCode ? postalCode.trim() : '',
      email: normalizedEmail,
      password: passwordHash,
      document: document ? document.trim() : '',
      role: 'user',
    });

    await user.save();
    res.status(201).json({ msg: 'Usuário criado com sucesso' });
  } catch (error) {
    console.error('Erro no registro:', error);
    res.status(500).json({ msg: 'Erro interno no servidor' });
  }
};

// Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email) return res.status(422).json({ msg: 'O email é obrigatório' });
    if (!password) return res.status(422).json({ msg: 'A senha é obrigatória' });

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.status(422).json({ msg: 'Email ou senha inválidos' });

    const checkPassword = await bcrypt.compare(password, user.password);
    if (!checkPassword) return res.status(422).json({ msg: 'Email ou senha inválidos' });

    const secret = process.env.SECRET || 'beergod_fallback_secret_change_me';
    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      secret,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      msg: 'Autenticação realizada com sucesso',
      token,
      user: {
        id: user._id.toString(),
        _id: user._id.toString(),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address,
        houseNumber: user.houseNumber,
        neighborhood: user.neighborhood || '',
        complement: user.complement || '',
        state: user.state,
        city: user.city,
        postalCode: user.postalCode,
        document: user.document,
      },
    });
  } catch (error) {
    console.error('Erro no login:', error);
    res.status(500).json({ msg: 'Erro interno ao autenticar usuário' });
  }
};

// Esqueci minha senha
const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASS;

  if (!email) {
    return res.status(422).json({ msg: 'O email é obrigatório.' });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Mensagem genérica para prevenir enumeração de contas
    const genericResponse = { msg: 'Se o e-mail estiver cadastrado, você receberá o link para redefinir a senha.' };

    if (!user) {
      return res.status(200).json(genericResponse);
    }

    const token = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hora
    await user.save();

    if (!emailUser || !emailPass) {
      console.warn('EMAIL_USER ou EMAIL_PASS não configurados. Token gerado:', token);
      return res.status(200).json(genericResponse);
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: emailUser, pass: emailPass },
    });

    const frontendBaseUrl = process.env.FRONTEND_URL || 'https://www.beergodandshirts.com.br';
    const mailOptions = {
      to: user.email,
      from: emailUser,
      subject: 'Recuperação de Senha - Beer God',
      html: `
        <p>Você solicitou a redefinição de sua senha.</p>
        <p>Clique no link abaixo para criar uma nova senha:</p>
        <a href="${frontendBaseUrl}/reset-password/${token}">Redefinir senha</a>
        <p>Este link expira em 1 hora.</p>
      `,
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json(genericResponse);
  } catch (error) {
    console.error('Erro no forgotPassword:', error);
    res.status(500).json({ msg: 'Erro ao processar solicitação de recuperação.' });
  }
};

// Resetar senha via Token
const resetPassword = async (req, res) => {
  const { password } = req.body;
  const { token } = req.params;

  if (!password || password.length < 6) {
    return res.status(400).json({ msg: 'A nova senha deve ter no mínimo 6 caracteres.' });
  }

  try {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return res.status(400).json({ msg: 'Token inválido ou expirado.' });

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({ msg: 'Senha redefinida com sucesso!' });
  } catch (error) {
    console.error('Erro no resetPassword:', error);
    res.status(500).json({ msg: 'Erro ao redefinir senha.' });
  }
};

// Obter perfil do usuário (Protegido contra IDOR)
const getUserProfile = async (req, res) => {
  const { id } = req.params;

  // Prevenção de IDOR: apenas o próprio usuário ou admin pode visualizar
  if (req.user?.id !== id && req.user?.role !== 'admin') {
    return res.status(403).json({ msg: 'Acesso negado: permissão insuficiente' });
  }

  try {
    const user = await User.findById(id, '-password');
    if (!user) return res.status(404).json({ msg: 'Usuário não encontrado' });
    res.status(200).json({ user });
  } catch (error) {
    console.error('Erro ao buscar perfil:', error);
    res.status(500).json({ msg: 'Erro ao buscar dados do usuário' });
  }
};

// Atualizar perfil (Protegido contra IDOR)
const updateUserProfile = async (req, res) => {
  const { id } = req.params;

  // Prevenção de IDOR: apenas o próprio usuário ou admin pode alterar
  if (req.user?.id !== id && req.user?.role !== 'admin') {
    return res.status(403).json({ msg: 'Acesso negado: permissão insuficiente' });
  }

  const updateFields = req.body;

  try {
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ msg: 'Usuário não encontrado' });

    const allowedFields = [
      'firstName',
      'lastName',
      'phone',
      'address',
      'houseNumber',
      'neighborhood',
      'complement',
      'state',
      'city',
      'postalCode',
      'document',
    ];
    allowedFields.forEach((field) => {
      if (updateFields[field] !== undefined) {
        user[field] = typeof updateFields[field] === 'string' ? updateFields[field].trim() : updateFields[field];
      }
    });

    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.resetPasswordToken;
    delete safeUser.resetPasswordExpires;

    res.status(200).json({ msg: 'Perfil atualizado com sucesso', user: safeUser });
  } catch (error) {
    console.error('Erro ao atualizar perfil:', error);
    res.status(500).json({ msg: 'Erro ao atualizar perfil' });
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  getUserProfile,
  updateUserProfile,
};
