const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Generate a signed JWT containing userId and role.
 * Expires in 7 days.
 */
const generateToken = (userId, role) => {
    return jwt.sign(
        { id: userId, role },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
};

/**
 * POST /api/auth/login
 * Authenticates a user by email + password.
 * Returns a JWT token and basic user info on success.
 */
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Basic presence check
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        // Find user by email (case-insensitive due to lowercase: true in schema)
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        // Compare entered password with stored bcrypt hash
        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        // Return token + user info (never return the password)
        res.status(200).json({
            token: generateToken(user._id, user.role),
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                leaveBalance: user.leaveBalance,
            },
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error during login' });
    }
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 * req.user is set by authMiddleware.
 */
const getMe = async (req, res) => {
    try {
        // req.user.id is set by authMiddleware after JWT verification
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ user });
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching profile' });
    }
};

/**
 * GET /api/auth/managers
 * Returns all users with role 'manager' (for the Apply Leave dropdown).
 */
const getManagers = async (req, res) => {
    try {
        const managers = await User.find({ role: 'manager' }).select('name email');
        res.status(200).json({ managers });
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching managers' });
    }
};

/**
 * GET /api/auth/notifications
 * Returns the authenticated user's notifications, newest first.
 */
const getNotifications = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('notifications');
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Sort newest first
        const sorted = [...user.notifications].sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
        res.status(200).json({ notifications: sorted });
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching notifications' });
    }
};

/**
 * PATCH /api/auth/notifications/read
 * Marks all notifications as read for the authenticated user.
 */
const markNotificationsRead = async (req, res) => {
    try {
        await User.updateOne(
            { _id: req.user.id },
            { $set: { 'notifications.$[].read': true } }
        );
        res.status(200).json({ message: 'All notifications marked as read' });
    } catch (error) {
        res.status(500).json({ message: 'Server error marking notifications read' });
    }
};

/**
 * PATCH /api/auth/profile
 * Update the authenticated user's name or password.
 * Password change requires current password verification.
 */
const updateProfile = async (req, res) => {
    try {
        const { name, currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // ── Update name ────────────────────────────────────────────────────────
        if (name && name.trim()) {
            user.name = name.trim();
        }

        // ── Update password ────────────────────────────────────────────────────
        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ message: 'Current password is required to set a new password' });
            }
            const isMatch = await user.matchPassword(currentPassword);
            if (!isMatch) {
                return res.status(401).json({ message: 'Current password is incorrect' });
            }
            if (newPassword.length < 6) {
                return res.status(400).json({ message: 'New password must be at least 6 characters' });
            }
            user.password = newPassword; // pre-save hook will hash it
        }

        await user.save();

        res.status(200).json({
            message: 'Profile updated successfully',
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                leaveBalance: user.leaveBalance,
            },
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error updating profile' });
    }
};

module.exports = { login, getMe, getManagers, getNotifications, markNotificationsRead, updateProfile };
