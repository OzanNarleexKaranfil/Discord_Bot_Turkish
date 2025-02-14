const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    guildId: { type: String, required: true },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    warnings: [{
        reason: String,
        moderator: String,
        timestamp: Date
    }],
    achievements: {
        mesajci: { type: Number, default: 0 },
        davetci: { type: Number, default: 0 },
        sesli: { type: Number, default: 0 },
        tepkici: { type: Number, default: 0 },
        cekilis: { type: Number, default: 0 }
    },
    lastMessageTimestamp: { type: Date, default: null }
});

module.exports = mongoose.model('User', userSchema); 