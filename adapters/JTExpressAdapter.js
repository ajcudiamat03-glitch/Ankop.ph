// adapters/JTExpressAdapter.js
const ShippingProvider = require('./ShippingProvider');

class JTExpressAdapter extends ShippingProvider {
  async calculateFee({ city, province, weightKg }) {
    const isMetroManila = (city || '').toLowerCase().includes('manila') || (province || '').toLowerCase().includes('metro manila');
    const baseRate = isMetroManila ? 80.00 : 150.00;
    const extraWeight = Math.max(0, weightKg - 1);
    const fee = Number((baseRate + (extraWeight * 30)).toFixed(2));

    return {
      fee,
      estimatedDays: isMetroManila ? '2-3 Business Days' : '4-7 Business Days'
    };
  }

  async createShipmentLabel({ orderNumber, recipient }) {
    const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
    const trackingNumber = `JT-PH-${randomDigits}`;
    return {
      trackingNumber,
      labelUrl: `https://jtexpress.ph/waybill/${trackingNumber}.pdf`,
      status: 'preparing'
    };
  }

  async getTrackingStatus(trackingNumber) {
    return {
      trackingNumber,
      status: 'in_transit',
      trackingUrl: `https://www.jtexpress.ph/index/query/gzquery.html?bills=${trackingNumber}`,
      checkpoints: [
        { status: 'Order Picked Up', location: 'Manila Hub', timestamp: new Date().toISOString() }
      ]
    };
  }
}

module.exports = JTExpressAdapter;
