const Chat = require('../models/Chat');
const User = require('../models/User');

exports.getMessages = async (req, res) => {
  try {
    const { neoId } = req.params;
    const messages = await Chat.find({ neoId })
      .populate('userId', 'username')
      .sort({ timestamp: -1 })
      .limit(50);
    
    res.json(messages.reverse());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.saveMessage = async (req, res) => {
  try {
    const { neoId, message } = req.body;
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const chat = new Chat({
      neoId,
      userId: user._id,
      username: user.username,
      message
    });

    await chat.save();
    res.status(201).json(chat);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
