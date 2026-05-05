# Database Schema

MongoDB database: `leave-tracker`

---

## User

Collection: `users`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | String | ✅ | Trimmed |
| `email` | String | ✅ | Unique, lowercase, validated format |
| `password` | String | ✅ | bcrypt hashed (min 6 chars) |
| `role` | String | ✅ | `"employee"` \| `"manager"`, default `"employee"` |
| `leaveBalance.Sick` | Number | — | Default `10` |
| `leaveBalance.Casual` | Number | — | Default `10` |
| `leaveBalance.WFH` | Number | — | Default `15` |
| `leaveBalance.Comp-off` | Number | — | Default `5` |
| `notifications` | Array | — | In-app notification objects |
| `notifications[].message` | String | ✅ | Notification text |
| `notifications[].read` | Boolean | — | Default `false` |
| `notifications[].createdAt` | Date | — | Default `Date.now` |
| `createdAt` | Date | — | Auto (timestamps) |
| `updatedAt` | Date | — | Auto (timestamps) |

### Mongoose Schema (simplified)

```js
{
  name:         { type: String, required: true, trim: true },
  email:        { type: String, required: true, unique: true, lowercase: true },
  password:     { type: String, required: true, minlength: 6 },
  role:         { type: String, enum: ['employee', 'manager'], default: 'employee' },
  leaveBalance: {
    Sick:     { type: Number, default: 10 },
    Casual:   { type: Number, default: 10 },
    WFH:      { type: Number, default: 15 },
    'Comp-off': { type: Number, default: 5 },
  },
  notifications: [{
    message:   { type: String, required: true },
    read:      { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  }],
}
```

### Hooks & Methods
- **Pre-save hook**: hashes password with bcrypt (salt rounds: 10) before storing
- **`matchPassword(plain)`**: compares plain-text password against stored hash

---

## LeaveRequest

Collection: `leaverequests`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `userId` | ObjectId → User | ✅ | Employee who submitted |
| `leaveType` | String | ✅ | `"Sick"` \| `"Casual"` \| `"WFH"` \| `"Comp-off"` |
| `startDate` | Date | ✅ | |
| `endDate` | Date | ✅ | |
| `workingDays` | Number | ✅ | Server-calculated, excludes weekends, min 1 |
| `reason` | String | ✅ | Trimmed |
| `status` | String | — | `"Pending"` \| `"Approved"` \| `"Rejected"` \| `"Cancelled"`, default `"Pending"` |
| `managerId` | ObjectId → User | ✅ | Manager assigned to review |
| `managerComment` | String | — | Optional comment on action, default `""` |
| `actionDate` | Date | — | Set when manager approves/rejects, default `null` |
| `createdAt` | Date | — | Auto (timestamps) |
| `updatedAt` | Date | — | Auto (timestamps) |

### Mongoose Schema (simplified)

```js
{
  userId:         { type: ObjectId, ref: 'User', required: true },
  leaveType:      { type: String, enum: ['Sick', 'Casual', 'WFH', 'Comp-off'], required: true },
  startDate:      { type: Date, required: true },
  endDate:        { type: Date, required: true },
  workingDays:    { type: Number, required: true, min: 1 },
  reason:         { type: String, required: true, trim: true },
  status:         { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending' },
  managerId:      { type: ObjectId, ref: 'User', required: true },
  managerComment: { type: String, trim: true, default: '' },
  actionDate:     { type: Date, default: null },
}
```

---

## Relationships

```
User (manager) ──< LeaveRequest.managerId
User (employee) ──< LeaveRequest.userId
```

- One manager can have many leave requests assigned
- One employee can have many leave requests
- Leave balance is stored on the User document and decremented on approval
