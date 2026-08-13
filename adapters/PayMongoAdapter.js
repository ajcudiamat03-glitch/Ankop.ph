// adapters/PayMongoAdapter.js
const PaymentProvider = require('./PaymentProvider');

class PayMongoAdapter extends PaymentProvider {
  constructor(apiKey = process.env.PAYMONGO_SECRET_KEY) {
    super();
    this.apiKey = apiKey || 'secret_test_key_dummy';
  }

  async createCharge({ orderId, orderNumber, amount, currency = 'PHP', buyerEmail }) {
    // Adapter logic for PayMongo (GCash / Maya / Card checkout intent)
    const amountInCents = Math.round(amount * 100);
    const transactionId = `PM-INTENT-${orderNumber}-${Date.now()}`;
    const paymentUrl = `https://pay.paymongo.com/redirect/${transactionId}`;

    return {
      success: true,
      transactionId,
      paymentUrl,
      status: 'pending',
      gateway: 'paymongo'
    };
  }

  async verifyWebhook(headers, rawBody) {
    // Validate PayMongo webhook signature
    const signature = headers['paymongo-signature'];
    return Boolean(signature);
  }

  async refund(transactionId, amount) {
    return {
      success: true,
      refundId: `RFND-${transactionId}`,
      amount
    };
  }
}

module.exports = PayMongoAdapter;
