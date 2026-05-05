# Leave Tracker — Backend

REST API for the Leave & Time-Off Tracker application. Built with Node.js, Express, MongoDB (Mongoose), and JWT authentication.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| File Upload | Multer (CSV bulk upload) |
| CSV Parsing | csv-parse |
| Dev Server | Nodemon |
| Testing | Jest + Supertest + fast-check |

---

## Getting Started

### Prerequisites
- Node.js >= 18
- MongoDB Atlas account (or local MongoDB)

### Installation

```bash
# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET, PORT
```

### Environment Variables

```env
PORT=9000
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/leave-tracker
JWT_SECRET=your_jwt_secret_key
NODE_ENV=development
```
 i know it is confidential but it just for  logins
MONGO_URI=mongodb+srv://sarveshdb_global:Sarsar%40098@sarveshcluster.zaf6xtu.mongodb.net/leave-tracker

### Run

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start

# Seed database (3 managers, 20 employees, 27 leave requests)
npm run seed

# Run tests
npm test
```

---

## Project Structure

```
leave-tracker-backend/
├── config/
│   └── db.js                    # MongoDB connection
├── controllers/
│   ├── authController.js        # Login, profile, notifications
│   ├── leaveController.js       # Apply, history, balance, cancel
│   ├── managerController.js     # Approve, reject, employees, bulk upload
│   └── bulkController.js        # CSV bulk employee upload handler
├── middleware/
│   ├── authMiddleware.js        # JWT verification (protect)
│   ├── roleMiddleware.js        # Role-based access guard
│   └── uploadMiddleware.js      # Multer CSV config
├── models/
│   ├── User.js                  # Employee & Manager schema
│   └── LeaveRequest.js          # Leave request schema
├── routes/
│   ├── authRoutes.js
│   ├── leaveRoutes.js
│   └── managerRoutes.js
├── seed/
│   └── seed.js                  # Database seeder
├── utils/
│   └── workingDays.js           # Weekend-excluding day calculator
├── server.js                    # App entry point
└── .env                         # Environment variables (not committed)
```

---

## API Endpoints

### Auth — `/api/auth`

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/login` | Public | Login, returns JWT + user |
| GET | `/me` | Auth | Get current user profile |
| PATCH | `/profile` | Auth | Update name or password |
| GET | `/managers` | Auth | List all managers |
| GET | `/notifications` | Auth | Get user notifications |
| PATCH | `/notifications/read` | Auth | Mark all notifications read |

### Leave — `/api/leave`

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/apply` | Employee | Submit leave request |
| GET | `/my` | Employee | Leave history with filters |
| GET | `/balance` | Employee | Current leave balance |
| GET | `/calendar` | Auth | Team calendar (2 weeks) |
| PATCH | `/:id/cancel` | Employee | Cancel a pending request |

### Manager — `/api/manager`

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/pending` | Manager | All pending requests |
| PATCH | `/:id/approve` | Manager | Approve a request |
| PATCH | `/:id/reject` | Manager | Reject a request |
| GET | `/history` | Manager | All actioned requests |
| GET | `/employees` | Manager | All employees + balances |
| POST | `/add-employee` | Manager | Create single employee |
| POST | `/bulk-upload` | Manager | CSV bulk employee upload |
| PATCH | `/balance/:employeeId` | Manager | Adjust employee balance |
| POST | `/balance/reset-all` | Manager | Year-end balance reset |

---

## Testing

```bash
npm test
```

Uses Jest + Supertest for integration tests and fast-check for property-based tests on the `workingDays` utility.
