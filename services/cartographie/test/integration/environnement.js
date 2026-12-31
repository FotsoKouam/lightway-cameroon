// Avant chaque fichier de test : PrismaService (qui lit DATABASE_URL) pointe sur la base de test
const { urlBaseDeTest } = require('./base-de-test');

process.env.DATABASE_URL = urlBaseDeTest();
