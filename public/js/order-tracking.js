// public/js/order-tracking.js
// Ankop Order Tracking & Timeline Renderer (100% Offline LocalStorage)

function peso(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

function loadTracking() {
  const urlParams = new URLSearchParams(window.location.search);
  const orderId = urlParams.get('id');
  const wrapper = document.getElementById('tracking-wrapper');
  if (!wrapper) return;

  if (!orderId) {
    try {
      const data = AnkopStorage.getMyOrders();
      const orders = data.ok ? data.orders : [];

      if (!orders || orders.length === 0) {
        wrapper.innerHTML = `
          <div class="shp-empty">
            <div style="font-size:3.5rem; margin-bottom:12px;">📦</div>
            <h3>No order history on Ankop</h3>
            <p>Once you place an order with a local Philippine brand, track fulfillment status right here.</p>
            <a href="dashboard.html" class="shp-primary-btn" style="max-width:240px; margin:16px auto 0;">Start Shopping Local ➔</a>
          </div>`;
        return;
      }

      const listHtml = orders.map(o => `
        <div class="shp-order-card" style="text-align:left;">
          <div class="shp-order-header">
            <strong class="shp-order-num">${o.order_number}</strong>
            <span class="shp-order-badge ${o.status || 'pending'}">${(o.status || 'placed').toUpperCase()}</span>
          </div>
          <div style="font-size:0.85rem; color:var(--ink-soft);">Placed on: ${new Date(o.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
          <div style="font-size:1rem; font-family:var(--font-display); color:var(--ink); margin:6px 0;">Total: ${peso(o.total || o.total_amount)}</div>
          <a href="order-tracking.html?id=${o.id}" class="shp-primary-btn" style="padding:10px 18px; font-size:0.85rem; width:auto; display:inline-block; margin-top:8px;">View Detailed Timeline ➔</a>
        </div>
      `).join('');

      wrapper.innerHTML = `
        <h2 style="font-family:var(--font-display); font-size:1.3rem; margin-bottom:18px;">Your Ankop Orders</h2>
        <div style="display:flex; flex-direction:column; gap:16px;">${listHtml}</div>
      `;
    } catch (err) {
      wrapper.innerHTML = `<div class="shp-empty">Could not load order history. Please try again.</div>`;
    }
    return;
  }

  try {
    const data = AnkopStorage.getOrderTracking(orderId);
    const order = data.ok ? data.order : null;

    if (!order) {
      wrapper.innerHTML = `<div class="shp-empty">Order #${orderId} not found.</div>`;
      return;
    }

    const currentStatus = (order.status || 'placed').toLowerCase();
    const steps = [
      { key: 'placed', label: 'Placed' },
      { key: 'confirmed', label: 'Confirmed' },
      { key: 'shipped', label: 'Shipped' },
      { key: 'delivered', label: 'Delivered' }
    ];

    let currentStepIdx = 0;
    if (currentStatus === 'confirmed' || currentStatus === 'packed') currentStepIdx = 1;
    if (currentStatus === 'shipped' || currentStatus === 'out_for_delivery') currentStepIdx = 2;
    if (currentStatus === 'delivered') currentStepIdx = 3;

    const timelineHtml = steps.map((s, idx) => `
      <div style="flex:1; text-align:center; position:relative;">
        <div style="width:32px; height:32px; border-radius:50%; background:${idx <= currentStepIdx ? 'var(--terracotta)' : 'var(--surface-alt)'}; color:${idx <= currentStepIdx ? '#fff' : 'var(--ink-soft)'}; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:13px; margin:0 auto 8px; border:2px solid var(--surface); box-shadow:var(--shadow-sm);">
          ${idx <= currentStepIdx ? '✓' : idx + 1}
        </div>
        <div style="font-size:12px; font-weight:${idx <= currentStepIdx ? '700' : '500'}; color:${idx <= currentStepIdx ? 'var(--ink)' : 'var(--ink-soft)'};">${s.label}</div>
      </div>
    `).join('');

    const items = order.items || [];
    const itemsHtml = items.map(item => `
      <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px dashed var(--border); font-size:0.9rem; text-align:left;">
        <div><strong>${item.title || item.title_snap}</strong> ${item.size ? `(${item.size})` : ''} x${item.qty || item.quantity}</div>
        <div style="font-weight:700; color:var(--ink);">${peso((item.unit_price || item.price || item.price_snap) * (item.qty || item.quantity))}</div>
      </div>
    `).join('');

    wrapper.innerHTML = `
      <div class="shp-checkout-container" style="text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h2 style="font-family:var(--font-display); font-size:1.4rem; margin:0;">Order ${order.order_number}</h2>
          <span class="shp-order-badge ${currentStatus}">${currentStatus.toUpperCase()}</span>
        </div>
        <div style="color:var(--ink-soft); font-size:0.85rem; margin-bottom:24px;">Date Placed: ${new Date(order.created_at).toLocaleString('en-PH')}</div>

        <div style="display:flex; justify-content:space-between; align-items:center; position:relative; margin-bottom:32px; padding:16px 0; background:var(--bg); border-radius:var(--radius-md);">
          ${timelineHtml}
        </div>

        <h3 style="font-family:var(--font-display); font-size:15px; margin:0 0 12px;">Items in this Order</h3>
        <div style="margin-bottom:18px;">${itemsHtml}</div>

        <div class="shp-summary-row total"><span>Total Amount Paid</span><span style="color:var(--terracotta);">${peso(order.total || order.total_amount)}</span></div>
      </div>
    `;
  } catch (err) {
    wrapper.innerHTML = `<div class="shp-empty">Could not load order tracking details.</div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadTracking);
