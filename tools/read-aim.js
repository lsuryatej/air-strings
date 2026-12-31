// Compares the two ways of reading a throw in saved aim tests.   node tools/read-aim.js [file]
import { readFileSync, readdirSync } from 'node:fs';
import { compare, verdict } from '../src/aim-plan.js';

const folder = new URL('../recordings/', import.meta.url);
const files = process.argv[2] ? [process.argv[2]] : readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((f) => new URL(f, folder));
for (const file of files) {
  const test = JSON.parse(readFileSync(file));
  if (test.kind !== 'aim') continue;
  console.log(`\n${String(file).split('/').at(-1)}: ${test.throws.length} throws, ${test.weak.length} too weak to fly`);
  console.table(compare(test));
  console.log(verdict(test), test.feels.map((f) => `${f.reader}: ${f.feel}`).join(', '));
}
