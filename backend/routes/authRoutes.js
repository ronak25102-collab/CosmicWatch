const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Clerk auth - sync user to MongoDB after sign-in/sign-up
router.post('/sync', authMiddleware, authController.syncUser);

// Protected routes
router.get('/profile', authMiddleware, authController.getProfile);
router.put('/settings', authMiddleware, authController.updateAlertSettings);
router.put('/profile', authMiddleware, authController.updateProfile);

module.exports = router;
