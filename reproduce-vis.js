/**
 * Reproduction script for the visualization error
 */
const axios = require('axios');
const env = require('./src/config/env');

async function reproduce() {
    try {
        console.log('Reproducing /ai/visualize error...');

        const response = await axios.post('http://localhost:5000/api/ai/visualize', {
            patternName: 'Two Pointers',
            patternDescription: 'Use two pointers to traverse an array from different positions',
            apiKey: env.GEMINI_API_KEY
        });

        console.log('✓ SUCCESS:', JSON.stringify(response.data, null, 2));
    } catch (error) {
        console.log('✗ FAILED:');
        if (error.response) {
            console.log('Status:', error.response.status);
            console.log('Data:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.log('Error:', error.message);
        }
    }
}

reproduce();
