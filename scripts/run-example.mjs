// Runs one project from examples/ the way the lessons describe: node scripts/run-example.mjs playwright-java
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const examples = JSON.parse(await readFile(new URL('../examples/examples.json', import.meta.url), 'utf8'));
const [name, only] = process.argv.slice(2);
const example = examples[name];
if (!example) {
  console.error(`Choose one of: ${Object.keys(examples).join(', ')}`);
  process.exit(1);
}
const cwd = fileURLToPath(new URL(`../examples/${name}/`, import.meta.url));
for (const command of [...(only === 'tests' ? [] : example.install), example.smoke, example.all]) {
  console.log(`\n> ${command}`);
  const { status } = spawnSync(command, { cwd, shell: true, stdio: 'inherit' });
  if (status) process.exit(status);
}
