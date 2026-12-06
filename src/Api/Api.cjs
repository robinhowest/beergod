require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const port = process.env.PORT || 3000;
const axios = require('axios');
const crypto = require('crypto');
const nodemailer = require('nodemailer'); 
const app = express() 
const cors = require('cors');
const User = require('../../models/User.cjs')
const Product = require('../../models/Product.cjs')
const Order = require('../../models/Order.cjs')
const Banner = require('../../models/Banner.cjs')
const dbUser = process.env.DB_USER
const dbPassword = process.env.DB_PASS
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

async function sendTelegramMessage(message) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: message,
        parse_mode: 'Markdown', // ou 'HTML' se preferir
      }),
    });

    const data = await response.json();

    if (!data.ok) {
      console.error("Erro do Telegram:", data);
    } else {
      console.log("Mensagem enviada com sucesso ao Telegram!");
    }
  } catch (error) {
    console.error("Erro ao enviar mensagem para o Telegram:", error);
  }
}


function checkToken(req, res, next) {
  const authHead = req.headers['authorization']
  const token = authHead && authHead.split(" ")[1]

  if (!token) {
    return res.status(401).json({ msg: 'Acesso negado'})
  }

  try {
    const secret = process.env.SECRET
    const decoded = jwt.verify(token, secret) // Decodificando o token

    req.user = decoded // Atribuindo o usuário decodificado ao req.user

    next() // Chama o próximo middleware
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ msg: 'Nescessario fazer Login' })
    }
    res.status(400).json({ msg: 'Token inválido' })
  }
}

function checkAdmin(req, res, next) {
  const authHead = req.headers['authorization'];
  const token = authHead && authHead.split(" ")[1];

  if (!token) return res.status(401).json({ msg: 'Acesso negado' });

  try {
    const secret = process.env.SECRET;
    const decoded = require('jsonwebtoken').verify(token, secret);

    if (decoded.role !== 'admin') {
      return res.status(403).json({ msg: 'Acesso restrito para administradores' });
    }

    req.user = decoded;
    next();
  } catch (error) {
  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({ msg: 'Necessário fazer login novamente' });
  }
  return res.status(400).json({ msg: 'Token inválido' });
}

}

app.use(cors({
  origin: ['https://www.beergodandshirts.com.br','http://localhost:5173'],
  credentials: true
}));

//config json response
app.use(express.json())
app.get('/banners', async (req, res) => {
  try {
    const banner = await Banner.findOne();
    const urls = banner?.urls || [];
    res.status(200).json({ urls });
  } catch (err) {
    console.error('Erro ao buscar banners:', err);
    res.status(500).json({ error: 'Erro interno ao buscar banners' });
  }
});

app.delete('/banners', async (req, res) => {
  const { url } = req.body;

  try {
    const bannerDoc = await Banner.findOne();
    if (!bannerDoc) return res.status(404).json({ msg: 'Documento de banners não encontrado.' });

    bannerDoc.urls = bannerDoc.urls.filter(u => u !== url);
    await bannerDoc.save();

    res.status(200).json({ msg: 'Banner removido com sucesso.' });
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao remover banner.' });
  }
});

app.post('/banners', async (req, res) => {
  const { urls } = req.body;

  try {
    let bannerDoc = await Banner.findOne();
    if (!bannerDoc) {
      bannerDoc = new Banner({ urls });
    } else {
      bannerDoc.urls.push(...urls);
    }

    await bannerDoc.save();
    res.status(200).json({ urls: bannerDoc.urls });
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao salvar banners' });
  }
});

// GET all products
app.get('/products', async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao buscar produtos', err });
  }
});

app.get('/products/promotions', async (req, res) => {
  try {
    const promotionalProducts = await Product.find({
      promotion: { $ne: null },
      active: true
    });
    res.json(promotionalProducts);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar produtos em promoção' });
  }
});

app.get('/products/new', async (req, res) => {
  try {
    const newProducts = await Product.find({ launch: true, active: true });
    res.json(newProducts);
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao buscar produtos de lançamento' });
  }
});

app.get('/products/selection', async (req, res) => {
  try {
    const selectionProducts = await Product.find({ selection: true, active: true });
    res.json(selectionProducts);
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao buscar produtos de Seleção' });
  }
});

