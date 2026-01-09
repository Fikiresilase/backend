/**
 * Verification script for AI Content Caching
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
            id: 'test-pattern-' + Date.now(),
            name: 'Test Pattern',
            description: 'A test description for caching verification.'
        };

        // 1. Clear any existing test data
        await AiExplanation.deleteOne({ patternId: pattern.id });

        console.log('\n--- First Call (Should hit AI) ---');
        const startTime1 = Date.now();
        const result1 = await aiUsecase.explainPattern(pattern);
        const duration1 = Date.now() - startTime1;
        console.log(`First call took ${duration1}ms`);
        console.log('Result type:', typeof result1);

        // Verify it was saved to DB
        const saved = await AiExplanation.findOne({ patternId: pattern.id });
        console.log('Saved to DB:', !!saved);

        console.log('\n--- Second Call (Should hit cache) ---');
        const startTime2 = Date.now();
        const result2 = await aiUsecase.explainPattern(pattern);
        const duration2 = Date.now() - startTime2;
        console.log(`Second call took ${duration2}ms`);

        if (duration2 < duration1 && duration2 < 100) {
            console.log('\n✓ SUCCESS: Second call was significantly faster (likely from cache).');
        } else {
            console.log('\n✗ FAILURE: Second call was not faster.');
        }

        // Cleanup
        await AiExplanation.deleteOne({ patternId: pattern.id });
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error('Verification failed:', error);
        process.exit(1);
    }
}

verifyCache();
