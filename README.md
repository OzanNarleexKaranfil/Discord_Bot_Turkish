# Discord Bot

Bu Discord botu, sunucunuzu yönetmenize yardımcı olan gelişmiş özelliklere sahip bir bottur.

## Özellikler

- 💬 Seviye Sistemi
  - Mesaj XP'si
  - Seviye rolleri
  - Seviye sıralaması

- 🏆 Başarım Sistemi
  - Mesaj başarımları
  - Davet başarımları
  - Ses başarımları
  - Tepki başarımları
  - Çekiliş başarımları

- 🎭 Tepki Rol Sistemi
  - Özelleştirilebilir mesajlar
  - Çoklu rol desteği
  - Emoji ile rol verme/alma

- 🎫 Destek Sistemi
  - Otomatik bilet oluşturma
  - Yetkili atama
  - Bilet arşivleme
  - Log sistemi

- 📺 YouTube Bildirimleri
  - Kanal takip sistemi
  - Özel rol etiketleme
  - Otomatik bildirimler

- 🔊 Geçici Kanal Sistemi
  - Özel ses kanalları
  - Kanal yönetimi
  - Otomatik temizleme

- 🎉 Çekiliş Sistemi
  - Otomatik çekiliş
  - Çoklu kazanan
  - Yeniden çekiliş
  - Çekiliş başarımları

- ⚙️ Sunucu Ayarları
  - Hoş geldin mesajları
  - Otomatik rol
  - Log kanalları
  - Özelleştirilebilir mesajlar

- 🛡️ Moderasyon Sistemi
  - Uyarı sistemi
  - Susturma
  - Atma/Yasaklama
  - Toplu mesaj silme
  - Moderasyon logları

## Kurulum

1. Bu projeyi klonlayın:
```bash
git clone [repo-url]
```

2. Gerekli paketleri yükleyin:
```bash
npm install
```

3. `.env` dosyasını oluşturun ve aşağıdaki bilgileri ekleyin:
```env
DISCORD_TOKEN=bot-token
DISCORD_CLIENT_ID=client-id
YOUTUBE_API_KEY=youtube-api-key
MONGODB_URI=mongodb-connection-string
```

4. Botu başlatın:
```bash
npm start
```

## Komutlar

### Genel Komutlar
- `/yardim` - Komut listesini gösterir
- `/ping` - Bot ve veritabanı gecikmesini gösterir
- `/sunucu` - Sunucu bilgilerini gösterir
- `/profil` - Kullanıcı profilini gösterir

### Seviye ve Başarım Komutları
- `/seviye görüntüle` - Seviye bilgilerini gösterir
- `/seviye sıralama` - Sunucu sıralamasını gösterir
- `/basarim goruntule` - Başarımları gösterir
- `/basarim siralama` - Başarım sıralamasını gösterir

### Tepki Rol Komutları
- `/tepkirol oluştur` - Yeni tepki rol mesajı oluşturur
- `/tepkirol ekle` - Var olan mesaja rol ekler

### Destek Sistemi
- `/ticket kur` - Destek sistemini kurar
- `/ticket panel` - Destek paneli oluşturur
- `/ticket kapat` - Destek talebini kapatır

### YouTube Komutları
- `/youtube ekle` - YouTube kanalı ekler
- `/youtube kaldir` - YouTube kanalını kaldırır
- `/youtube liste` - Takip edilen kanalları listeler

### Geçici Kanal Komutları
- `/gecici kur` - Geçici kanal sistemini kurar
- `/gecici limit` - Kanal limitini ayarlar
- `/gecici isim` - Kanal ismini değiştirir

### Çekiliş Komutları
- `/cekilis baslat` - Çekiliş başlatır
- `/cekilis bitir` - Çekilişi bitirir
- `/cekilis yeniden` - Yeni kazanan seçer

### Yönetici Komutları
- `/ayarlar hosgeldin-kanal` - Hoş geldin kanalını ayarlar
- `/ayarlar otorol` - Otomatik rol ayarlar
- `/karsilama kur` - Karşılama sistemini kurar
- `/karsilama mesaj` - Karşılama mesajını özelleştirir

### Moderasyon Komutları
- `/moderasyon uyar` - Kullanıcıyı uyarır
- `/moderasyon sustur` - Kullanıcıyı susturur
- `/moderasyon at` - Kullanıcıyı sunucudan atar
- `/moderasyon yasakla` - Kullanıcıyı yasaklar
- `/moderasyon temizle` - Mesajları temizler

## Veritabanı Şeması

Bot MongoDB veritabanını kullanır ve şu koleksiyonları içerir:
- Users: Kullanıcı verileri (seviye, başarımlar)
- Guilds: Sunucu ayarları ve veriler
- Tickets: Destek talepleri

## Katkıda Bulunma

1. Bu projeyi fork edin
2. Yeni bir branch oluşturun (`git checkout -b feature/yeniOzellik`)
3. Değişikliklerinizi commit edin (`git commit -am 'Yeni özellik eklendi'`)
4. Branch'inizi push edin (`git push origin feature/yeniOzellik`)
5. Pull Request oluşturun

## Lisans

Bu proje MIT lisansı altında lisanslanmıştır. Daha fazla bilgi için `LICENSE` dosyasına bakın. 