'use strict';

const pkg = require('../../package.json');

const config = {
  env: process.env.NODE_ENV || 'development',
  app: {
    name: pkg.name,
    version: pkg.version,
  },
};

module.exports = config;
