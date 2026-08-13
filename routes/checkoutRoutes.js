// routes/checkoutRoutes.js
const express = require('express');
const router = express.Router();
const CheckoutController = require('../controllers/checkoutController');

router.get('/summary', CheckoutController.getCheckoutSummary);
router.post('/process', CheckoutController.processCheckout);

module.exports = router;
