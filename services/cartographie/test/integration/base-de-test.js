// URL de la base des tests d'intégration (TEST_DATABASE_URL), lue dans l'environnement ou,
// à défaut, dans le .env du service. Refuse toute base dont le nom ne finit pas par « _test » :
// les tests vident les tables, ils ne doivent jamais toucher la base de développement ni Neon.
const fs = require('fs');
const path = require('path');

function lireDepuisEnv(nom) {
  const fichier = path.join(__dirname, '..', '..', '.env');
  if (!fs.existsSync(fichier)) return undefined;
  const ligne = fs
    .readFileSync(fichier, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${nom}=`));
  return ligne ? ligne.slice(nom.length + 1).trim().replace(/^"|"$/g, '') : undefined;
}

function urlBaseDeTest() {
  const url = process.env.TEST_DATABASE_URL || lireDepuisEnv('TEST_DATABASE_URL');
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL manque : URL d’une base PostGIS dédiée aux tests (voir README, « Tests d’intégration »).',
    );
  }
  const nomBase = new URL(url).pathname.replace(/^\//, '');
  if (!nomBase.endsWith('_test')) {
    throw new Error(`Base « ${nomBase} » refusée : le nom d’une base de test doit finir par « _test ».`);
  }
  return url;
}

// Redis des tests d'intégration (TEST_REDIS_URL, par défaut la base n° 15 du Redis local).
// Refuse la base n° 0, celle du service : les tests la videraient.
function urlRedisDeTest() {
  const url = process.env.TEST_REDIS_URL || lireDepuisEnv('TEST_REDIS_URL') || 'redis://localhost:6379/15';
  const numero = Number(new URL(url).pathname.replace(/^\//, '') || 0);
  if (numero === 0) {
    throw new Error('TEST_REDIS_URL refusée : utiliser une base Redis dédiée aux tests (ex. redis://localhost:6379/15).');
  }
  return url;
}

module.exports = { urlBaseDeTest, urlRedisDeTest };
