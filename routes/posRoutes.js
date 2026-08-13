// routes/posRoutes.js
const express = require('express');
const router = express.Router();
const PosController = require('../controllers/posController');
const { requireRole, requireSellerVerified } = require('../middleware/authMiddleware');

// POS requires:
//   1. A logged-in seller (requireRole)
//   2. A KYC-verified seller (requireSellerVerified)
// This matches the overall gating philosophy — unverified sellers cannot sell in-store
// any more than they can list products online.
router.use(requireRole('seller'));
router.use(requireSellerVerified);

router.post('/transactions', PosController.createTransaction);
router.get('/transactions', PosController.listTransactions);
router.get('/transactions/:id', PosController.getTransaction);
router.post('/transactions/:id/refund', PosController.refundTransaction);
router.post('/transactions/:id/void', PosController.voidTransaction);
router.get('/transactions/:id/receipt', PosController.getReceipt);

module.exports = router;
