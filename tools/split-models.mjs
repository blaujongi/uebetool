// Zerlegt die Erkennungsmodelle in Teile unter 20 MB, damit jeder Webspeicher sie annimmt.
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'; import { createHash } from 'node:crypto';
const D = 'app/omr/models/'; const MAX = 19e6; const idx = {};
for (const f of readdirSync(D).filter((x) => x.endsWith('.onnx'))) { const b = readFileSync(D + f); const parts = []; for (let i = 0, k = 0; i < b.length; i += MAX, k++) { const n = `${f.split('_')[0]}-${createHash('sha256').update(b).digest('hex').slice(0, 8)}.${k}.bin`; writeFileSync(D + n, b.subarray(i, i + MAX)); parts.push(n); } idx[f] = { size: b.length, parts }; rmSync(D + f); }
writeFileSync(D + 'index.json', JSON.stringify(idx, null, 1)); console.log(idx);
