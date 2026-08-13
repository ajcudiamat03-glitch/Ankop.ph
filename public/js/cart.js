// public/js/cart.js
// Ankop Shopping Cart Logic with SweetAlert2 Alerts (100% Offline LocalStorage)

function peso(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

function imageFor(item) {
  return item.image_url || `https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400`;
}

function showSweetToast(icon, title, text = '') {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      icon: icon,
      title: title,
      text: text,
      toast: true,
      position: 'top-end',
      timer: 1600,
      showConfirmButton: false
    });
  }
}

function loadCart() {
  const wrapper = document.getElementById('cart-wrapper');
  if (!wrapper) return;

  try {
    const data = AnkopStorage.getCart();
    const cart = data.ok ? data.cart : null;
    const items = cart ? cart.items : [];
    const subtotal = cart ? cart.subtotal : 0;

    if (!items || items.length === 0) {
      wrapper.innerHTML = `
        <div class="shp-empty">
          <div style="font-size:3.5rem; margin-bottom:12px;">🛍️</div>
          <h3>Your Ankop cart is empty</h3>
          <p>Explore unique streetwear, hoodies, denim, linen shirts, and dresses from local clothing brands.</p>
          <a href="dashboard.html" class="shp-primary-btn" style="max-width:240px; margin:16px auto 0;">Start Shopping Local</a>
        </div>`;
      return;
    }

    const itemsHtml = items.map(item => `
      <div class="shp-cart-item ${item.is_available === false ? 'out-of-stock-item' : ''}">
        <img src="${imageFor(item)}" class="shp-cart-img" alt="${item.title}">
        <div class="shp-cart-details">
          <div class="shp-cart-title">${item.title}</div>
          <div class="shp-cart-brand">${item.brand_name || 'Local Brand'} ${item.size ? `• ${item.size}` : ''}</div>
          <div class="shp-cart-price">${peso(item.price)}</div>
          ${item.is_available === false ? `<span style="color:var(--red); font-size:0.75rem; font-weight:700;">Sold Out in this quantity</span>` : ''}
        </div>
        <div class="shp-qty-stepper">
          <button class="shp-qty-btn" onclick="updateQty(${item.variant_id}, ${item.quantity - 1})" title="Decrease quantity">-</button>
          <span class="shp-qty-val">${item.quantity}</span>
          <button class="shp-qty-btn" onclick="updateQty(${item.variant_id}, ${item.quantity + 1})" title="Increase quantity">+</button>
        </div>
        <button class="shp-remove-btn" onclick="removeItem(${item.variant_id})" title="Remove item">✕</button>
      </div>
    `).join('');

    wrapper.innerHTML = `
      <div class="shp-cart-container">${itemsHtml}</div>
      <div class="shp-summary-box">
        <h3 style="font-family:var(--font-display); font-size:16px; margin:0 0 16px;">Order Summary</h3>
        <div class="shp-summary-row"><span>Items Subtotal</span><span>${peso(subtotal)}</span></div>
        <div class="shp-summary-row"><span>Estimated Shipping</span><span>Calculated at checkout</span></div>
        <div class="shp-summary-row total"><span>Total Amount</span><span style="color:var(--terracotta);">${peso(subtotal)}</span></div>
        <a href="checkout.html" class="shp-primary-btn" style="margin-top:16px;">Proceed to Secure Checkout ➔</a>
        <div style="display:flex; justify-content:center; gap:16px; margin-top:14px; font-size:12px; color:var(--ink-soft);">
          <span>🔒 256-bit SSL Secure</span>
          <span>🚚 Easy Local Returns</span>
        </div>
      </div>
    `;
  } catch (err) {
    wrapper.innerHTML = `<div class="shp-empty">Could not load cart. Please refresh the page.</div>`;
  }
}

function updateQty(variantId, newQty) {
  if (newQty <= 0) return removeItem(variantId);

  try {
    const data = AnkopStorage.updateCartQty(variantId, newQty);
    if (!data.ok) {
      if (typeof Swal !== 'undefined') {
        Swal.fire({ icon: 'error', title: 'Oops', text: data.message || 'Could not update quantity.', confirmButtonColor: '#D96B43' });
      }
      return;
    }
    showSweetToast('info', 'Quantity Updated');
    loadCart();
  } catch (err) {
    if (typeof Swal !== 'undefined') {
      Swal.fire({ icon: 'error', title: 'Error', text: 'Could not update cart.', confirmButtonColor: '#D96B43' });
    }
  }
}

async function removeItem(variantId) {
  if (typeof Swal !== 'undefined') {
    const result = await Swal.fire({
      title: 'Remove Item?',
      text: 'Do you want to remove this item from your shopping cart?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#D96B43',
      cancelButtonColor: '#1C1912',
      confirmButtonText: 'Yes, Remove It'
    });
    if (!result.isConfirmed) return;
  }

  try {
    const data = AnkopStorage.removeFromCart(variantId);
    if (data.ok) {
      showSweetToast('success', 'Item Removed', 'Cart updated successfully.');
      loadCart();
    }
  } catch (err) {
    if (typeof Swal !== 'undefined') {
      Swal.fire({ icon: 'error', title: 'Error', text: 'Could not remove item.', confirmButtonColor: '#D96B43' });
    }
  }
}

document.addEventListener('DOMContentLoaded', loadCart);
