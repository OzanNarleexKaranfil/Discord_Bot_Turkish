const { Client, Events, GatewayIntentBits, Collection, REST, Routes, ChannelType } = require('discord.js');
const { google } = require('googleapis');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config();

const requiredSettings = ['DISCORD_TOKEN', 'DISCORD_CLIENT_ID', 'MONGODB_URI'];
const missingSettings = requiredSettings.filter(name => !process.env[name]?.trim());
if (missingSettings.length > 0) {
    console.error(`Eksik ortam değişkenleri: ${missingSettings.join(', ')}. README.md dosyasındaki kurulum adımlarını izleyin.`);
    process.exit(1);
}

// MongoDB bağlantısı
const database = require('./config/database');
const User = require('./models/User');
const Guild = require('./models/Guild');
const Ticket = require('./models/Ticket');

const client = new Client({ 
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildInvites
    ] 
});
const commands = new Collection();
// Ayarlar için Collection oluştur
client.settings = new Collection();
// Seviyeler için Collection oluştur
client.levels = new Collection();
// Davetler için Collection oluştur
const invites = new Collection();

// Seviye sistemi değişkenleri
const xpCooldowns = new Collection();
const minXP = 15; // Minimum kazanılacak TP
const maxXP = 25; // Maximum kazanılacak TP
const cooldownTime = 60000; // TP kazanma bekleme süresi (ms)

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;

// YouTube API istemcisini oluştur
const youtube = google.youtube('v3');

// Yayın kontrol fonksiyonu
async function checkStreams() {
    // Tüm sunucuları kontrol et
    for (const [guildId, guild] of client.guilds.cache) {
        const streamers = client.settings.get(guildId + '_streamers') || {};

        // Her yayıncıyı kontrol et
        for (const [streamerName, data] of Object.entries(streamers)) {
            try {
                const stream = await apiClient.streams.getStreamByUserName(streamerName);
                
                // Yayın varsa ve yeni başlamışsa
                if (stream && (!data.lastStream || data.lastStream !== stream.id)) {
                    const channel = await client.channels.fetch(data.channelId);
                    if (channel) {
                        const embed = {
                            color: 0x6441a5,
                            title: `🔴 ${data.displayName} Yayında!`,
                            url: `https://twitch.tv/${streamerName}`,
                            description: stream.title,
                            thumbnail: {
                                url: data.profilePicture
                            },
                            fields: [
                                {
                                    name: '🎮 Kategori',
                                    value: stream.gameName || 'Belirtilmemiş',
                                    inline: true
                                },
                                {
                                    name: '👥 İzleyici',
                                    value: stream.viewers.toString(),
                                    inline: true
                                }
                            ],
                            image: {
                                url: stream.getThumbnailUrl(1280, 720)
                            },
                            timestamp: stream.startDate
                        };

                        const roleText = data.roleId ? `<@&${data.roleId}> ` : '';
                        await channel.send({
                            content: roleText + '🔴 Yayın başladı!',
                            embeds: [embed]
                        });

                        // Yayın ID'sini güncelle
                        streamers[streamerName].lastStream = stream.id;
                        client.settings.set(guildId + '_streamers', streamers);
                    }
                }
            } catch (error) {
                console.error(`Yayın kontrol hatası (${streamerName}):`, error);
            }
        }
    }
}

