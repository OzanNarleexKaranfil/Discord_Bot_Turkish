const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Guild = require('../models/Guild');
const User = require('../models/User');

// MS'yi insan tarafından okunabilir süreye çevirme
function msToTime(duration) {
    const seconds = Math.floor((duration / 1000) % 60);
    const minutes = Math.floor((duration / (1000 * 60)) % 60);
    const hours = Math.floor((duration / (1000 * 60 * 60)) % 24);
    const days = Math.floor(duration / (1000 * 60 * 60 * 24));

    const parts = [];
    if (days > 0) parts.push(`${days} gün`);
    if (hours > 0) parts.push(`${hours} saat`);
    if (minutes > 0) parts.push(`${minutes} dakika`);
    if (seconds > 0) parts.push(`${seconds} saniye`);

    return parts.join(', ');
}

// Süreyi MS'ye çevirme
function parseTime(timeStr) {
    const regex = /(\d+)([dhms])/g;
    let ms = 0;
    let match;

    while ((match = regex.exec(timeStr)) !== null) {
        const [, amount, unit] = match;
        switch (unit) {
            case 'd': ms += amount * 24 * 60 * 60 * 1000; break;
            case 'h': ms += amount * 60 * 60 * 1000; break;
            case 'm': ms += amount * 60 * 1000; break;
            case 's': ms += amount * 1000; break;
        }
    }

    return ms;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cekilis')
        .setDescription('Çekiliş sistemi')
        .addSubcommand(subcommand =>
            subcommand
                .setName('baslat')
                .setDescription('Yeni bir çekiliş başlatır')
                .addStringOption(option =>
                    option.setName('odul')
                        .setDescription('Çekilişin ödülü')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sure')
                        .setDescription('Çekiliş süresi (örn: 1d2h3m4s = 1 gün 2 saat 3 dakika 4 saniye)')
                        .setRequired(true))
                .addIntegerOption(option =>
                    option.setName('kazanan')
                        .setDescription('Kazanan sayısı')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(10)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('bitir')
                .setDescription('Bir çekilişi erken bitirir')
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Çekiliş mesajının ID\'si')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('yeniden')
                .setDescription('Yeni kazanan(lar) seçer')
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Çekiliş mesajının ID\'si')
                        .setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        try {
            // Sunucu verilerini al veya oluştur
            let guildData = await Guild.findOne({ guildId: interaction.guildId });
            if (!guildData) {
                guildData = new Guild({ guildId: interaction.guildId });
            }

            if (subcommand === 'baslat') {
                const prize = interaction.options.getString('odul');
                const duration = parseTime(interaction.options.getString('sure'));
                const winners = interaction.options.getInteger('kazanan');

                if (duration < 10000) { // minimum 10 saniye
                    return await interaction.reply({
                        content: '❌ Çekiliş süresi en az 10 saniye olmalıdır!',
                        ephemeral: true
                    });
                }

                const endTime = Date.now() + duration;

                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('🎉 ÇEKİLİŞ 🎉')
                    .setDescription(
                        `**Ödül:** ${prize}\n\n` +
                        `**Kazanan Sayısı:** ${winners}\n` +
                        `**Bitiş:** <t:${Math.floor(endTime / 1000)}:R>\n\n` +
                        'Katılmak için 🎉 emojisine tıklayın!'
                    )
                    .setFooter({ text: `Çekiliş ID: ${interaction.id}` })
                    .setTimestamp(endTime);

                const message = await interaction.reply({
                    embeds: [embed],
                    fetchReply: true
                });

                // Çekiliş verilerini kaydet
                if (!guildData.giveaways) guildData.giveaways = [];
                guildData.giveaways.push({
                    messageId: message.id,
                    channelId: interaction.channelId,
                    prize,
                    winners,
                    endTime,
                    ended: false
                });

                await guildData.save();

                // İlk tepkiyi ekle
                await message.react('🎉');

                // Çekiliş bitiminde
                setTimeout(async () => {
                    await this.endGiveaway(interaction.client, message.id, guildData);
                }, duration);
            }
            else if (subcommand === 'bitir' || subcommand === 'yeniden') {
                if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
                    return await interaction.reply({
                        content: '❌ Bu komutu kullanmak için "Sunucuyu Yönet" yetkisine sahip olmalısınız!',
                        ephemeral: true
                    });
                }

                const messageId = interaction.options.getString('mesaj-id');
                const giveaway = guildData.giveaways?.find(g => g.messageId === messageId);

                if (!giveaway) {
                    return await interaction.reply({
                        content: '❌ Belirtilen ID\'ye sahip bir çekiliş bulunamadı!',
                        ephemeral: true
                    });
                }

                if (subcommand === 'bitir' && giveaway.ended) {
                    return await interaction.reply({
                        content: '❌ Bu çekiliş zaten sona ermiş!',
                        ephemeral: true
                    });
                }

                await interaction.deferReply();
                await this.endGiveaway(interaction.client, messageId, guildData, true);
                await interaction.editReply('✅ İşlem başarıyla tamamlandı!');
            }
        } catch (error) {
            console.error('Çekiliş komutu hatası:', error);
            const reply = {
                content: '❌ Bir hata oluştu!',
                ephemeral: true
            };

            if (interaction.deferred) {
                await interaction.editReply(reply);
            } else {
                await interaction.reply(reply);
            }
        }
    },

    // Çekilişi bitirme fonksiyonu
    async endGiveaway(client, messageId, guildData, reroll = false) {
        try {
            const giveaway = guildData.giveaways.find(g => g.messageId === messageId);
            if (!giveaway || (giveaway.ended && !reroll)) return;

            const channel = await client.channels.fetch(giveaway.channelId);
            const message = await channel.messages.fetch(messageId);
            const reaction = message.reactions.cache.get('🎉');

            // Tepki verenleri al
            await reaction.users.fetch();
            const participants = reaction.users.cache.filter(user => !user.bot);

            // Kazananları seç
            const winners = participants.random(Math.min(giveaway.winners, participants.size));

            if (winners.length === 0) {
                const noWinnerEmbed = EmbedBuilder.from(message.embeds[0])
                    .setColor(0xFF0000)
                    .setDescription(
                        `**Ödül:** ${giveaway.prize}\n\n` +
                        '**Kazanan:** Yeterli katılım olmadı!\n' +
                        `**Bitiş:** <t:${Math.floor(Date.now() / 1000)}:R>`
                    );

                await message.edit({
                    embeds: [noWinnerEmbed],
                    content: '❌ Çekiliş sona erdi - Kazanan yok!'
                });
            } else {
                const winnerEmbed = EmbedBuilder.from(message.embeds[0])
                    .setColor(0x00FF00)
                    .setDescription(
                        `**Ödül:** ${giveaway.prize}\n\n` +
                        `**Kazanan${winners.length > 1 ? 'lar' : ''}:** ${winners.map(w => `<@${w.id}>`).join(', ')}\n` +
                        `**Bitiş:** <t:${Math.floor(Date.now() / 1000)}:R>`
                    );

                await message.edit({
                    embeds: [winnerEmbed],
                    content: `🎉 Çekiliş sona erdi! Tebrikler: ${winners.map(w => `<@${w.id}>`).join(', ')}`
                });

                // Kazananlara başarım ver
                for (const winner of winners) {
                    try {
                        const userData = await User.findOne({
                            userId: winner.id,
                            guildId: guildData.guildId
                        });

                        if (userData) {
                            userData.achievements.cekilis = (userData.achievements.cekilis || 0) + 1;
                            await userData.save();
                        }
                    } catch (error) {
                        console.error('Başarım güncelleme hatası:', error);
                    }
                }
            }

            // Çekiliş durumunu güncelle
            if (!reroll) {
                giveaway.ended = true;
                await guildData.save();
            }
        } catch (error) {
            console.error('Çekiliş bitirme hatası:', error);
        }
    }
}; 