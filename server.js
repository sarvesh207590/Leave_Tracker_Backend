require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

// Import routes
const authRoutes = require('./routes/authRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const managerRoutes = require('./routes/managerRoutes');

const app = express();

// Connect to MongoDB
connectDB();

// ─── Middleware ───────────────────────────────────────────────────────────────

// Build allowed origins list.
// CLIENT_URL can be a comma-separated list of URLs.
// In development, allow any localhost port.
// Always allow *.vercel.app for preview deployments.
const clientOrigins = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map(o => o.trim())
    : [];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (curl, Postman, server-to-server)
        if (!origin) return callback(null, true);

        const isLocalhost = /^http:\/\/localhost:\d+$/.test(origin);
        const isVercel = /\.vercel\.app$/.test(origin);
        const isAllowed = clientOrigins.includes(origin);

        if (isLocalhost || isVercel || isAllowed) {
            return callback(null, true);
        }
        callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
}));

// Parse incoming JSON request bodies
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────

app.use('/api/auth', authRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/manager', managerRoutes);

// Health check
app.get('/', (req, res) => {
    res.json({ message: 'Leave Tracker API is running' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
    res.status(500).json({ message: 'Internal server error' });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
// Only listen when running locally — Vercel handles this in serverless mode.
if (process.env.NODE_ENV !== 'production') {
    const PORT = process.env.PORT || 9000;
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;
