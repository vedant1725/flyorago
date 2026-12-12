const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Limit Metro transformer workers to avoid Node/V8 Zone out-of-memory crashes on high-core Windows machines
config.maxWorkers = 1;

module.exports = config;
