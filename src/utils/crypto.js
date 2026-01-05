const bcrypt = require('bcrypt');

const cryptoUtils = {
    hashPassword: async (password) => {
        const salt = await bcrypt.genSalt(10);
        return bcrypt.hash(password, salt);
    },

    comparePassword: async (password, hashedPassword) => {
        return bcrypt.compare(password, hashedPassword);
    },
};

module.exports = cryptoUtils;
