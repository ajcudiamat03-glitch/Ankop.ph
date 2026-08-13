// routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const OrderController = require('../controllers/orderController');

router.get('/my-orders', OrderController.getMyOrders);
router.get('/:id/tracking', OrderController.getOrderTracking);

module.exports = router;
