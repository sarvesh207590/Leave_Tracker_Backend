const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User Schema
 * Represents both employees and managers in the system.
 * leaveBalance tracks remaining days per leave type.
 */
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [6, 'Password must be at least 6 characters'],
        },
        role: {
            type: String,
            enum: {
                values: ['employee', 'manager'],
                message: 'Role must be either employee or manager',
            },
            default: 'employee',
        },
        // Leave balance per type — deducted when a request is approved
        leaveBalance: {
            Sick: { type: Number, default: 10 },
            Casual: { type: Number, default: 10 },
            WFH: { type: Number, default: 15 },
            'Comp-off': { type: Number, default: 5 },
        },
        // In-app notifications — pushed when manager approves/rejects a request
        notifications: [
            {
                message: { type: String, required: true },
                read: { type: Boolean, default: false },
                createdAt: { type: Date, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

/**
 * Pre-save hook: hash password before storing.
 * Only runs when the password field is modified.
 */
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

/**
 * Instance method: compare a plain-text password with the stored hash.
 * Used in the login controller.
 */
userSchema.methods.matchPassword = async function (enteredPassword) {
    return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
