import { alignRecording } from './align.js';
onmessage = ({ data }) => { try { postMessage({ type: 'done', r: alignRecording(data.x, data.tls, data.bpm, (p) => postMessage({ type: 'progress', p })) }); } catch (e) { postMessage({ type: 'error', message: e.message }); } };
