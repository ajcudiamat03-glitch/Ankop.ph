// models/notificationModel.js
const db = require('../config/db');

const NotificationModel = {
  async send(userId, type, payload) {
    const [res] = await db.query(
      `INSERT INTO notifications (user_id, type, payload) VALUES (?, ?, ?)`,
      [userId, type, JSON.stringify(payload)]
    );
    return res.insertId;
  },

  async getUserNotifications(userId) {
    const [rows] = await db.query(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
      [userId]
    );
    return rows.map(n => {
      try { n.payload = typeof n.payload === 'string' ? JSON.parse(n.payload) : n.payload; } catch (e) {}
      return n;
    });
  },

  async markAsRead(userId, notificationId) {
    await db.query(`UPDATE notifications SET read_at = NOW() WHERE id = ? AND user_id = ?`, [notificationId, userId]);
  }
};

module.exports = NotificationModel;