app.get('/products/encom', async (req, res) => {
  try {
    const newEncom = await Product.find({ toOrder: true, active: true });
    res.json(newEncom);
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao buscar produtos sob encomenda' });
  }
});

// POST new product
app.post('/products', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao criar produto', error: err.message });
  }
});

// PUT update product
app.put('/products/:id', async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao atualizar produto', err });
  }
});

// PATCH toggle active
app.patch('/products/:id/toggle', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    product.active = !product.active;
    await product.save();
    res.json(product);
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao alternar ativo/inativo', err });
  }
});

// DELETE product
app.delete('/products/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Produto removido' });
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao deletar produto', err });
  }
});

app.post('/auth/forgot-password', async (req, res) => {
  const { email } = req.body;
  const recupereUser = process.env.EMAIL_USER
  const recuperePass = process.env.EMAIL_PASS

  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ msg: "Usuário não encontrado." });
    }

    const token = crypto.randomBytes(20).toString('hex');

    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hora
    await user.save();

    const transporter = nodemailer.createTransport({
      service: 'gmail',
        auth: {
        user: recupereUser,        // Seu usuário SMTP
        pass: recuperePass  // Sua senha SMTP
      },
  tls: {
    ciphers: 'SSLv3',
    rejectUnauthorized: false
  }
    });

    const mailOptions = {
      to: user.email,
      from: recupereUser,
      subject: 'Recuperação de senha',
      html: `
        <p>Você pediu para redefinir sua senha.</p>
        <p>Clique no link abaixo para criar uma nova senha:</p>
        <a href="https://www.beergodandshirts.com.br/reset-password/${token}">Redefinir senha</a>
      `,
    };

    await transporter.sendMail(mailOptions);

    res.json({ msg: "Email de recuperação enviado!" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: "Erro ao enviar o e-mail." });
  }
});

app.post('/auth/reset-password/:token', async (req, res) => {
  const { password } = req.body;
  const { token } = req.params;

  try {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }, // token ainda válido
    });

    if (!user) {
      return res.status(400).json({ msg: "Token inválido ou expirado." });
    }

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ msg: "Senha redefinida com sucesso!" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: "Erro ao redefinir senha." });
  }
});

