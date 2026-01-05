const axios = require('axios');
const AppError = require('../../shared/errors/AppError');

class ExecutionService {
    constructor() {
        this.pistonUrl = 'https://emkc.org/api/v2/piston/execute';

        // Default supported runtimes
        this.runtimes = {
            javascript: { language: 'javascript', version: '18.15.0' },
            typescript: { language: 'typescript', version: '5.0.3' },
            python: { language: 'python', version: '3.10.0' },
            java: { language: 'java', version: '15.0.2' },
            csharp: { language: 'csharp', version: '6.12.0' },
            cpp: { language: 'c++', version: '10.2.0' },
            go: { language: 'go', version: '1.16.2' },
            rust: { language: 'rust', version: '1.68.2' }
        };
    }

    async executeCode(language, code, stdin = '') {
        const runtime = this.runtimes[language.toLowerCase()];

        if (!runtime) {
            throw new AppError(`Unsupported language: ${language}`, 400);
        }

        try {
            const payload = {
                language: runtime.language,
                version: runtime.version,
                files: [
                    {
                        content: code
                    }
                ],
                stdin: stdin
            };

            const response = await axios.post(this.pistonUrl, payload);

            // Piston response structure:
            // {
            //   "language": "python",
            //   "version": "3.10.0",
            //   "run": {
            //     "stdout": "Hello World\n",
            //     "stderr": "",
            //     "code": 0,
            //     "signal": null,
            //     "output": "Hello World\n"
            //   }
            // }

            return response.data.run;

        } catch (error) {
            console.error('Piston Execution Error:', error.message);
            if (error.response) {
                console.error('Piston Response:', error.response.data);
            }
            throw new AppError('Failed to execute code via Piston API', 502);
        }
    }
}

module.exports = new ExecutionService();
