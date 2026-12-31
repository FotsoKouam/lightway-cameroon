// Couverture de code combinée : tests unitaires (config « jest » de package.json), e2e et
// intégration (base PostGIS réelle, TEST_DATABASE_URL). Chaque suite teste une couche :
// la logique (unitaires), les contrôleurs, DTO et modules (e2e), le SQL brut (intégration).
//   npm run test:couverture
// Rapport HTML : coverage/lcov-report/index.html
module.exports = {
  rootDir: '.',
  projects: ['<rootDir>', '<rootDir>/test/jest-e2e.json', '<rootDir>/test/jest-integration.json'],
  // Les fichiers mesurés sont déclarés dans chaque suite (collectCoverageFrom)
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'lcov'],
  // Seuils minimaux, juste sous la couverture mesurée à l'étape 17 (instructions 97,9 %,
  // branches 89,3 %, fonctions 97,3 %, lignes 98,3 %) : la CI échoue si elle baisse.
  coverageThreshold: {
    global: { statements: 95, branches: 85, functions: 95, lines: 95 },
  },
};
