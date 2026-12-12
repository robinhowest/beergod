const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController.cjs');
const { checkToken, checkAdmin } = require('../middlewares/authMiddleware.cjs');

router.post('/', checkToken, orderController.createOrder);
router.get('/my-orders', checkToken, orderController.getMyOrders);

// Rotas Administrativas (analytics registrado antes de /:id)
router.get('/analytics', checkToken, checkAdmin, orderController.getAdminAnalytics);
router.get('/', checkToken, checkAdmin, orderController.getAllOrders);
router.patch('/:id/status', checkToken, checkAdmin, orderController.updateOrderStatus);
router.put('/:id/status', checkToken, checkAdmin, orderController.updateOrderStatus);
router.patch('/:id/tracking', checkToken, checkAdmin, orderController.updateTrackingCode);
router.put('/:id/tracking', checkToken, checkAdmin, orderController.updateTrackingCode);

module.exports = router;
