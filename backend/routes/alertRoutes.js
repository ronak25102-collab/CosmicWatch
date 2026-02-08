const express = require('express');
const alertController = require('../controllers/alertController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All alert routes require authentication
router.get('/', authMiddleware, alertController.getAlerts);
router.get('/unread-count', authMiddleware, alertController.getUnreadCount);
router.put('/read-all', authMiddleware, alertController.markAllRead);
router.put('/:id/read', authMiddleware, alertController.markAsRead);
router.delete('/:id', authMiddleware, alertController.deleteAlert);

module.exports = router;
