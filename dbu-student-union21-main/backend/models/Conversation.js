const mongoose = require('mongoose');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ['user', 'assistant'],
        required: true
    },
    content: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
}, { _id: false });

const conversationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    messages: [messageSchema]
}, { timestamps: true });

conversationSchema.plugin(tenantOwnedPlugin);

module.exports = mongoose.model('Conversation', conversationSchema);
