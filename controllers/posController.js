// controllers/posController.js
// POS (Point of Sale) controller for verified sellers.
// Style: try/catch, { ok, message } envelope, console.error('[posController.x]', err)
// All totals computed server-side from product_variants.price — never trusted from client.

const PosModel = require('../models/posModel');
const POSCashAdapter = require('../adapters/POSCashAdapter');

const posAdapter = new POSCashAdapter();

const PosController = {
  /**
   * POST /api/pos/transactions
   * Body: { items: [{variant_id, qty}], paymentMethod: 'cash'|'card', discount?: number }
   * Prices are fetched server-side; totals computed server-side.
   */
  async createTransaction(req, res) {
    try {
      const sellerId = req.session.userId;
      const { items, paymentMethod = 'cash', discount = 0 } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ ok: false, message: 'items array is required and cannot be empty.' });
      }
      if (!['cash', 'card'].includes(paymentMethod)) {
        return res.status(400).json({ ok: false, message: 'paymentMethod must be "cash" or "card".' });
      }

      const tx = await PosModel.createTransaction(sellerId, { items, paymentMethod, discount });

      // Record payment via adapter (immediate completion for POS)
      await posAdapter.createCharge({
        transactionNumber: tx.transactionNumber,
        amount: tx.total,
        method: paymentMethod
      });

      return res.status(201).json({
        ok: true,
        message: 'Sale completed!',
        transaction: tx
      });
    } catch (err) {
      console.error('[posController.createTransaction]', err);
      const status = err.message.includes('insufficient stock') ? 409 : 400;
      return res.status(status).json({ ok: false, message: err.message || 'Could not complete sale.' });
    }
  },

  /**
   * GET /api/pos/transactions?from=YYYY-MM-DD&to=YYYY-MM-DD
   * List the seller's POS transactions with optional date filter.
   */
  async listTransactions(req, res) {
    try {
      const sellerId = req.session.userId;
      const { from, to } = req.query;
      const transactions = await PosModel.getTransactionsBySeller(sellerId, { from, to });
      return res.json({ ok: true, transactions });
    } catch (err) {
      console.error('[posController.listTransactions]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch transactions.' });
    }
  },

  /**
   * GET /api/pos/transactions/:id
   * Full detail of a single transaction scoped to owning seller.
   */
  async getTransaction(req, res) {
    try {
      const sellerId = req.session.userId;
      const transactionId = Number(req.params.id);
      const tx = await PosModel.getTransactionById(transactionId, sellerId);
      if (!tx) return res.status(404).json({ ok: false, message: 'Transaction not found.' });
      return res.json({ ok: true, transaction: tx });
    } catch (err) {
      console.error('[posController.getTransaction]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch transaction.' });
    }
  },

  /**
   * POST /api/pos/transactions/:id/refund
   * Body: { items: [{item_id, qty}] }
   */
  async refundTransaction(req, res) {
    try {
      const sellerId = req.session.userId;
      const transactionId = Number(req.params.id);
      const { items } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ ok: false, message: 'items array is required.' });
      }

      const result = await PosModel.refundTransaction(transactionId, sellerId, { items });
      return res.json({ ok: true, message: `Refund processed. Status: ${result.status}.`, ...result });
    } catch (err) {
      console.error('[posController.refundTransaction]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Could not process refund.' });
    }
  },

  /**
   * POST /api/pos/transactions/:id/void
   * Voids a same-day transaction and restores full stock.
   */
  async voidTransaction(req, res) {
    try {
      const sellerId = req.session.userId;
      const transactionId = Number(req.params.id);
      const result = await PosModel.voidTransaction(transactionId, sellerId);
      return res.json({ ok: true, message: 'Transaction voided. Stock restored.', ...result });
    } catch (err) {
      console.error('[posController.voidTransaction]', err);
      return res.status(400).json({ ok: false, message: err.message || 'Could not void transaction.' });
    }
  },

  /**
   * GET /api/pos/transactions/:id/receipt
   * Returns a printable HTML receipt. No PDF library required — the client
   * calls window.print() on this page, matching the rest of the app's approach
   * (see seller-dashboard.html AWB waybill print modal).
   */
  async getReceipt(req, res) {
    try {
      const sellerId = req.session.userId;
      const transactionId = Number(req.params.id);
      const tx = await PosModel.getTransactionById(transactionId, sellerId);
      if (!tx) return res.status(404).json({ ok: false, message: 'Transaction not found.' });

      const date = new Date(tx.created_at).toLocaleString('en-PH', {
        month: 'short', day: 'numeric', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });

      const itemRows = tx.items.map(item => `
        <tr>
          <td>${item.title}${item.size ? ' — ' + item.size : ''}${item.color ? ' / ' + item.color : ''}</td>
          <td style="text-align:center">${item.qty}</td>
          <td style="text-align:right">₱${Number(item.unit_price).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
          <td style="text-align:right">₱${Number(item.subtotal).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
        </tr>
      `).join('');

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>POS Receipt — ${tx.transaction_number}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', monospace; max-width: 360px; margin: 0 auto; padding: 24px 16px; font-size: 13px; color: #1a1a1a; }
    .receipt-header { text-align: center; border-bottom: 2px dashed #333; padding-bottom: 14px; margin-bottom: 14px; }
    .receipt-header h1 { font-size: 22px; letter-spacing: 3px; font-weight: 900; }
    .receipt-header p { font-size: 11px; color: #666; margin-top: 3px; }
    .tx-number { font-family: monospace; font-size: 13px; font-weight: 700; text-align: center; margin: 8px 0; letter-spacing: 1px; background: #f5f5f5; padding: 6px; border-radius: 4px; }
    .meta { font-size: 12px; margin-bottom: 10px; color: #444; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th { font-size: 11px; text-transform: uppercase; color: #666; border-top: 1px solid #ddd; border-bottom: 1px solid #ddd; padding: 6px 0; }
    td { padding: 7px 0; border-bottom: 1px dashed #eee; vertical-align: top; }
    .totals { width: 100%; border-top: 2px dashed #333; padding-top: 10px; margin-top: 10px; }
    .totals tr td:last-child { text-align: right; font-weight: 600; }
    .total-row td { font-size: 15px; font-weight: 900; padding-top: 8px; }
    .status-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #d4edda; color: #155724; }
    .footer { text-align: center; font-size: 11px; color: #999; margin-top: 16px; border-top: 1px dashed #ccc; padding-top: 12px; }
    .print-btn { display: block; width: 100%; margin-top: 20px; padding: 12px; background: #D96B43; color: #fff; border: none; border-radius: 8px; font-size: 14px; font-weight: 700; cursor: pointer; }
    @media print {
      .print-btn { display: none; }
      body { max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="receipt-header">
    <h1>ANKOP</h1>
    <p>Point of Sale Receipt</p>
    <p>${date}</p>
  </div>

  <div class="tx-number">${tx.transaction_number}</div>

  <div class="meta">
    <div>Payment: <strong>${tx.payment_method.toUpperCase()}</strong></div>
    <div>Status: <span class="status-badge">${tx.status}</span></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:left">Item</th>
        <th style="text-align:center">Qty</th>
        <th style="text-align:right">Price</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <table class="totals">
    <tr>
      <td>Subtotal</td>
      <td>₱${Number(tx.subtotal).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
    </tr>
    ${Number(tx.discount) > 0 ? `<tr><td>Discount</td><td>−₱${Number(tx.discount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td></tr>` : ''}
    <tr class="total-row">
      <td>TOTAL</td>
      <td>₱${Number(tx.total).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
    </tr>
  </table>

  <div class="footer">
    <p>Thank you for shopping at Ankop!</p>
    <p>ankop.ph — Proudly Philippine-made 🇵🇭</p>
  </div>

  <button class="print-btn" onclick="window.print()">🖨️ Print Receipt</button>
</body>
</html>`;

      res.setHeader('Content-Type', 'text/html');
      return res.send(html);
    } catch (err) {
      console.error('[posController.getReceipt]', err);
      return res.status(500).json({ ok: false, message: 'Could not generate receipt.' });
    }
  }
};

module.exports = PosController;
