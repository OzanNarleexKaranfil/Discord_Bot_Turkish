const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Guild = require('../models/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tepkirol')
        .setDescription('Tepki rol sistemini yönetir')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('oluştur')
                .setDescription('Yeni bir tepki rol mesajı oluşturur')
                .addChannelOption(option =>
                    option.setName('kanal')
                        .setDescription('Mesajın gönderileceği kanal')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('başlık')
                        .setDescription('Mesaj başlığı')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('ekle')
                .setDescription('Var olan tepki rol mesajına yeni rol ekler')
                .addStringOption(option =>
                    option.setName('mesaj-id')
                        .setDescription('Tepki rol mesajının ID\'si')
                        .setRequired(true))
                .addRoleOption(option =>
                    option.setName('rol')
                        .setDescription('Verilecek rol')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('emoji')
                        .setDescription('Rol için emoji')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('açıklama')
                        .setDescription('Rol açıklaması')
                        .setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        try {
            // Sunucu verilerini al veya oluştur
            let guildData = await Guild.findOne({ guildId: interaction.guildId });
            if (!guildData) {
                guildData = new Guild({ guildId: interaction.guildId });
            }

            if (subcommand === 'oluştur') {
                const channel = interaction.options.getChannel('kanal');
                const title = interaction.options.getString('başlık');

                const embed = new EmbedBuilder()
                    .setColor(0x0099FF)
                    .setTitle(title)
                    .setDescription('Aşağıdaki emojilere tıklayarak rol alabilirsiniz.\n\n**Roller:**')
                    .setTimestamp()
                    .setFooter({ text: 'Rol almak/çıkarmak için emojilere tıklayın' });

                const message = await channel.send({ embeds: [embed] });

                // Yeni tepki rol verisi oluştur
                if (!guildData.reactionRoles) guildData.reactionRoles = [];
                guildData.reactionRoles.push({
                    messageId: message.id,
                    channelId: channel.id,
                    roles: []
                });

                await guildData.save();

                await interaction.reply({
                    content: `Tepki rol mesajı oluşturuldu! Mesaj ID: \`${message.id}\`\n` +
                        'Bu ID\'yi `/tepkirol ekle` komutuyla rol eklerken kullanın.',
                    ephemeral: true
                });
            }
            else if (subcommand === 'ekle') {
                const messageId = interaction.options.getString('mesaj-id');
                const role = interaction.options.getRole('rol');
                const emoji = interaction.options.getString('emoji');
                const description = interaction.options.getString('açıklama');

                // Tepki rol verilerini bul
                const reactionRole = guildData.reactionRoles?.find(rr => rr.messageId === messageId);
                if (!reactionRole) {
                    return await interaction.reply({
                        content: 'Belirtilen ID\'ye sahip tepki rol mesajı bulunamadı!',
                        ephemeral: true
                    });
                }

                // Kanalı ve mesajı bul
                const channel = await interaction.guild.channels.fetch(reactionRole.channelId);
                const message = await channel.messages.fetch(messageId);

                // Yeni rol bilgisini ekle
                reactionRole.roles.push({
                    roleId: role.id,
                    emoji: emoji,
                    description: description
                });

                // Embed'i güncelle
                const embed = EmbedBuilder.from(message.embeds[0]);
                const rolesList = reactionRole.roles.map(r => 
                    `${r.emoji} <@&${r.roleId}> - ${r.description}`
                ).join('\n\n');
                embed.setDescription('Aşağıdaki emojilere tıklayarak rol alabilirsiniz.\n\n**Roller:**\n\n' + rolesList);

                await message.edit({ embeds: [embed] });
                await message.react(emoji);

                // Veritabanını güncelle
                await guildData.save();

                await interaction.reply({
                    content: `\`${role.name}\` rolü tepki rol sistemine eklendi!`,
                    ephemeral: true
                });
            }
        } catch (error) {
            console.error('Tepki rol sistemi hatası:', error);
            await interaction.reply({
                content: '❌ Bir hata oluştu!',
                ephemeral: true
            });
        }
    },
}; 