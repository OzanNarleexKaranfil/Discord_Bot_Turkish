const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const levelMultiplier = 100; // Her seviye için gereken TP çarpanı

function calculateLevel(xp) {
    return Math.floor(Math.sqrt(xp / levelMultiplier));
}

function calculateRequiredXP(level) {
    return level * level * levelMultiplier;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seviye')
        .setDescription('Seviye sistemi komutları')
        .addSubcommand(subcommand =>
            subcommand
                .setName('görüntüle')
                .setDescription('Seviye bilgilerini görüntüler')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Seviyesini görmek istediğiniz kullanıcı')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('sıralama')
                .setDescription('Sunucudaki seviye sıralamasını gösterir')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'görüntüle') {
            const targetUser = interaction.options.getUser('kullanici') || interaction.user;
            const userXP = interaction.client.levels.get(interaction.guildId + '_' + targetUser.id) || 0;
            const level = calculateLevel(userXP);
            const currentLevelXP = calculateRequiredXP(level);
            const nextLevelXP = calculateRequiredXP(level + 1);
            const progress = userXP - currentLevelXP;
            const requiredProgress = nextLevelXP - currentLevelXP;
            const progressPercentage = Math.floor((progress / requiredProgress) * 100);

            // Progress bar oluştur
            const progressBarLength = 20;
            const filledBlocks = Math.floor((progressPercentage / 100) * progressBarLength);
            const progressBar = '█'.repeat(filledBlocks) + '░'.repeat(progressBarLength - filledBlocks);

            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle(`${targetUser.username} Seviye Bilgileri`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '📊 Seviye', value: level.toString(), inline: true },
                    { name: '✨ Toplam TP', value: userXP.toString(), inline: true },
                    { name: '\u200B', value: '\u200B', inline: true },
                    { name: '📈 İlerleme', value: `${progress}/${requiredProgress} TP` },
                    { name: '🔋 İlerleme Çubuğu', value: `\`${progressBar}\` ${progressPercentage}%` }
                )
                .setTimestamp()
                .setFooter({ text: interaction.guild.name });

            await interaction.reply({ embeds: [embed] });
        }
        else if (subcommand === 'sıralama') {
            // Sunucudaki tüm seviyeleri topla
            const levels = Array.from(interaction.client.levels.entries())
                .filter(([key]) => key.startsWith(interaction.guildId))
                .map(([key, xp]) => {
                    const userId = key.split('_')[1];
                    return {
                        userId,
                        xp,
                        level: calculateLevel(xp)
                    };
                })
                .sort((a, b) => b.xp - a.xp)
                .slice(0, 10);

            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('🏆 Seviye Sıralaması')
                .setDescription('İşte sunucunun en aktif 10 üyesi:')
                .setTimestamp()
                .setFooter({ text: interaction.guild.name });

            for (let i = 0; i < levels.length; i++) {
                const user = await interaction.client.users.fetch(levels[i].userId);
                embed.addFields({
                    name: `${i + 1}. ${user.username}`,
                    value: `Seviye: ${levels[i].level} | TP: ${levels[i].xp}`,
                    inline: false
                });
            }

            await interaction.reply({ embeds: [embed] });
        }
    },
}; 