// controllers/adminController.js
const AdminModel = require('../models/adminModel');

const AdminController = {
  // NOTE: role enforcement (requireRole('admin')) now happens once at the
  // route level in routes/adminRoutes.js, so it isn't repeated here.

  async getOverview(req, res) {
    try {
      const data = await AdminModel.getPlatformOverview();
      return res.json({ ok: true, data });
    } catch (err) {
      console.error('[adminController.getOverview]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch admin overview.' });
    }
  },

  /**
   * GET /api/admin/sellers/kyc/pending
   * Returns list of sellers waiting for KYC document review (onboarding_status = 'kyc_pending').
   */
  async getPendingKycSellers(req, res) {
    try {
      const sellers = await AdminModel.getPendingKycSellers();
      return res.json({ ok: true, sellers });
    } catch (err) {
      console.error('[adminController.getPendingKycSellers]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch pending KYC sellers.' });
    }
  },

  /**
   * POST /api/admin/sellers/kyc
   * Body: { sellerProfileId, status: 'verified'|'rejected', reason?: string }
   * Approves or rejects a seller's KYC application.
   * On rejection, stores the reason so sellers can see what to fix.
   */
  async verifySellerKyc(req, res) {
    try {
      const { sellerProfileId, status, reason } = req.body;

      if (!sellerProfileId || !status) {
        return res.status(400).json({ ok: false, message: 'sellerProfileId and status are required.' });
      }
      if (!['verified', 'rejected'].includes(status)) {
        return res.status(400).json({ ok: false, message: 'status must be "verified" or "rejected".' });
      }
      if (status === 'rejected' && !reason) {
        return res.status(400).json({ ok: false, message: 'A rejection reason is required.' });
      }

      const result = await AdminModel.updateSellerKyc(sellerProfileId, status, reason || null);
      return res.json({ ok: true, ...result });
    } catch (err) {
      console.error('[adminController.verifySellerKyc]', err);
      return res.status(500).json({ ok: false, message: 'Could not update seller KYC.' });
    }
  }
};

module.exports = AdminController;