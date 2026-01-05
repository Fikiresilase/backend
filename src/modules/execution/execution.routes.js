const express = require('express');
const router = express.Router();
const executionController = require('./execution.controller');
const { protect } = require('../../middlewares/auth.middleware');

// Protect execution endpoint to prevent abuse
router.post('/run', protect, executionController.run);

module.exports = router;
