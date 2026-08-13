// utils/generateReference.js
// Shared reference-number generator used by both online orders and POS.
// Format: PREFIX-YYYYMMDD-XXXX (e.g. PLT-20260813-A3F1, POS-20260813-B7D2)

/**
 * @param {string} prefix - e.g. 'PLT' for platform orders, 'POS' for POS transactions
 * @returns {string}
 */
function generateRef(prefix = 'REF') {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${dateStr}-${randomHex}`;
}

module.exports = { generateRef };
