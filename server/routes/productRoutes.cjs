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
router.get('/:id', productController.getProductById);
router.get('/:id/stock', productController.getProductStock);

// Rotas administrativas (protegidas)
router.post('/', checkToken, checkAdmin, productController.createProduct);
router.put('/:id', checkToken, checkAdmin, productController.updateProduct);
router.patch('/:id/toggle', checkToken, checkAdmin, productController.toggleProductActive);
router.delete('/:id', checkToken, checkAdmin, productController.deleteProduct);

module.exports = router;