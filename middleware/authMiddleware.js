const jwt = require('jsonwebtoken');

/**
 * authMiddleware
 * Verifies the JWT from the Authorization header.
 * Attaches req.user = { id, role } on success.
 * Returns 401 if the token is missing or invalid.
 */
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;

    // Expect header format: "Bearer <token>"
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'No token provided, authorization denied' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        // Attach decoded payload to request for downstream use
        req.user = { id: decoded.id, role: decoded.role };
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Token is invalid or expired' });
    }
};

module.exports = authMiddleware;
