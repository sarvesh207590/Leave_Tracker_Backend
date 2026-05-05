const { parse } = require('csv-parse/sync');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

/**
 * POST /api/manager/bulk-upload
 * Accepts a CSV file with columns: name, email, password, role
 * Validates each row, hashes passwords, inserts valid users.
 * Returns a summary of successes and failures.
 *
 * Expected CSV format:
 *   name,email,password,role
 *   John Doe,john@company.com,pass123,employee
 *   Jane Smith,jane@company.com,pass123,manager
 */
const bulkUpload = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'CSV file is required' });
        }

        // Parse CSV buffer into array of objects
        const records = parse(req.file.buffer, {
            columns: true,          // use first row as column headers
            skip_empty_lines: true,
            trim: true,
        });

        if (records.length === 0) {
            return res.status(400).json({ message: 'CSV file is empty' });
        }

        if (records.length > 200) {
            return res.status(400).json({ message: 'Maximum 200 rows per upload' });
        }

        const results = { success: [], failed: [] };
        const validRoles = ['employee', 'manager'];
        const emailRegex = /^\S+@\S+\.\S+$/;

        for (let i = 0; i < records.length; i++) {
            const row = records[i];
            const rowNum = i + 2; // +2 because row 1 is the header

            // ── Row-level validation ─────────────────────────────────────────────
            const errors = [];

            if (!row.name || !row.name.trim()) {
                errors.push('name is required');
            }
            if (!row.email || !emailRegex.test(row.email)) {
                errors.push('valid email is required');
            }
            if (!row.password || row.password.length < 6) {
                errors.push('password must be at least 6 characters');
            }
            if (!row.role || !validRoles.includes(row.role.toLowerCase())) {
                errors.push(`role must be "employee" or "manager"`);
            }

            if (errors.length > 0) {
                results.failed.push({ row: rowNum, email: row.email || '—', errors });
                continue;
            }

            // ── Check for duplicate email ────────────────────────────────────────
            const existing = await User.findOne({ email: row.email.toLowerCase() });
            if (existing) {
                results.failed.push({
                    row: rowNum,
                    email: row.email,
                    errors: ['email already exists'],
                });
                continue;
            }

            // ── Hash password and create user ────────────────────────────────────
            try {
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(row.password, salt);

                await User.create({
                    name: row.name.trim(),
                    email: row.email.toLowerCase().trim(),
                    password: hashedPassword,
                    role: row.role.toLowerCase().trim(),
                    // Default leave balance applied by schema
                });

                results.success.push({ row: rowNum, email: row.email });
            } catch (err) {
                results.failed.push({
                    row: rowNum,
                    email: row.email,
                    errors: [err.message],
                });
            }
        }

        res.status(200).json({
            message: `Bulk upload complete. ${results.success.length} added, ${results.failed.length} failed.`,
            summary: {
                total: records.length,
                succeeded: results.success.length,
                failed: results.failed.length,
            },
            failures: results.failed, // detailed failure list for the UI
        });
    } catch (error) {

        res.status(500).json({ message: 'Server error processing CSV' });
    }
};

module.exports = { bulkUpload };
