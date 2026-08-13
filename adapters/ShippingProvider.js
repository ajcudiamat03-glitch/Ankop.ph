// adapters/ShippingProvider.js
/**
 * Abstract ShippingProvider Interface
 * All courier integrations (J&T Express, Lalamove, Ninja Van) implement this interface.
 */
class ShippingProvider {
  /**
   * Calculate shipping fee by weight, volume, and destination distance.
   * @param {Object} params
   * @param {string} params.city
   * @param {string} params.province
   * @param {number} params.weightKg
   * @returns {Promise<{ fee: number, estimatedDays: string }>}
   */
  async calculateFee({ city, province, weightKg }) {
    throw new Error('Method calculateFee() must be implemented.');
  }

  /**
   * Generate shipping label & tracking number via courier API.
   * @param {Object} params
   * @param {string} params.orderNumber
   * @param {Object} params.recipient
   * @returns {Promise<{ trackingNumber: string, labelUrl: string, status: string }>}
   */
  async createShipmentLabel({ orderNumber, recipient }) {
    throw new Error('Method createShipmentLabel() must be implemented.');
  }

  /**
   * Fetch real-time live shipment status.
   * @param {string} trackingNumber
   * @returns {Promise<{ trackingNumber: string, status: string, trackingUrl: string, checkpoints: Array }>}
   */
  async getTrackingStatus(trackingNumber) {
    throw new Error('Method getTrackingStatus() must be implemented.');
  }
}

module.exports = ShippingProvider;
