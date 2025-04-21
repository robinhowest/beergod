const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const cloudinary = require('../utils/cloudinary');
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });

// GET all products
router.get('/', async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

// POST new product
router.post('/', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao criar produto', err });
  }
});

// PUT update product
router.put('/:id', async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao atualizar produto', err });
  }
});

// PATCH toggle active
router.patch('/:id/toggle', async (req, res) => {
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
router.delete('/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Produto removido' });
  } catch (err) {
    res.status(400).json({ msg: 'Erro ao deletar produto', err });
  }
});

// UPLOAD image to Cloudinary
router.post('/upload', upload.single('image'), async (req, res) => {
  try {
    const result = await cloudinary.uploader.upload(req.file.path);
    res.json({ url: result.secure_url });
  } catch (err) {
    res.status(500).json({ msg: 'Erro ao fazer upload da imagem', err });
  }
});

module.exports = router;
