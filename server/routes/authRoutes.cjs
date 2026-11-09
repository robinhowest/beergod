const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController.cjs');
const { checkToken } = require('../middlewares/authMiddleware.cjs');
const { authLimiter, forgotPasswordLimiter } = require('../middlewares/rateLimiter.cjs');

// Rotas públicas com proteção contra força bruta e spam
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/forgot-password', forgotPasswordLimiter, authController.forgotPassword);
router.post('/reset-password/:token', authLimiter, authController.resetPassword);

// Rotas de perfil protegidas
router.get('/user/:id', checkToken, authController.getUserProfile);
router.put('/user/:id', checkToken, authController.updateUserProfile);

module.exports = router;
