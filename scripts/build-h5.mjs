import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('../dist/h5/', import.meta.url);
await mkdir(output, { recursive: true });
for (const entry of ['index.html', 'h5', 'js', 'audio']) {
  const folder = entry !== 'index.html';
  const relative = folder ? `${entry}/` : entry;
  await cp(new URL(relative, root), new URL(relative, output), {
    recursive: folder,
    filter: source => !source.endsWith('platform\\wechat.js') && !source.endsWith('platform/wechat.js'),
  });
}
console.log(fileURLToPath(output));
