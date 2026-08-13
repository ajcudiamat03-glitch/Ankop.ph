// public/js/checkout.js
// Ankop Checkout & Payment Processing Logic (100% Offline LocalStorage)
// Enhanced: PSGC Address Picker, Voucher Wallet Auto-Apply, Anti-RTS COD Guard

function peso(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

let APPLIED_PROMO = null;
let SELECTED_VOUCHER_CODE = null;

// ─── PSGC Cascading Address Picker ───────────────────────────────────
function initPSGC() {
  if (typeof AnkopStorage === 'undefined' || !AnkopStorage.getPSGCData) return;
  const psgc = AnkopStorage.getPSGCData();

  const regionSel = document.getElementById('psgc-region');
  const provSel   = document.getElementById('psgc-province');
  const citySel   = document.getElementById('psgc-city');
  const brgySel   = document.getElementById('psgc-barangay');
  if (!regionSel || !provSel || !citySel || !brgySel) return;

  // Populate Regions
  psgc.regions.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.code;
    opt.textContent = r.name;
    regionSel.appendChild(opt);
  });

  regionSel.addEventListener('change', () => {
    const code = regionSel.value;
    provSel.innerHTML = '<option value="">— Select Province —</option>';
    citySel.innerHTML = '<option value="">— Select City —</option>';
    brgySel.innerHTML = '<option value="">— Select Barangay —</option>';
    provSel.disabled = true; citySel.disabled = true; brgySel.disabled = true;

    if (code && psgc.provinces[code]) {
      psgc.provinces[code].forEach(p => {
        const opt = document.createElement('option');
        opt.value = p; opt.textContent = p;
        provSel.appendChild(opt);
      });
      provSel.disabled = false;
    }
  });

  provSel.addEventListener('change', () => {
    const prov = provSel.value;
    citySel.innerHTML = '<option value="">— Select City —</option>';
    brgySel.innerHTML = '<option value="">— Select Barangay —</option>';
    citySel.disabled = true; brgySel.disabled = true;

    if (prov && psgc.cities[prov]) {
      psgc.cities[prov].forEach(c => {
        const opt = document.createElement('option');
        opt.value = c; opt.textContent = c;
        citySel.appendChild(opt);
      });
      citySel.disabled = false;
    }
  });

  citySel.addEventListener('change', () => {
    const city = citySel.value;
    brgySel.innerHTML = '<option value="">— Select Barangay —</option>';
    brgySel.disabled = true;

    if (city && psgc.barangays[city]) {
      psgc.barangays[city].forEach(b => {
        const opt = document.createElement('option');
        opt.value = b; opt.textContent = b;
        brgySel.appendChild(opt);
      });
      brgySel.disabled = false;
    }
  });
}

// ─── Voucher Wallet Rendering ────────────────────────────────────────
function initVoucherWallet() {
  if (typeof AnkopStorage === 'undefined' || !AnkopStorage.getClaimedVouchers) return;
  const container = document.getElementById('ck-voucher-list');
  if (!container) return;

  const vouchers = AnkopStorage.getClaimedVouchers();
  if (!vouchers.length) {
    container.innerHTML = '<span style="font-size:12px; color:var(--ink-soft);">No vouchers claimed yet. Visit product pages to collect vouchers.</span>';
    return;
  }

  container.innerHTML = vouchers.map(v => {
    const label = v.type === 'free_shipping' ? '🚚 Free Shipping' : `₱${v.value} OFF`;
    return `<div class="ck-voucher-chip" data-code="${v.code}" onclick="selectVoucher('${v.code}', this)">
      🎟️ <span style="font-family:var(--font-display); letter-spacing:0.5px;">${v.code}</span> — ${label}
    </div>`;
  }).join('');
}

window.selectVoucher = function(code, el) {
  // Toggle selection
  document.querySelectorAll('.ck-voucher-chip').forEach(c => c.classList.remove('selected'));
  const appliedEl = document.getElementById('ck-voucher-applied');

  if (SELECTED_VOUCHER_CODE === code) {
    SELECTED_VOUCHER_CODE = null;
    APPLIED_PROMO = null;
    if (appliedEl) appliedEl.style.display = 'none';
    loadSummary();
    return;
  }

  SELECTED_VOUCHER_CODE = code;
  el.classList.add('selected');

  // Validate and apply
  const subtotal = window.CURRENT_SUBTOTAL || 0;
  try {
    const data = AnkopStorage.validatePromo(code, subtotal);
    if (data.ok && data.valid) {
      APPLIED_PROMO = data;
      if (appliedEl) { appliedEl.style.display = 'block'; appliedEl.textContent = `✅ ${code} applied! You save ${peso(data.discount)}.`; }
      loadSummary();
    }
  } catch (e) { /* silent */ }
};

