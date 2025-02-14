const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Guild = require('../models/Guild');
const Ticket = require('../models/Ticket');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Destek talebi sistemi')
        .addSubcommand(subcommand =>
            subcommand
                .setName('kur')
                .setDescription('Destek talebi sistemini kurar')
                .addChannelOption(option =>
                    option.setName('kategori')
                        .setDescription('Taleplerin oluşturulacağı kategori')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildCategory))
                .addRoleOption(option =>
                    option.setName('yetkili')
                        .setDescription('Talepleri görebilecek yetkili rolü')
                        .setRequired(true))
                .addChannelOption(option =>
                    option.setName('log-kanal')
                        .setDescription('Talep loglarının gönderileceği kanal')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildText)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('panel')
                .setDescription('Destek talebi oluşturma paneli gönderir')
                .addChannelOption(option =>
                    option.setName('kanal')
                        .setDescription('Panelin gönderileceği kanal')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildText)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('kapat')
                .setDescription('Mevcut destek talebini kapatır')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'kur') {
            // Yönetici yetkisi kontrolü
            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
                return await interaction.reply({
                    content: '❌ Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!',
                    ephemeral: true
                });
            }

            const category = interaction.options.getChannel('kategori');
            const staffRole = interaction.options.getRole('yetkili');
            const logChannel = interaction.options.getChannel('log-kanal');

            try {
                // Sunucu verilerini al veya oluştur
                let guildData = await Guild.findOne({ guildId: interaction.guildId });
                if (!guildData) {
                    guildData = new Guild({ guildId: interaction.guildId });
                }

                // Ticket ayarlarını güncelle
                guildData.settings.ticketCategory = category.id;
                guildData.settings.ticketStaffRole = staffRole.id;
                guildData.settings.ticketLogChannel = logChannel.id;

                await guildData.save();

                await interaction.reply(`✅ Destek talebi sistemi başarıyla kuruldu!\n📁 Kategori: ${category}\n👮 Yetkili Rolü: ${staffRole}\n📝 Log Kanalı: ${logChannel}`);
            } catch (error) {
                console.error('Ticket sistemi kurulum hatası:', error);
                await interaction.reply({
                    content: '❌ Sistem kurulurken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'panel') {
            // Yönetici yetkisi kontrolü
            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
                return await interaction.reply({
                    content: '❌ Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!',
                    ephemeral: true
                });
            }

            const channel = interaction.options.getChannel('kanal');

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('📝 Destek Talebi Oluştur')
                .setDescription('Yetkili ekibimizle görüşmek için aşağıdaki butona tıklayarak bir destek talebi oluşturabilirsiniz.')
                .addFields(
                    { name: '⚠️ Önemli Bilgi', value: 'Gereksiz talep açmak ceza almanıza sebep olabilir.' }
                )
                .setFooter({ text: interaction.guild.name });

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('create_ticket')
                        .setLabel('Talep Oluştur')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('📩')
                );

            await channel.send({ embeds: [embed], components: [row] });
            await interaction.reply({ content: '✅ Destek talebi paneli başarıyla oluşturuldu!', ephemeral: true });
        }
        else if (subcommand === 'kapat') {
            try {
                // Ticket verilerini kontrol et
                const ticket = await Ticket.findOne({ 
                    channelId: interaction.channel.id,
                    status: 'open'
                });

                if (!ticket) {
                    return await interaction.reply({
                        content: '❌ Bu komut sadece destek talebi kanallarında kullanılabilir!',
                        ephemeral: true
                    });
                }

                // Yetkili kontrolü
                const guildData = await Guild.findOne({ guildId: interaction.guildId });
                const staffRoleId = guildData?.settings?.ticketStaffRole;

                if (!interaction.member.roles.cache.has(staffRoleId) && 
                    ticket.userId !== interaction.user.id) {
                    return await interaction.reply({
                        content: '❌ Bu komutu sadece talebi açan kişi veya yetkililer kullanabilir!',
                        ephemeral: true
                    });
                }

                await interaction.deferReply();

                // Mesajları arşivle
                const messages = await interaction.channel.messages.fetch({ limit: 100 });
                let transcript = '=== Destek Talebi Kaydı ===\n\n';
                
                messages.reverse().forEach(msg => {
                    if (!msg.author.bot) {
                        transcript += `${msg.author.tag} (${msg.createdAt.toLocaleString('tr-TR')}): ${msg.content}\n`;
                        if (msg.attachments.size > 0) {
                            transcript += `[Dosyalar: ${msg.attachments.map(a => a.url).join(', ')}]\n`;
                        }
                    }
                });

                // Ticket'ı güncelle
                ticket.status = 'closed';
                ticket.closedAt = new Date();
                ticket.closedBy = interaction.user.id;
                ticket.transcript = transcript;
                await ticket.save();

                // Log kanalına gönder
                if (guildData?.settings?.ticketLogChannel) {
                    const logChannel = await interaction.guild.channels.fetch(
                        guildData.settings.ticketLogChannel
                    );

                    const logEmbed = new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('📝 Destek Talebi Kapatıldı')
                        .addFields(
                            { name: '📋 Talep ID', value: ticket.ticketId },
                            { name: '👤 Açan Kullanıcı', value: `<@${ticket.userId}>` },
                            { name: '🔒 Kapatan Yetkili', value: `${interaction.user}` },
                            { name: '⏱️ Açılış Tarihi', value: ticket.createdAt.toLocaleString('tr-TR') },
                            { name: '📝 Kayıt', value: '```' + transcript + '```' }
                        )
                        .setTimestamp();

                    await logChannel.send({ embeds: [logEmbed] });
                }

                // Kanalı sil
                await interaction.channel.delete();
            } catch (error) {
                console.error('Talep kapatma hatası:', error);
                await interaction.editReply('❌ Talep kapatılırken bir hata oluştu!');
            }
        }
    },

    // Buton tıklama olayı için
    async handleButton(interaction, commands) {
        if (interaction.customId === 'create_ticket') {
            await interaction.deferReply({ ephemeral: true });

            try {
                // Sunucu ayarlarını al
                const guildData = await Guild.findOne({ guildId: interaction.guildId });
                if (!guildData?.settings?.ticketCategory || !guildData?.settings?.ticketStaffRole) {
                    return await interaction.editReply('❌ Ticket sistemi henüz kurulmamış!');
                }

                // Mevcut ticket sayısını bul
                const ticketCount = await Ticket.countDocuments({ guildId: interaction.guildId });
                const ticketId = String(ticketCount + 1).padStart(4, '0');

                // Yeni kanal oluştur
                const channel = await interaction.guild.channels.create({
                    name: `talep-${ticketId}`,
                    type: ChannelType.GuildText,
                    parent: guildData.settings.ticketCategory,
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: [PermissionFlagsBits.ViewChannel]
                        },
                        {
                            id: guildData.settings.ticketStaffRole,
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory
                            ]
                        },
                        {
                            id: interaction.user.id,
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory
                            ]
                        }
                    ]
                });

                // Ticket verilerini kaydet
                const ticket = new Ticket({
                    guildId: interaction.guildId,
                    channelId: channel.id,
                    userId: interaction.user.id,
                    ticketId: ticketId
                });
                await ticket.save();

                // Hoş geldin mesajı
                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('📝 Destek Talebi Oluşturuldu')
                    .setDescription(`Merhaba ${interaction.user}, destek talebiniz oluşturuldu. Lütfen sorununuzu detaylı bir şekilde açıklayın. Ekibimiz en kısa sürede size yardımcı olacaktır.`)
                    .addFields(
                        { name: '📋 Talep ID', value: ticketId },
                        { name: '👤 Kullanıcı', value: `${interaction.user}` },
                        { name: '⚡ Durum', value: 'Açık' }
                    )
                    .setTimestamp();

                const row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId('close_ticket')
                            .setLabel('Talebi Kapat')
                            .setStyle(ButtonStyle.Danger)
                            .setEmoji('🔒')
                    );

                await channel.send({ 
                    content: `${interaction.user} | <@&${guildData.settings.ticketStaffRole}>`,
                    embeds: [embed],
                    components: [row]
                });

                await interaction.editReply(`✅ Destek talebiniz oluşturuldu! Kanal: ${channel}`);
            } catch (error) {
                console.error('Talep oluşturma hatası:', error);
                await interaction.editReply('❌ Talep oluşturulurken bir hata oluştu!');
            }
        }
        else if (interaction.customId === 'close_ticket') {
            // Ticket verilerini kontrol et
            const ticket = await Ticket.findOne({ 
                channelId: interaction.channel.id,
                status: 'open'
            });

            if (!ticket) {
                return await interaction.reply({
                    content: '❌ Bu komut sadece destek talebi kanallarında kullanılabilir!',
                    ephemeral: true
                });
            }

            // Yetkili kontrolü
            const guildData = await Guild.findOne({ guildId: interaction.guildId });
            const staffRoleId = guildData?.settings?.ticketStaffRole;

            if (!interaction.member.roles.cache.has(staffRoleId) && 
                ticket.userId !== interaction.user.id) {
                return await interaction.reply({
                    content: '❌ Bu komutu sadece talebi açan kişi veya yetkililer kullanabilir!',
                    ephemeral: true
                });
            }

            await interaction.deferReply();

            try {
                // Mesajları arşivle
                const messages = await interaction.channel.messages.fetch({ limit: 100 });
                let transcript = '=== Destek Talebi Kaydı ===\n\n';
                
                messages.reverse().forEach(msg => {
                    if (!msg.author.bot) {
                        transcript += `${msg.author.tag} (${msg.createdAt.toLocaleString('tr-TR')}): ${msg.content}\n`;
                        if (msg.attachments.size > 0) {
                            transcript += `[Dosyalar: ${msg.attachments.map(a => a.url).join(', ')}]\n`;
                        }
                    }
                });

                // Ticket'ı güncelle
                ticket.status = 'closed';
                ticket.closedAt = new Date();
                ticket.closedBy = interaction.user.id;
                ticket.transcript = transcript;
                await ticket.save();

                // Log kanalına gönder
                if (guildData?.settings?.ticketLogChannel) {
                    const logChannel = await interaction.guild.channels.fetch(
                        guildData.settings.ticketLogChannel
                    );

                    const logEmbed = new EmbedBuilder()
                        .setColor(0xFF0000)
                        .setTitle('📝 Destek Talebi Kapatıldı')
                        .addFields(
                            { name: '📋 Talep ID', value: ticket.ticketId },
                            { name: '👤 Açan Kullanıcı', value: `<@${ticket.userId}>` },
                            { name: '🔒 Kapatan Yetkili', value: `${interaction.user}` },
                            { name: '⏱️ Açılış Tarihi', value: ticket.createdAt.toLocaleString('tr-TR') },
                            { name: '📝 Kayıt', value: '```' + transcript + '```' }
                        )
                        .setTimestamp();

                    await logChannel.send({ embeds: [logEmbed] });
                }

                // Kanalı sil
                await interaction.channel.delete();
            } catch (error) {
                console.error('Talep kapatma hatası:', error);
                await interaction.editReply('❌ Talep kapatılırken bir hata oluştu!');
            }
        }
    }
}; 