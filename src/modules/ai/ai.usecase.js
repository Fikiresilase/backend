const aiService = require('./ai.service');
const aiAgent = require('./ai.agent');
const AiExplanation = require('./aiExplanation.entity');

class AiUsecase {
    async explainPattern(pattern, apiKey = null) {
        // 1. Check cache first
        try {
            const cached = await AiExplanation.findOne({ patternId: pattern.id });
            if (cached) {
                console.log(`[AiUsecase] Serving "${pattern.name}" explanation from cache`);
                return cached.content;
            }
        } catch (error) {
            console.error('[AiUsecase] Cache lookup failed:', error.message);
            // Continue to AI if cache fails
        }

        // 2. Query AI
        const systemInstruction = aiService.createSystemPrompt('explanation');
        const userPrompt = `Provide a clear and educational explanation for the "${pattern.name}" coding pattern. Existing info: ${pattern.description}`;
        const text = await aiService.makeRequest(userPrompt, systemInstruction, apiKey);
        const result = aiService.parseJsonResponse(text);

        // 3. Save to cache asynchronously (don't block response)
        AiExplanation.findOneAndUpdate(
            { patternId: pattern.id },
            {
                patternId: pattern.id,
                patternName: pattern.name,
                content: result
            },
            { upsert: true, new: true }
        ).catch(err => console.error('[AiUsecase] Failed to save to cache:', err.message));

        return result;
    }

    async getExamples(pattern, apiKey = null) {
        const systemInstruction = aiService.createSystemPrompt('example');
        const userPrompt = `Generate a high-quality practice problem for the "${pattern.name}" pattern with solutions in JavaScript and Python.`;
        const text = await aiService.makeRequest(userPrompt, systemInstruction, apiKey);
        return aiService.parseJsonResponse(text);
    }

    async evaluateSolution(pattern, code, language, problemContext, apiKey = null) {
        const systemInstruction = aiService.createSystemPrompt('evaluation');
        const userPrompt = `Evaluate this ${language} solution for "${pattern.name}".
${problemContext ? `Context: ${problemContext}\n` : ''}
Code:
\`\`\`${language}
${code}
\`\`\``;
        const text = await aiService.makeRequest(userPrompt, systemInstruction, apiKey);
        return aiService.parseJsonResponse(text);
    }

    async askQuestion(question, pattern, context, apiKey = null) {
        let contextText = '';
        if (context?.currentCode) {
            contextText += `Code (${context.language || 'unknown'}):\n${context.currentCode}\n`;
        }

        const systemInstruction = `You are an expert on the "${pattern.name}" pattern. Be concise. Plain text only.`;
        const userPrompt = `${contextText}Question: ${question}`;

        return aiService.makeRequest(userPrompt, systemInstruction, apiKey);
    }

    async generateVisualization(patternName, patternDescription, apiKey = null) {
        return aiAgent.generateVisualization(patternName, patternDescription, apiKey);
    }
}

module.exports = new AiUsecase();
