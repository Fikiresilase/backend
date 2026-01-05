const axios = require('axios');
const env = require('../../config/env');
const AppError = require('../../shared/errors/AppError');

class AiService {
  constructor() {
    this.baseUrl = env.GEMINI_BASE_URL;
    this.apiKey = env.GEMINI_API_KEY;
  }

  async makeRequest(prompt, apiKey = null) {
    const activeKey = apiKey || this.apiKey;

    if (!activeKey) {
      throw new AppError('Gemini API key is not configured', 500);
    }

    try {
      const response = await axios.post(`${this.baseUrl}?key=${activeKey}`, {
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 8192,
        },
      });

      const data = response.data;
      if (!data.candidates || data.candidates.length === 0) {
        throw new AppError('No response generated from Gemini API', 502);
      }

      const text = data.candidates[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new AppError('Invalid response structure from Gemini API', 502);
      }

      return text;
    } catch (error) {
      const status = error.response?.status || 500;
      const message = error.response?.data?.error?.message || error.message;
      throw new AppError(`Gemini API error: ${message}`, status);
    }
  }

  sanitizeJsonString(text) {
    let result = '';
    let inString = false;
    let isEscaped = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];

      if (inString) {
        if (char === '\\') {
          if (isEscaped) {
            isEscaped = false;
          } else {
            isEscaped = true;
          }
          result += char;
        } else if (char === '"' && !isEscaped) {
          inString = false;
          result += char;
          isEscaped = false;
        } else {
          // Inside string: escape control characters
          if (char === '\n') result += '\\n';
          else if (char === '\r') result += '';
          else if (char === '\t') result += '\\t';
          else if (char.charCodeAt(0) < 32) {
            // Ignore other control chars
          } else {
            result += char;
          }

          if (isEscaped) {
            isEscaped = false;
          }
        }
      } else {
        if (char === '"') {
          inString = true;
        }
        result += char;
      }
    }
    return result;
  }

  parseJsonResponse(text) {
    try {
      // 1. Strip Markdown
      let cleanText = text.replace(/```json\s*|```/g, '').trim();

      // 2. Extract JSON payload
      const firstOpen = cleanText.indexOf('{');
      const lastClose = cleanText.lastIndexOf('}');
      if (firstOpen !== -1 && lastClose !== -1) {
        cleanText = cleanText.substring(firstOpen, lastClose + 1);
      }

      // 3. Sanitize content
      cleanText = this.sanitizeJsonString(cleanText);

      return JSON.parse(cleanText);
    } catch (error) {
      console.error('Failed to parse response:', text);
      throw new AppError(`Failed to parse JSON response: ${error.message}`, 502);
    }
  }

  createSystemPrompt(type) {
    const commonInstructions = `
You are a LeetCode coding pattern expert. Always respond with valid JSON in the exact format specified.
Be concise, accurate, and educational. Focus on helping users understand and practice coding patterns effectively.
`;

    switch (type) {
      case 'explanation':
        return commonInstructions + `
When asked to explain a coding pattern, respond with JSON in this format:
{
  "type": "explanation",
  "pattern": {
    "name": "Pattern Name",
    "description": "Clear, concise explanation of when and why to use this pattern",
    "keyPoints": ["Point 1", "Point 2", "Point 3"],
    "commonMistakes": ["Mistake 1", "Mistake 2"],
    "realWorldApplications": ["Application 1", "Application 2"]
  }
}`;
      case 'example':
        return commonInstructions + `
When asked for practice problems, respond with JSON in this format:
{
  "type": "example",
  "problems": [
    {
      "title": "Problem Title",
      "description": "Clear problem statement",
      "difficulty": "Easy|Medium|Hard",
      "exampleSolution": {
        "javascript": "// JavaScript solution",
        "python": "# Python solution",
        "java": "// Java solution",
        "cpp": "// C++ solution"
      },
      "explanation": "How the solution works",
      "hints": ["Hint 1", "Hint 2"]
    }
  ]
}`;
      case 'evaluation':
        return commonInstructions + `
When evaluating code solutions, respond with JSON in this format:
{
  "type": "evaluation",
  "result": {
    "score": 85,
    "correctness": true,
    "timeComplexity": "O(n)",
    "spaceComplexity": "O(1)",
    "feedback": "Overall assessment",
    "suggestions": ["Suggestion 1"],
    "strengths": ["Strength 1"],
    "improvements": ["Improvement 1"],
    "alternativeSolutions": ["Description"]
  }
}`;
      default:
        return commonInstructions;
    }
  }
}

module.exports = new AiService();
