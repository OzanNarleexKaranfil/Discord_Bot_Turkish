const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Guild = require('../models/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('karsilama')
        .setDescription('Karşılama kanalı ayarlarını yönetir')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('kur')
                .setDescription('Karşılama kanalını oluşturur ve ayarlar'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('mesaj')
                .setDescription('Karşılama mesajını özelleştirir')
                .addStringOption(option =>
                    option.setName('mesaj')
                        .setDescription('Karşılama mesajı')
                        .setRequired(true))),

    async execute(interaction) {
        try {
            const subcommand = interaction.options.getSubcommand();

            // Sunucu verilerini al veya oluştur
            let guildData = await Guild.findOne({ guildId: interaction.guildId });
            if (!guildData) {
                guildData = new Guild({ guildId: interaction.guildId });
            }

            if (subcommand === 'kur') {
                // Karşılama kategorisi oluştur
                const category = await interaction.guild.channels.create({
                    name: '📝│KARŞILAMA',
                    type: 4, // Category type
                });

                // Hoş geldin kanalı
                const welcomeChannel = await interaction.guild.channels.create({
                    name: '👋│hoş-geldin',
                    type: 0, // Text channel
                    parent: category.id,
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: ['SendMessages'],
                            allow: ['ViewChannel', 'ReadMessageHistory']
                        }
                    ]
                });

                // Kurallar kanalı
                const rulesChannel = await interaction.guild.channels.create({
                    name: '📜│kurallar',
                    type: 0,
                    parent: category.id,
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: ['SendMessages'],
                            allow: ['ViewChannel', 'ReadMessageHistory']
                        }
                    ]
                });

                // Kayıt kanalı
                const registerChannel = await interaction.guild.channels.create({
                    name: '✅│kayıt',
                    type: 0,
                    parent: category.id
                });

                // Ayarları güncelle
                guildData.settings.welcomeChannel = welcomeChannel.id;
                guildData.settings.rulesChannel = rulesChannel.id;
                guildData.settings.registerChannel = registerChannel.id;
                guildData.settings.welcomeMessage = 'Sunucumuza hoş geldin! Lütfen kuralları okuyup, kayıt kanalından kayıt olunuz.';

                // Varsayılan kuralları ekle
                const defaultRules = [
                    '1. Saygılı ve nazik olun',
                    '2. Spam ve reklam yapmayın',
                    '3. Uygunsuz içerik paylaşmayın',
                    '4. Yetkililerin uyarılarına uyun'
                ];

                // Kurallar kanalına kuralları gönder
                const rulesEmbed = new EmbedBuilder()
                    .setColor(0x0099FF)
                    .setTitle('📜 Sunucu Kuralları')
                    .setDescription(defaultRules.join('\n\n'))
                    .setTimestamp()
                    .setFooter({ text: interaction.guild.name });

                await rulesChannel.send({ embeds: [rulesEmbed] });
                await guildData.save();

                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Karşılama Sistemi Kuruldu')
                    .addFields(
                        { name: '👋 Hoş Geldin Kanalı', value: welcomeChannel.toString(), inline: true },
                        { name: '📜 Kurallar Kanalı', value: rulesChannel.toString(), inline: true },
                        { name: '✅ Kayıt Kanalı', value: registerChannel.toString(), inline: true }
                    )
                    .setTimestamp();

                await interaction.reply({ embeds: [embed] });
            }
            else if (subcommand === 'mesaj') {
                const newMessage = interaction.options.getString('mesaj');
                guildData.settings.welcomeMessage = newMessage;
                await guildData.save();

                const embed = new EmbedBuilder()
                    .setColor(0x00FF00)
                    .setTitle('✅ Karşılama Mesajı Güncellendi')
                    .setDescription('Yeni karşılama mesajı:')
                    .addFields(
                        { name: '📝 Mesaj', value: newMessage }
                    )
                    .setTimestamp();

                await interaction.reply({ embeds: [embed] });
            }
        } catch (error) {
            console.error('Karşılama sistemi hatası:', error);
            await interaction.reply({
                content: '❌ Karşılama sistemi ayarlanırken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
}; 