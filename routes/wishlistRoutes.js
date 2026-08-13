// routes/wishlistRoutes.js
const express = require('express');
const router = express.Router();
const WishlistController = require('../controllers/wishlistController');

router.get('/', WishlistController.getWishlist);
router.post('/toggle', WishlistController.toggle);

module.exports = router;
