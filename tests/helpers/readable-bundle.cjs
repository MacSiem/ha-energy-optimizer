'use strict';
// 4.1.2: ha-energy-optimizer.js is minified. Text checks of the shipped code read
// the readable bundle it is minified from (scripts/build-bundle.cjs builds both in
// memory and fails if the committed file is not the minified one); runtime tests
// keep evaluating the shipped file itself.
let cached = null;
module.exports = () => (cached ??= require('../../scripts/build-bundle.cjs').readable);
