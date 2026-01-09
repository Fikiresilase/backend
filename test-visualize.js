/**
 * Simple test script to verify the visualization endpoint
 * Run with: node test-visualize.js
 */

const axios = require('axios');

async function testVisualization() {
    try {
        console.log('Testing /ai/visualize endpoint...\n');

        const response = await axios.post('http://localhost:5000/api/ai/visualize', {
            patternName: 'Two Pointers',
            patternDescription: 'Use two pointers to traverse an array from different positions',
            apiKey: process.env.GEMINI_API_KEY || 'your-api-key-here'
        });

        console.log('✓ Request successful!');
        console.log('\nResponse:');
        console.log(JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('✗ Request failed:');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        } else {
            console.error(error.message);
        }
    }
}

testVisualization();
