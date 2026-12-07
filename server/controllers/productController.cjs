const mongoose = require('mongoose');
const Product = require('../models/Product.cjs');
const rubySyncService = require('../services/rubySyncService.cjs');

// Campos internos de integração que nunca devem vazar para a vitrine pública
const PUBLIC_EXCLUDE_FIELDS = '-source -externalId -externalSlug -externalUrl -costPrice -lastSyncedAt';

// Listar todos os produtos (com filtro opcional para atacado, origem, liga, tipo e admin)
const getAllProducts = async (req, res) => {
  try {
    const { type, all, source, league, shirtType } = req.query;
    let query = {};

    // Se 'all' for verdadeiro (por exemplo no painel admin), pode listar inativos também
    if (all !== 'true') {
      query.active = true;
    }

    if (type === 'wholesale') {
      query.isWholesaleAvailable = true;
      query.active = true;
    }

    if (source === 'local') {
      query.source = { $ne: 'ruby_brasil' };
    } else if (source === 'ruby_brasil') {
      query.source = 'ruby_brasil';
    }

    if (league) {
      query.league = league;
    }

    if (shirtType) {
      query.shirtType = String(shirtType).toUpperCase();
    }

    let dbQuery = Product.find(query).sort({ createdAt: -1 });
    if (all !== 'true') {
      dbQuery = dbQuery.select(PUBLIC_EXCLUDE_FIELDS);
    }

    const products = await dbQuery;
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
    const product = await Product.findById(id).select(PUBLIC_EXCLUDE_FIELDS).lean();

    if (!product) {
      return res.status(404).json({ msg: 'Produto não encontrado' });
    }

    const fullImages = Array.from(
      new Set([product.image, ...(product.images || [])].filter(Boolean))
    );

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
    })
      .select(PUBLIC_EXCLUDE_FIELDS)
      .sort({ createdAt: -1 });
    res.status(200).json(promotionalProducts);
  } catch (err) {
    console.error('Erro ao buscar promoções:', err);
    res.status(500).json({ error: 'Erro ao buscar produtos em promoção' });
  }
};

// Produtos de lançamento
const getNewProducts = async (req, res) => {
  try {
    const newProducts = await Product.find({ launch: true, active: true })
      .select(PUBLIC_EXCLUDE_FIELDS)
      .sort({ createdAt: -1 });
    res.status(200).json(newProducts);
  } catch (err) {
    console.error('Erro ao buscar lançamentos:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos de lançamento' });
  }
};

// Produtos de seleção
const getSelectionProducts = async (req, res) => {
  try {
    const selectionProducts = await Product.find({ selection: true, active: true })
      .select(PUBLIC_EXCLUDE_FIELDS)
      .sort({ createdAt: -1 });
    res.status(200).json(selectionProducts);
  } catch (err) {
    console.error('Erro ao buscar seleção:', err);
    res.status(500).json({ msg: 'Erro ao buscar produtos de Seleção' });
  }
};

// Produtos sob encomenda
const getCustomOrderProducts = async (req, res) => {
  try {
    const customProducts = await Product.find({ toOrder: true, active: true })
      .select(PUBLIC_EXCLUDE_FIELDS)
      .sort({ createdAt: -1 });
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

// Status do espelhamento de estoque Ruby Brasil (Admin)
const getRubySyncStatus = async (req, res) => {
  try {
    const status = await rubySyncService.getRubySyncStatus();
    res.status(200).json(status);
  } catch (err) {
    console.error('Erro ao obter status de sync Ruby Brasil:', err);
    res.status(500).json({ msg: 'Erro ao obter status de sincronização Ruby Brasil' });
  }
};

// Pré-visualizar catálogo Ruby Brasil sem alterar o banco (Admin)
const previewRubySync = async (req, res) => {
  try {
    const preview = await rubySyncService.previewRubyCatalog(req.body || {});
    res.status(200).json(preview);
  } catch (err) {
    console.error('Erro ao pré-visualizar catálogo Ruby Brasil:', err);
    res.status(502).json({ msg: err.message || 'Erro ao consultar catálogo da Ruby Brasil' });
  }
};

// Executar sincronização/espelhamento da Ruby Brasil -> BeerGod (Admin)
const runRubySync = async (req, res) => {
  try {
    const report = await rubySyncService.syncFromRubyBrasil(req.body || {});
    res.status(200).json({
      msg: 'Estoque espelhado da Ruby Brasil com sucesso!',
      report,
    });
  } catch (err) {
    console.error('Erro ao sincronizar estoque Ruby Brasil:', err);
    res.status(502).json({ msg: err.message || 'Erro ao sincronizar com a Ruby Brasil' });
  }
};

// Remover apenas produtos espelhados da Ruby Brasil (mantém produtos locais intactos) (Admin)
const clearRubyMirrored = async (req, res) => {
  try {
    const result = await rubySyncService.clearRubyMirroredProducts();
    res.status(200).json({
      msg: `${result.deletedCount} produto(s) espelhado(s) da Ruby Brasil removido(s). Estoque local intacto.`,
      ...result,
    });
  } catch (err) {
    console.error('Erro ao limpar espelho Ruby Brasil:', err);
    res.status(500).json({ msg: 'Erro ao limpar produtos espelhados' });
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
  getRubySyncStatus,
  previewRubySync,
  runRubySync,
  clearRubyMirrored,
};
