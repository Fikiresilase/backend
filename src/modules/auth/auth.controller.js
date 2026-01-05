const authService = require('./auth.service');
const ApiResponse = require('../../shared/response/apiResponse');

class AuthController {
    async register(req, res, next) {
        try {
            const { email, password } = req.body;
            const result = await authService.register(email, password);
            res.status(201).json(ApiResponse.success('User registered successfully', result));
        } catch (error) {
            next(error);
        }
    }

    async login(req, res, next) {
        try {
            const { email, password } = req.body;
            const result = await authService.login(email, password);
            res.status(200).json(ApiResponse.success('Logged in successfully', result));
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AuthController();
