const { SlashCommandBuilder } = require('discord.js');
const mongoose = require('mongoose');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Botun gecikme süresini gösterir'),
    async execute(interaction) {
        try {
            const sent = await interaction.reply({ content: 'Ping ölçülüyor...', fetchReply: true });
            const latency = sent.createdTimestamp - interaction.createdTimestamp;
            const apiLatency = Math.round(interaction.client.ws.ping);
            
            // MongoDB bağlantı durumunu kontrol et
            const dbStatus = mongoose.connection.readyState === 1 ? '🟢 Bağlı' : '🔴 Bağlı Değil';
            const dbLatency = await checkMongoLatency();
            
            await interaction.editReply(
                `🏓 Pong!\n` +
                `📶 Bot Gecikmesi: ${latency}ms\n` +
                `🌐 API Gecikmesi: ${apiLatency}ms\n` +
                `📦 Veritabanı Durumu: ${dbStatus}\n` +
                `💾 Veritabanı Gecikmesi: ${dbLatency}ms`
            );
        } catch (error) {
            console.error('Ping komutu hatası:', error);
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply('❌ Ping ölçülürken bir hata oluştu!');
            } else {
                await interaction.reply({
                    content: '❌ Ping ölçülürken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
    },
};

// MongoDB gecikme süresini ölçen fonksiyon
async function checkMongoLatency() {
    try {
        const start = Date.now();
        await mongoose.connection.db.admin().ping();
        return Date.now() - start;
    } catch (error) {
        console.error('MongoDB ping hatası:', error);
        return -1;
    }
} 