// YouTube video kontrol fonksiyonu
async function checkYouTubeVideos() {
    try {
        // Tüm sunucuları kontrol et
        const guilds = await Guild.find({});
        
        for (const guildData of guilds) {
            if (!guildData.youtube || guildData.youtube.length === 0) continue;

            // Her kanalı kontrol et
            for (const channel of guildData.youtube) {
                try {
                    // Son videoları al
                    const response = await youtube.search.list({
                        key: process.env.YOUTUBE_API_KEY,
                        part: 'snippet',
                        channelId: channel.channelId,
                        order: 'date',
                        maxResults: 1,
                        type: 'video'
                    });

                    if (response.data.items && response.data.items.length > 0) {
                        const video = response.data.items[0];
                        
                        // Yeni video kontrolü
                        if (video.id.videoId !== channel.lastVideoId) {
                            const guild = await client.guilds.fetch(guildData.guildId);
                            const discordChannel = await guild.channels.fetch(channel.discordChannelId);
                            
                            if (discordChannel) {
                                const embed = {
                                    color: 0xFF0000,
                                    title: `🎥 ${channel.name} Yeni Video Yayınladı!`,
                                    url: `https://www.youtube.com/watch?v=${video.id.videoId}`,
                                    description: video.snippet.title,
                                    thumbnail: {
                                        url: channel.thumbnail
                                    },
                                    fields: [
                                        {
                                            name: '📝 Açıklama',
                                            value: video.snippet.description.slice(0, 100) + '...'
                                        }
                                    ],
                                    image: {
                                        url: video.snippet.thumbnails.high.url
                                    },
                                    timestamp: new Date(video.snippet.publishedAt)
                                };

                                const roleText = channel.roleId ? `<@&${channel.roleId}> ` : '';
                                await discordChannel.send({
                                    content: roleText + '🔔 Yeni video yayınlandı!',
                                    embeds: [embed]
                                });

                                // Son video ID'sini güncelle
                                channel.lastVideoId = video.id.videoId;
                                await guildData.save();
                            }
                        }
                    }
                } catch (error) {
                    console.error(`YouTube kontrol hatası (${channel.channelId}):`, error);
                }

                // API limitini aşmamak için bekle
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    } catch (error) {
        console.error('YouTube kontrol ana hatası:', error);
    }
}

// Başarım güncelleme fonksiyonu
async function updateAchievement(guildId, userId, type, amount = 1) {
    try {
        let userData = await User.findOne({ 
            userId: userId,
            guildId: guildId
        });

        if (!userData) {
            userData = new User({
                userId: userId,
                guildId: guildId
            });
        }

        // Başarım tipine göre güncelle
        if (!userData.achievements) userData.achievements = {};
        userData.achievements[type] = (userData.achievements[type] || 0) + amount;

        await userData.save();
    } catch (error) {
        console.error('Başarım güncelleme hatası:', error);
    }
}

// Üye katıldığında
client.on(Events.GuildMemberAdd, async member => {
    try {
        // Tüm davetleri al
        const guildInvites = await member.guild.invites.fetch();
        const oldInvites = invites.get(member.guild.id) || new Collection();
        
        // Kullanılan daveti bul
        const usedInvite = guildInvites.find(invite => {
            const oldInvite = oldInvites.get(invite.code);
            return oldInvite && invite.uses > oldInvite.uses;
        });

        if (usedInvite) {
            // Davetçinin başarımını güncelle
            await updateAchievement(member.guild.id, usedInvite.inviterId, 'davetci');
        }

        // Davet listesini güncelle
        invites.set(member.guild.id, guildInvites);

        // Sunucu verilerini al
        const guildData = await Guild.findOne({ guildId: member.guild.id });
        if (!guildData) return;

        // Hoş geldin mesajı
        if (guildData.settings.welcomeChannel) {
            const welcomeChannel = await member.guild.channels.fetch(guildData.settings.welcomeChannel)
                .catch(() => null);

            if (welcomeChannel) {
                const customMessage = guildData.settings.welcomeMessage || 
                    'Sunucumuza hoş geldin! Lütfen kuralları okuyup, kayıt kanalından kayıt olunuz.';

                const rulesChannel = guildData.settings.rulesChannel ? 
                    await member.guild.channels.fetch(guildData.settings.rulesChannel).catch(() => null) : null;

                const registerChannel = guildData.settings.registerChannel ?
                    await member.guild.channels.fetch(guildData.settings.registerChannel).catch(() => null) : null;

                const welcomeEmbed = {
                    color: 0x00ff00,
                    title: '🎉 Yeni Üye!',
                    description: `Hoş geldin ${member}! ${customMessage}`,
                    thumbnail: {
                        url: member.user.displayAvatarURL({ dynamic: true })
                    },
                    fields: [
                        {
                            name: '📅 Katılma Tarihi',
                            value: member.joinedAt.toLocaleDateString('tr-TR'),
                            inline: true
                        },
                        {
                            name: '👥 Üye Sayısı',
                            value: member.guild.memberCount.toString(),
                            inline: true
                        }
                    ],
                    timestamp: new Date(),
                    footer: {
                        text: member.guild.name
                    }
                };

                // Kanal bağlantılarını ekle
                if (rulesChannel) {
                    welcomeEmbed.fields.push({
                        name: '📜 Kurallar',
                        value: `Lütfen ${rulesChannel} kanalındaki kuralları okuyun.`,
                        inline: false
                    });
                }

                if (registerChannel) {
                    welcomeEmbed.fields.push({
                        name: '✅ Kayıt',
                        value: `Kayıt olmak için ${registerChannel} kanalını kullanın.`,
                        inline: false
                    });
                }

                await welcomeChannel.send({ embeds: [welcomeEmbed] });
            }
        }

        // Otomatik rol verme
        if (guildData.settings.defaultRole) {
            try {
                const role = await member.guild.roles.fetch(guildData.settings.defaultRole);
                if (role && role.position < member.guild.members.me.roles.highest.position) {
                    await member.roles.add(role);
                    console.log(`✅ ${member.user.tag} kullanıcısına ${role.name} rolü verildi.`);
                } else {
                    console.warn(`❌ ${member.user.tag} kullanıcısına rol verilemedi: Rol bulunamadı veya bot yetkisi yetersiz.`);
                }
            } catch (error) {
                console.error(`Rol verme hatası (${member.user.tag}):`, error);
            }
        }
    } catch (error) {
        console.error('Üye katılma hatası:', error);
    }
});

// Üye ayrıldığında
client.on(Events.GuildMemberRemove, async member => {
    try {
        const welcomeChannelId = client.settings.get(member.guild.id + '_welcome');
        if (!welcomeChannelId) return; // Kanal ayarlanmamışsa çık

        const welcomeChannel = member.guild.channels.cache.get(welcomeChannelId);
        if (welcomeChannel) {
            const goodbyeEmbed = {
                color: 0xff0000,
                title: '👋 Görüşürüz!',
                description: `${member.user.tag} sunucumuzdan ayrıldı...`,
                thumbnail: {
                    url: member.user.displayAvatarURL({ dynamic: true })
                },
                fields: [
                    {
                        name: '👥 Kalan Üye Sayısı',
                        value: member.guild.memberCount.toString(),
                        inline: true
                    }
                ],
                timestamp: new Date(),
                footer: {
                    text: `${member.guild.name}`
                }
            };
            await welcomeChannel.send({ embeds: [goodbyeEmbed] });
        }
    } catch (error) {
        console.error('Hoşçakal sistemi hatası:', error);
    }
});

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

// Komutları yükleme
for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        commands.set(command.data.name, command);
    }
}

