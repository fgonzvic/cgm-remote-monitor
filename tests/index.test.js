'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const config = require('../src/config');

describe('config', () => {
  it('has app name and version', () => {
    assert.ok(config.app.name, 'app name should be defined');
    assert.ok(config.app.version, 'app version should be defined');
  });

  it('defaults env to development', () => {
    assert.equal(config.env, process.env.NODE_ENV || 'development');
  });
});
