// routes/sellerRoutes.js
const express = require('express');
const router = express.Router();
const SellerController = require('../controllers/sellerController');
const { requireRole, requireSellerVerified } = require('../middleware/authMiddleware');

// Every route below requires an authenticated user with role = 'seller'.
// (Admins are deliberately NOT included here — sellers-only actions like
// creating/editing their own product listings shouldn't be reachable by admins.)
router.use(requireRole('seller'));

// ── Onboarding routes (open to ANY seller regardless of KYC status) ──────────
// Sellers must be able to see their onboarding status and submit their profile
// and documents BEFORE they're verified — so no requireSellerVerified here.

router.get('/onboarding-status', SellerController.getOnboardingStatus);
router.put(
  '/profile',
  SellerController.storeUpload.fields([{ name: 'logo', maxCount: 1 }, { name: 'banner', maxCount: 1 }]),
  SellerController.updateProfile
);
router.post(
  '/kyc/document',
  SellerController.kycUpload.single('document'),
  SellerController.submitKycDocument
);

// Dashboard is also open to any seller (so they can see their onboarding banner)
router.get('/dashboard', SellerController.getDashboard);

// ── Verified-seller-only routes ───────────────────────────────────────────────
// requireSellerVerified blocks sellers whose onboarding_status !== 'kyc_verified'.

router.put('/payout-account', requireSellerVerified, SellerController.updatePayoutAccount);
router.post('/products', requireSellerVerified, SellerController.createProduct);
router.put('/products/:id', requireSellerVerified, SellerController.updateProduct);
router.delete('/products/:id', requireSellerVerified, SellerController.deleteProduct);
router.post('/orders/:id/ship', requireSellerVerified, SellerController.shipOrder);

module.exports = router;