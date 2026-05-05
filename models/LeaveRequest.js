const mongoose = require('mongoose');

/**
 * LeaveRequest Schema
 * Represents a single leave application by an employee.
 * workingDays is auto-calculated server-side (excludes weekends).
 * status defaults to 'Pending' and is updated by the manager.
 */
const leaveRequestSchema = new mongoose.Schema(
    {
        // The employee who submitted the request
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User ID is required'],
        },
        leaveType: {
            type: String,
            enum: {
                values: ['Sick', 'Casual', 'WFH', 'Comp-off'],
                message: 'Leave type must be Sick, Casual, WFH, or Comp-off',
            },
            required: [true, 'Leave type is required'],
        },
        startDate: {
            type: Date,
            required: [true, 'Start date is required'],
        },
        endDate: {
            type: Date,
            required: [true, 'End date is required'],
        },
        // Calculated server-side — excludes Saturdays and Sundays
        workingDays: {
            type: Number,
            required: [true, 'Working days is required'],
            min: [1, 'Working days must be at least 1'],
        },
        reason: {
            type: String,
            required: [true, 'Reason is required'],
            trim: true,
        },
        status: {
            type: String,
            enum: {
                values: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
                message: 'Status must be Pending, Approved, Rejected, or Cancelled',
            },
            default: 'Pending',
        },
        // The manager assigned to review this request
        managerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'Manager ID is required'],
        },
        // Optional comment added by the manager on approval/rejection
        managerComment: {
            type: String,
            trim: true,
            default: '',
        },
        // Set when the manager takes action (approve or reject)
        actionDate: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);
