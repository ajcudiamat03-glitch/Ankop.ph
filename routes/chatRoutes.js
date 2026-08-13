// routes/chatRoutes.js
const express = require('express');
const router = express.Router();
const ChatController = require('../controllers/chatController');

router.post('/send', ChatController.sendMessage);
router.get('/:otherUserId', ChatController.getMessages);

module.exports = router;
