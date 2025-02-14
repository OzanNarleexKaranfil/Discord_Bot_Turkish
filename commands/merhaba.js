const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('merhaba')
        .setDescription('Bot size merhaba der!'),
    async execute(interaction) {
        try {
            // Kullanıcı verilerini al veya oluştur
            let userData = await User.findOne({
                userId: interaction.user.id,
                guildId: interaction.guildId
            });

            if (!userData) {
                userData = new User({
                    userId: interaction.user.id,
                    guildId: interaction.guildId
                });
                await userData.save();
            }

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('👋 Merhaba!')
                .setDescription(`Merhaba ${interaction.user}! Ben bir Discord botuyum!`)
                .addFields(
                    { 
                        name: '📊 Seviye Bilgileri',
                        value: `✨ Seviye: ${userData.level}\n💫 TP: ${userData.xp}`,
                        inline: true
                    },
                    {
                        name: '🏆 Başarımlar',
                        value: Object.entries(userData.achievements)
                            .filter(([, value]) => value > 0)
                            .map(([key, value]) => `${getAchievementEmoji(key)}: ${value}`)
                            .join('\n') || 'Henüz başarım yok',
                        inline: true
                    }
                )
                .setTimestamp()
                .setFooter({ text: interaction.guild.name });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Merhaba komutu hatası:', error);
            await interaction.reply({
                content: '❌ Komut çalıştırılırken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
};

// Başarım emojilerini döndüren yardımcı fonksiyon
function getAchievementEmoji(type) {
    const emojis = {
        mesajci: '💬',
        davetci: '📨',
        sesli: '🎤',
        tepkici: '😄',
        cekilis: '🎉'
    };
    return emojis[type] || '🏆';
} 