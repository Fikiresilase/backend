const axios = require('axios');
const env = require('../../config/env');
const AppError = require('../../shared/errors/AppError');

class AiService {
  constructor() {
    this.baseUrl = env.GEMINI_BASE_URL;
    this.apiKey = env.GEMINI_API_KEY;
    this.cache = new Map();
    this.cacheTTL = 1000 * 60 * 60 * 24; // 24 hours (increased from 1 hour)
    this.maxRetries = 5; // Increased for 429 errors
    this.retryDelay = 1000; // Start with 1 second

    // Request queue for rate limiting
    this.requestQueue = [];
    this.isProcessingQueue = false;
    this.minRequestInterval = 2000; // Minimum 2 seconds between requests (to avoid 429)
    this.lastRequestTime = 0;

    // Track in-flight requests to prevent duplicates
    this.inflightRequests = new Map();
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Add jitter to retry delays to prevent thundering herd
  getRetryDelay(attempt, is429 = false) {
    // For 429 errors, use much longer delays
    const baseDelay = is429 ? 5000 : this.retryDelay;
    const exponentialDelay = baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 1000; // Add up to 1 second of jitter
    return Math.min(exponentialDelay + jitter, 60000); // Cap at 60 seconds
  }

  // Queue-based request throttling
  async queueRequest(requestFn) {
    return new Promise((resolve, reject) => {
      this.requestQueue.push({ requestFn, resolve, reject });
      this.processQueue();
    });
  }

  async processQueue() {
    if (this.isProcessingQueue || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0) {
      const now = Date.now();
      const timeSinceLastRequest = now - this.lastRequestTime;

      // Wait if we haven't met the minimum interval
      if (timeSinceLastRequest < this.minRequestInterval) {
        await this.sleep(this.minRequestInterval - timeSinceLastRequest);
      }

      const { requestFn, resolve, reject } = this.requestQueue.shift();
      this.lastRequestTime = Date.now();

      try {
        const result = await requestFn();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    }

    this.isProcessingQueue = false;
  }

  async makeRequest(prompt, systemInstruction = '', apiKey = null) {
    const activeKey = apiKey || this.apiKey;

    if (!activeKey) {
      throw new AppError('Gemini API key is not configured', 500);
    }

    // Check cache for non-evaluation requests
    const cacheKey = `${systemInstruction}:${prompt}`;
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTTL) {
        console.log('✓ Serving from cache');
        return cached.data;
      }
      this.cache.delete(cacheKey);
    }

    // Check if there's already an in-flight request for this exact query
    if (this.inflightRequests.has(cacheKey)) {
      console.log('⏳ Waiting for in-flight request');
      return this.inflightRequests.get(cacheKey);
    }

    // Create the request promise and track it
    const requestPromise = (async () => {
      let lastError;
      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        try {
          if (attempt > 0) {
            const is429 = lastError?.statusCode === 429;
            const delay = this.getRetryDelay(attempt, is429);
            console.log(`🔄 Retry ${attempt}/${this.maxRetries} after ${Math.round(delay)}ms (${is429 ? 'rate limit' : 'other error'})`);
            await this.sleep(delay);
          }

          const body = {
            contents: [{
              parts: [{
                text: prompt
              }]
            }],
            generationConfig: {
              temperature: 0.7,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 4096, // Increased to prevent truncation
              response_mime_type: "application/json",
            },
          };

          if (systemInstruction) {
            body.system_instruction = {
              parts: [{ text: systemInstruction }]
            };
          }

          // Use request queue to throttle API calls
          const response = await this.queueRequest(() =>
            axios.post(`${this.baseUrl}?key=${activeKey}`, body)
          );

          const data = response.data;
          if (!data.candidates || data.candidates.length === 0) {
            throw new AppError('No response generated from Gemini API', 502);
          }

          const text = data.candidates[0]?.content?.parts?.[0]?.text;
          if (!text) {
            const candidate = data.candidates[0];
            if (candidate?.finishReason === 'SAFETY') {
              throw new AppError('Gemini API blocked the response due to safety filters.', 400);
            }
            throw new AppError('Invalid response structure from Gemini API', 502);
          }

          // Cache the response
          this.cache.set(cacheKey, {
            data: text,
            timestamp: Date.now()
          });

          console.log(`✓ API request successful (cache size: ${this.cache.size})`);
          return text;
        } catch (error) {
          const status = error.response?.status || 500;
          const message = error.response?.data?.error?.message || error.message;
          lastError = new AppError(`Gemini API error: ${message}`, status);

          // Retry on 503 (overloaded) or 429 (rate limit)
          if (status === 503 || status === 429) {
            if (attempt < this.maxRetries) {
              console.log(`⚠️ ${status === 429 ? 'Rate limited' : 'API overloaded'}, retrying...`);
              continue;
            }
          }

          // Don't retry on other errors
          throw lastError;
        }
      }

      throw lastError;
    })();

    // Track this request
    this.inflightRequests.set(cacheKey, requestPromise);

