const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const nodeModules = path.join(projectRoot, 'node_modules');
const packageLock = path.join(projectRoot, 'package-lock.json');

if (!fs.existsSync(nodeModules)) {
  console.error('\nBizPermit dependencies are not installed yet.');
  console.error('Run: npm install');
  console.error('If npm fails on Windows, delete node_modules and package-lock.json, then run:');
  console.error('npm install --registry=https://registry.npmjs.org/\n');
  process.exit(1);
}

if (fs.existsSync(packageLock)) {
  const raw = fs.readFileSync(packageLock, 'utf8');
  if (raw.includes('packages.applied-caas-gateway1.internal.api.openai.org')) {
    console.error('\nThis package-lock.json still points to an internal registry mirror.');
    console.error('Delete package-lock.json and run: npm install --registry=https://registry.npmjs.org/\n');
    process.exit(1);
  }
}
