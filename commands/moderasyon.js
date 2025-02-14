const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const User = require('../models/User');
const Guild = require('../models/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('moderasyon')
        .setDescription('Moderasyon komutları')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addSubcommand(subcommand =>
            subcommand
                .setName('uyar')
                .setDescription('Bir kullanıcıyı uyarır')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Uyarılacak kullanıcı')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep')
                        .setDescription('Uyarı sebebi')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('sustur')
                .setDescription('Bir kullanıcıyı geçici olarak susturur')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Susturulacak kullanıcı')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sure')
                        .setDescription('Susturma süresi (örn: 1h, 1d, 1w)')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep')
                        .setDescription('Susturma sebebi')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('at')
                .setDescription('Bir kullanıcıyı sunucudan atar')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Atılacak kullanıcı')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep')
                        .setDescription('Atılma sebebi')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('yasakla')
                .setDescription('Bir kullanıcıyı sunucudan yasaklar')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('Yasaklanacak kullanıcı')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep')
                        .setDescription('Yasaklanma sebebi')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('temizle')
                .setDescription('Belirtilen sayıda mesajı siler')
                .addIntegerOption(option =>
                    option.setName('sayi')
                        .setDescription('Silinecek mesaj sayısı (1-100)')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(100))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        // Log kanalını MongoDB'den al
        let guildData = await Guild.findOne({ guildId: interaction.guildId });
        const logChannel = guildData?.settings?.modLogChannel;

        if (subcommand === 'uyar') {
            const user = interaction.options.getUser('kullanici');
            const reason = interaction.options.getString('sebep');
            const member = await interaction.guild.members.fetch(user.id);

            // Yetkili kontrolü
            if (member.roles.highest.position >= interaction.member.roles.highest.position) {
                return await interaction.reply({
                    content: '❌ Bu kullanıcıyı uyaramazsınız çünkü sizinle aynı veya daha yüksek yetkiye sahip!',
                    ephemeral: true
                });
            }

            try {
                // Kullanıcı verilerini al veya oluştur
                let userData = await User.findOne({
                    userId: user.id,
                    guildId: interaction.guildId
                });

                if (!userData) {
                    userData = new User({
                        userId: user.id,
                        guildId: interaction.guildId
                    });
                }

                // Uyarıyı ekle
                userData.warnings.push({
                    reason,
                    moderator: interaction.user.id,
                    timestamp: new Date()
                });

                await userData.save();

                // Kullanıcıya DM gönder
                try {
                    await user.send(`⚠️ **${interaction.guild.name}** sunucusunda uyarıldınız!\n📝 Sebep: ${reason}`);
                } catch (error) {
                    console.error('DM gönderilemedi:', error);
                }

                // Log kanalına gönder
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0xFFFF00)
                        .setTitle('⚠️ Kullanıcı Uyarıldı')
                        .addFields(
                            { name: '👤 Kullanıcı', value: `${user.tag} (${user.id})` },
                            { name: '🛡️ Moderatör', value: `${interaction.user.tag}` },
                            { name: '📝 Sebep', value: reason },
                            { name: '⚡ Toplam Uyarı', value: userData.warnings.length.toString() }
                        )
                        .setTimestamp();

                    const channel = await interaction.guild.channels.fetch(logChannel);
                    await channel.send({ embeds: [logEmbed] });
                }

                await interaction.reply(`✅ ${user} başarıyla uyarıldı! Toplam uyarı sayısı: ${userData.warnings.length}`);
            } catch (error) {
                console.error('Uyarı kaydetme hatası:', error);
                return await interaction.reply({
                    content: '❌ Uyarı kaydedilirken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'sustur') {
            const user = interaction.options.getUser('kullanici');
            const duration = interaction.options.getString('sure');
            const reason = interaction.options.getString('sebep');
            const member = await interaction.guild.members.fetch(user.id);

            // Yetkili kontrolü
            if (member.roles.highest.position >= interaction.member.roles.highest.position) {
                return await interaction.reply({
                    content: '❌ Bu kullanıcıyı susturamazsınız çünkü sizinle aynı veya daha yüksek yetkiye sahip!',
                    ephemeral: true
                });
            }

            // Süreyi hesapla
            const timeRegex = /^(\d+)([hdw])$/;
            const match = duration.match(timeRegex);
            if (!match) {
                return await interaction.reply({
                    content: '❌ Geçersiz süre formatı! Örnek: 1h (1 saat), 1d (1 gün), 1w (1 hafta)',
                    ephemeral: true
                });
            }

            const [, time, unit] = match;
            let ms = time * 1000 * 60 * 60; // Saat
            if (unit === 'd') ms *= 24; // Gün
            if (unit === 'w') ms *= 24 * 7; // Hafta

            try {
                await member.timeout(ms, reason);

                // Kullanıcıya DM gönder
                try {
                    await user.send(
                        `🔇 **${interaction.guild.name}** sunucusunda susturuldunuz!\n` +
                        `⏱️ Süre: ${duration}\n📝 Sebep: ${reason}`
                    );
                } catch (error) {
                    console.error('DM gönderilemedi:', error);
                }

                // Log kanalına gönder
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0xFFA500)
                        .setTitle('🔇 Kullanıcı Susturuldu')
                        .addFields(
                            { name: '👤 Kullanıcı', value: `${user.tag} (${user.id})` },
                            { name: '🛡️ Moderatör', value: `${interaction.user.tag}` },
                            { name: '⏱️ Süre', value: duration },
                            { name: '📝 Sebep', value: reason }
                        )
                        .setTimestamp();

                    const channel = await interaction.guild.channels.fetch(logChannel);
                    await channel.send({ embeds: [logEmbed] });
                }

                await interaction.reply(`✅ ${user} başarıyla ${duration} süreyle susturuldu!`);
            } catch (error) {
                console.error('Susturma hatası:', error);
                await interaction.reply({
                    content: '❌ Kullanıcı susturulurken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'at') {
            const user = interaction.options.getUser('kullanici');
            const reason = interaction.options.getString('sebep');
            const member = await interaction.guild.members.fetch(user.id);

            // Yetkili kontrolü
            if (member.roles.highest.position >= interaction.member.roles.highest.position) {
                return await interaction.reply({
                    content: '❌ Bu kullanıcıyı atamazsınız çünkü sizinle aynı veya daha yüksek yetkiye sahip!',
                    ephemeral: true
                });
            }

            try {
                // Kullanıcıya DM gönder
                try {
                    await user.send(
                        `👢 **${interaction.guild.name}** sunucusundan atıldınız!\n` +
                        `📝 Sebep: ${reason}`
                    );
                } catch (error) {
                    console.error('DM gönderilemedi:', error);
                }

                await member.kick(reason);

                // Log kanalına gönder
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('👢 Kullanıcı Atıldı')
                        .addFields(
                            { name: '👤 Kullanıcı', value: `${user.tag} (${user.id})` },
                            { name: '🛡️ Moderatör', value: `${interaction.user.tag}` },
                            { name: '📝 Sebep', value: reason }
                        )
                        .setTimestamp();

                    const channel = await interaction.guild.channels.fetch(logChannel);
                    await channel.send({ embeds: [logEmbed] });
                }

                await interaction.reply(`✅ ${user.tag} başarıyla sunucudan atıldı!`);
            } catch (error) {
                console.error('Atma hatası:', error);
                await interaction.reply({
                    content: '❌ Kullanıcı atılırken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'yasakla') {
            const user = interaction.options.getUser('kullanici');
            const reason = interaction.options.getString('sebep');
            const member = await interaction.guild.members.fetch(user.id);

            // Yetkili kontrolü
            if (member.roles.highest.position >= interaction.member.roles.highest.position) {
                return await interaction.reply({
                    content: '❌ Bu kullanıcıyı yasaklayamazsınız çünkü sizinle aynı veya daha yüksek yetkiye sahip!',
                    ephemeral: true
                });
            }

            try {
                // Kullanıcıya DM gönder
                try {
                    await user.send(
                        `🔨 **${interaction.guild.name}** sunucusundan yasaklandınız!\n` +
                        `📝 Sebep: ${reason}`
                    );
                } catch (error) {
                    console.error('DM gönderilemedi:', error);
                }

                await member.ban({ reason });

                // Log kanalına gönder
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0x800000)
                        .setTitle('🔨 Kullanıcı Yasaklandı')
                        .addFields(
                            { name: '👤 Kullanıcı', value: `${user.tag} (${user.id})` },
                            { name: '🛡️ Moderatör', value: `${interaction.user.tag}` },
                            { name: '📝 Sebep', value: reason }
                        )
                        .setTimestamp();

                    const channel = await interaction.guild.channels.fetch(logChannel);
                    await channel.send({ embeds: [logEmbed] });
                }

                await interaction.reply(`✅ ${user.tag} başarıyla sunucudan yasaklandı!`);
            } catch (error) {
                console.error('Yasaklama hatası:', error);
                await interaction.reply({
                    content: '❌ Kullanıcı yasaklanırken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'temizle') {
            const amount = interaction.options.getInteger('sayi');

            try {
                const messages = await interaction.channel.bulkDelete(amount, true);

                // Log kanalına gönder
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setColor(0x00FF00)
                        .setTitle('🧹 Mesajlar Temizlendi')
                        .addFields(
                            { name: '📊 Silinen Mesaj Sayısı', value: messages.size.toString() },
                            { name: '💬 Kanal', value: `${interaction.channel}` },
                            { name: '🛡️ Moderatör', value: `${interaction.user.tag}` }
                        )
                        .setTimestamp();

                    const channel = await interaction.guild.channels.fetch(logChannel);
                    await channel.send({ embeds: [logEmbed] });
                }

                await interaction.reply({
                    content: `✅ ${messages.size} mesaj başarıyla silindi!`,
                    ephemeral: true
                });
            } catch (error) {
                console.error('Mesaj silme hatası:', error);
                await interaction.reply({
                    content: '❌ Mesajlar silinirken bir hata oluştu! 14 günden eski mesajlar silinemez.',
                    ephemeral: true
                });
            }
        }
    },
}; 