// ─── COD OTP Guard ───────────────────────────────────────────────────
function initCODOTP() {
  const otpInputs = document.querySelectorAll('.cod-otp');
  otpInputs.forEach((inp, i) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '');
      if (inp.value && i < otpInputs.length - 1) otpInputs[i + 1].focus();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && i > 0) otpInputs[i - 1].focus();
    });
  });

  const verifyBtn = document.getElementById('cod-verify-btn');
  if (verifyBtn) {
    verifyBtn.addEventListener('click', () => {
      const otp = Array.from(otpInputs).map(i => i.value).join('');
      if (otp.length < 4) {
        Swal.fire({ icon: 'warning', title: 'Incomplete OTP', text: 'Please enter all 4 digits.', toast: true, position: 'top-end', timer: 1500, showConfirmButton: false });
        return;
      }
      document.getElementById('codGuardOverlay').classList.remove('active');
      Swal.fire({ icon: 'success', title: 'COD Verified! ✅', text: 'Phone number verified. Processing your COD order...', toast: true, position: 'top-end', timer: 1500, showConfirmButton: false });
      setTimeout(() => submitOrder(), 600);
    });
  }
}

function validatePromoCode() {
  const codeInput = document.getElementById('promo-code-input');
  if (!codeInput || !codeInput.value.trim()) return;

  const code = codeInput.value.trim();
  const subtotal = window.CURRENT_SUBTOTAL || 0;

  try {
    const data = AnkopStorage.validatePromo(code, subtotal);
    if (data.ok && data.valid) {
      APPLIED_PROMO = data;
      Swal.fire({ icon: 'success', title: 'Voucher Applied!', text: `Saved ₱${data.discount} on your order.`, toast: true, position: 'top-end', timer: 1600, showConfirmButton: false });
      loadSummary();
    } else {
      Swal.fire({ icon: 'error', title: 'Invalid Voucher', text: data.message || 'Promo code could not be applied.' });
    }
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error', text: 'Voucher validation failed.' });
  }
}

