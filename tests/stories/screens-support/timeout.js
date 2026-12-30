'use strict';
// Only the screens profile loads this (cucumber.js), after tests/stories/support/world.js: a step of a
// screen photographed in a browser has longer than any other step, for a small computer starts the
// browser slowly. Every other step keeps the time world.js gives it.
const { setDefaultTimeout } = require('@cucumber/cucumber');
const limits = require('../../limits');
setDefaultTimeout(limits.screenStepMs);
