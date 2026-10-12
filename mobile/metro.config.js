// Metro config: lets the app import the shared logic in ../core and the data model in ../shared.
// Those folders sit outside mobile/, so Metro must watch them, and their `firebase/...` imports must resolve to
// the single Firebase copy installed in mobile/node_modules (the repo root has no Firebase or React).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [path.join(repoRoot, 'core'), path.join(repoRoot, 'shared')];
config.resolver.nodeModulesPaths = [path.join(projectRoot, 'node_modules')];

module.exports = config;
