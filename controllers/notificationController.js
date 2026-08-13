// controllers/notificationController.js
const NotificationModel = require('../models/notificationModel');

const NotificationController = {
  async getNotifications(req, res) {
    try {
      const userId = req.session ? req.session.userId : null;
      if (!userId) return res.status(401).json({ ok: false, message: 'Sign in required.' });
      const notifications = await NotificationModel.getUserNotifications(userId);
      return res.json({ ok: true, notifications });
    } catch (err) {
      console.error('[notificationController.getNotifications]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch notifications.' });
    }
  }
};

module.exports = NotificationController;
