const aiService = require('./ai.service');

class AiUsecase {
    async explainPattern(pattern, apiKey = null) {
        const systemPrompt = aiService.createSystemPrompt('explanation');
        const userPrompt = `
Explain the "${pattern.name}" coding pattern. 
Current description: ${pattern.description}
Provide a comprehensive explanation with key points, common mistakes, and real-world applications.
Remember to respond with valid JSON only.
`;
        const text = await aiService.makeRequest(`${systemPrompt}\n\n${userPrompt}`, apiKey);
        return aiService.parseJsonResponse(text);
    }

    async getExamples(pattern, apiKey = null) {
        const systemPrompt = aiService.createSystemPrompt('example');
        const userPrompt = `
Generate 1 practice problem for the "${pattern.name}" pattern.
Provide solutions in JavaScript and Python ONLY.

Pattern description: ${pattern.description}

Create a standard difficulty problem that helps users practice this specific pattern.
Ensure the problem has completely working solutions.

IMPORTANT: PROVIDE CODE ONLY. NO COMMENTS.
- Do NOT include any comments in the code.
- Do NOT include step-by-step text walkthroughs.
- Keep the solution clean and minimal.

Target audience: Developers reviewing algorithms.

CRITICAL JSON FORMATTING INSTRUCTIONS:
1. Respond with VALID JSON only.
2. Properly escape ALL double quotes within string values.
3. Ensure no trailing commas.
`;
        const text = await aiService.makeRequest(`${systemPrompt}\n\n${userPrompt}`, apiKey);
        return aiService.parseJsonResponse(text);
    }

    async evaluateSolution(pattern, code, language, problemContext, apiKey = null) {
        const systemPrompt = aiService.createSystemPrompt('evaluation');
        const userPrompt = `
Evaluate this ${language} solution for the "${pattern.name}" pattern:
${problemContext ? `Problem Context: ${problemContext}\n\n` : ''}
Code to evaluate:
\`\`\`${language}
${code}
\`\`\`
Pattern: ${pattern.name}
Description: ${pattern.description}
Evaluate for correctness, efficiency, code quality, and adherence to the pattern.
Remember to respond with valid JSON only.
`;
        const text = await aiService.makeRequest(`${systemPrompt}\n\n${userPrompt}`, apiKey);
        return aiService.parseJsonResponse(text);
    }

    async askQuestion(question, pattern, context, apiKey = null) {
        let contextText = '';
        if (context?.currentCode) {
            contextText += `\nCurrent code (${context.language || 'unknown'}):\n\`\`\`\n${context.currentCode}\n\`\`\`\n`;
        }

        const prompt = `
You are a LeetCode coding pattern expert helping with the "${pattern.name}" pattern.
Pattern description: ${pattern.description}
${contextText}
User question: ${question}
Provide a helpful, educational response. Be concise but thorough.
Respond with plain text (not JSON).
`;
        return aiService.makeRequest(prompt, apiKey);
    }
}

module.exports = new AiUsecase();
