/**
 * public/js/seller-dashboard.js
 * Seller Landing Page & Drop Approval Tracker Controller.
 * Now driven by real API calls instead of AnkopStorage localStorage mock.
 */

(function () {
  'use strict';

  let SELLER_DATA = null;
  let CURRENT_FILTER = 'all';

  function peso(amount) {
    return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // ── Auth & Session ────────────────────────────────────────────────────────

  async function checkSellerAuth() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (!data.ok || !data.user) throw new Error('Not authenticated');
      if (data.user.role !== 'seller' && data.user.role !== 'admin') {
        throw new Error('Not a seller');
      }
      renderHeader(data.user);
      return data.user;
    } catch (_) {
      const swalRes = await Swal.fire({
        title: 'Seller Access Required',
        html: 'You must be logged in with a Seller account to access the Seller Studio.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Log in as Seller',
        cancelButtonText: 'Return to Store',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      });
      if (swalRes.isConfirmed) {
        window.location.href = 'login.html?redirect=seller-dashboard.html';
      } else {
        window.location.href = 'dashboard.html';
      }
      return null;
    }
  }

  function renderHeader(user) {
    const avatarEl    = document.getElementById('greeting-name-avatar');
    const nameEl      = document.getElementById('greeting-name');
    const roleBadge   = document.getElementById('role-badge');
    const initialsEl  = document.getElementById('panel-initials');
    const storeNameEl = document.getElementById('panel-store-name');
    const storeAvatar = document.getElementById('sd-store-avatar');
    const storeTitle  = document.getElementById('sd-store-title');
    const storeOwner  = document.getElementById('sd-store-owner');
    const storeSub    = document.getElementById('sd-store-sub');

    const storeName = user.store_name || `${user.name}'s Shop`;
    const ownerName = user.name || 'Seller';
    const char = storeName.charAt(0).toUpperCase();

    if (avatarEl)    avatarEl.textContent = char;
    if (initialsEl)  initialsEl.textContent = char;
    if (storeAvatar) storeAvatar.textContent = char;
    if (nameEl)      nameEl.textContent = ownerName;
    if (roleBadge)   roleBadge.textContent = 'SELLER';
    if (storeNameEl) storeNameEl.textContent = storeName;
    if (storeTitle)  storeTitle.textContent = storeName;
    if (storeOwner)  storeOwner.textContent = `Store Owner: ${ownerName}`;
    if (storeSub)    storeSub.textContent = 'Track your uploaded apparel drops, monitor real-time admin review approvals, and analyze store sales.';
  }

  // ── KYC Onboarding Stepper ────────────────────────────────────────────────

  /**
   * Map onboarding_status → which stepper step is active/done.
   * Steps: 1=Profile, 2=Documents, 3=Payout, 4=Verified
   */
  function renderKycBanner(onboarding) {
    const banner = document.getElementById('kyc-banner');
    const posLink = document.getElementById('nav-pos-link');
    if (!banner || !onboarding) return;

    const status = onboarding.onboarding_status || 'profile_incomplete';

    if (status === 'kyc_verified') {
      // Seller is verified — hide the banner, enable POS link
      banner.classList.remove('visible');
      if (posLink) posLink.style.opacity = '1';
      return;
    }

    // Dim POS link until verified
    if (posLink) {
      posLink.style.opacity = '0.45';
      posLink.style.pointerEvents = 'none';
      posLink.title = 'Complete seller verification to unlock POS';
    }

    banner.classList.add('visible');

    // Step states
    const stepMap = {
      profile_incomplete: { active: 1, done: [] },
      kyc_pending:        { active: 2, done: [1] },
      kyc_rejected:       { active: 2, done: [1] },
      kyc_verified:       { active: 4, done: [1, 2, 3] }
    };
    const { active, done } = stepMap[status] || { active: 1, done: [] };

    for (let i = 1; i <= 4; i++) {
      const el = document.getElementById(`kyc-step-${i}`);
      if (!el) continue;
      el.classList.remove('done', 'active');
      if (done.includes(i)) el.classList.add('done');
      else if (i === active) el.classList.add('active');
    }

    // Subtitle
    const subtitle = document.getElementById('kyc-banner-subtitle');
    const subtitleMap = {
      profile_incomplete: 'Step 1: Fill in your store profile details to get started.',
      kyc_pending: 'Step 2: Upload your business document (DTI/BIR/Gov ID) for admin review.',
      kyc_rejected: '⚠️ Your KYC was rejected. See the reason below and resubmit your document.'
    };
    if (subtitle) subtitle.textContent = subtitleMap[status] || '';

    // Rejection reason
    const rejNote = document.getElementById('kyc-rejection-note');
    if (rejNote) {
      if (status === 'kyc_rejected' && onboarding.kyc_rejection_reason) {
        rejNote.style.display = 'block';
        rejNote.innerHTML = `<strong>Admin Rejection Reason:</strong> "${onboarding.kyc_rejection_reason}"`;
      } else {
        rejNote.style.display = 'none';
      }
    }

    // Action buttons
    const actionRow = document.getElementById('kyc-action-row');
    if (actionRow) {
      let buttonsHtml = '';
      if (status === 'profile_incomplete') {
        buttonsHtml = `
          <button class="kyc-action-btn" onclick="openProfileModal()">✏️ Fill Store Profile</button>`;
      } else if (status === 'kyc_pending') {
        buttonsHtml = `
          <button class="kyc-action-btn" onclick="openDocumentModal()">📄 Upload KYC Document</button>
          <span style="font-size:12px; color:rgba(237,230,214,0.5); align-self:center;">Waiting for admin review…</span>`;
      } else if (status === 'kyc_rejected') {
        buttonsHtml = `
          <button class="kyc-action-btn" onclick="openDocumentModal()">🔁 Resubmit KYC Document</button>`;
      }
      actionRow.innerHTML = buttonsHtml;
    }
  }

  // ── Profile Modal ─────────────────────────────────────────────────────────

  window.openProfileModal = function () {
    Swal.fire({
      title: '✏️ Store Profile Setup',
      html: `
        <div style="text-align:left;">
          <label style="font-size:13px;font-weight:700;display:block;margin-bottom:4px;">Store / Business Name *</label>
          <input id="swal-store-name" class="swal2-input" placeholder="e.g. Highminds PH" style="margin:0 0 10px; width:100%;">
          <label style="font-size:13px;font-weight:700;display:block;margin-bottom:4px;">Business Address *</label>
          <input id="swal-biz-address" class="swal2-input" placeholder="e.g. 45 BGC High Street, Taguig City" style="margin:0 0 10px; width:100%;">
          <label style="font-size:13px;font-weight:700;display:block;margin-bottom:4px;">Store Description *</label>
          <textarea id="swal-biz-desc" class="swal2-textarea" placeholder="Tell buyers what your store sells…" style="margin:0; width:100%; height:80px;"></textarea>
        </div>`,
      confirmButtonText: 'Save Profile',
      confirmButtonColor: '#D96B43',
      showCancelButton: true,
      preConfirm: async () => {
        const store_name = document.getElementById('swal-store-name').value.trim();
        const business_address = document.getElementById('swal-biz-address').value.trim();
        const business_description = document.getElementById('swal-biz-desc').value.trim();
        if (!store_name || !business_address || !business_description) {
          Swal.showValidationMessage('All fields are required.');
          return false;
        }
        const res = await fetch('/api/seller/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ store_name, business_address, business_description })
        });
        const data = await res.json();
        if (!data.ok) { Swal.showValidationMessage(data.message || 'Error saving.'); return false; }
        return data;
      }
    }).then(result => {
      if (result.isConfirmed) {
        Swal.fire({ icon: 'success', title: 'Profile Saved!', text: 'Your store profile has been updated. Now upload your KYC document.', confirmButtonColor: '#D96B43', timer: 2800, timerProgressBar: true });
        setTimeout(() => window.location.reload(), 2000);
      }
    });
  };

  // ── Document Upload Modal ─────────────────────────────────────────────────

  window.openDocumentModal = function () {
    Swal.fire({
      title: '📄 Upload KYC Document',
      html: `
        <div style="text-align:left; font-size:13px;">
          <p style="margin-bottom:12px; color:#666;">Upload your DTI/SEC registration, BIR certificate, or valid government-issued ID.</p>
          <input type="file" id="swal-kyc-file" accept=".jpg,.jpeg,.png,.webp,.pdf" style="width:100%; padding:10px; border:1.5px solid #ddd; border-radius:8px; font-size:13px;">
          <p style="font-size:11px; color:#999; margin-top:6px;">Accepted: JPG, PNG, WEBP, PDF — Max 5MB</p>
        </div>`,
      confirmButtonText: 'Submit Document',
      confirmButtonColor: '#D96B43',
      showCancelButton: true,
      preConfirm: async () => {
        const fileInput = document.getElementById('swal-kyc-file');
        if (!fileInput.files.length) {
          Swal.showValidationMessage('Please select a file to upload.');
          return false;
        }
        const formData = new FormData();
        formData.append('document', fileInput.files[0]);
        const res = await fetch('/api/seller/kyc/document', { method: 'POST', body: formData });
        const data = await res.json();
        if (!data.ok) { Swal.showValidationMessage(data.message || 'Upload failed.'); return false; }
        return data;
      }
    }).then(result => {
      if (result.isConfirmed) {
        Swal.fire({ icon: 'success', title: 'Document Submitted!', text: 'Your KYC document is under review. We\'ll notify you once verified.', confirmButtonColor: '#D96B43', timer: 3000, timerProgressBar: true });
        setTimeout(() => window.location.reload(), 2000);
      }
    });
  };

  // ── Data Loading ──────────────────────────────────────────────────────────

  async function loadSellerData() {
    try {
      const res = await fetch('/api/seller/dashboard');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || 'Failed to load dashboard');

      SELLER_DATA = data;

      // Stats
      const stats = data.stats;
      const revEl     = document.getElementById('sd-stat-revenue');
      const activeEl  = document.getElementById('sd-stat-active');
      const pendingEl = document.getElementById('sd-stat-pending');
      const soldEl    = document.getElementById('sd-stat-sold');

      if (revEl)     revEl.textContent = peso(stats.totalRevenue);
      if (activeEl)  activeEl.textContent = stats.activeListings;
      if (pendingEl) pendingEl.textContent = stats.pendingOrders;
      if (soldEl)    soldEl.textContent = stats.totalUnitsSold;

      // Map API response into the drops format expected by renderDrops
      SELLER_DATA.drops = (data.listings || []).map(p => ({
        ...p,
        status: p.status || 'pending_review', // default pending if not set
        base_price: p.base_price || p.price
      }));

      updateTabCounts();
      renderDrops();

      // KYC banner
      renderKycBanner(data.onboarding);

    } catch (err) {
      console.error('[seller-dashboard] loadSellerData:', err);
      // Graceful fallback — show empty state instead of blank page
      const container = document.getElementById('sd-drops-container');
      if (container) {
        container.innerHTML = `<div class="shp-empty" style="text-align:center;padding:40px;">
          <div style="font-size:2.5rem;">⚠️</div>
          <h3>Could not load dashboard data</h3>
          <p>Please refresh the page or check your connection.</p>
        </div>`;
      }
    }
  }

  function updateTabCounts() {
    if (!SELLER_DATA || !SELLER_DATA.drops) return;
    const allDrops = SELLER_DATA.drops;

    const countAll      = allDrops.length;
    const countApproved = allDrops.filter(d => (d.status || 'approved') === 'approved').length;
    const countPending  = allDrops.filter(d => (d.status || 'approved') === 'pending_review').length;
    const countRejected = allDrops.filter(d => (d.status || 'approved') === 'rejected').length;

    const elAll      = document.getElementById('sd-count-all');
    const elApproved = document.getElementById('sd-count-approved');
    const elPending  = document.getElementById('sd-count-pending');
    const elRejected = document.getElementById('sd-count-rejected');

    if (elAll)      elAll.textContent = countAll;
    if (elApproved) elApproved.textContent = countApproved;
    if (elPending)  elPending.textContent = countPending;
    if (elRejected) elRejected.textContent = countRejected;
  }

  function renderDrops() {
    const container = document.getElementById('sd-drops-container');
    const countLabel = document.getElementById('sd-count-label');
    if (!container) return;

    const allDrops = SELLER_DATA.drops || [];
    let filtered = allDrops;

    if (CURRENT_FILTER !== 'all') {
      filtered = allDrops.filter(d => (d.status || 'approved') === CURRENT_FILTER);
    }

    if (countLabel) countLabel.textContent = `${filtered.length} Clothing Drop(s) Shown`;

    if (!filtered.length) {
      container.innerHTML = `
        <div class="shp-empty" style="text-align:center; padding:48px 20px; background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md);">
          <div style="font-size:3.5rem; margin-bottom:12px; animation: float 2s infinite ease-in-out;">📦👕</div>
          <h3 style="font-family:var(--font-display); font-size:20px; margin-bottom:6px;">No clothing drops found under this filter.</h3>
          <p style="font-size:13.5px; color:var(--ink-soft); max-width:440px; margin:0 auto 18px; line-height:1.5;">
            Click the button below to upload a new apparel drop to your store catalog. All submitted drops will enter the Admin Review Queue.
          </p>
          <a href="add-product.html" class="sd-btn-add" style="max-width:240px; margin:0 auto; justify-content:center;">+ Add New Product Drop ➔</a>
        </div>`;
      return;
    }

    container.innerHTML = filtered.map(d => {
      const status = d.status || 'approved';
      const thumb = d.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300';
      const price = peso(d.base_price || d.price);

      let statusBadgeHtml = '';
      if (status === 'approved') {
        statusBadgeHtml = `<span class="sd-status-pill approved">🟢 LIVE / APPROVED</span>`;
      } else if (status === 'pending_review') {
        statusBadgeHtml = `<span class="sd-status-pill pending_review">🟡 PENDING ADMIN REVIEW</span>`;
      } else if (status === 'rejected') {
        statusBadgeHtml = `<span class="sd-status-pill rejected">🔴 REJECTED</span>`;
      }

      const storeName = SELLER_DATA.user ? SELLER_DATA.user.store_name : '';

      return `
        <div class="sd-drop-card">
          <div style="display:flex; align-items:center; gap:16px; min-width:260px; flex:1;">
            <img src="${thumb}" alt="${d.title}" class="sd-drop-img">
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                <strong style="font-size:15.5px; color:var(--ink);">${d.title}</strong>
                ${statusBadgeHtml}
              </div>
              <div style="font-size:13px; color:var(--ink-soft);">
                Store: <strong>${storeName || 'My Store'}</strong> &bull; Price: <strong style="color:var(--terracotta);">${price}</strong>
              </div>
              <div style="font-size:12px; color:var(--ink-faint); margin-top:2px;">
                Submitted: ${formatDate(d.created_at)}
              </div>
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:10px;">
            ${status === 'approved' ? `
              <a href="product-detail.html?id=${d.id}" class="shp-secondary-btn" style="padding:8px 14px; font-size:12.5px; text-decoration:none;">View Live Drop ↗</a>
            ` : ''}
            <a href="add-product.html" class="shp-primary-btn" style="padding:8px 14px; font-size:12.5px; text-decoration:none;">+ Add Another Drop</a>
          </div>

          ${status === 'rejected' ? `
            <div class="sd-rejection-box">
              <div style="font-weight:700; font-size:13px; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                <span>🛑</span> Rejection Reason from Administrator:
              </div>
              <div style="font-size:13px; line-height:1.45;">
                "${d.rejection_reason || 'Product listing does not meet platform standards. Please resubmit with updated details.'}"
              </div>
            </div>
          ` : ''}
        </div>`;
    }).join('');
  }

  function setupTabs() {
    const filterBar = document.getElementById('sd-filter-bar');
    if (!filterBar) return;

    filterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.sd-tab-btn');
      if (!btn) return;

      document.querySelectorAll('.sd-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      CURRENT_FILTER = btn.dataset.status;
      renderDrops();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await checkSellerAuth();
    if (user) {
      await loadSellerData();
      setupTabs();

      // Check if redirected from product submission workflow
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('submitted') === 'true') {
        window.history.replaceState({}, document.title, window.location.pathname);

        const pendingBtn = document.querySelector('.sd-tab-btn[data-status="pending_review"]');
        if (pendingBtn) {
          document.querySelectorAll('.sd-tab-btn').forEach(b => b.classList.remove('active'));
          pendingBtn.classList.add('active');
          CURRENT_FILTER = 'pending_review';
          renderDrops();
        }

        Swal.fire({
          icon: 'success',
          title: 'Product Drop Submitted! 🎉',
          text: 'Your new apparel drop is now queued under "🟡 Pending Admin Review". Once approved by an administrator, it will go live on the public buyer marketplace.',
          confirmButtonColor: '#D96B43',
          confirmButtonText: 'Got It! 👍',
          timer: 5000,
          timerProgressBar: true
        });
      }
    }
  });

})();

