// Sucht gehaltene Töne in den VocalSet-Aufnahmen: im Ordner mit w/*.wav aufrufen, node …/build-samples-chor-segmente.mjs <vokal> schreibt seg_<vokal>.json.
// Danach: python build-samples-chor.py <ordner> <ziel> <vokal> (braucht praat-parselmouth, scipy, soundfile, ffmpeg)
import { execFileSync } from 'node:child_process'; import { readdirSync, writeFileSync } from 'node:fs'; import { yin, frameSize, median } from '../app/js/audio/pitch.js';
const V=process.argv[2]||'a';const SR=22050,H=220;const out=[];
for(const f of readdirSync('w').filter(x=>x.endsWith(`_${V}.wav`)).sort()){const b=execFileSync('ffmpeg',['-v','error','-i','w/'+f,'-ac','1','-ar',String(SR),'-f','f32le','-'],{maxBuffer:1<<28});const x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 const male=f[0]==='m';const lo=male?60:130,hi=male?700:1400;const fs=frameSize(SR,lo);const P=[];for(let i=0;i+fs<x.length;i+=H){let e=0;for(let k=0;k<fs;k+=4)e+=x[i+k]**2;e=Math.sqrt(e/(fs/4));const p=e>0.004?yin(x.subarray(i,i+fs),SR,lo,hi):{c:0,f:0};P.push([p.c>0.85?69+12*Math.log2(p.f/440):null,e]);}
 // Zentrum über 0,2 s mitteln (Vibrato), dann Abschnitte mit gleicher gerundeter Tonhöhe
 const W=10;const C=P.map((_,i)=>{const s=P.slice(Math.max(0,i-W),i+W+1).map(q=>q[0]).filter(q=>q!==null);return s.length>W*1.4?s.reduce((a,c)=>a+c,0)/s.length:null;});
 let i=0;while(i<C.length){if(C[i]===null){i++;continue;}let j=i;let ref=C[i];while(j<C.length&&C[j]!==null&&Math.abs(C[j]-ref)<0.38){j++;const w=C.slice(Math.max(i,j-40),j);ref=median(w);}
  if(j-i>=38){const v=P.slice(i,j).map(q=>q[0]).filter(q=>q!==null);out.push({f,a:+(i*H/SR).toFixed(3),b:+(j*H/SR+fs/SR/2).toFixed(3),m:+median(C.slice(i+4,j-4)).toFixed(2),e:+median(P.slice(i,j).map(q=>q[1])).toFixed(4),sd:+Math.sqrt(v.reduce((s,q)=>s+(q-ref)**2,0)/v.length).toFixed(2)});i=j;}else i++;}
}
writeFileSync(`seg_${V}.json`,JSON.stringify(out));const T={f1:'S',f2:'S',f3:'S',f4:'S',f6:'S',f7:'S',f9:'S',f5:'A',f8:'A',m9:'A',m2:'T',m3:'T',m7:'T',m11:'T',m1:'Ba',m5:'Ba',m6:'Ba',m4:'B',m8:'B',m10:'B'};
for(const s of Object.keys(T)){const m={};for(const o of out)if(o.f.startsWith(s+'_')){const k=Math.round(o.m);m[k]=Math.max(m[k]||0,o.b-o.a);}console.log(T[s],s,Object.entries(m).map(([k,v])=>k+':'+v.toFixed(1)).join(' '));}