async function start() {
    let step = 'MongoDB bağlantısı';
    try {
        await database.connect();

        step = 'Discord komut kaydı';
        const rest = new REST().setToken(token);
        console.log('Slash komutları yükleniyor...');

        await rest.put(
            Routes.applicationCommands(clientId),
            { body: Array.from(commands.values()).map(command => command.data.toJSON()) },
        );

        console.log('Slash komutları başarıyla yüklendi!');

        step = 'Discord oturumu';
        await client.login(token);
    } catch (error) {
        console.error(`${step} başarısız (${error?.name ?? 'Error'}). Bağlantıyı ve ortam ayarlarını kontrol edin.`);
        try {
            await database.disconnect();
        } finally {
            process.exitCode = 1;
        }
    }
}

// Bot hazır olduğunda
client.once(Events.ClientReady, async readyClient => {
    console.log(`${readyClient.user.tag} olarak giriş yapıldı!`);
    
    // Tüm sunucuların ayarlarını yükle
    for (const guild of client.guilds.cache.values()) {
        try {
            let guildData = await Guild.findOne({ guildId: guild.id });
            if (!guildData) {
                guildData = new Guild({ guildId: guild.id });
                await guildData.save();
            }
        } catch (error) {
            console.error(`${guild.name} için ayarlar yüklenemedi:`, error);
        }
    }

    // Tüm sunucuların davet listelerini al
    for (const guild of client.guilds.cache.values()) {
        try {
            const guildInvites = await guild.invites.fetch();
            invites.set(guild.id, guildInvites);
        } catch (error) {
            console.error(`${guild.name} için davet listesi alınamadı:`, error);
        }
    }

    // Her 2 dakikada bir yayınları kontrol et
    setInterval(checkStreams, 2 * 60 * 1000);
    // Her 5 dakikada bir YouTube videolarını kontrol et
    setInterval(checkYouTubeVideos, 5 * 60 * 1000);

    // Devam eden çekilişleri kontrol et
    checkOngoingGiveaways();
});

// Devam eden çekilişleri kontrol etme fonksiyonu
async function checkOngoingGiveaways() {
    try {
        const guilds = await Guild.find({});
        
        for (const guildData of guilds) {
            if (!guildData.giveaways) continue;

            for (const giveaway of guildData.giveaways) {
                if (!giveaway.ended && giveaway.endTime <= Date.now()) {
                    try {
                        const command = require('./commands/cekilis.js');
                        await command.endGiveaway(client, giveaway.messageId, guildData);
                    } catch (error) {
                        console.error('Çekiliş bitirme hatası:', error);
                    }
                }
            }
        }
    } catch (error) {
        console.error('Çekiliş kontrol hatası:', error);
    }

    // Her 30 saniyede bir kontrol et
    setTimeout(checkOngoingGiveaways, 30000);
}

