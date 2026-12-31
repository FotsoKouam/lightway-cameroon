// Exécuté une fois avant les tests d'intégration : applique toutes les migrations à la base
// de test (comme au déploiement), pour tester le SQL sur le schéma réel.
const { execSync } = require('child_process');
const path = require('path');
const { urlBaseDeTest } = require('./base-de-test');

module.exports = async () => {
  const url = urlBaseDeTest();
  execSync('npx prisma migrate deploy', {
    cwd: path.join(__dirname, '..', '..'),
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: 'inherit',
  });
};
