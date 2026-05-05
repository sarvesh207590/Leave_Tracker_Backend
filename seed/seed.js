require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const LeaveRequest = require('../models/LeaveRequest');

// ─── Seed Data Definitions ────────────────────────────────────────────────────

const managerNames = ['Rajesh Kumar', 'Priya Sharma', 'Amit Verma'];

const employeeNames = [
    'Ananya Singh', 'Rohan Mehta', 'Sneha Patel', 'Vikram Nair',
    'Pooja Iyer', 'Arjun Gupta', 'Kavya Reddy', 'Suresh Rao',
    'Divya Joshi', 'Nikhil Desai', 'Meera Pillai', 'Rahul Tiwari',
    'Swati Bose', 'Karan Malhotra', 'Deepa Nambiar', 'Aditya Shah',
    'Ritu Saxena', 'Manish Pandey', 'Lakshmi Menon', 'Sanjay Dubey',
];

const leaveTypes = ['Sick', 'Casual', 'WFH', 'Comp-off'];
const statuses = ['Pending', 'Approved', 'Rejected'];

// Realistic leave balance ranges per type
const balanceRange = {
    Sick: [5, 10],
    Casual: [4, 10],
    WFH: [8, 15],
    'Comp-off': [1, 5],
};

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Generate a random date within a range
const randomDate = (start, end) => {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
};

// ─── Main Seed Function ───────────────────────────────────────────────────────

const seed = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // ── Clear existing data (idempotent) ──────────────────────────────────
        await User.deleteMany({});
        await LeaveRequest.deleteMany({});
        console.log('Cleared existing data');

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('password123', salt);

        // ── Create 3 managers ─────────────────────────────────────────────────
        const managers = await User.insertMany(
            managerNames.map((name, i) => ({
                name,
                email: `manager${i + 1}@company.com`,
                password: hashedPassword,
                role: 'manager',
                leaveBalance: {
                    Sick: randomInt(...balanceRange.Sick),
                    Casual: randomInt(...balanceRange.Casual),
                    WFH: randomInt(...balanceRange.WFH),
                    'Comp-off': randomInt(...balanceRange['Comp-off']),
                },
            }))
        );
        console.log(`Created ${managers.length} managers`);

        // ── Create 20 employees ───────────────────────────────────────────────
        const employees = await User.insertMany(
            employeeNames.map((name, i) => ({
                name,
                email: `employee${i + 1}@company.com`,
                password: hashedPassword,
                role: 'employee',
                leaveBalance: {
                    Sick: randomInt(...balanceRange.Sick),
                    Casual: randomInt(...balanceRange.Casual),
                    WFH: randomInt(...balanceRange.WFH),
                    'Comp-off': randomInt(...balanceRange['Comp-off']),
                },
            }))
        );
        console.log(`Created ${employees.length} employees`);

        // ── Create 27 leave requests ──────────────────────────────────────────
        const leaveRequests = [];
        const now = new Date();
        const sixMonthsAgo = new Date(now);
        sixMonthsAgo.setMonth(now.getMonth() - 6);

        for (let i = 0; i < 27; i++) {
            const employee = randomItem(employees);
            const manager = randomItem(managers);
            const leaveType = randomItem(leaveTypes);
            const status = randomItem(statuses);

            // Generate a start date in the past 6 months
            const startDate = randomDate(sixMonthsAgo, now);
            // End date is 1–5 days after start
            const endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + randomInt(1, 5));

            // Calculate working days (simple inline version for seed)
            let workingDays = 0;
            const cur = new Date(startDate);
            while (cur <= endDate) {
                const day = cur.getDay();
                if (day !== 0 && day !== 6) workingDays++;
                cur.setDate(cur.getDate() + 1);
            }
            if (workingDays === 0) workingDays = 1;

            const request = {
                userId: employee._id,
                leaveType,
                startDate,
                endDate,
                workingDays,
                reason: `${leaveType} leave request #${i + 1}`,
                status,
                managerId: manager._id,
                managerComment: status !== 'Pending' ? `${status} by manager` : '',
                actionDate: status !== 'Pending' ? new Date() : null,
            };

            leaveRequests.push(request);
        }

        await LeaveRequest.insertMany(leaveRequests);
        console.log(`Created ${leaveRequests.length} leave requests`);

        console.log('\n✅ Seed complete!');
        console.log('─────────────────────────────────────');
        console.log('Test credentials (all passwords: password123)');
        console.log('Managers:');
        managers.forEach(m => console.log(`  ${m.email}  [manager]`));
        console.log('Employees (sample):');
        employees.slice(0, 3).forEach(e => console.log(`  ${e.email}  [employee]`));
        console.log('─────────────────────────────────────');

        await mongoose.connection.close();
        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
};

seed();
