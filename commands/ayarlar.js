const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const Guild = require('../models/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ayarlar')
        .setDescription('Bot ayarlarını yapılandır')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('hosgeldin-kanal')
                .setDescription('Hoş geldin mesajlarının gönderileceği kanalı ayarla')
                .addChannelOption(option =>
                    option.setName('kanal')
                        .setDescription('Hoş geldin kanalı')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('otorol')
                .setDescription('Yeni üyelere otomatik verilecek rolü ayarla')
                .addRoleOption(option =>
                    option.setName('rol')
                        .setDescription('Verilecek rol')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('goruntule')
                .setDescription('Mevcut ayarları görüntüle')),

    async execute(interaction) {
        try {
            const subcommand = interaction.options.getSubcommand();

            // Sunucu verilerini al veya oluştur
            let guildData = await Guild.findOne({ guildId: interaction.guildId });
            if (!guildData) {
                guildData = new Guild({ guildId: interaction.guildId });
            }

            if (subcommand === 'hosgeldin-kanal') {
                const channel = interaction.options.getChannel('kanal');
                guildData.settings.welcomeChannel = channel.id;
                await guildData.save();

                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Ayar Güncellendi')
                    .setDescription(`Hoş geldin kanalı ${channel} olarak ayarlandı!`)
                    .setTimestamp();

                await interaction.reply({ embeds: [embed] });
            }
            else if (subcommand === 'otorol') {
                const role = interaction.options.getRole('rol');
                guildData.settings.defaultRole = role.id;
                await guildData.save();

                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Ayar Güncellendi')
                    .setDescription(`Otomatik rol ${role} olarak ayarlandı!`)
                    .setTimestamp();

                await interaction.reply({ embeds: [embed] });
            }
            else if (subcommand === 'goruntule') {
                const settings = guildData.settings;
                const embed = new EmbedBuilder()
                    .setColor(0x0099FF)
                    .setTitle('⚙️ Sunucu Ayarları')
                    .addFields(
                        {
                            name: '👋 Hoş Geldin Kanalı',
                            value: settings.welcomeChannel ? `<#${settings.welcomeChannel}>` : 'Ayarlanmamış',
                            inline: true
                        },
                        {
                            name: '🎭 Otomatik Rol',
                            value: settings.defaultRole ? `<@&${settings.defaultRole}>` : 'Ayarlanmamış',
                            inline: true
                        },
                        {
                            name: '📜 Kurallar Kanalı',
                            value: settings.rulesChannel ? `<#${settings.rulesChannel}>` : 'Ayarlanmamış',
                            inline: true
                        },
                        {
                            name: '✅ Kayıt Kanalı',
                            value: settings.registerChannel ? `<#${settings.registerChannel}>` : 'Ayarlanmamış',
                            inline: true
                        },
                        {
                            name: '📝 Mod Log Kanalı',
                            value: settings.modLogChannel ? `<#${settings.modLogChannel}>` : 'Ayarlanmamış',
                            inline: true
                        }
                    )
                    .setTimestamp()
                    .setFooter({ text: interaction.guild.name });

                await interaction.reply({ embeds: [embed] });
            }
        } catch (error) {
            console.error('Ayarlar komutu hatası:', error);
            await interaction.reply({
                content: '❌ Ayarlar güncellenirken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
}; 