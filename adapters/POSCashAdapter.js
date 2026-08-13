// adapters/POSCashAdapter.js
// POS payment adapter for cash and in-person card transactions.
// Follows the same PaymentProvider interface as CODAdapter and PayMongoAdapter.
// Unlike COD (status: 'pending' until delivery), POS cash/card is 'completed'
// immediately because money changes hands at the counter.

const PaymentProvider = require('./PaymentProvider');

class POSCashAdapter extends PaymentProvider {
  /**
   * Record an in-person cash or card payment.
   * No external API call needed — the sale is already complete at the counter.
   *
   * @param {Object} params
   * @param {string} params.transactionNumber  POS-YYYYMMDD-XXXX ref
   * @param {number} params.amount             Total charged
   * @param {string} params.method             'cash' | 'card'
   * @returns {{ success: boolean, transactionId: string, status: string }}
   */
  async createCharge({ transactionNumber, amount, method = 'cash' }) {
    const transactionId = `POS-${method.toUpperCase()}-${transactionNumber}`;
    return {
      success: true,
      transactionId,
      paymentUrl: null,
      // 'completed' immediately — money is already in the seller's hand
      status: 'completed',
      gateway: `pos_${method}`
    };
  }

  async verifyWebhook() {
    // In-person sales don't have webhooks
    return true;
  }

  async refund(transactionId, amount) {
    return {
      success: true,
      refundId: `POS-RFND-${transactionId}`,
      amount,
      note: 'Refund recorded manually at counter'
    };
  }
}

module.exports = POSCashAdapter;
