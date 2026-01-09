const mongoose = require('mongoose');

const aiExplanationSchema = new mongoose.Schema({
    patternId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    patternName: {
        type: String,
        required: true
    },
    content: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Update updatedAt on save
aiExplanationSchema.pre('save', function (next) {
    this.updatedAt = new Date();
    next();
});

const AiExplanation = mongoose.model('AiExplanation', aiExplanationSchema);

module.exports = AiExplanation;