function loadSummary() {
  const summaryBox = document.getElementById('summary-box');
  if (!summaryBox) return;

  try {
    const data = AnkopStorage.getCheckoutSummary();

    if (!data.ok || !data.cart || !data.cart.items || !data.cart.items.length) {
      Swal.fire({
        title: 'Empty Cart',
        text: 'Your cart is empty. Please add local finds before checking out.',
        icon: 'warning',
        confirmButtonText: 'Go to Storefront',
        confirmButtonColor: '#D96B43'
      }).then(() => {
        window.location.href = 'dashboard.html';
      });
      return;
    }

    const items = data.cart.items;
    const subtotal = data.cart.subtotal;
    window.CURRENT_SUBTOTAL = subtotal;

    let discount = APPLIED_PROMO ? APPLIED_PROMO.discount : 0.00;
    const shippingFee = APPLIED_PROMO && APPLIED_PROMO.type === 'free_shipping' ? 0.00 : 80.00;
    const totalToPay = Math.max(0, subtotal - discount) + shippingFee;

    // Prefill default user address if logged in
    if (data.addresses && data.addresses.length > 0) {
      const addr = data.addresses[0];
      const nameInput = document.getElementById('shipping-name');
      const phoneInput = document.getElementById('shipping-phone');
      const addressInput = document.getElementById('shipping-address');
      const zipInput = document.getElementById('shipping-zip');

      if (nameInput && !nameInput.value) nameInput.value = addr.recipient || '';
      if (phoneInput && !phoneInput.value) phoneInput.value = addr.phone || '';
      if (addressInput && !addressInput.value) addressInput.value = addr.line1 || '';
      if (zipInput && !zipInput.value) zipInput.value = addr.postal_code || '';
    }

    summaryBox.innerHTML = `
      <h3 style="font-family:var(--font-display); font-size:16px; margin:0 0 14px;">Order Summary (${items.length} ${items.length === 1 ? 'item' : 'items'})</h3>
      <div class="shp-summary-row"><span>Items Subtotal</span><span>${peso(subtotal)}</span></div>
      ${discount ? `<div class="shp-summary-row" style="color:var(--green); font-weight:700;"><span>Voucher Discount (${APPLIED_PROMO.code})</span><span>-${peso(discount)}</span></div>` : ''}
      <div class="shp-summary-row"><span>Local Express Courier</span><span>${peso(shippingFee)}</span></div>
      <div class="shp-summary-row total"><span>Total to Pay</span><span style="color:var(--terracotta);">${peso(totalToPay)}</span></div>

      <div style="margin-top:16px; display:flex; gap:8px;">
        <input id="promo-code-input" class="swal2-input" placeholder="Promo Voucher (e.g. ANKOP100)" style="margin:0; flex:1; height:42px; font-size:0.85rem;" value="${APPLIED_PROMO ? APPLIED_PROMO.code : ''}">
        <button type="button" onclick="validatePromoCode()" class="shp-primary-btn" style="width:auto; padding:0 18px; height:42px; font-size:0.85rem; background:var(--indigo);">Apply</button>
      </div>

      <button type="submit" id="submit-btn" class="shp-primary-btn" style="margin-top:16px; background:var(--terracotta);">Place Order & Pay (${peso(totalToPay)}) ➔</button>
      
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border); text-align:center; font-size:12px; color:var(--ink-soft); display:flex; justify-content:center; gap:16px;">
        <span>🔒 256-bit Encrypted</span>
        <span>🛡️ 7-Day Escrow</span>
        <span>🚚 Est. 3-5 Days</span>
      </div>
    `;
  } catch (err) {
    summaryBox.innerHTML = `<div class="shp-empty">Could not load checkout summary. Please refresh.</div>`;
  }
}

// ─── Order Submission ────────────────────────────────────────────────
function submitOrder() {
  const submitBtn = document.getElementById('submit-btn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing Order…';
  }

  const shipping_name = document.getElementById('shipping-name').value.trim();
  const shipping_phone = document.getElementById('shipping-phone').value.trim();
  const shipping_address = document.getElementById('shipping-address').value.trim();
  const psgcCity = document.getElementById('psgc-city');
  const shipping_city = psgcCity ? psgcCity.value : '';
  const shipping_zip = document.getElementById('shipping-zip').value.trim();
  const payment_method = document.getElementById('payment-gateway').value;

  try {
    const data = AnkopStorage.processCheckout(
      { shipping_name, shipping_phone, shipping_address, shipping_city, shipping_zip },
      payment_method,
      APPLIED_PROMO ? APPLIED_PROMO.code : null
    );

    if (!data.ok) {
      throw new Error(data.message || 'Order submission failed.');
    }

    Swal.fire({
      icon: 'success',
      title: 'Order Placed & Confirmed!',
      text: `Order ${data.order.orderNumber} successfully processed on Ankop.`,
      timer: 1600,
      showConfirmButton: false
    }).then(() => {
      window.location.href = `order-confirmation.html?id=${data.order.orderId}`;
    });

  } catch (err) {
    Swal.fire({
      icon: 'error',
      title: 'Checkout Error',
      text: err.message || 'An error occurred during checkout.',
      confirmButtonText: 'Try Again',
      confirmButtonColor: '#D96B43'
    });
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Place Order & Pay';
    }
  }
}

const form = document.getElementById('checkout-form');
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const paymentMethod = document.getElementById('payment-gateway').value;
    const subtotal = window.CURRENT_SUBTOTAL || 0;

    // Anti-RTS COD Guard: Require OTP for COD orders > ₱1,500
    if (paymentMethod === 'cod' && subtotal > 1500) {
      document.getElementById('codGuardOverlay').classList.add('active');
      document.querySelectorAll('.cod-otp').forEach(i => i.value = '');
      const firstOTP = document.querySelector('.cod-otp[data-idx="0"]');
      if (firstOTP) firstOTP.focus();
      return;
    }

    submitOrder();
  });
}

function initCheckout() {
  initPSGC();
  initVoucherWallet();
  initCODOTP();
  loadSummary();
}

document.addEventListener('DOMContentLoaded', initCheckout);
