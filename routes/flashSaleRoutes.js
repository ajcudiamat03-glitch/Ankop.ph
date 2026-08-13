// routes/flashSaleRoutes.js
const express = require('express');
const router = express.Router();
const FlashSaleController = require('../controllers/flashSaleController');

router.get('/active', FlashSaleController.getActiveSale);
router.post('/reserve', FlashSaleController.reserveItem);

module.exports = router;