// Global AWB Waybill Modal Opener (preserved — uses cosmetic local data)
function openAWBModal(orderId) {
  if (typeof AnkopStorage !== 'undefined' && AnkopStorage.generateWaybill) {
    const awb = AnkopStorage.generateWaybill(orderId);
    document.getElementById('awb-number').textContent = awb.awbNumber;
    document.getElementById('awb-from-name').textContent = awb.seller.storeName;
    document.getElementById('awb-from-addr').textContent = awb.seller.address;
    document.getElementById('awb-from-phone').textContent = awb.seller.phone;
    document.getElementById('awb-to-name').textContent = awb.buyer.name;
    document.getElementById('awb-to-addr').textContent = awb.buyer.address;
    document.getElementById('awb-to-phone').textContent = awb.buyer.phone;
    document.getElementById('awb-payment').textContent = awb.paymentMethod;
    document.getElementById('awb-weight').textContent = awb.parcel.weightKg;
    document.getElementById('awb-cod').textContent = awb.parcel.codAmount;
    document.getElementById('awbOverlay').classList.add('active');
  }
}

// Auto-close profile panel dropdown when clicking outside
document.addEventListener('click', (e) => {
  const panel = document.getElementById('profilePanel');
  const avatarBtn = e.target.closest('.shp-avatar-btn');
  if (panel && panel.style.display === 'block' && !panel.contains(e.target) && !avatarBtn) {
    panel.style.display = 'none';
  }
});
