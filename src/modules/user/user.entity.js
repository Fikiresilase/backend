const mongoose = require('mongoose');
const cryptoUtils = require('../../utils/crypto');

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 8,
        select: false,
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user',
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    this.password = await cryptoUtils.hashPassword(this.password);
    next();
});

userSchema.methods.comparePassword = async function (candidatePassword, userPassword) {
    return cryptoUtils.comparePassword(candidatePassword, userPassword);
};

const User = mongoose.model('User', userSchema);

module.exports = User;
