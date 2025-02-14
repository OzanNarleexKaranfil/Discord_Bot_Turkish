const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('gecici')
        .setDescription('Geçici kanal sistemi')
        .addSubcommand(subcommand =>
            subcommand
                .setName('kur')
                .setDescription('Geçici kanal sistemini kurar')
                .addChannelOption(option =>
                    option.setName('kategori')
                        .setDescription('Geçici kanalların oluşturulacağı kategori')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildCategory))
                .addChannelOption(option =>
                    option.setName('olusturma-kanali')
                        .setDescription('Kullanıcıların katılarak kanal oluşturacağı ses kanalı')
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildVoice)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('limit')
                .setDescription('Kanalınızın üye limitini ayarlar')
                .addIntegerOption(option =>
                    option.setName('sayi')
                        .setDescription('Kanal limiti (0 = sınırsız)')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(99)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('isim')
                .setDescription('Kanalınızın ismini değiştirir')
                .addStringOption(option =>
                    option.setName('yeni-isim')
                        .setDescription('Yeni kanal ismi')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('kilitle')
                .setDescription('Kanalınızı kilitler/kilidini açar'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('izin')
                .setDescription('Bir kullanıcıya özel izin verir/alır')
                .addUserOption(option =>
                    option.setName('kullanici')
                        .setDescription('İzin verilecek/alınacak kullanıcı')
                        .setRequired(true))
                .addBooleanOption(option =>
                    option.setName('izin-ver')
                        .setDescription('İzin ver veya kaldır')
                        .setRequired(true))),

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
            const joinChannel = interaction.options.getChannel('olusturma-kanali');

            // Ayarları kaydet
            interaction.client.settings.set(interaction.guildId + '_temp_category', category.id);
            interaction.client.settings.set(interaction.guildId + '_temp_join', joinChannel.id);

            await interaction.reply(`✅ Geçici kanal sistemi başarıyla kuruldu!\n📁 Kategori: ${category}\n🔊 Oluşturma Kanalı: ${joinChannel}`);
        }
        else if (subcommand === 'limit' || subcommand === 'isim' || subcommand === 'kilitle' || subcommand === 'izin') {
            // Kullanıcının ses kanalında olup olmadığını kontrol et
            if (!interaction.member.voice.channel) {
                return await interaction.reply({
                    content: '❌ Bu komutu kullanmak için bir ses kanalında olmalısınız!',
                    ephemeral: true
                });
            }

            // Kanalın geçici kanal olup olmadığını kontrol et
            const tempChannels = interaction.client.settings.get(interaction.guildId + '_temp_channels') || {};
            if (!tempChannels[interaction.member.voice.channel.id]) {
                return await interaction.reply({
                    content: '❌ Bu komut sadece geçici kanallarda kullanılabilir!',
                    ephemeral: true
                });
            }

            // Kanalın sahibi olup olmadığını kontrol et
            if (tempChannels[interaction.member.voice.channel.id].owner !== interaction.user.id) {
                return await interaction.reply({
                    content: '❌ Bu komutu sadece kanalın sahibi kullanabilir!',
                    ephemeral: true
                });
            }

            const channel = interaction.member.voice.channel;

            if (subcommand === 'limit') {
                const limit = interaction.options.getInteger('sayi');
                await channel.setUserLimit(limit);
                await interaction.reply(`✅ Kanal limiti ${limit === 0 ? 'sınırsız' : limit} olarak ayarlandı!`);
            }
            else if (subcommand === 'isim') {
                const newName = interaction.options.getString('yeni-isim');
                await channel.setName(newName);
                await interaction.reply(`✅ Kanal ismi \`${newName}\` olarak değiştirildi!`);
            }
            else if (subcommand === 'kilitle') {
                const isLocked = !channel.permissionsFor(interaction.guild.roles.everyone).has('Connect');
                await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                    Connect: isLocked
                });
                await interaction.reply(`✅ Kanal ${isLocked ? 'kilidi açıldı' : 'kilitlendi'}!`);
            }
            else if (subcommand === 'izin') {
                const user = interaction.options.getUser('kullanici');
                const allow = interaction.options.getBoolean('izin-ver');

                await channel.permissionOverwrites.edit(user, {
                    Connect: allow,
                    Speak: allow
                });

                await interaction.reply(`✅ ${user} adlı kullanıcıya kanal ${allow ? 'izni verildi' : 'izni kaldırıldı'}!`);
            }
        }
    },
}; 