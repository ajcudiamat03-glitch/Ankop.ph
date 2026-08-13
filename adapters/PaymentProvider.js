// adapters/PaymentProvider.js
/**
 * Abstract PaymentProvider Interface
 * All payment gateways (PayMongo, GCash, Maya, COD) must implement this interface.
 */
class PaymentProvider {
  /**
   * Process/Initiate a payment charge for an order.
   * @param {Object} params
   * @param {number} params.orderId
   * @param {string} params.orderNumber
   * @param {number} params.amount
   * @param {string} params.currency
   * @param {string} params.buyerEmail
   * @returns {Promise<{ success: boolean, transactionId?: string, paymentUrl?: string, status: string }>}
   */
  async createCharge({ orderId, orderNumber, amount, currency = 'PHP', buyerEmail }) {
    throw new Error('Method createCharge() must be implemented.');
  }

  /**
   * Verify webhook signatures for automated payment confirmation.
   * @param {Object} headers
   * @param {Object} rawBody
   * @returns {boolean}
   */
  async verifyWebhook(headers, rawBody) {
    throw new Error('Method verifyWebhook() must be implemented.');
  }

  /**
   * Process refund for returned/cancelled orders.
   * @param {string} transactionId
   * @param {number} amount
   * @returns {Promise<{ success: boolean, refundId?: string }>}
   */
  async refund(transactionId, amount) {
    throw new Error('Method refund() must be implemented.');
  }
}

module.exports = PaymentProvider;
