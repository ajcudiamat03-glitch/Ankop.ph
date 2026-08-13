// routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/adminController');
const { requireRole } = require('../middleware/authMiddleware');

// Every route below requires an authenticated user with role = 'admin'
router.use(requireRole('admin'));

router.get('/overview', AdminController.getOverview);

// KYC management
router.get('/sellers/kyc/pending', AdminController.getPendingKycSellers);
router.post('/sellers/kyc', AdminController.verifySellerKyc);

module.exports = router;