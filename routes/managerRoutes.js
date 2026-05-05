const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');
const {
    getPending,
    approveLeave,
    rejectLeave,
    addEmployee,
    getEmployees,
    getHistory,
    adjustBalance,
    resetAllBalances,
} = require('../controllers/managerController');
const { bulkUpload } = require('../controllers/bulkController');

// All manager routes require a valid JWT + manager role
router.use(authMiddleware, requireRole('manager'));

// GET /api/manager/pending
router.get('/pending', getPending);

// PATCH /api/manager/:id/approve
router.patch('/:id/approve', approveLeave);

// PATCH /api/manager/:id/reject
router.patch('/:id/reject', rejectLeave);

// POST /api/manager/bulk-upload — upload CSV to create employees in bulk
router.post('/bulk-upload', upload.single('file'), bulkUpload);

// POST /api/manager/add-employee — create a single employee
router.post('/add-employee', addEmployee);

// GET /api/manager/employees — list all employees with leave balances
router.get('/employees', getEmployees);

// GET /api/manager/history — actioned leave requests (Approved/Rejected/Cancelled)
router.get('/history', getHistory);

// PATCH /api/manager/balance/:employeeId — adjust a single employee's balance
router.patch('/balance/:employeeId', adjustBalance);

// POST /api/manager/balance/reset-all — year-end reset for all employees
router.post('/balance/reset-all', resetAllBalances);

module.exports = router;
