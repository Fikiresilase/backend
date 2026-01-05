const User = require('../user/user.entity');
const jwtUtils = require('../../utils/jwt');
const AppError = require('../../shared/errors/AppError');

class AuthService {
    async register(email, password) {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            throw new AppError('Email already registered', 400);
        }

        const user = await User.create({ email, password });
        const token = jwtUtils.generateToken({ id: user._id, role: user.role });

        return { user, token };
    }

    async login(email, password) {
        const user = await User.findOne({ email }).select('+password');
        if (!user || !(await user.comparePassword(password, user.password))) {
            throw new AppError('Invalid email or password', 401);
        }

        const token = jwtUtils.generateToken({ id: user._id, role: user.role });
        user.password = undefined;

        return { user, token };
    }
}

module.exports = new AuthService();
