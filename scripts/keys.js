#!/usr/bin/env node
// Prints a fresh pair of encryption keys for crypto_base_key / hmac_base_key
// (or the CRYPTO_BASE_KEY / HMAC_BASE_KEY variables).
const { randomBytes } = require('crypto');
console.log(`CRYPTO_BASE_KEY="${randomBytes(32).toString('hex')}"`);
console.log(`HMAC_BASE_KEY="${randomBytes(32).toString('hex')}"`);
