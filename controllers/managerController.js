const User = require('../models/User');
const LeaveRequest = require('../models/LeaveRequest');

/**
 * GET /api/manager/pending
 * Returns all Pending leave requests assigned to the authenticated manager.
 * Populates employee name and email for display.
 */
const getPending = async (req, res) => {
    try {
        const requests = await LeaveRequest.find({
            managerId: req.user.id,
            status: 'Pending',
        })
            .populate('userId', 'name email')
            .sort({ createdAt: -1 });

        res.status(200).json({ requests });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching pending requests' });
    }
};

/**
 * PATCH /api/manager/:id/approve
 * Approves a leave request.
 * - Verifies the request belongs to this manager (403 if not)
 * - Verifies the request is still Pending (400 if not)
 * - Sets status to Approved, records actionDate and manager name
 * - Deducts workingDays from the employee's leave balance
 */
const approveLeave = async (req, res) => {
    try {
        const { id } = req.params;
        const { comment } = req.body;

        const leaveRequest = await LeaveRequest.findById(id);

        if (!leaveRequest) {
            return res.status(404).json({ message: 'Leave request not found' });
        }

        // ── Ownership check ────────────────────────────────────────────────────
        if (leaveRequest.managerId.toString() !== req.user.id.toString()) {
            return res.status(403).json({ message: 'You are not authorised to action this request' });
        }

        // ── Status check ───────────────────────────────────────────────────────
        if (leaveRequest.status !== 'Pending') {
            return res.status(400).json({
                message: `Cannot approve a request that is already ${leaveRequest.status}`,
            });
        }

        // ── Fetch manager name for record ──────────────────────────────────────
        const manager = await User.findById(req.user.id).select('name');

        // ── Update leave request ───────────────────────────────────────────────
        leaveRequest.status = 'Approved';
        leaveRequest.actionDate = new Date();
        leaveRequest.managerComment = comment ? comment.trim() : '';
        // Store manager name directly on the record for easy display
        leaveRequest._managerName = manager.name;
        await leaveRequest.save();

        // ── Deduct leave balance from employee ─────────────────────────────────
        await User.findByIdAndUpdate(leaveRequest.userId, {
            $inc: { [`leaveBalance.${leaveRequest.leaveType}`]: -leaveRequest.workingDays },
            $push: {
                notifications: {
                    message: `Your ${leaveRequest.leaveType} leave request (${leaveRequest.workingDays} day${leaveRequest.workingDays !== 1 ? 's' : ''}) has been Approved.${comment ? ` Note: ${comment.trim()}` : ''}`,
                },
            },
        });

        res.status(200).json({ message: 'Leave request approved', leaveRequest });
    } catch (error) {

        res.status(500).json({ message: 'Server error approving leave' });
    }
};

/**
 * PATCH /api/manager/:id/reject
 * Rejects a leave request.
 * - Same ownership and status checks as approve
 * - Sets status to Rejected, records actionDate and optional comment
 * - Does NOT deduct leave balance (request was rejected)
 */
const rejectLeave = async (req, res) => {
    try {
        const { id } = req.params;
        const { comment } = req.body;

        const leaveRequest = await LeaveRequest.findById(id);

        if (!leaveRequest) {
            return res.status(404).json({ message: 'Leave request not found' });
        }

        // ── Ownership check ────────────────────────────────────────────────────
        if (leaveRequest.managerId.toString() !== req.user.id.toString()) {
            return res.status(403).json({ message: 'You are not authorised to action this request' });
        }

        // ── Status check ───────────────────────────────────────────────────────
        if (leaveRequest.status !== 'Pending') {
            return res.status(400).json({
                message: `Cannot reject a request that is already ${leaveRequest.status}`,
            });
        }

        // ── Update leave request ───────────────────────────────────────────────
        leaveRequest.status = 'Rejected';
        leaveRequest.actionDate = new Date();
        leaveRequest.managerComment = comment ? comment.trim() : '';
        await leaveRequest.save();

        // ── Push notification to employee ──────────────────────────────────────
        await User.findByIdAndUpdate(leaveRequest.userId, {
            $push: {
                notifications: {
                    message: `Your ${leaveRequest.leaveType} leave request (${leaveRequest.workingDays} day${leaveRequest.workingDays !== 1 ? 's' : ''}) has been Rejected.${comment ? ` Note: ${comment.trim()}` : ''}`,
                },
            },
        });

        res.status(200).json({ message: 'Leave request rejected', leaveRequest });
    } catch (error) {

        res.status(500).json({ message: 'Server error rejecting leave' });
    }
};

