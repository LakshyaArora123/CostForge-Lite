// Use a loopback address for this local demo.
const cds = require('@sap/cds');
module.exports = options => cds.server({
  ...options, port: { host: '127.0.0.1', port: Number(process.env.PORT || 4004) }
});
