// routes/productRoutes.js
const express = require('express');
const router = express.Router();
const ProductController = require('../controllers/productController');

router.get('/', ProductController.getFeed);
router.get('/categories', ProductController.getCategories);
router.get('/:id', ProductController.getDetails);

module.exports = router;