// Komut işleme
client.on(Events.InteractionCreate, async interaction => {
    try {
        if (interaction.isButton()) {
            if (interaction.customId === 'create_ticket' || interaction.customId === 'close_ticket') {
                const ticketCommand = commands.get('ticket');
                if (ticketCommand && typeof ticketCommand.handleButton === 'function') {
                    await ticketCommand.handleButton(interaction, commands);
                }
            }
            return;
        }

        if (!interaction.isChatInputCommand()) return;

        const command = commands.get(interaction.commandName);

        if (!command) {
            console.error(`${interaction.commandName} komutu bulunamadı.`);
            return;
        }

        await command.execute(interaction);
    } catch (error) {
        console.error(error);
        const reply = {
            content: '❌ Bu komutu çalıştırırken bir hata oluştu!',
            ephemeral: true
        };

        if (interaction.deferred || interaction.replied) {
            await interaction.followUp(reply);
        } else {
            await interaction.reply(reply);
        }
    }
});

// Mesaj gönderildiğinde
client.on(Events.MessageCreate, async message => {
    if (message.author.bot || !message.guild) return;

    try {
        // Kullanıcı verilerini al veya oluştur
        let userData = await User.findOne({ 
            userId: message.author.id,
            guildId: message.guild.id
        });

        if (!userData) {
            userData = new User({
                userId: message.author.id,
                guildId: message.guild.id
            });
        }

        // Başarımları güncelle
        userData.achievements.mesajci++;

        // XP hesapla
        const now = Date.now();
        if (!userData.lastMessageTimestamp || 
            now - userData.lastMessageTimestamp.getTime() >= 60000) {
            const earnedXP = Math.floor(Math.random() * (maxXP - minXP + 1)) + minXP;
            userData.xp += earnedXP;
            
            // Seviye kontrolü
            const oldLevel = userData.level;
            const newLevel = Math.floor(Math.sqrt(userData.xp / 100));
            
            if (newLevel > oldLevel) {
                userData.level = newLevel;
                const levelUpMessage = await message.channel.send({
                    embeds: [{
                        color: 0x00ff00,
                        description: `🎉 Tebrikler ${message.author}! Seviye **${newLevel}** oldun!`
                    }]
                });

                setTimeout(() => levelUpMessage.delete().catch(() => {}), 5000);
            }

            userData.lastMessageTimestamp = now;
        }

        await userData.save();
    } catch (error) {
        console.error('Kullanıcı verisi güncelleme hatası:', error);
    }
});

// Tepki eklendiğinde
client.on(Events.MessageReactionAdd, async (reaction, user) => {
    if (user.bot) return;

    // Tepki başarımını güncelle
    await updateAchievement(reaction.message.guild.id, user.id, 'tepkici');

    try {
        // Sunucu verilerini al
        const guildData = await Guild.findOne({ guildId: reaction.message.guild.id });
        if (!guildData?.reactionRoles) return;

        // Tepki rol verilerini bul
        const reactionRole = guildData.reactionRoles.find(rr => 
            rr.messageId === reaction.message.id &&
            rr.roles.some(r => r.emoji === reaction.emoji.name)
        );
        if (!reactionRole) return;

        // Emoji ile eşleşen rolü bul
        const roleData = reactionRole.roles.find(r => r.emoji === reaction.emoji.name);
        if (!roleData) return;

        // Sunucu üyesini bul
        const member = await reaction.message.guild.members.fetch(user.id);
        
        // Rolü ver
        const role = await reaction.message.guild.roles.fetch(roleData.roleId);
        if (role && role.position < reaction.message.guild.members.me.roles.highest.position) {
            await member.roles.add(role);
            
            // DM üzerinden bilgilendir
            try {
                await user.send(`✅ \`${reaction.message.guild.name}\` sunucusunda ` +
                    `<@&${roleData.roleId}> rolünü aldın!`);
            } catch (err) {
                // DM kapalıysa veya başka bir hata varsa yoksay
            }
        }
    } catch (error) {
        console.error('Rol verme hatası:', error);
    }
});

