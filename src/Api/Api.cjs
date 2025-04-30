require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const port = process.env.PORT || 3000;
 
const app = express() 
const cors = require('cors');
const User = require('../../models/User.cjs')
const Product = require('../../models/Product.cjs')
const Order = require('../../models/Order.cjs')
const dbUser = process.env.DB_USER
const dbPassword = process.env.DB_PASS

const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = ['http://localhost:5173', 'https://beergod.vercel.app'];
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
};

app.use(cors({
  origin: '*',
  credentials: true,
}));


app.use(cors(corsOptions));


function checkToken(req, res, next) {
  const authHead = req.headers['authorization']
  const token = authHead && authHead.split(" ")[1]

  if (!token) {
    return res.status(401).json({ msg: 'Acesso negado'})
  }

  try {

    const secret = process.env.SECRET

    jwt.verify(token, secret)

    next()

  } catch(error) {
    res.status(400).json({ msg: 'Token invalido'})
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
    return res.status(400).json({ msg: 'Token inválido' });
  }
}

//config json response
app.use(express.json())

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
app.post('/order', async (req, res) => {
  try {
    const newOrder = new Order(req.body);
    const savedOrder = await newOrder.save();
    res.status(201).json(savedOrder);
  } catch (err) {
    res.status(400).json({ error: err.message });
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
      { expiresIn: '1h' }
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


// GET all products
app.get('/products', async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (err) {
    console.error('Erro ao buscar produtos:', err); // <--- LOG completo
    res.status(500).json({ msg: 'Erro ao buscar produtos', error: err.message });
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

//Order

app.patch('/:id/tracking', checkToken, checkAdmin, async (req, res) => {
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