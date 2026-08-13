// routes/cartRoutes.js
const express = require('express');
const router = express.Router();
const CartController = require('../controllers/cartController');

router.get('/', CartController.getCart);
router.post('/add', CartController.addItem);
router.put('/update', CartController.updateItem);
router.delete('/remove', CartController.removeItem);

module.exports = router;
