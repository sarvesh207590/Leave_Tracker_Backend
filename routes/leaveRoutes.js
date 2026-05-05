const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const {
    applyLeave,
    getMyLeaves,
    getBalance,
    getCalendar,
    cancelLeave,
} = require('../controllers/leaveController');

// POST /api/leave/apply — employees only
router.post('/apply', authMiddleware, requireRole('employee'), applyLeave);

// GET /api/leave/my — employees only, supports ?status=&startDate=&endDate=
router.get('/my', authMiddleware, requireRole('employee'), getMyLeaves);

// GET /api/leave/balance — employees only
router.get('/balance', authMiddleware, requireRole('employee'), getBalance);

// GET /api/leave/calendar — any authenticated user, supports ?leaveType=
router.get('/calendar', authMiddleware, getCalendar);

// PATCH /api/leave/:id/cancel — employees only
router.patch('/:id/cancel', authMiddleware, requireRole('employee'), cancelLeave);

module.exports = router;
