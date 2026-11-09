const mongoose = require('mongoose');
const Product = require('../models/Product.cjs');

// Listar todos os produtos (com filtro opcional para atacado e admin)
const getAllProducts = async (req, res) => {
  try {
    const { type, all } = req.query;
    let query = {};

    // Se 'all' for verdadeiro (por exemplo no painel admin), pode listar inativos também
    if (all !== 'true') {
      query.active = true;
    }

    if (type === 'wholesale') {
      query.isWholesaleAvailable = true;
      query.active = true;
    }

    const products = await Product.find(query).sort({ createdAt: -1 });
    res.status(200).json(products);
  } catch (err) {
    console.error('Erro ao buscar produtos:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos' });
  }
};

// Obter produto por ID
const getProductById = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ msg: 'Produto não encontrado' });
  }

  try {
    const product = await Product.findById(id).lean();

    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }

    const fullImages = product.images?.includes(product.image)
      ? product.images
      : [product.image, ...(product.images || [])];

    res.status(200).json({
      ...product,
      images: fullImages,
    });
  } catch (err) {
    console.error('Erro ao buscar produto:', err);
    res.status(500).json({ msg: 'Erro ao buscar produto' });
  }
};

// Produtos em promoção
const getPromotionalProducts = async (req, res) => {
  try {
    const promotionalProducts = await Product.find({
      promotion: { $ne: null, $gt: 0 },
      active: true,
    }).sort({ createdAt: -1 });
    res.status(200).json(promotionalProducts);
  } catch (err) {
    console.error('Erro ao buscar promoções:', err);
    res.status(500).json({ error: 'Erro ao buscar produtos em promoção' });
  }
};

// Produtos de lançamento
const getNewProducts = async (req, res) => {
  try {
    const newProducts = await Product.find({ launch: true, active: true }).sort({ createdAt: -1 });
    res.status(200).json(newProducts);
  } catch (err) {
    console.error('Erro ao buscar lançamentos:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos de lançamento' });
  }
};

// Produtos de seleção
const getSelectionProducts = async (req, res) => {
  try {
    const selectionProducts = await Product.find({ selection: true, active: true }).sort({ createdAt: -1 });
    res.status(200).json(selectionProducts);
  } catch (err) {
    console.error('Erro ao buscar seleção:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos de Seleção' });
  }
};

// Produtos sob encomenda
const getCustomOrderProducts = async (req, res) => {
  try {
    const customProducts = await Product.find({ toOrder: true, active: true }).sort({ createdAt: -1 });
    res.status(200).json(customProducts);
  } catch (err) {
    console.error('Erro ao buscar encomendas:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos sob encomenda' });
  }
};

// Consultar estoque por tamanho
const getProductStock = async (req, res) => {
  const { id } = req.params;
  const { size } = req.query;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ msg: 'Produto não encontrado' });
  }

  if (!size) {
    return res.status(400).json({ msg: 'Parâmetro size é obrigatório' });
  }

  try {
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }

    const stockMap = product.stock || {};
    const stockVal = stockMap[size] !== undefined ? Number(stockMap[size]) : 0;

    res.status(200).json({ stock: stockVal });
  } catch (err) {
    console.error('Erro ao buscar estoque:', err);
    res.status(500).json({ msg: 'Erro ao buscar estoque' });
  }
};

// Criar novo produto (Admin)
const createProduct = async (req, res) => {
  try {
    const { name, price, image } = req.body;
    if (!name || price === undefined || !image) {
      return res.status(400).json({ msg: 'Nome, preço e imagem principal são obrigatórios.' });
    }

    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    console.error('Erro ao criar produto:', err);
    res.status(400).json({ msg: 'Erro ao criar produto' });
  }
};

// Atualizar produto (Admin)
const updateProduct = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ msg: 'Produto não encontrado' });
  }

  try {
    const updated = await Product.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }
    res.status(200).json(updated);
  } catch (err) {
    console.error('Erro ao atualizar produto:', err);
    res.status(400).json({ msg: 'Erro ao atualizar produto' });
  }
};

// Alternar status ativo/inativo (Admin)
const toggleProductActive = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ msg: 'Produto não encontrado' });
  }

  try {
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }
    product.active = !product.active;
    await product.save();
    res.status(200).json(product);
  } catch (err) {
    console.error('Erro ao alternar status:', err);
    res.status(400).json({ msg: 'Erro ao alternar ativo/inativo' });
  }
};

// Deletar produto (Admin)
const deleteProduct = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ msg: 'Produto não encontrado' });
  }

  try {
    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }
    res.status(200).json({ msg: 'Produto removido com sucesso' });
  } catch (err) {
    console.error('Erro ao deletar produto:', err);
    res.status(400).json({ msg: 'Erro ao deletar produto' });
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  getPromotionalProducts,
  getNewProducts,
  getSelectionProducts,
  getCustomOrderProducts,
  getProductStock,
  createProduct,
  updateProduct,
  toggleProductActive,
  deleteProduct,
};
