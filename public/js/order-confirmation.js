// public/js/order-confirmation.js
// Ankop Order Confirmation Logic (100% Offline LocalStorage)

function peso(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

function loadConfirmation() {
  const urlParams = new URLSearchParams(window.location.search);
  const orderId = urlParams.get('id');

  const wrapper = document.getElementById('confirmation-wrapper');
  if (!wrapper) return;

  if (!orderId) {
    wrapper.innerHTML = `
      <div class="shp-empty">
        <h2>Order Not Found</h2>
        <a href="dashboard.html" class="shp-primary-btn" style="max-width:200px; margin:16px auto 0;">Back to Shop</a>
      </div>`;
    return;
  }

  try {
    const data = AnkopStorage.getOrderById(orderId);

    if (!data.ok || !data.order) {
      wrapper.innerHTML = `<div class="shp-empty">Order details could not be found.</div>`;
      return;
    }

    const { order } = data;

    const itemsList = order.items.map(item => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid #eee; text-align:left;">
        <div>
          <div style="font-weight:600; font-size:0.9rem;">${item.title_snap || item.title}</div>
          <div style="font-size:0.75rem; color:#777;">Qty: ${item.quantity || item.qty} x ${peso(item.price_snap || item.unit_price)}</div>
        </div>
        <div style="font-weight:700; color:#EE4D2D;">${peso(item.subtotal)}</div>
      </div>
    `).join('');

    wrapper.innerHTML = `
      <div style="font-size:3.5rem; color:#4CAF50; margin-bottom:8px;">✅</div>
      <h1 style="font-family:'Archivo Black', sans-serif; font-size:1.6rem; margin-bottom:4px;">Mabuhay! Order Confirmed</h1>
      <p style="color:#666; font-size:0.9rem; margin-top:0;">Thank you for supporting local PH sellers!</p>

      <div style="background:#F9F9F9; border:1px solid #EEE; border-radius:8px; padding:16px; margin:20px 0; text-align:left;">
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <span style="color:#666;">Order Number:</span>
          <strong style="color:#111;">${order.order_number}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <span style="color:#666;">Status:</span>
          <span style="background:#E8F5E9; color:#2E7D32; font-weight:700; padding:2px 8px; border-radius:100px; font-size:0.8rem; text-transform:uppercase;">${order.status}</span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <span style="color:#666;">Transaction ID:</span>
          <span>${order.payment ? order.payment.transaction_id : 'N/A'}</span>
        </div>
        <div style="display:flex; justify-content:space-between;">
          <span style="color:#666;">Shipping Address:</span>
          <span style="text-align:right;">${order.shipping_name}<br>${order.shipping_address}, ${order.shipping_city}</span>
        </div>
      </div>

      <h3 style="text-align:left; margin-bottom:10px;">Purchased Items</h3>
      <div style="margin-bottom:20px;">${itemsList}</div>

      <div class="shp-summary-box">
        <div class="shp-summary-row"><span>Subtotal</span><span>${peso(order.subtotal)}</span></div>
        <div class="shp-summary-row"><span>Tax (12% VAT)</span><span>${peso(order.tax_amount || (order.subtotal * 0.12))}</span></div>
        <div class="shp-summary-row"><span>Shipping Fee</span><span>${peso(order.shipping_fee || 80)}</span></div>
        <div class="shp-summary-row total"><span>Total Paid</span><span>${peso(order.total_amount || order.total)}</span></div>
      </div>

      <div style="margin-top:24px; display:flex; gap:10px;">
        <a href="order-tracking.html?id=${order.id}" class="shp-primary-btn" style="flex:1;">Track Order Status 📦</a>
        <a href="dashboard.html" class="shp-secondary-btn" style="flex:1;">Continue Shopping</a>
      </div>
    `;
  } catch (err) {
    wrapper.innerHTML = `<div class="shp-empty">Error loading confirmation.</div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadConfirmation);