    try {
      const result = await requestPromise;
      return result;
    } finally {
      // Clean up in-flight tracking
      this.inflightRequests.delete(cacheKey);
    }
  }

  async makeRequestWithTools(conversationHistory, systemInstruction = '', tools = null, apiKey = null) {
    const activeKey = apiKey || this.apiKey;

    if (!activeKey) {
      throw new AppError('Gemini API key is not configured', 500);
    }

    let lastError;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          const is429 = lastError?.statusCode === 429;
          const delay = this.getRetryDelay(attempt, is429);
          console.log(`🔄 Retry ${attempt}/${this.maxRetries} after ${Math.round(delay)}ms (${is429 ? 'rate limit' : 'other error'})`);
          await this.sleep(delay);
        }

        const body = {
          contents: conversationHistory,
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 4096,
          },
        };

        if (systemInstruction) {
          body.system_instruction = {
            parts: [{ text: systemInstruction }]
          };
        }

        if (tools) {
          body.tools = [tools];
        }

        // Use request queue to throttle API calls
        const response = await this.queueRequest(() =>
          axios.post(`${this.baseUrl}?key=${activeKey}`, body)
        );

        const data = response.data;
        if (!data.candidates || data.candidates.length === 0) {
          throw new AppError('No response generated from Gemini API', 502);
        }

        const candidate = data.candidates[0];
        const content = candidate.content;

        // Check if content and parts exist
        if (!content || !content.parts || !Array.isArray(content.parts)) {
          const finishReason = candidate.finishReason;
          const safetyRatings = candidate.safetyRatings;

          console.error('Invalid Gemini response structure:', {
            hasContent: !!content,
            hasParts: !!content?.parts,
            finishReason,
            safetyRatings: JSON.stringify(safetyRatings)
          });

          if (finishReason === 'SAFETY') {
            throw new AppError('Gemini API blocked the response due to safety filters. Try a different pattern or description.', 400);
          }

          throw new AppError('Invalid response structure from Gemini API', 502);
        }

        // Extract function calls if present
        console.log('[AiService] Parts count:', content.parts.length);
        const functionCalls = content.parts
          .filter(part => {
            const isFc = !!part.functionCall;
            if (isFc) console.log('[AiService] Found function call:', part.functionCall.name);
            return isFc;
          })
          .map(part => ({
            function: {
              name: part.functionCall.name,
              args: part.functionCall.args
            }
          }));

        console.log(`✓ Tool request successful (queue: ${this.requestQueue.length})`);
        return {
          text: content.parts.find(p => p.text)?.text || '',
          functionCalls: functionCalls.length > 0 ? functionCalls : null
        };
      } catch (error) {
        const status = error.response?.status || 500;
        const message = error.response?.data?.error?.message || error.message;
        lastError = new AppError(`Gemini API error: ${message}`, status);

        console.error('Gemini API Error Details:', {
          status,
          message,
          attempt,
          responseData: error.response?.data
        });

        // Retry on 503 (overloaded) or 429 (rate limit)
        if (status === 503 || status === 429) {
          if (attempt < this.maxRetries) {
            console.log(`⚠️ ${status === 429 ? 'Rate limited' : 'API overloaded'}, retrying...`);
            continue;
          }
        }

        // Don't retry on other errors
        throw lastError;
      }
    }

    throw lastError;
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

    // Close unterminated strings
    if (inString) {
      result += '"';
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
    const common = `You are a LeetCode expert. 
Be concise but thorough. Focus on clarity and education.
Use clear sentences and organized bullet points.
Respond ONLY with VALID JSON.`;

    switch (type) {
      case 'explanation':
        return `${common}
Explain the pattern clearly.
Format:
{
  "type": "explanation",
  "pattern": {
    "name": "string",
    "description": "Clear, concise overview (approx 3-4 sentences)",
    "keyPoints": ["Key technical point 1", "Key technical point 2", "Key technical point 3"],
    "commonMistakes": ["Common error 1", "Common error 2"],
    "realWorldApplications": ["Relevant application 1", "Relevant application 2"]
  }
}`;
      case 'example':
        return `${common}
Generate 1 high-quality practice problem.

IMPORTANT: In the description field, avoid using special characters like backticks, asterisks for markdown formatting. Use plain text only.

Format:
{
  "type": "example",
  "problems": [
    {
      "title": "Problem Title",
      "description": "Detailed problem statement without markdown formatting",
      "difficulty": "Easy|Medium|Hard",
      "exampleSolution": {
        "javascript": "string",
        "python": "string"
      },
      "explanation": "Brief step-by-step logic",
      "hints": ["Helpful hint 1", "Helpful hint 2"]
    }
  ]
}`;
      case 'evaluation':
        return `${common}
Provide constructive and specific feedback.
Format:
{
  "type": "evaluation",
  "result": {
    "score": number,
    "correctness": boolean,
    "timeComplexity": "O(?)",
    "spaceComplexity": "O(?)",
    "feedback": "Balanced assessment of the solution",
    "suggestions": ["Specific improvement"],
    "strengths": ["What was done well"],
    "improvements": ["What to fix"],
    "alternativeSolutions": ["Brief alternative approach name"]
  }
}`;
      default:
        return common;
    }
  }
}

module.exports = new AiService();
