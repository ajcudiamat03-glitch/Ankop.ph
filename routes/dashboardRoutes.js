// routes/dashboardRoutes.js
const express = require('express');
const router = express.Router();
const DashboardController = require('../controllers/dashboardController');

// Public — guests browse the feed freely. Only cart/wishlist writes are gated.
router.get('/data', DashboardController.getData);

module.exports = router;
