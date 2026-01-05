require('dotenv').config();

const env = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: process.env.PORT || 5000,
    MONGODB_URI: process.env.MONGODB_URI,
    JWT_SECRET: process.env.JWT_SECRET || 'your-super-secret-key',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_BASE_URL: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
};

// Simple validation
Object.entries(env).forEach(([key, value]) => {
    if (value === undefined && key !== 'MONGODB_URI' && key !== 'GEMINI_API_KEY') {
        console.warn(`Warning: Environment variable ${key} is not defined.`);
    }
});

module.exports = env;