app.post('/calcular-frete', async (req, res) => {
  try {
    const { from, to, package: pacote, service } = req.body;

    const response = await axios.post(
      'https://www.melhorenvio.com.br/api/v2/me/shipment/calculate',
      {
        from,
        to,
        package: pacote
        
      },
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${process.env.MELHOR_ENVIO_TOKEN}`,
          'Content-Type': 'application/json',
          'User-Agent': process.env.USER_AGENT_EMAIL
        }
      }
    );

    res.status(200).json(response.data);
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: error.response?.data || 'Erro ao calcular frete'
    });
  }
});

app.get('/', (req, res) => {
  res.status(200).json({ msg: 'Bem vindo a nossa Api!' })
})

//private route 
app.get("/user/:id", checkToken, async (req, res) => {
  const id = req.params.id;

  if (!id || id === 'null') {
    return res.status(400).json({ msg: 'ID inválido' });
  }

  try {
    const user = await User.findById(id, '-password');

    if (!user) {
      return res.status(404).json({ msg: 'Usuário não encontrado' });
    }

    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ msg: 'Erro no servidor', error: error.message });
  }
});

app.get("/admin/data", checkToken, checkAdmin, async (req, res) => {
  res.status(200).json({ msg: "Bem-vindo, admin!" });
});

// register user
app.post('/auth/register', async (req, res) =>{
  const { 
    firstName, lastName, phone, address, houseNumber, state, city, postalCode, email, password, confirmpassword 
  } = req.body

  //validation
  if(!firstName) {
    return res.status(422).json({ msg: 'o nome é obrigatorio' })
  }

  if(!email) {
    return res.status(422).json({ msg: 'email é obrigatorio' })
  }

  if (!password) {
    return res.status(422).json({ msg: 'A senha é obrigatória' });
  }

  if (password !== confirmpassword) {
    return res.status(422).json({ msg: 'As senhas não coincidem' });
  }


  //check user
  const userExists = await User.findOne({ email: email })
  
  if (userExists) {
    return res.status(422).json({ msg: 'Por favor, utilize outro email' })
  }
   
  //create password
  const salt = await bcrypt.genSalt(12)
  const passwordHash = await bcrypt.hash(password, salt)

  //create user 
  const user = new User({
    firstName, 
    lastName, 
    phone, 
    address, 
    houseNumber, 
    state, 
    city, 
    postalCode, 
    email, 
    password: passwordHash, 
    confirmpassword,
    role: 'user'
  })

  try {
    await user.save()
    res.status(201).json({msg:'Usuario criado com sucesso'})
  } catch {
    res.status(500).json({ msg:'aconteceu um erro de servidor'})
  }
})

// CREATE - Criar novo pedido
app.post('/order', checkToken, async (req, res) => {
  const authHead = req.headers['authorization'];
  const token = authHead && authHead.split(" ")[1];

  if (!token) {
    return res.status(401).json({ msg: 'Acesso negado' });
  }

  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('firstName lastName phone');

    // Verifica se o usuário foi encontrado
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    const { products, total, freteValor, freteTipo, tipoPagamento, parcelas } = req.body;


    // Verificar e atualizar o estoque para cada produto
    for (const item of products) {
      const product = await Product.findById(item.productId);

      if (!product) {
        return res.status(404).json({ msg: `Produto não encontrado: ${item.productId}` });
      }

      // Verificar se o estoque para o tamanho escolhido é suficiente
      if (!product.stock || product.stock[item.size] === undefined || product.stock[item.size] < item.quantity) {
        return res.status(400).json({
          msg: `Estoque insuficiente para o produto ${product.name} tamanho ${item.size}. Há apenas ${product.stock[item.size]} disponível.`
        });
      }

      // Atualiza o estoque
      product.stock[item.size] -= item.quantity;

      // Garantir que o estoque não fique negativo
      if (product.stock[item.size] < 0) {
        product.stock[item.size] = 0;
      }

      await product.save();
    }

    // Criar o novo pedido
    const totalComFrete = parseFloat(total) + parseFloat(freteValor);
    const newOrder = new Order({ 
      products,
      total: totalComFrete,
      freteValor,
      freteTipo,
      tipoPagamento,
      userId,
      status: 'Processamento',
      parcelas,
    });
    const savedOrder = await newOrder.save();
    // Mensagem que você quer enviar (personalize como quiser)
    const message = `
    📦 *Novo Pedido Criado!*
    Cliente: ${user.firstName} ${user.lastName}
    Telefone:${user.phone}
    Total: R$${totalComFrete.toFixed(2)}
    Produtos:
      ${products.map(p => `- 
        Produto: ${p.name}, 
        Tamanho: ${p.size}, 
        Quantidade: ${p.quantity}, 
        Personalização: ${p.personalizacao ? 
          `${p.personalizacao.nome} 
          ${p.personalizacao.numero}` : 'Nenhuma'
        }`).join('\n')}
    Forma de pagamento: ${tipoPagamento} ${parcelas}
    Status: Processamento
    `;

    // Envia a mensagem para o Telegram
    await sendTelegramMessage(message);
    res.status(201).json(savedOrder);
  } catch (err) {
    console.error('Erro na criação do pedido:', err);
    res.status(400).json({ error: err.message });
  }
});

// routes/orders.js ou dentro de app.js
app.patch('/orders/:id/status', checkToken, checkAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Processamento', 'Pagamento Confirmado', 'Enviado', 'Entregue'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ msg: 'Status inválido.' });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({ msg: 'Pedido não encontrado.' });
    }

    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Erro ao atualizar status.' });
  }
});


// READ - Listar todos os pedidos
app.get('/order', async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('userId')
      .populate('products.productId');
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Listar pedidos do usuário logado
app.get('/my-orders', checkToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const orders = await Order.find({ userId })
      .populate('products.productId');

    res.json(orders);
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao buscar pedidos do usuário', error: err.message });
  }
});


// READ - Obter pedido por ID
app.get('/order/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('userId')
      .populate('products.productId');
    if (!order) return res.status(404).json({ error: 'Pedido não encontrado' });
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE - Atualizar pedido por ID
app.put('/order/:id', async (req, res) => {
  try {
    const updatedOrder = await Order.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!updatedOrder) return res.status(404).json({ error: 'Pedido não encontrado' });
    res.json(updatedOrder);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE - Deletar pedido por ID
app.delete('/order/:id', async (req, res) => {
  try {
    const deletedOrder = await Order.findByIdAndDelete(req.params.id);
    if (!deletedOrder) return res.status(404).json({ error: 'Pedido não encontrado' });
    res.json({ message: 'Pedido excluído com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


//login user
app.post("/auth/login", async (req, res) => {
  const {email, password} = req.body
  //validations
  if(!email) {
    return res.status(422).json({ msg: 'email é obrigatorio' })
  }

  if(!password) {
    return res.status(422).json({ msg: 'a senha é obrigatoria' })
  }

  //check is user exist
  const user = await User.findOne({ email: email })
  
  if (!user) {
    return res.status(404).json({ msg: 'Usuario nao encontrado' })
  }

  //check if pasword match
  const checkPassword = await bcrypt.compare(password, user.password)

  if (!checkPassword) {
    return res.status(422).json({ msg: 'senha invalida' })
  }

  try {
    const secret = process.env.SECRET

    const token = jwt.sign(
      { id: user._id, role: user.role },
      secret,
      { expiresIn: '7d' }
    );
    
  return res.status(200).json({ msg: 'Autenticaçao realizada com sucesso', token, user })
  } catch (error) {
    console.log(error)

    return res.status(500).json({ msg: 'Aconteceu um erro no servidor, tente novamente mais tarde!'})
  }
})

app.put('/user/:id', checkToken, async (req, res) => {
  const { id } = req.params;
  const updateFields = req.body;

  // Verifica se o ID é válido
  if (!id || id === 'null') {
    return res.status(400).json({ msg: 'ID inválido' });
  }

  try {
    // Busca o usuário no banco de dados
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ msg: 'Usuário não encontrado' });
    }

    // Atualiza os campos permitidos (ignora email/senha aqui por segurança)
    const allowedFields = [
      "firstName",
      "lastName",
      "phone",
      "address",
      "houseNumber",
      "state",
      "city",
      "postalCode"
    ];

    allowedFields.forEach(field => {
      if (updateFields[field] !== undefined) {
        user[field] = updateFields[field];
      }
    });

    await user.save();

    res.status(200).json({ msg: 'Perfil atualizado com sucesso', user });
  } catch (error) {
    res.status(500).json({ msg: 'Erro ao atualizar perfil', error: error.message });
  }
});

app.get('/product/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const product = await Product.findById(id).lean();

    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }

    // Garante que a imagem principal também esteja no array de imagens, se desejar
    const fullImages = product.images?.includes(product.image)
      ? product.images
      : [product.image, ...(product.images || [])];

    res.status(200).json({
      ...product,
      images: fullImages,
    });

  } catch (err) {
    console.error("Erro ao buscar produto:", err);
    res.status(500).json({ msg: 'Erro ao buscar produto', error: err.message });
  }
});

// Buscar estoque de um produto por ID e tamanho
app.get('/product/:id/stock', async (req, res) => {
  const { id } = req.params;
  const { size } = req.query;

  try {
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }

    if (!size || !product.stock || product.stock[size] === undefined) {
      return res.status(400).json({ msg: `Estoque não encontrado para o tamanho ${size}` });
    }

    // Retorna a quantidade disponível no estoque para o tamanho
    res.status(200).json({ stock: product.stock[size] });
  } catch (err) {
    console.error("Erro ao buscar estoque:", err);
    res.status(500).json({ msg: 'Erro ao buscar estoque', error: err.message });
  }
}); 

//Order

app.patch('/orders/:id/tracking', checkToken, checkAdmin, async (req, res) => {
  const { trackingCode } = req.body;
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ msg: 'Pedido não encontrado' });

    order.trackingCode = trackingCode;
    await order.save();

    res.json({ msg: 'Código de rastreio atualizado', order });
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao atualizar rastreio', err });
  }
});

mongoose
    .connect(`mongodb+srv://${dbUser}:${dbPassword}@cluster0.fdtwo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`)
    .then(() => console.log('conectou com o banco'))
    .catch((err) => console.log(err)) 
app.listen(port, () => {
  console.log(`🚀 Servidor rodando na porta ${port}`);
});