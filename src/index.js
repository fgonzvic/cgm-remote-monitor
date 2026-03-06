'use strict';

const config = require('./config');

async function main() {
  console.log(`Starting ${config.app.name} v${config.app.version}`);
  console.log(`Environment: ${config.env}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
