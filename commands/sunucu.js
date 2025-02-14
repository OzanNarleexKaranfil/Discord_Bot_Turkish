const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const Guild = require('../models/Guild');
const User = require('../models/User');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sunucu')
        .setDescription('Sunucu bilgilerini gösterir'),
    async execute(interaction) {
        try {
            const guild = interaction.guild;
            const owner = await guild.fetchOwner();
            
            // Sunucu verilerini al
            const guildData = await Guild.findOne({ guildId: guild.id });
            
            // Sunucudaki toplam kullanıcı verilerini al
            const userCount = await User.countDocuments({ guildId: guild.id });
            const activeUsers = await User.countDocuments({ 
                guildId: guild.id,
                lastMessageTimestamp: { 
                    $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) 
                }
            });

            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle(`${guild.name} Sunucu Bilgileri`)
                .setThumbnail(guild.iconURL({ dynamic: true }))
                .addFields(
                    { name: '👑 Sunucu Sahibi', value: owner.user.tag, inline: true },
                    { name: '📅 Oluşturulma Tarihi', value: guild.createdAt.toLocaleDateString('tr-TR'), inline: true },
                    { name: '👥 Toplam Üye', value: guild.memberCount.toString(), inline: true },
                    { name: '🎭 Rol Sayısı', value: guild.roles.cache.size.toString(), inline: true },
                    { name: '💬 Kanal Sayısı', value: guild.channels.cache.size.toString(), inline: true },
                    { name: '🌟 Boost Sayısı', value: guild.premiumSubscriptionCount.toString(), inline: true }
                )
                .setTimestamp()
                .setFooter({ text: `ID: ${guild.id}` });

            // Veritabanı istatistiklerini ekle
            if (guildData) {
                embed.addFields(
                    { 
                        name: '📊 Veritabanı İstatistikleri', 
                        value: 
                        `📝 Kayıtlı Kullanıcı: ${userCount}\n` +
                        `⚡ Aktif Kullanıcı (7 gün): ${activeUsers}\n` +
                        `🎥 Takip Edilen YouTube: ${guildData.youtube?.length || 0}\n` +
                        `🎫 Toplam Destek Talebi: ${await countTickets(guild.id)}\n` +
                        `🎉 Aktif Çekiliş: ${countActiveGiveaways(guildData)}`,
                        inline: false
                    }
                );

                // Sistem durumlarını ekle
                const systems = [];
                if (guildData.settings.welcomeChannel) systems.push('👋 Karşılama');
                if (guildData.settings.ticketCategory) systems.push('🎫 Destek');
                if (guildData.tempChannels?.categoryId) systems.push('🔊 Geçici Kanal');
                if (guildData.reactionRoles?.length > 0) systems.push('🎭 Tepki Rol');

                if (systems.length > 0) {
                    embed.addFields({
                        name: '⚙️ Aktif Sistemler',
                        value: systems.join(' • '),
                        inline: false
                    });
                }
            }

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Sunucu bilgileri hatası:', error);
            await interaction.reply({
                content: '❌ Sunucu bilgileri görüntülenirken bir hata oluştu!',
                ephemeral: true
            });
        }
    },
};

// Aktif destek taleplerini sayan fonksiyon
async function countTickets(guildId) {
    try {
        const Ticket = require('../models/Ticket');
        return await Ticket.countDocuments({ guildId });
    } catch (error) {
        console.error('Ticket sayma hatası:', error);
        return 0;
    }
}

// Aktif çekilişleri sayan fonksiyon
function countActiveGiveaways(guildData) {
    try {
        return guildData.giveaways?.filter(g => !g.ended).length || 0;
    } catch (error) {
        console.error('Çekiliş sayma hatası:', error);
        return 0;
    }
} 