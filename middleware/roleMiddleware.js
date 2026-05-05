/**
 * requireRole
 * Factory function that returns middleware enforcing a specific role.
 * Must be used AFTER authMiddleware (which sets req.user).
 *
 * Usage: router.get('/pending', authMiddleware, requireRole('manager'), handler)
 *
 * @param {string} role - The required role ('employee' or 'manager')
 */
const requireRole = (role) => {
    return (req, res, next) => {
        if (!req.user || req.user.role !== role) {
            return res.status(403).json({
                message: `Access denied. Only ${role}s can access this resource.`,
            });
        }
        next();
    };
};

module.exports = requireRole;
