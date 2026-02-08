const { createClerkClient } = require('@clerk/express');

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
});

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    // Verify Clerk session token
    const { sub: clerkUserId } = await clerkClient.verifyToken(token);

    if (!clerkUserId) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Attach Clerk user ID to request
    req.user = { clerkId: clerkUserId };
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};

module.exports = authMiddleware;
