// models/adminModel.js
const db = require('../config/db');

const AdminModel = {
  async getPlatformOverview() {
    const [gmvRow] = await db.query(`SELECT COALESCE(SUM(total), 0) AS total_gmv, COUNT(id) AS total_orders FROM orders`);
    const [sellerRow] = await db.query(`SELECT COUNT(id) AS total_sellers FROM seller_profiles`);
    // pendingKyc uses the legacy kyc_status column for backward compat
    const [pendingKyc] = await db.query(`SELECT COUNT(id) AS pending_kyc FROM seller_profiles WHERE kyc_status = 'pending'`);
    const [productRow] = await db.query(`SELECT COUNT(id) AS total_products FROM products`);
    // New: count sellers awaiting KYC review (onboarding_status is the live truth)
    const [pendingOnboard] = await db.query(
      `SELECT COUNT(id) AS pending_onboarding FROM seller_profiles WHERE onboarding_status = 'kyc_pending'`
    );

    return {
      gmv: Number(gmvRow[0].total_gmv),
      totalOrders: Number(gmvRow[0].total_orders),
      totalSellers: Number(sellerRow[0].total_sellers),
      pendingKyc: Number(pendingKyc[0].pending_kyc),
      pendingOnboarding: Number(pendingOnboard[0].pending_onboarding),
      totalProducts: Number(productRow[0].total_products)
    };
  },

  /**
   * List sellers whose onboarding_status = 'kyc_pending' so the admin can
   * review their submitted KYC document and approve or reject.
   */
  async getPendingKycSellers() {
    const [rows] = await db.query(
      `SELECT sp.id AS seller_profile_id,
              sp.store_name, sp.store_slug, sp.business_address,
              sp.kyc_doc_url, sp.onboarding_status, sp.created_at,
              u.id AS user_id, u.name AS owner_name, u.email, u.phone
       FROM seller_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE sp.onboarding_status = 'kyc_pending'
       ORDER BY sp.created_at ASC`
    );
    return rows;
  },

  /**
   * Approve or reject a seller's KYC.
   * @param {number} sellerProfileId  - seller_profiles.id
   * @param {string} status           - 'verified' | 'rejected'  (legacy kyc_status values)
   * @param {string|null} reason      - rejection reason; only stored when rejecting
   */
  async updateSellerKyc(sellerProfileId, status, reason = null) {
    // Map the legacy kyc_status value → new onboarding_status enum value
    const onboardingStatus = status === 'verified' ? 'kyc_verified' : 'kyc_rejected';

    await db.query(
      `UPDATE seller_profiles
       SET kyc_status = ?,
           onboarding_status = ?,
           kyc_rejection_reason = ?
       WHERE id = ?`,
      [status, onboardingStatus, onboardingStatus === 'kyc_rejected' ? (reason || 'No reason provided.') : null, sellerProfileId]
    );

    return { success: true, kycStatus: status, onboardingStatus };
  }
};

module.exports = AdminModel;