/**
 * POST /api/manager/add-employee
 * Creates a single employee or manager account.
 * - Validates required fields (name, email, password, role)
 * - Checks for duplicate email
 * - Hashes password automatically via User model pre-save hook
 * - Initializes leave balance for employees
 */
const addEmployee = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        // ── Validation ─────────────────────────────────────────────────────────
        if (!name || !email || !password || !role) {
            return res.status(400).json({
                message: 'All fields are required: name, email, password, role'
            });
        }

        // Validate role
        if (!['employee', 'manager'].includes(role)) {
            return res.status(400).json({
                message: 'Role must be either "employee" or "manager"'
            });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ message: 'Invalid email format' });
        }

        // ── Check for duplicate email ──────────────────────────────────────────
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(409).json({
                message: `User with email ${email} already exists`
            });
        }

        // ── Create user ────────────────────────────────────────────────────────
        const user = new User({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password, // Will be hashed by pre-save hook
            role,
        });

        await user.save();

        res.status(201).json({
            message: `${role.charAt(0).toUpperCase() + role.slice(1)} created successfully`,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            }
        });
    } catch (error) {

        res.status(500).json({ message: 'Server error creating user' });
    }
};

/**
 * GET /api/manager/employees
 * Returns all employees with their leave balances.
 * Managers use this to get an overview of their team.
 */
const getEmployees = async (req, res) => {
    try {
        const employees = await User.find({ role: 'employee' })
            .select('name email leaveBalance createdAt')
            .sort({ name: 1 });

        res.status(200).json({ employees });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching employees' });
    }
};

/**
 * GET /api/manager/history
 * Returns all actioned (Approved/Rejected) leave requests for this manager.
 * Supports optional filters: status, leaveType, search (employee name).
 */
const getHistory = async (req, res) => {
    try {
        const { status, leaveType } = req.query;

        const filter = {
            managerId: req.user.id,
            status: { $in: ['Approved', 'Rejected', 'Cancelled'] },
        };

        if (status && ['Approved', 'Rejected', 'Cancelled'].includes(status)) {
            filter.status = status;
        }

        if (leaveType) {
            const validTypes = ['Sick', 'Casual', 'WFH', 'Comp-off'];
            if (validTypes.includes(leaveType)) filter.leaveType = leaveType;
        }

        const requests = await LeaveRequest.find(filter)
            .populate('userId', 'name email')
            .sort({ actionDate: -1 });

        res.status(200).json({ requests });
    } catch (error) {

        res.status(500).json({ message: 'Server error fetching history' });
    }
};

/**
 * PATCH /api/manager/balance/:employeeId
 * Manually adjust a specific employee's leave balance.
 * Body: { leaveType, value } — sets the balance to the given value.
 */
const adjustBalance = async (req, res) => {
    try {
        const { employeeId } = req.params;
        const { leaveType, value } = req.body;

        const validTypes = ['Sick', 'Casual', 'WFH', 'Comp-off'];
        if (!validTypes.includes(leaveType)) {
            return res.status(400).json({ message: `Leave type must be one of: ${validTypes.join(', ')}` });
        }

        if (typeof value !== 'number' || value < 0) {
            return res.status(400).json({ message: 'Value must be a non-negative number' });
        }

        const employee = await User.findOne({ _id: employeeId, role: 'employee' });
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        await User.findByIdAndUpdate(employeeId, {
            $set: { [`leaveBalance.${leaveType}`]: value },
        });

        res.status(200).json({ message: `${leaveType} balance updated to ${value} for ${employee.name}` });
    } catch (error) {

        res.status(500).json({ message: 'Server error adjusting balance' });
    }
};

/**
 * POST /api/manager/balance/reset-all
 * Resets ALL employees' leave balances to the default values (year-end reset).
 * Defaults: Sick=10, Casual=10, WFH=15, Comp-off=5
 */
const resetAllBalances = async (req, res) => {
    try {
        const result = await User.updateMany(
            { role: 'employee' },
            {
                $set: {
                    'leaveBalance.Sick': 10,
                    'leaveBalance.Casual': 10,
                    'leaveBalance.WFH': 15,
                    'leaveBalance.Comp-off': 5,
                },
            }
        );

        res.status(200).json({
            message: `Leave balances reset for ${result.modifiedCount} employee(s)`,
        });
    } catch (error) {

        res.status(500).json({ message: 'Server error resetting balances' });
    }
};

module.exports = { getPending, approveLeave, rejectLeave, addEmployee, getEmployees, getHistory, adjustBalance, resetAllBalances };
