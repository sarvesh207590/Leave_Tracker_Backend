const express = require('express');
const router = express.Router();
const { login, getMe, getManagers, getNotifications, markNotificationsRead, updateProfile } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

// POST /api/auth/login — public
router.post('/login', login);

// GET /api/auth/me — protected
router.get('/me', authMiddleware, getMe);

// PATCH /api/auth/profile — update name or password
router.patch('/profile', authMiddleware, updateProfile);

// GET /api/auth/managers — protected, used by Apply Leave form
router.get('/managers', authMiddleware, getManagers);

// GET /api/auth/notifications — get current user's notifications
router.get('/notifications', authMiddleware, getNotifications);

// PATCH /api/auth/notifications/read — mark all as read
router.patch('/notifications/read', authMiddleware, markNotificationsRead);

module.exports = router;
