// adapters/CODAdapter.js
const PaymentProvider = require('./PaymentProvider');

class CODAdapter extends PaymentProvider {
  async createCharge({ orderId, orderNumber, amount }) {
    const transactionId = `COD-${orderNumber}`;
    return {
      success: true,
      transactionId,
      paymentUrl: null,
      status: 'pending',
      gateway: 'cod'
    };
  }

  async verifyWebhook() {
    return true;
  }

  async refund(transactionId, amount) {
    return { success: true, refundId: `COD-RFND-${transactionId}`, amount };
  }
}

module.exports = CODAdapter;