// Tepki kaldırıldığında
client.on(Events.MessageReactionRemove, async (reaction, user) => {
    if (user.bot) return;

    try {
        // Sunucu verilerini al
        const guildData = await Guild.findOne({ guildId: reaction.message.guild.id });
        if (!guildData?.reactionRoles) return;

        // Tepki rol verilerini bul
        const reactionRole = guildData.reactionRoles.find(rr => 
            rr.messageId === reaction.message.id &&
            rr.roles.some(r => r.emoji === reaction.emoji.name)
        );
        if (!reactionRole) return;

        // Emoji ile eşleşen rolü bul
        const roleData = reactionRole.roles.find(r => r.emoji === reaction.emoji.name);
        if (!roleData) return;

        // Sunucu üyesini bul
        const member = await reaction.message.guild.members.fetch(user.id);
        
        // Rolü kaldır
        const role = await reaction.message.guild.roles.fetch(roleData.roleId);
        if (role && role.position < reaction.message.guild.members.me.roles.highest.position) {
            await member.roles.remove(role);
            
            // DM üzerinden bilgilendir
            try {
                await user.send(`❌ \`${reaction.message.guild.name}\` sunucusunda ` +
                    `<@&${roleData.roleId}> rolünü bıraktın!`);
            } catch (err) {
                // DM kapalıysa veya başka bir hata varsa yoksay
            }
        }
    } catch (error) {
        console.error('Rol kaldırma hatası:', error);
    }
});

// Ses kanalına katılma/ayrılma
const voiceStates = new Collection();

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    // Bot seslerini yoksay
    if (newState.member.user.bot) return;

    const now = Date.now();
    const userId = newState.member.id;
    const guildId = newState.guild.id;

    // Geçici kanal oluşturma kanalına katılma kontrolü
    const joinChannelId = client.settings.get(guildId + '_temp_join');
    if (newState.channelId === joinChannelId) {
        const categoryId = client.settings.get(guildId + '_temp_category');
        if (!categoryId) return;

        try {
            // Yeni kanal oluştur
            const channel = await newState.guild.channels.create({
                name: `🔊 ${newState.member.displayName}'nin Kanalı`,
                type: ChannelType.GuildVoice,
                parent: categoryId,
                permissionOverwrites: [
                    {
                        id: newState.guild.id,
                        allow: ['Connect', 'Speak']
                    },
                    {
                        id: userId,
                        allow: ['Connect', 'Speak', 'ManageChannels', 'MuteMembers', 'DeafenMembers', 'MoveMembers']
                    }
                ]
            });

            // Kullanıcıyı yeni kanala taşı
            await newState.setChannel(channel);

            // Kanal bilgilerini kaydet
            const tempChannels = client.settings.get(guildId + '_temp_channels') || {};
            tempChannels[channel.id] = {
                owner: userId,
                createdAt: now
            };
            client.settings.set(guildId + '_temp_channels', tempChannels);
        } catch (error) {
            console.error('Geçici kanal oluşturma hatası:', error);
        }
    }

    // Ses kanalından ayrılma kontrolü
    if (oldState.channelId) {
        const tempChannels = client.settings.get(guildId + '_temp_channels') || {};
        
        // Kanal geçici bir kanal mı?
        if (tempChannels[oldState.channelId]) {
            const channel = oldState.channel;
            
            // Kanalda kimse kalmadıysa sil
            if (channel && channel.members.size === 0) {
                try {
                    await channel.delete();
                    delete tempChannels[oldState.channelId];
                    client.settings.set(guildId + '_temp_channels', tempChannels);
                } catch (error) {
                    console.error('Geçici kanal silme hatası:', error);
                }
            }
        }
    }

    // Ses süresi başarımı için
    if (!oldState.channelId && newState.channelId) {
        voiceStates.set(`${guildId}_${userId}`, now);
    }
    else if (oldState.channelId && !newState.channelId) {
        const joinTime = voiceStates.get(`${guildId}_${userId}`);
        if (joinTime) {
            const duration = (now - joinTime) / 1000 / 60 / 60; // Saate çevir
            await updateAchievement(guildId, userId, 'sesli', duration);
            voiceStates.delete(`${guildId}_${userId}`);
        }
    }
});

// Sunucuya katılma
client.on(Events.GuildCreate, async guild => {
    try {
        const guildData = new Guild({ guildId: guild.id });
        await guildData.save();
    } catch (error) {
        console.error('Yeni sunucu verisi oluşturma hatası:', error);
    }
});

start().catch(() => {
    console.error('Başlatma hatasından sonra MongoDB bağlantısı kapatılamadı.');
    process.exit(1);
});
