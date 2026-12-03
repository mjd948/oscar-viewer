'use strict';

const path = require('path');
const { spawnSync } = require('child_process');

function hasBrowserArg(args) {
  return args.some(
    (arg) => arg === '--browser' || arg === '-b' || arg.startsWith('--browser='),
  );
}

function buildCypressArgs(rawArgs, env = process.env) {
  const args = ['run', ...rawArgs];
  if (!hasBrowserArg(rawArgs)) {
    const browser = (env.CYPRESS_BROWSER || 'chrome').trim() || 'chrome';
    args.push('--browser', browser);
  }
  return args;
}

function resolveCypressBin() {
  const pkgPath = require.resolve('cypress/package.json');
  const pkg = require(pkgPath);
  const binRel = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin && pkg.bin.cypress;
  if (!binRel) {
    throw new Error('Could not locate Cypress CLI binary in cypress/package.json');
  }
  return path.join(path.dirname(pkgPath), binRel);
}

if (require.main === module) {
  const cypressBin = resolveCypressBin();
  const cypressArgs = buildCypressArgs(process.argv.slice(2), process.env);
  const result = spawnSync(process.execPath, [cypressBin, ...cypressArgs], {
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (typeof result.status === 'number') {
    process.exit(result.status);
  }
  process.exit(1);
}

module.exports = { buildCypressArgs, hasBrowserArg, resolveCypressBin };
