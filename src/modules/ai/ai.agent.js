const aiService = require('./ai.service');
const executionService = require('../execution/execution.service');
const AppError = require('../../shared/errors/AppError');

class AiAgent {
    constructor() {
        this.maxIterations = 5; // Prevent infinite loops
    }

    /**
     * Tool definitions for Gemini Function Calling
     */
    getToolDefinitions() {
        return {
            function_declarations: [
                {
                    name: 'code_executor',
                    description: 'Execute JavaScript or Python code to verify pattern logic and capture execution traces.',
                    parameters: {
                        type: 'object',
                        properties: {
                            language: {
                                type: 'string',
                                enum: ['javascript', 'python'],
                                description: 'Programming language to execute'
                            },
                            code: {
                                type: 'string',
                                description: 'The code to execute. Should include console.log statements to trace execution.'
                            }
                        },
                        required: ['language', 'code']
                    }
                },
                {
                    name: 'submit_visual_trace',
                    description: 'Submit the finalized visual trace data for rendering. This is the final step after verifying logic.',
                    parameters: {
                        type: 'object',
                        properties: {
                            dataType: {
                                type: 'string',
                                enum: ['ARRAY', 'TREE', 'LINKED_LIST', 'STRING'],
                                description: 'Type of data structure being visualized'
                            },
                            initialData: {
                                type: 'object',
                                description: 'Initial state of the data structure. For ARRAY: {elements: [...]}, for TREE: {root: {...}}'
                            },
                            steps: {
                                type: 'array',
                                description: 'Array of execution steps showing state changes',
                                items: {
                                    type: 'object',
                                    properties: {
                                        description: {
                                            type: 'string',
                                            description: 'Human-readable explanation of this step'
                                        },
                                        highlights: {
                                            type: 'array',
                                            description: 'Array indices or node IDs to highlight',
                                            items: { type: 'string' }
                                        },
                                        pointers: {
                                            type: 'object',
                                            description: 'Current pointer positions. Keys are pointer names, values are indices/node IDs'
                                        },
                                        trackers: {
                                            type: 'object',
                                            description: 'Variable values to track (e.g., currentSum, maxValue)'
                                        }
                                    },
                                    required: ['description']
                                }
                            },
                            finalResult: {
                                type: 'object',
                                description: 'Final result or output of the pattern execution'
                            }
                        },
                        required: ['dataType', 'initialData', 'steps']
                    }
                }
            ]
        };
    }

    /**
     * Execute a tool call requested by the AI
     */
    async executeToolCall(toolCall) {
        const { name, args } = toolCall.function;

        // Normalize tool name to lowercase and remove underscores for matching
        const normalizedName = name.toLowerCase().replace(/[_\s]/g, '');

        if (normalizedName === 'codeexecutor') {
            return await this.executeCode(args);
        } else if (normalizedName === 'submitvisualtrace' || normalizedName.includes('submitvisualtrace')) {
            return this.submitTrace(args);
        } else {
            console.error(`Unknown tool called: ${name}`);
            throw new AppError(`Unknown tool: ${name}. Available tools: code_executor, submit_visual_trace`, 400);
        }
    }

    /**
     * Execute code via Piston API
     */
    async executeCode(args) {
        try {
            const { language, code } = args;
            const result = await executionService.executeCode(language, code);

            return {
                success: true,
                stdout: result.stdout || '',
                stderr: result.stderr || '',
                exitCode: result.code
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Validate and return the trace submission
     */
    submitTrace(args) {
        // Validation
        if (!args.dataType || !args.initialData || !args.steps) {
            throw new AppError('Invalid trace submission: missing required fields', 400);
        }

        return {
            success: true,
            trace: args
        };
    }

    /**
     * Main orchestration loop for agentic visualization
     */
    async generateVisualization(patternName, patternDescription, apiKey = null) {
        const systemInstruction = `You are an expert algorithm visualizer. Your task is to create an accurate, step-by-step visual trace of the "${patternName}" coding pattern.

WORKFLOW:
1. First, use the code_executor tool to write and run a small example that demonstrates the pattern
2. Observe the execution output to understand the exact behavior
3. Based on the verified execution, call submit_visual_trace with accurate step-by-step data

REQUIREMENTS:
- Choose the appropriate dataType (ARRAY, TREE, LINKED_LIST, or STRING)
- Create clear, educational step descriptions
- Track all relevant pointers and variables
- Ensure the trace accurately reflects real execution behavior

Pattern Description: ${patternDescription}`;

        const userPrompt = `Generate a visual trace for the "${patternName}" pattern. Use the code_executor to verify your logic, then submit the trace.`;

        let iteration = 0;
        let conversationHistory = [
            {
                role: 'user',
                parts: [{ text: userPrompt }]
            }
        ];

        while (iteration < this.maxIterations) {
            iteration++;

            try {
                console.log(`[Agent] Iteration ${iteration}/${this.maxIterations}`);

                // Make request with tools
                const response = await aiService.makeRequestWithTools(
                    conversationHistory,
                    systemInstruction,
                    this.getToolDefinitions(),
                    apiKey
                );

                console.log('[Agent] Response received:', {
                    hasFunctionCalls: !!response.functionCalls,
                    functionCallCount: response.functionCalls?.length || 0
                });

                // Check if we got a final answer (no tool calls)
                if (!response.functionCalls || response.functionCalls.length === 0) {
                    console.error('[Agent] No function calls in response');
                    throw new AppError('AI did not use tools to generate visualization', 502);
                }

                // Process tool calls
                const toolResults = [];
                for (const toolCall of response.functionCalls) {
                    console.log('[Agent] Executing tool:', toolCall.function.name, 'with args:', JSON.stringify(toolCall.function.args));
                    const result = await this.executeToolCall(toolCall);

                    // If this is the trace submission, we're done (check with normalized name)
                    const normalizedToolName = toolCall.function.name.toLowerCase().replace(/[_\s]/g, '');
                    if (normalizedToolName.includes('submitvisualtrace') && result.success) {
                        console.log('[Agent] Trace submitted successfully');
                        return result.trace;
                    }

                    toolResults.push({
                        functionCall: toolCall,
                        functionResponse: {
                            name: toolCall.function.name,
                            response: result
                        }
                    });
                }

                // Add tool results to conversation history
                // Format according to Gemini API spec
                conversationHistory.push({
                    role: 'model',
                    parts: response.functionCalls.map(fc => ({
                        functionCall: {
                            name: fc.function.name,
                            args: fc.function.args
                        }
                    }))
                });

                conversationHistory.push({
                    role: 'user',  // Changed from 'function' to 'user'
                    parts: toolResults.map(tr => ({
                        functionResponse: {
                            name: tr.functionResponse.name,
                            response: tr.functionResponse.response
                        }
                    }))
                });

                console.log('[Agent] Conversation history updated, continuing loop...');

            } catch (error) {
                console.error('Agent iteration error:', error);
                throw error;
            }
        }

        throw new AppError('Agent exceeded maximum iterations without submitting trace', 502);
    }
}

module.exports = new AiAgent();
