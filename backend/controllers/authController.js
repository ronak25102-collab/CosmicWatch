const { createClerkClient } = require('@clerk/backend');
const User = require('../models/User');

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

/**
 * Sync Clerk user to MongoDB.
 * Called after sign-in/sign-up from the frontend.
 * Creates a new user if none exists, or returns the existing one.
 */
exports.syncUser = async (req, res) => {
  try {
    const { clerkId } = req.user;

    // Fetch user details from Clerk
    const clerkUser = await clerkClient.users.getUser(clerkId);
    const email = clerkUser.emailAddresses?.[0]?.emailAddress;
    const username = clerkUser.username || clerkUser.firstName || email?.split('@')[0] || 'User';
    const imageUrl = clerkUser.imageUrl;

    // Use findOneAndUpdate with upsert to avoid race conditions and duplicate key errors
    const user = await User.findOneAndUpdate(
      { clerkId },
      {
        $set: {
          email,
          imageUrl,
        },
        $setOnInsert: {
          clerkId,
          username,
          alertSettings: {
            maxDistance: 0.05,
            minDiameter: 140,
            enableNotifications: true,
          },
          watchedAsteroids: [],
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    res.json({
      message: 'User synced',
      user: {
        id: user._id,
        clerkId: user.clerkId,
        username: user.username,
        email: user.email,
        imageUrl: user.imageUrl,
        watchedAsteroids: user.watchedAsteroids,
        alertSettings: user.alertSettings,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Sync user error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.user.clerkId }).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateAlertSettings = async (req, res) => {
  try {
    const { maxDistance, minDiameter, enableNotifications } = req.body;

    const user = await User.findOneAndUpdate(
      { clerkId: req.user.clerkId },
      {
        $set: {
          'alertSettings.maxDistance': maxDistance,
          'alertSettings.minDiameter': minDiameter,
          'alertSettings.enableNotifications': enableNotifications,
        },
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      message: 'Alert settings updated',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        watchedAsteroids: user.watchedAsteroids,
        alertSettings: user.alertSettings,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { username, email } = req.body;

    const user = await User.findOneAndUpdate(
      { clerkId: req.user.clerkId },
      { $set: { username, email } },
      { new: true, select: '-password' }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        watchedAsteroids: user.watchedAsteroids,
        alertSettings: user.alertSettings,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
