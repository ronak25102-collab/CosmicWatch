const Alert = require('../models/Alert');
const User = require('../models/User');

// Get alerts for the authenticated user
exports.getAlerts = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const alerts = await Alert.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Alert.countDocuments({ userId: user._id });

    res.json({
      alerts,
      page,
      totalPages: Math.ceil(total / limit),
      total,
    });
  } catch (error) {
    console.error('Get alerts error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get unread alert count
exports.getUnreadCount = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const count = await Alert.countDocuments({ userId: user._id, isRead: false });
    res.json({ unreadCount: count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Mark a single alert as read
exports.markAsRead = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, userId: user._id },
      { isRead: true },
      { new: true }
    );

    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json(alert);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Mark all alerts as read
exports.markAllRead = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    await Alert.updateMany(
      { userId: user._id, isRead: false },
      { isRead: true }
    );

    res.json({ message: 'All alerts marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete an alert
exports.deleteAlert = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const alert = await Alert.findOneAndDelete({
      _id: req.params.id,
      userId: user._id,
    });

    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'Alert deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
