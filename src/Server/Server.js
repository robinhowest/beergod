require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const productRoutes = require('./routes/productRoutes')
const app = express();

app.use(cors());
app.use(express.json());
app.use('/products', productRoutes)

const dbUser = process.env.DB_USER
const dbPassword = process.env.DB_PASS

app.post("/auth/loginAdmin", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(422).json({ msg: "Email e senha são obrigatórios" });
  }

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(404).json({ msg: "Usuário não encontrado" });
  }

  // Verifica se é admin
  if (user.firstName !== "ADMIN") {
    return res.status(403).json({ msg: "Acesso negado: não é administrador" });
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    return res.status(401).json({ msg: "Senha inválida" });
  }

  const secret = process.env.SECRET;
  const token = jwt.sign({ id: user._id }, secret);

  res.status(200).json({ success: true, token, user });
});


const productRoutes = require('./routes/productRoutes');
app.use('/products', productRoutes);

const Product = require('../../models/Product.cjs');

// GET all products
app.get("/products", checkToken, async (req, res) => {
  try {
    const products = await Product.find();
    res.status(200).json(products);
  } catch (err) {
    res.status(500).json({ msg: "Erro ao buscar produtos." });
  }
});

// POST create new product
app.post("/products", checkToken, async (req, res) => {
  const { name, price, description } = req.body;

  if (!name || !price || !description) {
    return res.status(422).json({ msg: "Todos os campos são obrigatórios." });
  }

  const product = new Product({ name, price, description });

  try {
    const newProduct = await product.save();
    res.status(201).json(newProduct);
  } catch (err) {
    res.status(500).json({ msg: "Erro ao criar produto." });
  }
});

// PUT update product
app.put("/products/:id", checkToken, async (req, res) => {
  const { name, price, description } = req.body;
  const { id } = req.params;

  try {
    const updated = await Product.findByIdAndUpdate(
      id,
      { name, price, description },
      { new: true }
    );

    res.status(200).json(updated);
  } catch (err) {
    res.status(500).json({ msg: "Erro ao atualizar produto." });
  }
});

// DELETE product
app.delete("/products/:id", checkToken, async (req, res) => {
  const { id } = req.params;

  try {
    await Product.findByIdAndDelete(id);
    res.status(200).json({ msg: "Produto removido com sucesso." });
  } catch (err) {
    res.status(500).json({ msg: "Erro ao deletar produto." });
  }
});



mongoose.connect(`mongodb+srv://${dbUser}:${dbPassword}@cluster0.fdtwo.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`)
  .then(() => console.log('MongoDB conectado'))
  .catch(err => console.error(err));

app.use('/products', productRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
