// models/chatModel.js
const db = require('../config/db');

const ChatModel = {
  async sendMessage({ senderId, receiverId, orderId = null, message }) {
    const [res] = await db.query(
      `INSERT INTO chat_messages (sender_id, receiver_id, order_id, message) VALUES (?, ?, ?, ?)`,
      [senderId, receiverId, orderId, message]
    );
    return res.insertId;
  },

  async getConversation(userA, userB) {
    const [messages] = await db.query(
      `SELECT cm.*, u.name AS sender_name
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE (cm.sender_id = ? AND cm.receiver_id = ?)
          OR (cm.sender_id = ? AND cm.receiver_id = ?)
       ORDER BY cm.created_at ASC`,
      [userA, userB, userB, userA]
    );
    return messages;
  }
};

module.exports = ChatModel;
