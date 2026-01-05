const mongoose = require('mongoose');
const app = require('./app');
const env = require('./config/env');
const logger = require('./utils/logger');

// Database connection
const connectDB = async () => {
    try {
        if (!env.MONGODB_URI) {
            logger.warn('MONGODB_URI is not defined. Database features will be disabled.');
            return;
        }
        await mongoose.connect(env.MONGODB_URI);
        logger.info('MongoDB connected successfully');
    } catch (error) {
        logger.error('MongoDB connection error:', error);
        process.exit(1);
    }
};

const port = env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    const server = app.listen(port, () => {
        logger.info(`Server running in ${env.NODE_ENV} mode on port ${port}`);
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (err) => {
        logger.error('UNHANDLED REJECTION! 💥 Shutting down...');
        logger.error(err.name, err.message);
        server.close(() => {
            process.exit(1);
        });
    });
};

startServer();
