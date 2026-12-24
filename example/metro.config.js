const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const pak = require('../package.json');

const root = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);

config.watchFolders = [root];

// Load the library from source, and its peer dependencies only from the example's
// node_modules, so there is a single copy of React and React Native.
const local = path.join(__dirname, 'index.js');
const peers = Object.keys(pak.peerDependencies);
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === pak.name) {
    return context.resolveRequest(context, path.join(root, pak.source), platform);
  }
  if (peers.some((peer) => name === peer || name.startsWith(`${peer}/`))) {
    return context.resolveRequest({ ...context, originModulePath: local }, name, platform);
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
