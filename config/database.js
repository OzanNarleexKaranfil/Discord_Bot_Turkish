const mongoose = require('mongoose');

module.exports = {
    connect: async () => {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('📦 MongoDB veritabanına başarıyla bağlanıldı!');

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
    },
    disconnect: () => mongoose.disconnect()
};
