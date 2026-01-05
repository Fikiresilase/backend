const ApiResponse = require('../shared/response/apiResponse');
const logger = require('../utils/logger');

const errorMiddleware = (err, req, res, next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    logger.error(`${err.statusCode} - ${err.message} - ${req.originalUrl} - ${req.method} - ${req.ip}`);

    if (process.env.NODE_ENV === 'development') {
        res.status(err.statusCode).json({
            success: false,
            status: err.status,
            error: err,
            message: err.message,
            stack: err.stack,
        });
    } else {
        // Production: don't leak error details
        if (err.isOperational) {
            res.status(err.statusCode).json(ApiResponse.error(err.message));
        } else {
            res.status(500).json(ApiResponse.error('Something went very wrong!'));
        }
    }
};

module.exports = errorMiddleware;
