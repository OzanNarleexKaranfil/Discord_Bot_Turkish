const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const Guild = require('../models/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yardim')
        .setDescription('Kullanılabilir komutları listeler'),
    async execute(interaction) {
        try {
            // Sunucu verilerini al
            const guildData = await Guild.findOne({ guildId: interaction.guildId });

            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('📚 Komut Listesi')
                .setDescription('İşte kullanabileceğiniz tüm komutlar:')
                .addFields(
                    { 
                        name: '🛠️ Genel Komutlar',
                        value: 
                        '`/yardim` - Bu yardım mesajını gösterir\n' +
                        '`/ping` - Botun gecikme süresini gösterir\n' +
                        '`/sunucu` - Sunucu bilgilerini gösterir\n' +
                        '`/profil [@kullanıcı]` - Kullanıcı profilini gösterir'
                    },
                    {
                        name: '📊 Seviye ve Başarım Komutları',
                        value:
                        '`/seviye görüntüle [@kullanıcı]` - Seviye bilgilerini gösterir\n' +
                        '`/seviye sıralama` - Sunucunun en aktif 10 üyesini gösterir\n' +
                        '`/basarim goruntule [@kullanıcı]` - Başarımları gösterir\n' +
                        '`/basarim siralama` - Başarım sıralamasını gösterir'
                    },
                    {
                        name: '🎭 Tepki Rol Komutları',
                        value:
                        '`/tepkirol oluştur #kanal [başlık]` - Yeni tepki rol mesajı oluşturur\n' +
                        '`/tepkirol ekle [mesaj-id] @rol [emoji] [açıklama]` - Tepki rol ekler'
                    },
                    {
                        name: '🎫 Destek Sistemi',
                        value:
                        '`/ticket kur #kategori @yetkili #log-kanal` - Destek sistemini kurar\n' +
                        '`/ticket panel #kanal` - Destek paneli oluşturur\n' +
                        '`/ticket kapat` - Destek talebini kapatır'
                    },
                    {
                        name: '🎥 YouTube Bildirimleri',
                        value:
                        '`/youtube ekle [kanal-url] #kanal @rol` - YouTube kanalı ekler\n' +
                        '`/youtube kaldir [kanal-url]` - YouTube kanalını kaldırır\n' +
                        '`/youtube liste` - Takip edilen kanalları listeler'
                    },
                    {
                        name: '🔊 Geçici Kanal Sistemi',
                        value:
                        '`/gecici kur #kategori #kanal` - Geçici kanal sistemini kurar\n' +
                        '`/gecici limit [sayı]` - Kanal limitini ayarlar\n' +
                        '`/gecici isim [isim]` - Kanal ismini değiştirir'
                    },
                    {
                        name: '🎉 Çekiliş Sistemi',
                        value:
                        '`/cekilis baslat [ödül] [süre] [kazanan]` - Çekiliş başlatır\n' +
                        '`/cekilis bitir [mesaj-id]` - Çekilişi bitirir\n' +
                        '`/cekilis yeniden [mesaj-id]` - Yeni kazanan seçer'
                    },
                    {
                        name: '⚙️ Yönetici Komutları',
                        value:
                        '`/ayarlar hosgeldin-kanal #kanal` - Hoş geldin kanalını ayarlar\n' +
                        '`/ayarlar otorol @rol` - Yeni üyelere otomatik rol ayarlar\n' +
                        '`/karsilama kur` - Karşılama sistemini kurar\n' +
                        '`/karsilama mesaj [mesaj]` - Karşılama mesajını özelleştirir'
                    },
                    {
                        name: '🛡️ Moderasyon Komutları',
                        value:
                        '`/moderasyon uyar @kullanici [sebep]` - Kullanıcıyı uyarır\n' +
                        '`/moderasyon sustur @kullanici [süre] [sebep]` - Kullanıcıyı susturur\n' +
                        '`/moderasyon at @kullanici [sebep]` - Kullanıcıyı sunucudan atar\n' +
                        '`/moderasyon yasakla @kullanici [sebep]` - Kullanıcıyı yasaklar\n' +
                        '`/moderasyon temizle [sayı]` - Belirtilen sayıda mesaj siler'
                    }
                )
                .setTimestamp()
                .setFooter({ text: interaction.guild.name });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Yardım komutu hatası:', error);
            await interaction.reply({
                content: '❌ Komut listesi görüntülenirken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
}; 