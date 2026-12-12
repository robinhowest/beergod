const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController.cjs');
const { checkToken, checkAdmin } = require('../middlewares/authMiddleware.cjs');

// Rotas públicas de consulta
router.get('/', productController.getAllProducts);
router.get('/promotions', productController.getPromotionalProducts);
router.get('/new', productController.getNewProducts);
router.get('/selection', productController.getSelectionProducts);
router.get('/encom', productController.getCustomOrderProducts);

// Rotas administrativas de espelhamento Ruby Brasil (registradas antes de /:id)
router.get('/sync/ruby/status', checkToken, checkAdmin, productController.getRubySyncStatus);
router.post('/sync/ruby/preview', checkToken, checkAdmin, productController.previewRubySync);
router.post('/sync/ruby', checkToken, checkAdmin, productController.runRubySync);
router.delete('/sync/ruby', checkToken, checkAdmin, productController.clearRubyMirrored);

// Consulta por ID e estoque
router.get('/:id', productController.getProductById);
router.get('/:id/stock', productController.getProductStock);

// Rotas administrativas de CRUD (protegidas)
router.post('/', checkToken, checkAdmin, productController.createProduct);
router.put('/:id', checkToken, checkAdmin, productController.updateProduct);
router.patch('/:id/toggle', checkToken, checkAdmin, productController.toggleProductActive);
router.put('/:id/toggle', checkToken, checkAdmin, productController.toggleProductActive);
router.delete('/:id', checkToken, checkAdmin, productController.deleteProduct);

module.exports = router;
