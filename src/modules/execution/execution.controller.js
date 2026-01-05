const executionService = require('./execution.service');

class ExecutionController {
    constructor() {
        this.run = this.run.bind(this);
    }

    async run(req, res, next) {
        try {
            const { language, code, stdin } = req.body;

            if (!language || !code) {
                return res.status(400).json({
                    success: false,
                    message: 'Language and code are required'
                });
            }

            const result = await executionService.executeCode(language, code, stdin);

            res.status(200).json({
                success: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ExecutionController();
