const User = require('../models/User');
const LeaveRequest = require('../models/LeaveRequest');
const { calculateWorkingDays } = require('../utils/workingDays');

/**
 * POST /api/leave/apply
 * Employee submits a leave request.
 * Validates fields, checks manager role, checks balance, calculates working days.
 */
const applyLeave = async (req, res) => {
    try {
        const { leaveType, startDate, endDate, reason, managerId } = req.body;

        // ── Field presence validation ──────────────────────────────────────────
        const missing = [];
        if (!leaveType) missing.push({ field: 'leaveType', message: 'Leave type is required' });
        if (!startDate) missing.push({ field: 'startDate', message: 'Start date is required' });
        if (!endDate) missing.push({ field: 'endDate', message: 'End date is required' });
        if (!reason || !reason.trim()) missing.push({ field: 'reason', message: 'Reason is required' });
        if (!managerId) missing.push({ field: 'managerId', message: 'Manager ID is required' });

        if (missing.length > 0) {
            return res.status(400).json({ errors: missing });
        }

        // ── Date range validation ──────────────────────────────────────────────
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return res.status(400).json({ message: 'Invalid date format' });
        }

        if (start > end) {
            return res.status(400).json({ message: 'Start date cannot be after end date' });
        }

        // ── Past date validation ───────────────────────────────────────────────
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (start < today) {
            return res.status(400).json({ message: 'Start date cannot be in the past' });
        }

        // ── Weekend-only check (working days will catch this too, but give clear message) ─
        const startDay = start.getDay();
        const endDay = end.getDay();
        if (startDay === 0 || startDay === 6) {
            return res.status(400).json({ message: 'Start date cannot be a weekend' });
        }
        if (endDay === 0 || endDay === 6) {
            return res.status(400).json({ message: 'End date cannot be a weekend' });
        }

        // ── Overlap check — no approved/pending leave in the same date range ──
        const overlapping = await LeaveRequest.findOne({
            userId: req.user.id,
            status: { $in: ['Pending', 'Approved'] },
            startDate: { $lte: end },
            endDate: { $gte: start },
        });
        if (overlapping) {
            return res.status(400).json({
                message: `You already have a ${overlapping.status.toLowerCase()} leave request overlapping these dates`,
            });
        }

        // ── Leave type validation ──────────────────────────────────────────────
        const validTypes = ['Sick', 'Casual', 'WFH', 'Comp-off'];
        if (!validTypes.includes(leaveType)) {
            return res.status(400).json({ message: `Leave type must be one of: ${validTypes.join(', ')}` });
        }

        // ── Manager validation ─────────────────────────────────────────────────
        const manager = await User.findById(managerId);
        if (!manager || manager.role !== 'manager') {
            return res.status(400).json({ message: 'Selected manager is not valid' });
        }

        // ── Working days calculation ───────────────────────────────────────────
        const workingDays = calculateWorkingDays(start, end);
        if (workingDays < 1) {
            return res.status(400).json({ message: 'Leave must include at least one working day' });
        }

        // ── Balance check ──────────────────────────────────────────────────────
        const employee = await User.findById(req.user.id);
        const currentBalance = employee.leaveBalance[leaveType];

        if (currentBalance < workingDays) {
            return res.status(400).json({
                message: `Insufficient leave balance. Available: ${currentBalance} day(s), Requested: ${workingDays} day(s)`,
            });
        }

        // ── Create leave request ───────────────────────────────────────────────
        const leaveRequest = await LeaveRequest.create({
            userId: req.user.id,
            leaveType,
            startDate: start,
            endDate: end,
            workingDays,
            reason: reason.trim(),
            managerId,
            status: 'Pending',
        });

        res.status(201).json({ leaveRequest });
    } catch (error) {

        res.status(500).json({ message: 'Server error applying for leave' });
    }
};

/**
 * GET /api/leave/my
 * Returns the authenticated employee's leave history.
 * Supports optional query filters: status, startDate, endDate.
 * Results sorted by most recent first.
 */
