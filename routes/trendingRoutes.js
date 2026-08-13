// routes/trendingRoutes.js
const express = require('express');
const router = express.Router();
const TrendingController = require('../controllers/trendingController');

router.get('/in-carts', TrendingController.getTrending);

module.exports = router;
