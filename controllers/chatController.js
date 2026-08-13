// controllers/chatController.js
const ChatModel = require('../models/chatModel');

const ChatController = {
  async sendMessage(req, res) {
    try {
      const senderId = req.session ? req.session.userId : null;
      if (!senderId) return res.status(401).json({ ok: false, message: 'Sign in required.' });

      const { receiverId, orderId, message } = req.body;
      if (!receiverId || !message) {
        return res.status(400).json({ ok: false, message: 'Receiver and message text are required.' });
      }

      const msgId = await ChatModel.sendMessage({
        senderId,
        receiverId: Number(receiverId),
        orderId: orderId ? Number(orderId) : null,
        message
      });

      return res.status(201).json({ ok: true, messageId: msgId });
    } catch (err) {
      console.error('[chatController.sendMessage]', err);
      return res.status(500).json({ ok: false, message: 'Could not send message.' });
    }
  },

  async getMessages(req, res) {
    try {
      const userA = req.session ? req.session.userId : null;
      const userB = Number(req.params.otherUserId);
      if (!userA) return res.status(401).json({ ok: false, message: 'Sign in required.' });

      const messages = await ChatModel.getConversation(userA, userB);
      return res.json({ ok: true, messages });
    } catch (err) {
      console.error('[chatController.getMessages]', err);
      return res.status(500).json({ ok: false, message: 'Could not fetch messages.' });
    }
  }
};

module.exports = ChatController;
