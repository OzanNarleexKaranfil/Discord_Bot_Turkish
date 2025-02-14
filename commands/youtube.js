const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { google } = require('googleapis');
const Guild = require('../models/Guild');

const youtube = google.youtube('v3');

// Kanal ID'sini URL'den çıkaran yardımcı fonksiyon
function getChannelId(url) {
    try {
        // URL formatlarını kontrol et
        const patterns = [
            /youtube\.com\/channel\/([^\/\s?]+)/, // Normal kanal URL'si
            /youtube\.com\/@([^\/\s?]+)/, // Handle (@) URL'si
            /youtube\.com\/c\/([^\/\s?]+)/, // Özel URL
            /youtube\.com\/user\/([^\/\s?]+)/ // Eski format
        ];

        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match) return match[1];
        }

        // Eğer URL doğrudan kanal ID'si ise
        if (url.match(/^[A-Za-z0-9_-]{24}$/)) {
            return url;
        }

        return null;
    } catch (error) {
        console.error('Kanal ID çıkarma hatası:', error);
        return null;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('youtube')
        .setDescription('YouTube bildirim sistemini yönetir')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('ekle')
                .setDescription('Yeni bir YouTube kanalı ekler')
                .addStringOption(option =>
                    option.setName('kanal-url')
                        .setDescription('YouTube kanal URL\'si')
                        .setRequired(true))
                .addChannelOption(option =>
                    option.setName('discord-kanal')
                        .setDescription('Bildirimlerin gönderileceği kanal')
                        .setRequired(true))
                .addRoleOption(option =>
                    option.setName('rol')
                        .setDescription('Bildirimde etiketlenecek rol')
                        .setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('kaldir')
                .setDescription('Bir YouTube kanalını kaldırır')
                .addStringOption(option =>
                    option.setName('kanal-url')
                        .setDescription('Kaldırılacak YouTube kanal URL\'si')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('liste')
                .setDescription('Takip edilen YouTube kanallarını listeler')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'ekle') {
            const channelUrl = interaction.options.getString('kanal-url');
            const discordChannel = interaction.options.getChannel('discord-kanal');
            const role = interaction.options.getRole('rol');

            try {
                let channelId = getChannelId(channelUrl);
                
                // Eğer @ formatında bir URL ise, önce handle'ı kullanarak kanal ID'sini al
                if (channelUrl.includes('@')) {
                    const handle = channelUrl.split('@')[1].split('/')[0];
                    const searchResponse = await youtube.search.list({
                        key: process.env.YOUTUBE_API_KEY,
                        part: 'snippet',
                        q: handle,
                        type: 'channel',
                        maxResults: 1
                    });

                    if (searchResponse.data.items && searchResponse.data.items.length > 0) {
                        channelId = searchResponse.data.items[0].snippet.channelId;
                    }
                }

                if (!channelId) {
                    return await interaction.reply({
                        content: '❌ Geçersiz YouTube kanal URL\'si! Lütfen şu formatlardan birini kullanın:\n' +
                            '• https://youtube.com/channel/[KANAL_ID]\n' +
                            '• https://youtube.com/@[KANAL_ADI]\n' +
                            '• https://youtube.com/c/[KANAL_ADI]\n' +
                            '• https://youtube.com/user/[KANAL_ADI]',
                        ephemeral: true
                    });
                }

                // Kanal bilgilerini al
                const response = await youtube.channels.list({
                    key: process.env.YOUTUBE_API_KEY,
                    part: 'snippet,statistics',
                    id: channelId
                });

                if (!response.data.items || response.data.items.length === 0) {
                    return await interaction.reply({
                        content: '❌ YouTube kanalı bulunamadı! Lütfen URL\'yi kontrol edin.',
                        ephemeral: true
                    });
                }

                const channelInfo = response.data.items[0].snippet;
                const statistics = response.data.items[0].statistics;

                // Sunucu verilerini al veya oluştur
                let guildData = await Guild.findOne({ guildId: interaction.guildId });
                if (!guildData) {
                    guildData = new Guild({ guildId: interaction.guildId });
                }

                // YouTube kanalını ekle
                const youtubeChannel = {
                    channelId: channelId,
                    discordChannelId: discordChannel.id,
                    roleId: role?.id,
                    lastVideoId: null,
                    name: channelInfo.title,
                    thumbnail: channelInfo.thumbnails.default.url
                };

                // Eğer kanal zaten varsa güncelle, yoksa ekle
                if (!guildData.youtube) guildData.youtube = [];
                const existingIndex = guildData.youtube.findIndex(ch => ch.channelId === channelId);
                if (existingIndex !== -1) {
                    guildData.youtube[existingIndex] = youtubeChannel;
                } else {
                    guildData.youtube.push(youtubeChannel);
                }

                await guildData.save();

                const embed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('✅ YouTube Kanalı Eklendi')
                    .setThumbnail(channelInfo.thumbnails.default.url)
                    .addFields(
                        { name: '📺 Kanal', value: channelInfo.title, inline: true },
                        { name: '👥 Abone Sayısı', value: statistics.subscriberCount || 'Gizli', inline: true },
                        { name: '🎥 Video Sayısı', value: statistics.videoCount || '0', inline: true },
                        { name: '📢 Bildirim Kanalı', value: discordChannel.toString(), inline: true },
                        { name: '🔔 Bildirim Rolü', value: role ? role.toString() : 'Ayarlanmadı', inline: true }
                    )
                    .setDescription(channelInfo.description?.slice(0, 100) + '...' || 'Açıklama yok');

                await interaction.reply({ embeds: [embed] });
            } catch (error) {
                console.error('YouTube kanalı ekleme hatası:', error);
                await interaction.reply({
                    content: '❌ Kanal eklenirken bir hata oluştu! Lütfen URL\'yi ve API anahtarını kontrol edin.',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'kaldir') {
            const channelUrl = interaction.options.getString('kanal-url');
            const channelId = getChannelId(channelUrl);
            
            if (!channelId) {
                return await interaction.reply({
                    content: '❌ Geçersiz YouTube kanal URL\'si!',
                    ephemeral: true
                });
            }

            try {
                let guildData = await Guild.findOne({ guildId: interaction.guildId });
                if (!guildData || !guildData.youtube.some(ch => ch.channelId === channelId)) {
                    return await interaction.reply({
                        content: '❌ Bu kanal takip listesinde bulunmuyor!',
                        ephemeral: true
                    });
                }

                const channelName = guildData.youtube.find(ch => ch.channelId === channelId).name;
                guildData.youtube = guildData.youtube.filter(ch => ch.channelId !== channelId);
                await guildData.save();

                await interaction.reply(`✅ \`${channelName}\` takip listesinden kaldırıldı!`);
            } catch (error) {
                console.error('YouTube kanalı kaldırma hatası:', error);
                await interaction.reply({
                    content: '❌ Kanal kaldırılırken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
        else if (subcommand === 'liste') {
            try {
                const guildData = await Guild.findOne({ guildId: interaction.guildId });
                if (!guildData || !guildData.youtube.length) {
                    return await interaction.reply({
                        content: '❌ Takip edilen YouTube kanalı bulunmuyor!',
                        ephemeral: true
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('📺 Takip Edilen YouTube Kanalları')
                    .setDescription(
                        guildData.youtube.map(channel =>
                            `• **${channel.name}**\n` +
                            `  └ Bildirim: <#${channel.discordChannelId}>\n` +
                            `  └ Rol: ${channel.roleId ? `<@&${channel.roleId}>` : 'Ayarlanmadı'}`
                        ).join('\n\n')
                    );

                await interaction.reply({ embeds: [embed] });
            } catch (error) {
                console.error('YouTube kanal listesi hatası:', error);
                await interaction.reply({
                    content: '❌ Kanal listesi alınırken bir hata oluştu!',
                    ephemeral: true
                });
            }
        }
    },
}; 