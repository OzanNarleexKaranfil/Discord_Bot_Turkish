const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profil')
        .setDescription('Kullanıcı profilini gösterir')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Profilini görmek istediğiniz kullanıcı')
                .setRequired(false)),
    async execute(interaction) {
        try {
            const user = interaction.options.getUser('kullanici') || interaction.user;
            const member = await interaction.guild.members.fetch(user.id);
            
            // Kullanıcı verilerini al
            let userData = await User.findOne({
                userId: user.id,
                guildId: interaction.guildId
            });

            if (!userData) {
                userData = new User({
                    userId: user.id,
                    guildId: interaction.guildId
                });
                await userData.save();
            }

            // Rolleri al
            const roles = member.roles.cache
                .filter(role => role.id !== interaction.guild.id)
                .map(role => role.toString())
                .join(', ') || 'Rol yok';

            // Başarım sayısını hesapla
            let unlockedAchievements = 0;
            let totalXP = 0;
            for (const [key, value] of Object.entries(userData.achievements)) {
                if (value > 0) {
                    unlockedAchievements++;
                    // Her başarım için varsayılan XP değeri
                    totalXP += value * 100;
                }
            }

            // Uyarı sayısını hesapla
            const warningCount = userData.warnings?.length || 0;

            // Son aktivite zamanını hesapla
            const lastActivity = userData.lastMessageTimestamp ? 
                `<t:${Math.floor(userData.lastMessageTimestamp.getTime() / 1000)}:R>` : 
                'Hiç aktivite yok';

            const embed = new EmbedBuilder()
                .setColor(member.displayHexColor)
                .setTitle(`${user.tag} Profili`)
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '🆔 Kullanıcı ID', value: user.id, inline: true },
                    { name: '📅 Hesap Oluşturma', value: `<t:${Math.floor(user.createdAt.getTime() / 1000)}:D>`, inline: true },
                    { name: '📥 Sunucuya Katılma', value: `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>`, inline: true },
                    { name: '🎭 Roller', value: roles, inline: false },
                    { 
                        name: '📊 İstatistikler',
                        value: 
                        `✨ Seviye: ${userData.level}\n` +
                        `💫 Tecrübe Puanı: ${userData.xp}\n` +
                        `🏆 Başarımlar: ${unlockedAchievements}\n` +
                        `⚠️ Uyarılar: ${warningCount}\n` +
                        `⏱️ Son Aktivite: ${lastActivity}`,
                        inline: false
                    }
                )
                .setTimestamp();

            // Eğer uyarı varsa, son uyarıyı göster
            if (warningCount > 0) {
                const lastWarning = userData.warnings[userData.warnings.length - 1];
                embed.addFields({
                    name: '⚠️ Son Uyarı',
                    value: 
                    `📝 Sebep: ${lastWarning.reason}\n` +
                    `👮 Moderatör: <@${lastWarning.moderator}>\n` +
                    `⏰ Tarih: <t:${Math.floor(lastWarning.timestamp.getTime() / 1000)}:F>`,
                    inline: false
                });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Profil görüntüleme hatası:', error);
            await interaction.reply({
                content: '❌ Profil görüntülenirken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
}; 