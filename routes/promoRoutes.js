// routes/promoRoutes.js
const express = require('express');
const router = express.Router();
const PromoController = require('../controllers/promoController');

router.post('/validate', PromoController.validate);

module.exports = router;
