/**
 * Verification script for AI Content Caching (Internal version)
 */
const mongoose = require('mongoose');
const aiUsecase = require('./src/modules/ai/ai.usecase');
const AiExplanation = require('./src/modules/ai/aiExplanation.entity');
const env = require('./src/config/env');

async function verifyCache() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(env.MONGODB_URI);
        console.log('Connected.');

        const pattern = {
            id: 'verify-cache-id-' + Math.floor(Math.random() * 1000),
            name: 'Verification Pattern',
            description: 'Test description.'
        };

        // 1. Clear any existing test data
        await AiExplanation.deleteOne({ patternId: pattern.id });

        console.log('\n--- First Call (Should hit AI) ---');
        const startTime1 = Date.now();
        const result1 = await aiUsecase.explainPattern(pattern);
        const duration1 = Date.now() - startTime1;
        console.log(`First call completed in ${duration1}ms`);

        // Wait a bit for the async save to finish
        console.log('Waiting for async save...');
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Verify it was saved to DB
        const saved = await AiExplanation.findOne({ patternId: pattern.id });
        console.log('Saved to DB:', !!saved);

        console.log('\n--- Second Call (Should hit cache) ---');
        const startTime2 = Date.now();
        const result2 = await aiUsecase.explainPattern(pattern);
        const duration2 = Date.now() - startTime2;
        console.log(`Second call completed in ${duration2}ms`);

        if (duration2 < 100) {
            console.log('\n✓ SUCCESS: Second call was served from cache.');
        } else {
            console.log('\n✗ FAILURE: Second call was not fast enough.');
        }

        // Cleanup
        await AiExplanation.deleteOne({ patternId: pattern.id });
        console.log('Cleanup done.');

        await mongoose.disconnect();
        console.log('Disconnected.');
        process.exit(0);
    } catch (error) {
        console.error('Verification failed:', error);
        process.exit(1);
    }
}

verifyCache();
