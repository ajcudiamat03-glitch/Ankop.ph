/**
 * public/js/admin.js
 * Ankop Admin Console Controller (100% Offline LocalStorage Engine)
 */

(function () {
  'use strict';

  let ADMIN_DATA = null;

  function peso(amount) {
    return '₱' + Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // 1. Guard & Check Auth
  async function checkAdminAuth() {
    const sessionRes = AnkopStorage.getCurrentSession();
    const user = sessionRes && sessionRes.user ? sessionRes.user : null;

    if (!user || user.role !== 'admin') {
      const result = await Swal.fire({
        title: 'Admin Access Required',
        html: `
          <p style="margin-bottom:12px;">You need to sign in with an Admin account to access the Ankop Admin Console.</p>
          <div style="background:var(--surface-alt); padding:12px; border-radius:8px; text-align:left; font-size:13px; border:1px solid var(--border);">
            <strong>Demo Admin Credentials:</strong><br>
            Email: <code>admin@ankop.ph</code><br>
            Password: <code>password123</code>
          </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sign in as Admin',
        cancelButtonText: 'Back to Shop',
        confirmButtonColor: '#D96B43',
        cancelButtonColor: '#1C1912'
      });

      if (result.isConfirmed) {
        // Auto-login as admin for smooth demo experience
        const loginRes = await AnkopStorage.login('admin@ankop.ph', 'password123');
        if (loginRes.ok) {
          window.location.reload();
          return true;
        } else {
          window.location.href = 'login.html';
        }
      } else {
        window.location.href = 'dashboard.html';
      }
      return false;
    }

    // Update avatar badge
    const nameEl = document.getElementById('greeting-name-avatar');
    if (nameEl) nameEl.textContent = user.name ? user.name.charAt(0).toUpperCase() : 'A';
    return true;
  }

  // 2. Load & Refresh All Admin Data
  function loadData() {
    ADMIN_DATA = AnkopStorage.getAdminDashboardData();
    if (!ADMIN_DATA.ok) return;

    renderOverview();
    renderPendingProducts();
    renderPendingSellers();
    renderOrders();
    renderFlaggedProducts();
    renderUsers();
    renderCategories();
    renderPromos();
    renderPayouts();
    renderDisputes();
    renderAuditLogs();
  }

  // 3. Tab Switching
  window.switchTab = function (tabId) {
    document.querySelectorAll('.shp-admin-panel').forEach(panel => {
      panel.style.display = panel.id === `panel-${tabId}` ? 'block' : 'none';
    });

    document.querySelectorAll('.shp-admin-nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.tab === tabId);
    });

    document.querySelectorAll('.shp-tabbar .shp-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabId);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Renderers ---

  // Panel 1: Overview
  function renderOverview() {
    const stats = ADMIN_DATA.stats;
    document.getElementById('stat-revenue').textContent = peso(stats.platformRevenue);
    document.getElementById('stat-users').textContent = stats.totalUsers;
    document.getElementById('stat-sellers').textContent = stats.totalSellers;
    document.getElementById('stat-orders').textContent = stats.totalOrders;
    document.getElementById('stat-pending').textContent = stats.pendingApprovals;
    document.getElementById('stat-listings').textContent = stats.activeListings;

    // Badges update
    const pendingBadge = document.getElementById('badge-pending-count');
    if (pendingBadge) pendingBadge.textContent = stats.pendingApprovals;

    const productBadge = document.getElementById('badge-pending-products-count');
    if (productBadge) productBadge.textContent = stats.pendingProductsCount || 0;

    // Low stock widget
    const lowStockContainer = document.getElementById('low-stock-list');
    if (lowStockContainer) {
      const lowStockItems = ADMIN_DATA.products.filter(p => p.stock_qty <= 10);
      if (!lowStockItems.length) {
        lowStockContainer.innerHTML = `<div class="shp-empty-sm">All products have healthy stock levels.</div>`;
      } else {
        lowStockContainer.innerHTML = lowStockItems.map(p => `
          <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 0; border-bottom:1px dashed var(--border);">
            <div>
              <div style="font-weight:700; font-size:13.5px;">${p.title}</div>
              <div style="font-size:12px; color:var(--ink-soft);">${p.brand_name || 'Seller Store'}</div>
            </div>
            <span style="background:rgba(180,80,59,0.12); color:var(--red); font-size:12px; font-weight:800; padding:4px 10px; border-radius:12px;">
              ${p.stock_qty} left
            </span>
          </div>
        `).join('');
      }
    }
  }

  // Panel 2: Pending Sellers
  async function renderPendingSellers() {
    const container = document.getElementById('pending-sellers-list');
    if (!container) return;

    try {
      const res = await fetch('/api/admin/sellers/kyc/pending');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);

      const items = data.sellers || [];
      if (!items.length) {
        container.innerHTML = `
          <div class="shp-empty">
            <div style="font-size:2.5rem; margin-bottom:8px;">✅</div>
            <h3>No Pending Approvals</h3>
            <p>All seller applications have been verified and processed.</p>
          </div>`;
        return;
      }

      container.innerHTML = items.map(s => `
        <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:18px 20px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:14px; margin-bottom:12px;">
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:16px;">${s.store_name}</strong>
              <span style="background:rgba(201,138,46,0.15); color:var(--amber); font-size:11px; font-weight:700; padding:3px 8px; border-radius:10px; text-transform:uppercase;">${s.onboarding_status}</span>
            </div>
            <div style="font-size:13px; color:var(--ink-soft); margin-top:4px;">
              Owner: <strong>${s.owner_name}</strong> • Email: ${s.email} • Phone: ${s.phone}
            </div>
            <div style="font-size:13px; color:var(--ink-soft); margin-top:2px;">
              Address: ${s.business_address || 'N/A'}
            </div>
            <div style="font-size:12px; color:var(--ink-faint); margin-top:2px;">Registered ${formatDate(s.created_at)}</div>
            ${s.kyc_doc_url ? `
            <div style="font-size:13px; margin-top:6px;">
              📄 <a href="${s.kyc_doc_url}" target="_blank" style="color:var(--terracotta); font-weight:700; text-decoration:underline;">View KYC Document</a>
            </div>
            ` : ''}
          </div>
          <div style="display:flex; gap:10px;">
            <button onclick="approveSeller(${s.seller_profile_id})" class="shp-primary-btn" style="padding:8px 16px; font-size:13px;">✓ Approve Store</button>
            <button onclick="rejectSeller(${s.seller_profile_id})" class="shp-secondary-btn" style="padding:8px 16px; font-size:13px; color:var(--red); border-color:var(--red);">✕ Reject</button>
          </div>
        </div>
      `).join('');
    } catch (err) {
      console.error('[renderPendingSellers]', err);
      container.innerHTML = `<div class="shp-empty" style="color:var(--red);">Failed to load pending KYC reviews: ${err.message}</div>`;
    }
  }

  // Panel: Pending Product Listings (Seller Submissions Awaiting Admin Review)
  function renderPendingProducts() {
    const container = document.getElementById('pending-products-list');
    if (!container) return;

    const items = (ADMIN_DATA.pendingProducts || []).filter(p => p.status === 'pending_review');

    const badge = document.getElementById('badge-pending-products-count');
    if (badge) badge.textContent = items.length;

    if (!items.length) {
      container.innerHTML = `
        <div class="shp-empty">
          <div style="font-size:2.5rem; margin-bottom:8px;">✅</div>
          <h3>No Pending Product Reviews</h3>
          <p>All seller-submitted products have been reviewed.</p>
        </div>`;
      return;
    }

    container.innerHTML = items.map(p => {
      const thumb = p.image_url || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300';
      const price = '₱' + Number(p.base_price || p.price || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 });
      return `
        <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md);
                    padding:18px 20px; margin-bottom:14px; display:flex; align-items:flex-start;
                    gap:16px; flex-wrap:wrap;">
          <img src="${p.image_url || thumb}" alt=""
               style="width:70px; height:70px; object-fit:cover; border-radius:10px; flex-shrink:0;
                      border:1px solid var(--border);">
          <div style="flex:1; min-width:220px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:15px;">${p.title}</strong>
              <span style="background:rgba(201,138,46,0.15); color:var(--amber); font-size:11px;
                           font-weight:700; padding:3px 8px; border-radius:10px;">PENDING REVIEW</span>
            </div>
            <div style="font-size:13px; color:var(--ink-soft); margin-top:4px;">
              Brand: <strong>${p.brand_name}</strong> &bull; Price: <strong style="color:var(--terracotta);">${price}</strong>
              &bull; Stock: ${p.stock_qty} pcs
            </div>
            <div style="font-size:12px; color:var(--ink-faint); margin-top:2px;">
              Seller: ${p.seller_email || 'N/A'} &bull; Submitted: ${formatDate(p.submitted_at)}
            </div>
            ${p.description ? `<div style="font-size:12.5px; color:var(--ink-soft); margin-top:6px;
                              background:var(--surface-alt); padding:8px 12px; border-radius:8px;
                              border-left:3px solid var(--border);
                              max-height:56px; overflow:hidden; text-overflow:ellipsis;">${p.description}</div>` : ''}
          </div>
          <div style="display:flex; flex-direction:column; gap:8px; flex-shrink:0;">
            <button onclick="approveProduct(${p.id})" class="shp-primary-btn"
                    style="padding:9px 18px; font-size:13px;">✓ Approve & Publish</button>
            <button onclick="rejectProduct(${p.id})" class="shp-secondary-btn"
                    style="padding:9px 18px; font-size:13px; color:var(--red); border-color:var(--red);">✕ Reject</button>
          </div>
        </div>`;
    }).join('');
  }

  // Panel 3: Orders
  function renderOrders() {
    const container = document.getElementById('admin-orders-list');
    if (!container) return;

    const orders = ADMIN_DATA.orders;
    if (!orders.length) {
      container.innerHTML = `<div class="shp-empty">No orders found.</div>`;
      return;
    }

    container.innerHTML = orders.map(o => `
      <div class="shp-order-card" style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; width:100%; padding-bottom:10px; border-bottom:1px dashed var(--border);">
          <div>
            <strong>${o.order_number || o.id}</strong>
            <span style="font-size:12px; color:var(--ink-soft); margin-left:8px;">Customer: ${o.user_email || o.shipping_name || 'Buyer'}</span>
          </div>
          <span class="shp-order-status-badge status-${o.status || 'placed'}">${(o.status || 'placed').toUpperCase()}</span>
        </div>
        <div style="padding-top:10px; display:flex; justify-content:space-between; align-items:center; width:100%;">
          <div style="font-size:13px; color:var(--ink-soft);">
            ${o.items ? o.items.length : 1} item(s) • Total: <strong style="color:var(--ink); font-size:15px;">${peso(o.total)}</strong>
          </div>
          <div style="font-size:12px; color:var(--ink-faint);">
            ${formatDate(o.created_at)}
          </div>
        </div>
      </div>
    `).join('');
  }

  // Panel 4: Flagged Products
  function renderFlaggedProducts() {
    const container = document.getElementById('flagged-products-list');
    if (!container) return;

    const items = ADMIN_DATA.flaggedProducts;
    if (!items.length) {
      container.innerHTML = `<div class="shp-empty">No flagged products or content reports.</div>`;
      return;
    }

    container.innerHTML = items.map(f => `
      <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px 20px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <strong style="font-size:15px; color:var(--red);">⚠️ ${f.title}</strong>
          <div style="font-size:13px; color:var(--ink-soft); margin-top:4px;">Brand: <strong>${f.brand_name}</strong> • Reason: "${f.reason}"</div>
          <div style="font-size:12px; color:var(--ink-faint); margin-top:2px;">Reported by ${f.reporter} on ${formatDate(f.reported_at)}</div>
        </div>
        ${f.status === 'under_review' ? `
          <div style="display:flex; gap:8px;">
            <button onclick="takeDownProduct(${f.product_id})" class="shp-primary-btn" style="background:var(--red); border-color:var(--red); padding:8px 14px; font-size:12.5px;">Take Down Product</button>
            <button onclick="dismissProductFlag(${f.id})" class="shp-secondary-btn" style="padding:8px 14px; font-size:12.5px;">Dismiss Report</button>
          </div>
        ` : `
          <span style="font-weight:700; font-size:13px; color:var(--ink-faint);">${f.status.toUpperCase()}</span>
        `}
      </div>
    `).join('');
  }

  // Panel 5: User Management
  function renderUsers() {
    const container = document.getElementById('users-table-body');
    if (!container) return;

    const users = ADMIN_DATA.users;
    container.innerHTML = users.map(u => `
      <tr>
        <td><strong>${u.name}</strong></td>
        <td>${u.email}</td>
        <td>
          <span style="background:${u.role === 'admin' ? 'var(--terracotta)' : u.role === 'seller' ? 'var(--indigo)' : 'var(--surface-alt)'}; color:${u.role === 'buyer' ? 'var(--ink)' : '#fff'}; font-size:11px; font-weight:800; padding:3px 8px; border-radius:10px; text-transform:uppercase;">
            ${u.role}
          </span>
        </td>
        <td>${u.store_name || '—'}</td>
        <td>
          <span style="font-weight:700; color:${u.status === 'suspended' ? 'var(--red)' : 'var(--green)'};">
            ${u.status === 'suspended' ? 'Suspended' : 'Active'}
          </span>
        </td>
        <td>
          ${u.role !== 'admin' ? `
            <button onclick="toggleUserStatus(${u.id})" class="shp-secondary-btn" style="padding:4px 10px; font-size:12px;">
              ${u.status === 'suspended' ? 'Activate' : 'Suspend'}
            </button>
          ` : '—'}
        </td>
      </tr>
    `).join('');
  }

  // Panel 6: Categories
  function renderCategories() {
    const container = document.getElementById('categories-list');
    if (!container) return;

    const categories = ADMIN_DATA.categories;
    const products = ADMIN_DATA.products;

    container.innerHTML = categories.map(c => {
      const count = products.filter(p => p.category_id === c.id || p.category_slug === c.slug).length;
      return `
        <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; display:flex; align-items:center; justify-content:space-between;">
          <div style="display:flex; align-items:center; gap:12px;">
            <span style="font-size:24px;">${c.icon_emoji || '👕'}</span>
            <div>
              <strong>${c.name}</strong>
              <div style="font-size:12px; color:var(--ink-soft);">${count} product(s) active</div>
            </div>
          </div>
          <span style="font-size:12px; font-weight:700; color:var(--terracotta); background:rgba(217,107,67,0.1); padding:4px 10px; border-radius:12px;">${c.slug}</span>
        </div>
      `;
    }).join('');
  }

  // Panel 7: Promos
  function renderPromos() {
    const container = document.getElementById('promos-list');
    if (!container) return;

    const promos = ADMIN_DATA.promos;
    container.innerHTML = promos.map(p => `
      <div style="background:var(--surface); border:1px dashed var(--terracotta); border-radius:var(--radius-md); padding:16px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong style="font-family:var(--font-display); font-size:18px; color:var(--terracotta);">${p.code}</strong>
          <div style="font-size:13px; color:var(--ink-soft); margin-top:2px;">${p.description}</div>
          <div style="font-size:11.5px; color:var(--ink-faint); margin-top:4px;">Min. spend: ${peso(p.min_spend)}</div>
        </div>
        <span style="background:var(--surface-alt); font-size:12px; font-weight:700; padding:6px 12px; border-radius:8px;">
          ${p.type === 'free_shipping' ? 'Free Shipping' : `₱${p.value} OFF`}
        </span>
      </div>
    `).join('');
  }

  // Panel 8: Payouts
  function renderPayouts() {
    const container = document.getElementById('payouts-list');
    if (!container) return;

    const payouts = ADMIN_DATA.payouts;
    if (!payouts.length) {
      container.innerHTML = `<div class="shp-empty">No payouts requested.</div>`;
      return;
    }

    container.innerHTML = payouts.map(p => `
      <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px 20px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <strong style="font-size:16px;">${p.store_name}</strong>
          <div style="font-size:13px; color:var(--ink-soft); margin-top:2px;">Payout Amount: <strong style="color:var(--green); font-size:16px;">${peso(p.amount)}</strong> (${p.order_count} orders)</div>
          <div style="font-size:12px; color:var(--ink-faint); margin-top:2px;">Requested on ${formatDate(p.requested_at)}</div>
        </div>
        ${p.status === 'pending' ? `
          <button onclick="releasePayout('${p.id}')" class="shp-primary-btn" style="padding:8px 16px; font-size:13px;">💸 Release Payment</button>
        ` : `
          <span style="font-weight:800; color:var(--green); font-size:13px;">✓ RELEASED ON ${formatDate(p.released_at)}</span>
        `}
      </div>
    `).join('');
  }

  // Panel 9: Disputes
  function renderDisputes() {
    const container = document.getElementById('disputes-list');
    if (!container) return;

    const disputes = ADMIN_DATA.disputes;
    if (!disputes.length) {
      container.innerHTML = `<div class="shp-empty">No active disputes.</div>`;
      return;
    }

    container.innerHTML = disputes.map(d => `
      <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px 20px; margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <strong>Dispute #${d.id} — Order ${d.order_number}</strong>
          <span style="background:${d.status === 'resolved' ? 'rgba(79,122,82,0.15)' : 'rgba(201,138,46,0.15)'}; color:${d.status === 'resolved' ? 'var(--green)' : 'var(--amber)'}; font-size:11px; font-weight:800; padding:3px 8px; border-radius:10px; text-transform:uppercase;">${d.status}</span>
        </div>
        <div style="font-size:13.5px; color:var(--ink); font-weight:600;">Issue: ${d.issue}</div>
        <div style="font-size:12.5px; color:var(--ink-soft); margin-top:4px;">Buyer: ${d.buyer_name} vs Seller: ${d.seller_name}</div>
        ${d.status !== 'resolved' ? `
          <div style="margin-top:12px;">
            <button onclick="resolveDispute('${d.id}')" class="shp-secondary-btn" style="padding:6px 12px; font-size:12.5px;">Resolve & Issue Refund</button>
          </div>
        ` : `
          <div style="font-size:12px; color:var(--green); font-weight:700; margin-top:6px;">Resolution: ${d.resolution || 'Resolved by Admin'}</div>
        `}
      </div>
    `).join('');
  }

  // Panel 10: Audit Logs
  function renderAuditLogs() {
    const container = document.getElementById('audit-logs-list');
    if (!container) return;

    const logs = ADMIN_DATA.auditLogs;
    container.innerHTML = logs.map(l => `
      <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--border); font-size:13px;">
        <div>
          <strong>${l.action}</strong>
          <span style="color:var(--ink-soft);"> — ${l.target}</span>
        </div>
        <div style="text-align:right; font-size:12px; color:var(--ink-faint);">
          <div>by ${l.admin}</div>
          <div>${formatDate(l.timestamp)}</div>
        </div>
      </div>
    `).join('');
  }

  // --- Interactive Admin Action Callbacks ---
  window.approveSeller = async function (id) {
    const confirm = await Swal.fire({
      title: 'Approve Seller?',
      text: 'This will verify the seller and allow them to list products and use the POS.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: '✓ Yes, Approve',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#D96B43',
      cancelButtonColor: '#1C1912'
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch('/api/admin/sellers/kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sellerProfileId: id, status: 'verified' })
      });
      const data = await res.json();
      if (data.ok) {
        Swal.fire({ icon: 'success', title: 'Seller Approved', text: 'The seller profile is now verified.', toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
        loadData();
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not approve seller.' });
      }
    } catch (err) {
      console.error(err);
      Swal.fire({ icon: 'error', title: 'Error', text: 'Network/server error.' });
    }
  };

  window.rejectSeller = async function (id) {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: 'Reject Seller KYC',
      input: 'textarea',
      inputLabel: 'Rejection reason (shown to seller)',
      inputPlaceholder: 'e.g. Document image is blurry or expired. Please upload a clear copy of your business permit.',
      inputAttributes: { 'aria-label': 'Rejection reason' },
      showCancelButton: true,
      confirmButtonText: '✕ Confirm Rejection',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#B4503B',
      cancelButtonColor: '#1C1912',
      inputValidator: (v) => !v && 'Please provide a rejection reason.'
    });

    if (isConfirmed) {
      try {
        const res = await fetch('/api/admin/sellers/kyc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sellerProfileId: id, status: 'rejected', reason })
        });
        const data = await res.json();
        if (data.ok) {
          Swal.fire({ icon: 'info', title: 'Seller Rejected', text: 'KYC status set to rejected.', toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
          loadData();
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not reject seller.' });
        }
      } catch (err) {
        console.error(err);
        Swal.fire({ icon: 'error', title: 'Error', text: 'Network/server error.' });
      }
    }
  };

  window.toggleUserStatus = function (id) {
    const res = AnkopStorage.toggleUserStatus(id);
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'User Updated', text: res.message, toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
      loadData();
    }
  };

  window.releasePayout = function (id) {
    const res = AnkopStorage.releasePayout(id);
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'Payout Released', text: res.message, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
      loadData();
    }
  };

  window.takeDownProduct = function (id) {
    const res = AnkopStorage.takeDownProduct(id);
    if (res.ok) {
      Swal.fire({ icon: 'warning', title: 'Product Removed', text: res.message, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
      loadData();
    }
  };

  window.approveProduct = async function (id) {
    const result = await Swal.fire({
      title: 'Approve & Publish Product?',
      text: 'This product will go live on the Ankop marketplace immediately.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: '✓ Yes, Publish It',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#D96B43',
      cancelButtonColor: '#1C1912'
    });
    if (result.isConfirmed) {
      const res = AnkopStorage.approveProduct(id);
      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Product Published! 🎉', text: res.message, toast: true, position: 'top-end', timer: 2500, showConfirmButton: false });
        loadData();
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: res.message, confirmButtonColor: '#D96B43' });
      }
    }
  };

  window.rejectProduct = async function (id) {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: 'Reject Product Listing',
      input: 'textarea',
      inputLabel: 'Rejection reason (shown to seller)',
      inputPlaceholder: 'e.g. Product images are too low quality. Please resubmit with clearer photos.',
      inputAttributes: { 'aria-label': 'Rejection reason' },
      showCancelButton: true,
      confirmButtonText: '✕ Confirm Rejection',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#B4503B',
      cancelButtonColor: '#1C1912',
      inputValidator: (v) => !v && 'Please provide a rejection reason.'
    });
    if (isConfirmed) {
      const res = AnkopStorage.rejectProduct(id, reason);
      if (res.ok) {
        Swal.fire({ icon: 'info', title: 'Product Rejected', text: res.message, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
        loadData();
      }
    }
  };

  window.dismissProductFlag = function (id) {
    const res = AnkopStorage.dismissProductFlag(id);
    if (res.ok) {
      Swal.fire({ icon: 'info', title: 'Report Dismissed', text: res.message, toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
      loadData();
    }
  };

  window.promptNewCategory = async function () {
    const { value: formValues } = await Swal.fire({
      title: 'Add New Clothing Category',
      html: `
        <input id="swal-cat-name" class="swal2-input" placeholder="Category Name (e.g. Athleisure)">
        <input id="swal-cat-emoji" class="swal2-input" placeholder="Emoji (e.g. 🎽)">
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Create Category',
      confirmButtonColor: '#D96B43',
      preConfirm: () => {
        return [
          document.getElementById('swal-cat-name').value,
          document.getElementById('swal-cat-emoji').value
        ];
      }
    });

    if (formValues && formValues[0]) {
      const res = AnkopStorage.createCategory(formValues[0], null, formValues[1]);
      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Category Created', text: res.message, toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
        loadData();
      }
    }
  };

  window.promptNewPromo = async function () {
    const { value: formValues } = await Swal.fire({
      title: 'Create Promo Code',
      html: `
        <input id="swal-promo-code" class="swal2-input" placeholder="Code (e.g. FASHION20)">
        <input id="swal-promo-val" class="swal2-input" type="number" placeholder="Discount Value (e.g. 200)">
        <input id="swal-promo-min" class="swal2-input" type="number" placeholder="Min. Spend (e.g. 1000)">
        <input id="swal-promo-desc" class="swal2-input" placeholder="Description">
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Create Promo',
      confirmButtonColor: '#D96B43',
      preConfirm: () => {
        return [
          document.getElementById('swal-promo-code').value,
          document.getElementById('swal-promo-val').value,
          document.getElementById('swal-promo-min').value,
          document.getElementById('swal-promo-desc').value
        ];
      }
    });

    if (formValues && formValues[0]) {
      const res = AnkopStorage.createPromo(formValues[0], 'fixed', formValues[1], formValues[2], formValues[3]);
      if (res.ok) {
        Swal.fire({ icon: 'success', title: 'Promo Created', text: res.message, toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
        loadData();
      }
    }
  };

  window.resolveDispute = function (id) {
    const res = AnkopStorage.resolveDispute(id, 'Admin mediated refund issued to buyer.');
    if (res.ok) {
      Swal.fire({ icon: 'success', title: 'Dispute Resolved', text: res.message, toast: true, position: 'top-end', timer: 1800, showConfirmButton: false });
      loadData();
    }
  };

  // Init Controller
  document.addEventListener('DOMContentLoaded', async () => {
    const isAuthed = await checkAdminAuth();
    if (isAuthed) {
      loadData();
    }
  });

})();
