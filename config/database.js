const mongoose = require('mongoose');
require('dotenv').config();

module.exports = {
    connect: async () => {
        try {
            await mongoose.connect(process.env.MONGODB_URI);
            console.log('📦 MongoDB veritabanına başarıyla bağlanıldı!');
        } catch (error) {
            console.error('MongoDB bağlantı hatası:', error);
            process.exit(1);
        }

        mongoose.connection.on('error', err => {
            console.error('MongoDB bağlantı hatası:', err);
        });

        mongoose.connection.on('disconnected', () => {
            console.warn('MongoDB bağlantısı kesildi!');
        });

        process.on('SIGINT', async () => {
            await mongoose.connection.close();
            process.exit(0);
        });
    }
}; 