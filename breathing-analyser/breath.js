/* ---- v10: breathing-rate analyser (pure functions, no storage, no audio kept) ---- */
/* Input: env = per-block RMS of the (high-passed) microphone signal, dtSec = seconds per block.
   Output: {ok:boolean, bpm, conf, reason, why}  reason in ok|short|quiet|steady|panting|unclear */
function breathResample(env,dt,hz){const n=Math.floor((env.length-1)*dt*hz)+1,out=new Float64Array(Math.max(n,0));
  for(let i=0;i<n;i++){const t=i/hz/dt,k=Math.floor(t),f=t-k;out[i]=(env[k]||0)*(1-f)+(env[Math.min(k+1,env.length-1)]||0)*f;}return out;}
function breathMA(x,w){const n=x.length,out=new Float64Array(n),cs=new Float64Array(n+1);for(let i=0;i<n;i++)cs[i+1]=cs[i]+x[i];
  const h=Math.floor(w/2);for(let i=0;i<n;i++){const a=Math.max(0,i-h),b=Math.min(n,i+h+1);out[i]=(cs[b]-cs[a])/(b-a);}return out;}
function breathStd(x){let m=0;for(const v of x)m+=v;m/=x.length;let s=0;for(const v of x)s+=(v-m)*(v-m);return Math.sqrt(s/x.length);}
function breathAcf(x,lo,hi){const n=x.length,out=new Float64Array(hi+2);let e=0;for(let i=0;i<n;i++)e+=x[i]*x[i];if(e<=0)return out;
  for(let k=lo-1;k<=hi+1&&k<n-4;k++){let a=0;for(let i=0;i+k<n;i++)a+=x[i]*x[i+k];out[k]=(a/e)*(n/(n-k));}return out;}
function analyseBreathing(env,dtSec,opts){
  opts=opts||{};const HZ=40,minSec=opts.minSec||30;
  if(!env||env.length*dtSec<minSec)return{ok:false,reason:"short",why:"The recording was too short."};
  const raw=breathResample(env,dtSec,HZ),N=raw.length;
  let mean=0;for(const v of raw)mean+=v;mean/=N;
  if(!(mean>1e-5))return{ok:false,reason:"quiet",why:"Bruno couldn't hear anything. Move the phone closer to the nose and mouth."};
  const base=breathMA(raw,HZ*8);const x=new Float64Array(N);for(let i=0;i<N;i++)x[i]=raw[i]-base[i];
  // limit single loud bumps (a thump or a bark must not decide the result)
  const sorted=Array.from(x).sort((a,b)=>a-b),p=q=>sorted[Math.min(N-1,Math.max(0,Math.floor(q*N)))];
  const lim=Math.max(Math.abs(p(0.02)),Math.abs(p(0.98)));if(lim>0)for(let i=0;i<N;i++){if(x[i]>lim)x[i]=lim;else if(x[i]<-lim)x[i]=-lim;}
  const depth=breathStd(x)/mean;
  const xs=breathMA(x,Math.round(HZ*0.3));const sd=breathStd(xs);
  if(!(sd>0)||depth<0.06)return{ok:false,reason:"steady",why:"The sound was steady, with no breathing rhythm in it. Move closer and make the room quieter (fans and TV hide breathing).",depth};
  const z=new Float64Array(N);for(let i=0;i<N;i++)z[i]=xs[i]/sd;
  const L1=Math.round(HZ*1),L2=Math.min(Math.round(HZ*10),Math.floor(N/3)),ac=breathAcf(z,L1,L2);
  let best=-1,bestV=-1;for(let k=L1+1;k<L2;k++){if(ac[k]>ac[k-1]&&ac[k]>=ac[k+1]&&ac[k]>bestV){bestV=ac[k];best=k;}}
  // octave fix: prefer the shortest period that is nearly as strong as the strongest
  let lag=best;if(best>0){for(let k=L1+1;k<best;k++){if(ac[k]>ac[k-1]&&ac[k]>=ac[k+1]&&ac[k]>=0.8*bestV&&ac[k]>0.25){lag=k;break;}}}
  // panting check: panting puts most of the rhythm in the fast band (about 1.5 to 6 Hz); resting breathing does not
  const lp=breathMA(raw,3),mid=breathMA(raw,12),fast=new Float64Array(N),med=new Float64Array(N);
  for(let i=0;i<N;i++){fast[i]=lp[i]-mid[i];med[i]=mid[i]-base[i];}
  const fr=breathStd(fast)/(breathStd(med)||1e-9);
  const slowConf=lag>0?ac[lag]:0;
  if(fr>0.8)return{ok:false,reason:"panting",why:"That sounded like panting, which is much faster than a resting breath. Try again when the dog is calm or asleep.",ratio:fr};
  if(lag<=0||slowConf<0.55)return{ok:false,reason:"unclear",why:"Bruno couldn't pick out a clear rhythm. Move the phone closer to the nose, keep the room quiet, and try again.",conf:slowConf,depth};
  const a=ac[lag-1],b=ac[lag],c=ac[lag+1],den=a-2*b+c,off=den!==0?0.5*(a-c)/den:0,pl=lag+Math.max(-1,Math.min(1,off));
  const bpm=60*HZ/pl;
  // cross-check by counting peaks
  const minD=Math.max(3,Math.round(pl*0.6)),pk=[];for(let i=2;i<N-2;i++){if(z[i]>0.5&&z[i]>=z[i-1]&&z[i]>=z[i+1]){if(pk.length&&i-pk[pk.length-1]<minD){if(z[i]>z[pk[pk.length-1]])pk[pk.length-1]=i;}else pk.push(i);}}
  let pkBpm=null;if(pk.length>=4)pkBpm=60*HZ*(pk.length-1)/(pk[pk.length-1]-pk[0]);
  if(pkBpm&&Math.abs(pkBpm-bpm)/bpm>0.25)return{ok:false,reason:"unclear",why:"The two ways Bruno counts didn't agree, so it won't guess. Try again with the phone closer and the room quieter.",conf:slowConf,bpm:Math.round(bpm),pkBpm:Math.round(pkBpm)};
  return{ok:true,bpm:Math.round(bpm),conf:slowConf,pkBpm:pkBpm?Math.round(pkBpm):null,depth,reason:"ok"};
}
function breathBlockRms(samples,block){const n=Math.floor(samples.length/block),out=new Float32Array(n);
  for(let i=0;i<n;i++){let a=0;for(let j=0;j<block;j++){const v=samples[i*block+j];a+=v*v;}out[i]=Math.sqrt(a/block);}return out;}

if(typeof module!=="undefined")module.exports={analyseBreathing,breathBlockRms};
