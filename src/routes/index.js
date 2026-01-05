const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const aiRoutes = require('../modules/ai/ai.routes');
const executionRoutes = require('../modules/execution/execution.routes');
const { authMiddleware } = require('../middlewares/auth.middleware');

const router = express.Router();

// Public routes
router.use('/auth', authRoutes);

// Protected routes
router.use('/ai', authMiddleware, aiRoutes);
router.use('/execution', executionRoutes);


// Health check
router.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', uptime: process.uptime() });
});

module.exports = router;
