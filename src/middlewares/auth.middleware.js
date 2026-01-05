const jwtUtils = require('../utils/jwt');
const AppError = require('../shared/errors/AppError');
const ApiResponse = require('../shared/response/apiResponse');

const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next(new AppError('No token provided', 401));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwtUtils.verifyToken(token);

    if (!decoded) {
        return next(new AppError('Invalid or expired token', 401));
    }

    req.user = decoded;
    next();
};

const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return next(new AppError('Unauthorized access', 403));
        }
        next();
    };
};

module.exports = {
    authMiddleware,
    protect: authMiddleware,
    authorize,
};
