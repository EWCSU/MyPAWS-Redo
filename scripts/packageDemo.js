// Positive allowlist: no private-data, environment files, backups, old admin
// app, imported student scripts, or personal documentation reaches runtime.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const destination = path.join(root, 'dist/demo-release');
const files = ['server.js', 'package.json', 'package-lock.json',
  'demo/config.js', 'demo/fixture.js', 'demo/students.js', 'demo/academic-fixtures.js', 'demo/verification.js', 'demo/presentation.js', 'demo/runtime.js', 'demo/session.js', 'demo/setup.js',
  'scripts/startDemoDeployment.js', 'scripts/setupDemo.js', 'scripts/resetDemo.js', 'scripts/inspectDemoUpgrade.js',
  'scripts/updateDemoAcademics.js', 'scripts/updateHostedAcademics.js'];
for (const directory of ['academic', 'services', 'middleware', 'routes', 'utils', 'prisma', 'public']) {
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Release input must not contain symbolic links.');
      const relative = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) walk(relative);
      else if (!/\.(zip|bak|log|jpg)$/i.test(entry.name) && !entry.name.startsWith('.env')) files.push(relative);
    }
  }
  walk(directory);
}
// Overwrite allowlisted generated files only; refuse stale unexpected output.
if (fs.existsSync(destination)) {
  function inspect(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const target = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in release directory.');
      if (entry.isDirectory()) inspect(target);
      else if (!files.includes(path.relative(destination, target).replaceAll('\\', '/')) && entry.name !== 'manifest.json' &&
        !/^node_modules\/\.cache\/prisma\/[a-zA-Z0-9._/-]+\/(?:libquery-engine|query-engine|schema-engine)(?:\.gz)?(?:\.sha256)?$/.test(path.relative(destination, target).replaceAll('\\', '/'))) {
        throw new Error('Unexpected stale release artifact; refusing to package.');
      }
    }
  }
  inspect(destination);
}
for (const file of files) {
  const target = path.join(destination, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, file), target);
}
fs.writeFileSync(path.join(destination, 'manifest.json'), JSON.stringify({ files: files.sort() }, null, 2));
console.log(`Prepared ${files.length} allowlisted runtime files in dist/demo-release; no secrets or student exports included.`);
