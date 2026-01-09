const aiUsecase = require('./ai.usecase');
const ApiResponse = require('../../shared/response/apiResponse');

class AiController {
    async explain(req, res, next) {
        try {
            const { pattern, apiKey } = req.body;
            const result = await aiUsecase.explainPattern(pattern, apiKey);
            res.status(200).json(ApiResponse.success('Pattern explanation generated', result));
        } catch (error) {
            next(error);
        }
    }

    async examples(req, res, next) {
        try {
            const { pattern, apiKey } = req.body;
            const result = await aiUsecase.getExamples(pattern, apiKey);
            res.status(200).json(ApiResponse.success('Practice problems generated', result));
        } catch (error) {
            next(error);
        }
    }

    async evaluate(req, res, next) {
        try {
            const { pattern, code, language, problemContext, apiKey } = req.body;
            const result = await aiUsecase.evaluateSolution(pattern, code, language, problemContext, apiKey);
            res.status(200).json(ApiResponse.success('Solution evaluation completed', result));
        } catch (error) {
            next(error);
        }
    }

    async ask(req, res, next) {
        try {
            const { question, pattern, context, apiKey } = req.body;
            const result = await aiUsecase.askQuestion(question, pattern, context, apiKey);
            res.status(200).json(ApiResponse.success('Answer generated', result));
        } catch (error) {
            next(error);
        }
    }

    async visualize(req, res, next) {
        try {
            const { patternName, patternDescription, apiKey } = req.body;
            const result = await aiUsecase.generateVisualization(patternName, patternDescription, apiKey);
            res.status(200).json(ApiResponse.success('Visual trace generated', result));
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AiController();