const getMyLeaves = async (req, res) => {
    try {
        const { status, startDate, endDate } = req.query;

        // Build filter object — always scope to the current user
        const filter = { userId: req.user.id };

        if (status) {
            const validStatuses = ['Pending', 'Approved', 'Rejected'];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({ message: 'Status must be Pending, Approved, or Rejected' });
            }
            filter.status = status;
        }

        if (startDate || endDate) {
            filter.startDate = {};
            if (startDate) filter.startDate.$gte = new Date(startDate);
            if (endDate) filter.startDate.$lte = new Date(endDate);
        }

        const leaves = await LeaveRequest.find(filter)
            .populate('managerId', 'name email')
            .sort({ createdAt: -1 }); // most recent first

        res.status(200).json({ leaves });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching leave history' });
    }
};

/**
 * GET /api/leave/balance
 * Returns the authenticated employee's current leave balance.
 */
const getBalance = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('leaveBalance name email');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ leaveBalance: user.leaveBalance });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching balance' });
    }
};

/**
 * GET /api/leave/calendar
 * Returns all Approved leave requests for the current week + next week.
 * Optional query param: leaveType
 * "Current week" = Monday–Sunday of the current calendar week.
 */
const getCalendar = async (req, res) => {
    try {
        const { leaveType } = req.query;

        // ── Calculate current week Monday and next week Sunday ─────────────────
        const today = new Date();
        const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat

        // Days since Monday (treat Sunday as day 7 for ISO week)
        const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

        const currentMonday = new Date(today);
        currentMonday.setDate(today.getDate() - daysSinceMonday);
        currentMonday.setHours(0, 0, 0, 0);

        const nextSunday = new Date(currentMonday);
        nextSunday.setDate(currentMonday.getDate() + 13); // +13 = end of next week
        nextSunday.setHours(23, 59, 59, 999);

        // ── Build filter ───────────────────────────────────────────────────────
        const filter = {
            status: 'Approved',
            startDate: { $lte: nextSunday },
            endDate: { $gte: currentMonday },
        };

        if (leaveType) {
            const validTypes = ['Sick', 'Casual', 'WFH', 'Comp-off'];
            if (!validTypes.includes(leaveType)) {
                return res.status(400).json({ message: `Leave type must be one of: ${validTypes.join(', ')}` });
            }
            filter.leaveType = leaveType;
        }

        const entries = await LeaveRequest.find(filter)
            .populate('userId', 'name email')   // employee name for calendar display
            .sort({ startDate: 1 });

        res.status(200).json({ entries });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching calendar' });
    }
};

/**
 * PATCH /api/leave/:id/cancel
 * Employee cancels their own leave request.
 * - Pending → can always cancel
 * - Approved → can cancel, restores leave balance
 * - Rejected → cannot cancel (already closed)
 */
const cancelLeave = async (req, res) => {
    try {
        const { id } = req.params;

        const leaveRequest = await LeaveRequest.findById(id);

        if (!leaveRequest) {
            return res.status(404).json({ message: 'Leave request not found' });
        }

        // ── Ownership check — employee can only cancel their own requests ───────
        if (leaveRequest.userId.toString() !== req.user.id.toString()) {
            return res.status(403).json({ message: 'You are not authorised to cancel this request' });
        }

        // ── Status check ───────────────────────────────────────────────────────
        if (leaveRequest.status === 'Rejected') {
            return res.status(400).json({ message: 'Cannot cancel a rejected leave request' });
        }

        if (leaveRequest.status === 'Cancelled') {
            return res.status(400).json({ message: 'Leave request is already cancelled' });
        }

        const wasApproved = leaveRequest.status === 'Approved';

        // ── Cancel the request ─────────────────────────────────────────────────
        leaveRequest.status = 'Cancelled';
        leaveRequest.actionDate = new Date();
        await leaveRequest.save();

        // ── Restore balance if it was approved ─────────────────────────────────
        if (wasApproved) {
            await User.findByIdAndUpdate(req.user.id, {
                $inc: { [`leaveBalance.${leaveRequest.leaveType}`]: leaveRequest.workingDays },
            });
        }

        res.status(200).json({
            message: wasApproved
                ? 'Leave cancelled and balance restored'
                : 'Leave request cancelled',
            leaveRequest,
        });
    } catch (error) {

        res.status(500).json({ message: 'Server error cancelling leave' });
    }
};

module.exports = { applyLeave, getMyLeaves, getBalance, getCalendar, cancelLeave };
