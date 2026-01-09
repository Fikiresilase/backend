const express = require('express');
const aiController = require('./ai.controller');

const router = express.Router();

router.post('/explain', aiController.explain);
router.post('/examples', aiController.examples);
router.post('/evaluate', aiController.evaluate);
router.post('/ask', aiController.ask);
router.post('/visualize', aiController.visualize);

module.exports = router;
