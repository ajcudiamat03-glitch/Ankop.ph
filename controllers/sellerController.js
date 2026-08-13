// controllers/sellerController.js
const path = require('path');
const multer = require('multer');
const SellerModel = require('../models/sellerModel');
const ProductModel = require('../models/productModel');
const UserModel = require('../models/userModel');

// NOTE: role enforcement (requireRole('seller')) now happens once at the
// route level in routes/sellerRoutes.js, so it isn't repeated in each method.

// ─── Multer setup for file uploads ────────────────────────────────────────────

const kycStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../public/uploads/kyc')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `kyc-${req.session.userId}-${Date.now()}${ext}`);
  }
});

const storeStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../public/uploads/store')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `store-${req.session.userId}-${Date.now()}${ext}`);
  }
});

function fileFilter(req, file, cb) {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only images (JPG, PNG, WEBP) and PDF files are allowed.'), false);
  }
}

const kycUpload = multer({ storage: kycStorage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
const storeUpload = multer({ storage: storeStorage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

// ─── Controller ───────────────────────────────────────────────────────────────

const SellerController = {
  // Expose multer instances so routes/sellerRoutes.js can use them per-route
  kycUpload,
  storeUpload,

  // ── Onboarding & KYC ──────────────────────────────────────────────────────

  /**
   * GET /api/seller/onboarding-status
   * Returns current onboarding progress so the dashboard can render
   * the stepper and any rejection reason without a full dashboard reload.
   */
  async getOnboardingStatus(req, res) {
    try {
      const status = await SellerModel.getOnboardingStatus(req.session.userId);
      if (!status) return res.status(404).json({ ok: false, message: 'Seller profile not found.' });
      return res.json({ ok: true, ...status });
    } catch (err) {
      console.error('[sellerController.getOnboardingStatus]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch onboarding status.' });
    }
  },

  /**
   * PUT /api/seller/profile
   * Update store profile fields. Auto-promotes status to kyc_pending once
   * store_name + business_description + business_address are all present.
   * Also accepts logo/banner uploads (handled by storeUpload multer middleware in route).
   */
  async updateProfile(req, res) {
    try {
      const userId = req.session.userId;
      const { store_name, business_description, business_address } = req.body;

      const updates = {};
      if (store_name !== undefined)           updates.store_name = store_name.trim();
      if (business_description !== undefined) updates.business_description = business_description.trim();
      if (business_address !== undefined)     updates.business_address = business_address.trim();

      // If files were uploaded (via multer fields 'logo' and/or 'banner'), capture URLs
      if (req.files) {
        if (req.files.logo && req.files.logo[0])     updates.logo_url = `/uploads/store/${req.files.logo[0].filename}`;
        if (req.files.banner && req.files.banner[0]) updates.banner_url = `/uploads/store/${req.files.banner[0].filename}`;
      }

      if (!Object.keys(updates).length) {
        return res.status(400).json({ ok: false, message: 'No fields provided.' });
      }

      const result = await SellerModel.updateProfile(userId, updates);
      return res.json({ ok: true, message: 'Profile updated.', ...result });
    } catch (err) {
      console.error('[sellerController.updateProfile]', err);
      return res.status(500).json({ ok: false, message: 'Could not update profile.' });
    }
  },

  /**
   * POST /api/seller/kyc/document
   * Upload a KYC document (business permit, DTI reg, gov ID, etc.).
   * Handled by kycUpload multer middleware in route (single field 'document').
   */
  async submitKycDocument(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ ok: false, message: 'No document file uploaded.' });
      }
      const docUrl = `/uploads/kyc/${req.file.filename}`;
      const result = await SellerModel.submitKycDocument(req.session.userId, docUrl);
      return res.json({ ok: true, message: 'KYC document submitted. Pending admin review.', docUrl, ...result });
    } catch (err) {
      console.error('[sellerController.submitKycDocument]', err);
      return res.status(500).json({ ok: false, message: 'Could not submit KYC document.' });
    }
  },

  /**
   * PUT /api/seller/payout-account
   * Write payout account details (e.g. GCash number, bank + account).
   * Gate: requireSellerVerified is applied at route level.
   */
  async updatePayoutAccount(req, res) {
    try {
      const { type, account_name, account_number, bank_name } = req.body;
      if (!type || !account_number) {
        return res.status(400).json({ ok: false, message: 'account_number and type are required.' });
      }
      const payoutJson = { type, account_name, account_number, bank_name };
      await SellerModel.updatePayoutAccount(req.session.userId, payoutJson);
      return res.json({ ok: true, message: 'Payout account saved.' });
    } catch (err) {
      console.error('[sellerController.updatePayoutAccount]', err);
      return res.status(500).json({ ok: false, message: 'Could not update payout account.' });
    }
  },

  // ── Dashboard ─────────────────────────────────────────────────────────────

  /**
   * GET /api/seller/dashboard — All data for seller dashboard view.
   */
  async getDashboard(req, res) {
    try {
      const sellerId = req.session.userId;

      const user = await UserModel.findById(sellerId);
      const stats = await SellerModel.getSellerStats(sellerId);
      const listings = await ProductModel.getBySeller(sellerId);
      const orders = await SellerModel.getSellerOrders(sellerId);
      const categories = await ProductModel.getAllCategories();
      // Include onboarding status in dashboard response so frontend
      // can show/hide the KYC banner without an extra round-trip.
      const onboarding = await SellerModel.getOnboardingStatus(sellerId);

      return res.json({
        ok: true,
        user,
        stats,
        listings,
        orders,
        categories,
        onboarding
      });
    } catch (err) {
      console.error('[sellerController.getDashboard]', err);
      return res.status(500).json({ ok: false, message: 'Could not load seller dashboard.' });
    }
  },

  // ── Product CRUD ──────────────────────────────────────────────────────────

  /**
   * POST /api/seller/products — Create a new product.
   */
  async createProduct(req, res) {
    try {
      const sellerId = req.session.userId;

      const { title, brand_name, price, original_price, category_id, stock_count, description, image_url } = req.body;

      if (!title || !price || !category_id) {
        return res.status(400).json({ ok: false, message: 'Please provide Title, Price, and Category.' });
      }

      const user = await UserModel.findById(sellerId);
      const brandName = brand_name || (user ? user.brand_name : 'Local Shop');

      const productId = await SellerModel.createProduct(sellerId, {
        title,
        brand_name: brandName,
        price: Number(price),
        original_price: original_price ? Number(original_price) : null,
        category_id: Number(category_id),
        stock_count: Number(stock_count) || 0,
        description: description || '',
        image_url: image_url || null
      });

      return res.status(201).json({ ok: true, message: 'Product listed successfully!', productId });
    } catch (err) {
      console.error('[sellerController.createProduct]', err);
      return res.status(500).json({ ok: false, message: 'Could not create product.' });
    }
  },

  /**
   * PUT /api/seller/products/:id — Edit product.
   */
  async updateProduct(req, res) {
    try {
      const sellerId = req.session.userId;
      const productId = Number(req.params.id);

      const { title, brand_name, price, original_price, category_id, stock_count, description, image_url } = req.body;

      const success = await SellerModel.updateProduct(sellerId, productId, {
        title,
        brand_name,
        price: price ? Number(price) : undefined,
        original_price: original_price !== undefined ? (original_price ? Number(original_price) : null) : undefined,
        category_id: category_id ? Number(category_id) : undefined,
        stock_count: stock_count !== undefined ? Number(stock_count) : undefined,
        description,
        image_url
      });

      if (!success) {
        return res.status(404).json({ ok: false, message: 'Product not found or not owned by your shop.' });
      }

      return res.json({ ok: true, message: 'Product updated successfully.' });
    } catch (err) {
      console.error('[sellerController.updateProduct]', err);
      return res.status(500).json({ ok: false, message: 'Could not update product.' });
    }
  },

  /**
   * DELETE /api/seller/products/:id — Delete product.
   */
  async deleteProduct(req, res) {
    try {
      const sellerId = req.session.userId;
      const productId = Number(req.params.id);

      const success = await SellerModel.deleteProduct(sellerId, productId);
      if (!success) {
        return res.status(404).json({ ok: false, message: 'Product not found or not owned by your shop.' });
      }

      return res.json({ ok: true, message: 'Product deleted.' });
    } catch (err) {
      console.error('[sellerController.deleteProduct]', err);
      return res.status(500).json({ ok: false, message: 'Could not delete product.' });
    }
  },

  /**
   * POST /api/seller/orders/:id/ship — Mark order shipped.
   */
  async shipOrder(req, res) {
    try {
      const sellerId = req.session.userId;
      const orderId = Number(req.params.id);
      const { carrier, trackingNumber } = req.body;

      const updatedOrder = await SellerModel.shipOrder(sellerId, orderId, carrier, trackingNumber);
      return res.json({ ok: true, message: 'Order marked as shipped!', order: updatedOrder });
    } catch (err) {
      console.error('[sellerController.shipOrder]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Could not update shipping status.' });
    }
  }
};

module.exports = SellerController;