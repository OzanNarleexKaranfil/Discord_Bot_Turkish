const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../models/User');

// Başarım listesi
const achievements = {
    // Mesaj Başarımları
    mesajci: {
        id: 'mesajci',
        name: '💬 Mesajcı',
        description: 'Toplam mesaj sayısı',
        tiers: [
            { count: 100, name: 'Başlangıç', emoji: '🥉', xp: 100 },
            { count: 500, name: 'Deneyimli', emoji: '🥈', xp: 500 },
            { count: 1000, name: 'Uzman', emoji: '🥇', xp: 1000 },
            { count: 5000, name: 'Efsane', emoji: '👑', xp: 5000 }
        ]
    },
    // Davet Başarımları
    davetci: {
        id: 'davetci',
        name: '📨 Davetçi',
        description: 'Sunucuya davet ettiğin üye sayısı',
        tiers: [
            { count: 1, name: 'Arkadaş', emoji: '🥉', xp: 50 },
            { count: 5, name: 'Sosyal', emoji: '🥈', xp: 250 },
            { count: 10, name: 'Popüler', emoji: '🥇', xp: 500 },
            { count: 25, name: 'Influencer', emoji: '👑', xp: 2500 }
        ]
    },
    // Ses Başarımları
    sesli: {
        id: 'sesli',
        name: '🎤 Sesli',
        description: 'Sesli kanallarda geçirdiğin süre (saat)',
        tiers: [
            { count: 1, name: 'Çaylak', emoji: '🥉', xp: 100 },
            { count: 10, name: 'Konuşkan', emoji: '🥈', xp: 500 },
            { count: 50, name: 'Radyocu', emoji: '🥇', xp: 1000 },
            { count: 100, name: 'Yayıncı', emoji: '👑', xp: 5000 }
        ]
    },
    // Tepki Başarımları
    tepkici: {
        id: 'tepkici',
        name: '😄 Tepkici',
        description: 'Mesajlara eklediğin tepki sayısı',
        tiers: [
            { count: 50, name: 'İfadeci', emoji: '🥉', xp: 50 },
            { count: 200, name: 'Duygusal', emoji: '🥈', xp: 200 },
            { count: 500, name: 'Emoji Ustası', emoji: '🥇', xp: 500 },
            { count: 1000, name: 'Emoji Kralı', emoji: '👑', xp: 2000 }
        ]
    },
    // Çekiliş Başarımları
    cekilis: {
        id: 'cekilis',
        name: '🎉 Çekilişçi',
        description: 'Kazandığın çekiliş sayısı',
        tiers: [
            { count: 1, name: 'Şanslı', emoji: '🥉', xp: 100 },
            { count: 3, name: 'Talihli', emoji: '🥈', xp: 300 },
            { count: 5, name: 'Uğurlu', emoji: '🥇', xp: 500 },
            { count: 10, name: 'Kaderli', emoji: '👑', xp: 2000 }
        ]
    }
};

// Başarım seviyesini hesaplama
function calculateAchievementTier(achievement, count) {
    let currentTier = null;
    for (const tier of achievement.tiers) {
        if (count >= tier.count) {
            currentTier = tier;
        } else {
            break;
        }
    }
    return currentTier;
}

// İlerleme çubuğu oluşturma
function createProgressBar(current, max, size = 10) {
    const progress = Math.min(Math.floor((current / max) * size), size);
    return '█'.repeat(progress) + '░'.repeat(size - progress);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('basarim')
        .setDescription('Başarım sistemi')
        .addSubcommand(subcommand =>
            subcommand
                .setName('goruntule')
                .setDescription('Başarımlarını görüntüle')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Başarımlarını görmek istediğiniz kullanıcı')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('siralama')
                .setDescription('Başarım sıralamasını gösterir')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'goruntule') {
            const targetUser = interaction.options.getUser('kullanici') || interaction.user;
            
            try {
                let userData = await User.findOne({
                    userId: targetUser.id,
                    guildId: interaction.guildId
                });

                if (!userData) {
                    userData = new User({
                        userId: targetUser.id,
                        guildId: interaction.guildId
                    });
                    await userData.save();
                }

                const embed = new EmbedBuilder()
                    .setColor(0x0099FF)
                    .setTitle(`🏆 ${targetUser.username} Başarımları`)
                    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                    .setDescription('Sunucudaki başarımların ve ilerlemen:')
                    .setTimestamp();

                let totalXP = 0;
                let unlockedCount = 0;

                for (const [key, achievement] of Object.entries(achievements)) {
                    const count = userData.achievements[key] || 0;
                    const currentTier = calculateAchievementTier(achievement, count);
                    const nextTier = achievement.tiers.find(tier => tier.count > count) || achievement.tiers[achievement.tiers.length - 1];
                    
                    if (currentTier) {
                        unlockedCount++;
                        totalXP += currentTier.xp;
                    }

                    const progress = currentTier ? 
                        `${currentTier.emoji} **${currentTier.name}**` : 
                        '🔒 Kilitli';

                    const nextProgress = currentTier !== nextTier ?
                        `\n${createProgressBar(count, nextTier.count)} (${count}/${nextTier.count})` :
                        '\n✨ Maksimum seviyeye ulaşıldı!';

                    embed.addFields({
                        name: `${achievement.name}`,
                        value: `${achievement.description}\n${progress}${nextProgress}`,
                        inline: false
                    });
                }

                embed.addFields({
                    name: '📊 Genel İstatistikler',
                    value: 
                        `✨ Toplam TP: ${totalXP}\n` +
                        `🏅 Açılan Başarımlar: ${unlockedCount}/${Object.keys(achievements).length}`,
                    inline: false
                });

                await interaction.reply({ embeds: [embed] });
            } catch (error) {
                console.error('Başarım görüntüleme hatası:', error);
                await interaction.reply({
                    content: '❌ Başarımlar görüntülenirken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'siralama') {
            try {
                const users = await User.find({ guildId: interaction.guildId });
                const guildStats = {};

                for (const userData of users) {
                    let totalXP = 0;
                    let unlockedCount = 0;

                    for (const [key, achievement] of Object.entries(achievements)) {
                        const count = userData.achievements[key] || 0;
                        const currentTier = calculateAchievementTier(achievement, count);
                        
                        if (currentTier) {
                            unlockedCount++;
                            totalXP += currentTier.xp;
                        }
                    }

                    const member = await interaction.guild.members.fetch(userData.userId).catch(() => null);
                    if (member && !member.user.bot) {
                        guildStats[userData.userId] = {
                            totalXP,
                            unlockedCount,
                            tag: member.user.tag
                        };
                    }
                }

                const sortedStats = Object.entries(guildStats)
                    .sort(([, a], [, b]) => b.totalXP - a.totalXP)
                    .slice(0, 10);

                const embed = new EmbedBuilder()
                    .setColor(0x0099FF)
                    .setTitle('🏆 Başarım Sıralaması')
                    .setDescription('En çok başarım puanına sahip 10 üye:')
                    .setTimestamp();

                sortedStats.forEach(([userId, stats], index) => {
                    embed.addFields({
                        name: `${index + 1}. ${stats.tag}`,
                        value: `✨ TP: ${stats.totalXP} | 🏅 Başarımlar: ${stats.unlockedCount}`,
                        inline: false
                    });
                });

                await interaction.reply({ embeds: [embed] });
            } catch (error) {
                console.error('Başarım sıralama hatası:', error);
                await interaction.reply({
                    content: '❌ Sıralama görüntülenirken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
    },
}; 