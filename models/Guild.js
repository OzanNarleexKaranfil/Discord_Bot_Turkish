const mongoose = require('mongoose');

const guildSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true },
    settings: {
        welcomeChannel: String,
        rulesChannel: String,
        registerChannel: String,
        modLogChannel: String,
        welcomeMessage: String,
        defaultRole: String,
        ticketCategory: String,
        ticketStaffRole: String,
        ticketLogChannel: String
    },
    youtube: [{
        channelId: String,
        discordChannelId: String,
        roleId: String,
        lastVideoId: String,
        name: String,
        thumbnail: String
    }],
    tempChannels: {
        categoryId: String,
        joinChannelId: String,
        activeChannels: [{
            channelId: String,
            ownerId: String,
            createdAt: Date
        }]
    },
    giveaways: [{
        messageId: String,
        channelId: String,
        prize: String,
        winners: Number,
        endTime: Date,
        ended: { type: Boolean, default: false }
    }],
    reactionRoles: [{
        messageId: String,
        channelId: String,
        roles: [{
            roleId: String,
            emoji: String,
            description: String
        }]
    }]
});

module.exports = mongoose.model('Guild', guildSchema); 