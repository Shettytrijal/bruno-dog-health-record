const {analyseBreathing,breathBlockRms}=require('./breath.js');
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=rnd();return (u-3)/0.7071;};
function hp(x,fc,sr){const a=Math.exp(-2*Math.PI*fc/sr);let py=0,px=0;const y=new Float32Array(x.length);for(let i=0;i<x.length;i++){y[i]=a*(py+x[i]-px);py=y[i];px=x[i];}return y;}
function synth(o){const sr=o.sr||16000,dur=o.dur||45,n=sr*dur,x=new Float32Array(n);
  // background
  for(let i=0;i<n;i++)x[i]=gauss()*o.bg;
  if(o.fan){for(let i=0;i<n;i++)x[i]+=Math.sin(2*Math.PI*120*i/sr)*o.fan+gauss()*o.fan*0.5;}
  if(o.rate){let t=rnd()*60/o.rate;while(t<dur){const per=60/o.rate*(1+(rnd()-0.5)*2*(o.jit||0.08)),len=per*(o.duty||0.45);
      for(let i=Math.floor(t*sr);i<Math.min(n,Math.floor((t+len)*sr));i++){const ph=(i/sr-t)/len;x[i]+=gauss()*o.amp*Math.sin(Math.PI*ph);}
      t+=per;}}
  if(o.panting){let t=0;const per=60/o.panting;while(t<dur){const len=per*0.5;for(let i=Math.floor(t*sr);i<Math.min(n,Math.floor((t+len)*sr));i++){const ph=(i/sr-t)/len;x[i]+=gauss()*o.amp*Math.sin(Math.PI*ph);}t+=per*(1+(rnd()-0.5)*0.1);}}
  if(o.thumps){for(let k=0;k<o.thumps;k++){const t=rnd()*dur,l=0.15;for(let i=Math.floor(t*sr);i<Math.min(n,Math.floor((t+l)*sr));i++)x[i]+=gauss()*o.amp*6;}}
  if(o.speech){let t=0;while(t<dur){const len=0.2+rnd()*0.8;for(let i=Math.floor(t*sr);i<Math.min(n,Math.floor((t+len)*sr));i++)x[i]+=gauss()*o.amp*2*rnd();t+=len+rnd()*1.5;}}
  return {x:hp(x,120,sr),sr};}
function run(o,label,expect){seed=o.seed||seed;const {x,sr}=synth(o),block=Math.round(sr/40*(o.blk||1)),env=breathBlockRms(x,block),r=analyseBreathing(env,block/sr);
  const good=expect==='ok'?(r.ok&&Math.abs(r.bpm-o.rate)<=Math.max(2,o.rate*(o.jit>0.15?0.15:0.08))):(!r.ok&&(expect==='any-fail'||r.reason===expect));
  console.log((good?'PASS':'FAIL'),label.padEnd(44),JSON.stringify({ok:r.ok,bpm:r.bpm,reason:r.reason,conf:r.conf&&+r.conf.toFixed(2),pk:r.pkBpm}));return good?1:0;}
let p=0,t=0;const T=(o,l,e)=>{t++;p+=run(o,l,e);};
for(const rate of [10,14,18,22,26,30,36,44,52]){for(const snr of [[0.01,0.02,'clean'],[0.02,0.02,'noisy'],[0.03,0.02,'very noisy']]){T({rate,bg:snr[0],amp:snr[1],seed:rate*7+1},`rate ${rate} ${snr[2]}`,'ok');}}
T({rate:24,bg:0.01,amp:0.02,sr:44100,blk:1.0,seed:5,dur:45},'44.1k sample rate','ok');
T({rate:24,bg:0.01,amp:0.02,thumps:3,seed:9},'3 thumps while sleeping','ok');
T({rate:20,bg:0.01,amp:0.02,fan:0.01,seed:3},'fan hum + breath','ok');
T({rate:30,bg:0.02,amp:0.02,jit:0.25,seed:11},'irregular breathing (jitter 25%)','ok');
T({bg:0.02,seed:2},'silence/noise only','any-fail');
T({bg:0.01,fan:0.05,seed:4},'steady fan only','any-fail');
T({bg:0.0000001,seed:4},'almost no sound','quiet');
T({panting:150,bg:0.01,amp:0.04,seed:6},'panting 150/min','panting');
T({panting:240,bg:0.01,amp:0.04,seed:6},'panting 240/min','panting');
T({bg:0.01,amp:0.02,speech:1,seed:8},'people talking nearby','any-fail');
T({bg:0.01,amp:0.02,thumps:12,seed:10},'only thumps and noise','any-fail');
const sh=synth({rate:20,bg:0.01,amp:0.02,dur:12,seed:3});const r2=analyseBreathing(breathBlockRms(sh.x,400),400/sh.sr);t++;if(!r2.ok&&r2.reason==='short'){p++;console.log('PASS 12 s recording is refused');}else console.log('FAIL short',r2);
console.log(`\n${p}/${t} passed`);
