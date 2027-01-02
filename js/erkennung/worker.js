// Notenerkennung im Browser: homr (Python) in Pyodide, Modelle über onnxruntime-web.
import * as ort from '../../omr/ort/ort.wasm.min.mjs';
import { zGet, zPut, hash } from './zwischen.js'; import { READERS } from '../version.js';
const zOld = async (k) => { for (const v of READERS) { const x = await zGet(`${v}:${k}`); if (x !== undefined) return x; } return undefined; }; const zNew = (k, x) => zPut(`${READERS[0]}:${k}`, x);
import { loadPyodide } from '../../omr/pyodide/pyodide.mjs';

const base = new URL('../../omr/', import.meta.url).href; // große, selten geänderte Dateien
ort.env.wasm.wasmPaths = base + 'ort/';
ort.env.wasm.numThreads = self.crossOriginIsolated && !new URLSearchParams(self.location.search).has('einer') ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1;
const status = (stage, detail) => postMessage({ type: 'status', stage, detail });

const sessions = new Map();
let index = null;
self.ortBridge = {
  async load(name) {
    if (!sessions.has(name)) {
      status('model', name.split('_')[0]);
      index ||= await (await fetch(base + 'models/index.json')).json();
      const { size, parts } = index[name]; const bytes = new Uint8Array(size); let at = 0;
      for (const part of parts) {
        const r = await fetch(base + 'models/' + part);
        if (!r.ok) throw new Error('Erkennungsmodell nicht verfügbar. Bitte einmal mit Internet öffnen.');
        const b = new Uint8Array(await r.arrayBuffer()); bytes.set(b, at); at += b.length;
      }
      sessions.set(name, await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
    }
    return name;
  },
  outputNames: (id) => sessions.get(id).outputNames,
  tensor(dtype, data, shape) {
    if (dtype === 'bool') return new ort.Tensor('bool', new Uint8Array(data), shape);
    return new ort.Tensor(dtype, data, shape);
  },
  dims: (t) => t.dims,
  data: (t) => (t.type === 'bool' ? Uint8Array.from(t.data) : t.data),
  async run(id, names, tensors, outputs) {
    const feeds = {};
    names.forEach((n, i) => { feeds[n] = tensors[i]; });
    const seg = id.startsWith('segnet'); let key = null;
    if (seg) {
      // Die Suche nach den Notenzeilen dauert etwa ein Drittel der Zeit: jede Teilrechnung merken
      status('segment'); key = `s:${await hash(tensors[0].data)}`; const old = await zOld(key);
      if (old) return old.map((t) => new ort.Tensor(t.type, t.data, t.dims));
    }
    const r = await sessions.get(id).run(feeds, [...outputs]); const out = outputs.map((o) => r[o]);
    if (seg) await zNew(key, out.map((t) => ({ type: t.type, data: t.data, dims: [...t.dims] }))); return out;
  },
  progress: (what, neu) => status(what, neu ? 'neu' : 'gemerkt'),
  hash: (a) => hash(a), saved: async (k) => (await zOld(`z:${k}`)) ?? '', save: (k, v) => zNew(`z:${k}`, v),
};

let ready = null;
async function init() {
  status('runtime');
  const py = await loadPyodide({ indexURL: base + 'pyodide/' });
  await py.loadPackage(['numpy', 'opencv-python', 'pillow', 'typing-extensions'], { messageCallback: () => {} });
  const own = (f) => fetch(new URL(f, import.meta.url)).then((r) => r.text());
  const [zip, shim, systems] = await Promise.all([
    fetch(base + 'homr-src.zip').then((r) => r.arrayBuffer()),
    own('ort_shim.py'), own('systems.py'),
  ]);
  py.unpackArchive(zip, 'zip', { extractDir: '/lib/homrsrc' });
  py.FS.writeFile('/lib/homrsrc/ort_shim.py', shim);
  py.FS.writeFile('/lib/homrsrc/systems.py', systems);
  await py.runPythonAsync("import sys; sys.path.insert(0,'/lib/homrsrc'); import ort_shim; ort_shim.install()");
  return py;
}

onmessage = async ({ data }) => {
  try {
    if (!('Suspending' in WebAssembly)) {
      postMessage({ type: 'error', code: 'nojspi', message: 'Dieser Browser ist für die Notenerkennung zu alt. Bitte Chrome aktualisieren.' });
      return;
    }
    ready ||= init();
    const py = await ready;
    status('page');
    py.setStderr({ batched: () => {} });
    py.setStdout({ batched: () => {} });
    py.FS.writeFile('/tmp/page.png', new Uint8Array(data.image));
    const out = await py.runPythonAsync("ort_shim.recognise('/tmp/page.png', " + (Number(data.voices) || 0) + ')');
    postMessage({ type: 'result', id: data.id, ...JSON.parse(out) });
  } catch (e) {
    const msg = String(e && e.message || e);
    postMessage({ type: 'error', id: data.id, code: /NoStaffDetected/.test(msg) ? 'nostaff' : 'fail', message: msg.slice(-1500) });
  }
};
