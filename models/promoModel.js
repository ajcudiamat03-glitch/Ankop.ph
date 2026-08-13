// models/promoModel.js
const db = require('../config/db');

const PromoModel = {
  async validateCode(code, subtotal) {
    const [rows] = await db.query(
      `SELECT * FROM promo_codes WHERE code = ? AND starts_at <= NOW() AND ends_at >= NOW()`,
      [code]
    );

    if (!rows.length) {
      return { valid: false, message: 'Invalid or expired promo code.' };
    }

    const promo = rows[0];
    if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
      return { valid: false, message: 'Promo code usage limit reached.' };
    }

    if (subtotal < Number(promo.min_spend)) {
      return { valid: false, message: `Minimum spend of ₱${promo.min_spend} required.` };
    }

    let discount = 0.00;
    if (promo.type === 'fixed') discount = Number(promo.value);
    else if (promo.type === 'percentage') discount = Number(((subtotal * promo.value) / 100).toFixed(2));
    else if (promo.type === 'free_shipping') discount = 80.00;

    return {
      valid: true,
      code: promo.code,
      type: promo.type,
      discount,
      new_subtotal: Math.max(0, subtotal - discount)
    };
  }
};

module.exports = PromoModel;
