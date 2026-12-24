import {detectPage,parseBlocks} from './core.js';
const CDN='https://cdn.jsdelivr.net/npm/';
const HIGH=CDN+'@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz';
const LOCAL=new URL('./',import.meta.url);
export const OCR_MODEL_CACHE='word-buddy-ocr-model-v4';
const accurateFile=new URL('accurate/eng.traineddata.gz',LOCAL).href;
let libPromise,downloadPromise;
function timeout(p,ms,label){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error(label)),ms);})]).finally(()=>clearTimeout(t));}
export async function prepareAccurate(){
 if(!('caches'in window)||!navigator.serviceWorker?.controller)return false;
 if(downloadPromise)return downloadPromise;
 downloadPromise=(async()=>{try{
  const cache=await caches.open(OCR_MODEL_CACHE);
  if(await cache.match(accurateFile))return true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const r=await fetch(HIGH,{signal:controller.signal,credentials:'omit'});
   if(!r.ok)throw Error('Language file unavailable');
   const bytes=await r.arrayBuffer();
   if(bytes.byteLength<100000||new Uint8Array(bytes)[0]!==31||new Uint8Array(bytes)[1]!==139)throw Error('Invalid language file');
   await cache.put(accurateFile,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}));return true;
  }finally{clearTimeout(timer);}
 }catch{return false;}})();
 try{return await downloadPromise;}finally{downloadPromise=null;}
}
async function hasAccurate(){
 try{if(!navigator.serviceWorker?.controller||!await (await caches.open(OCR_MODEL_CACHE)).match(accurateFile))return false;const r=await timeout(fetch(accurateFile,{cache:'no-store'}),3000,'Reader not ready');const ok=r.ok&&r.headers.get('content-type')==='application/octet-stream';await r.body?.cancel();return ok;}catch{return false;}
}
async function loadOCR(){
 if(window.Tesseract?.createWorker)return window.Tesseract;
 if(!libPromise)libPromise=timeout(new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=CDN+'tesseract.js@6.0.1/dist/tesseract.min.js';script.onload=resolve;script.onerror=()=>reject(Error('OCR library could not load'));document.head.append(script);
 }),20000,'OCR library took too long').then(()=>{if(!window.Tesseract?.createWorker)throw Error('OCR library did not initialize');return window.Tesseract;}).catch(e=>{libPromise=null;throw e;});
 return libPromise;
}
async function makeWorker(accurate,diagnostic){
 const lib=await loadOCR();
 let rejectWorker;
 const failure=new Promise((_,reject)=>{rejectWorker=reject;});
 const init=lib.createWorker('eng',1,{
  workerPath:CDN+'tesseract.js@6.0.1/dist/worker.min.js',corePath:CDN+'tesseract.js-core@6.0.0',
  langPath:new URL(accurate?'accurate/':'./',LOCAL).href.replace(/\/$/,''),gzip:true,
  cachePath:accurate?'word-buddy-english-accurate-v4':'word-buddy-english-v3',
  logger:m=>diagnostic(m.status||''),errorHandler:e=>rejectWorker(Error(String(e)))
 });
 try{return await timeout(Promise.race([init,failure]),30000,'Text reader setup took too long');}
 catch(e){init.then(w=>w.terminate()).catch(()=>{});throw e;}
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export async function resizePhoto(file){
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,2400/Math.max(img.width,img.height));
  const c=canvas(Math.round(img.width*scale),Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.94);
 }finally{URL.revokeObjectURL(url);}
}
function luminance(r,g,b){return Math.round(.299*r+.587*g+.114*b);}
function cropAndEnhance(img,enhance=true,detect=true){
 const w=img.naturalWidth,h=img.naturalHeight,small=canvas(120,Math.max(1,Math.round(h/w*120)));
 const sc=small.getContext('2d',{willReadFrequently:true});sc.drawImage(img,0,0,small.width,small.height);
 const a=sc.getImageData(0,0,small.width,small.height).data,gray=new Uint8Array(a.length/4);
 for(let i=0;i<gray.length;i++)gray[i]=luminance(a[i*4],a[i*4+1],a[i*4+2]);
 const r=detect?detectPage(gray,small.width,small.height):{x:0,y:0,width:small.width,height:small.height};
 const x=Math.round(r.x*w/small.width),y=Math.round(r.y*h/small.height),cw=Math.min(w-x,Math.round(r.width*w/small.width)),ch=Math.min(h-y,Math.round(r.height*h/small.height));
 const c=canvas(cw,ch),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,x,y,cw,ch,0,0,cw,ch);
 if(enhance){const p=ctx.getImageData(0,0,cw,ch),d=p.data,hist=new Uint32Array(256);
  for(let i=0;i<d.length;i+=4){const v=luminance(d[i],d[i+1],d[i+2]);d[i]=d[i+1]=d[i+2]=v;hist[v]++;}
  function pct(k){let n=0;for(let i=0;i<256;i++){n+=hist[i];if(n>=cw*ch*k)return i;}return 255;}
  const lo=pct(.025),hi=pct(.92),span=Math.max(45,hi-lo);
  for(let i=0;i<d.length;i+=4){const v=Math.max(0,Math.min(255,Math.round((d[i]-lo)*255/span)));d[i]=d[i+1]=d[i+2]=v;}
  ctx.putImageData(p,0,0);
 }
 return {c,offset:{x,y}};
}
export async function recognizePhoto(img,{diagnostic=()=>{},alive=()=>true}={}){
 let worker,accurate=await hasAccurate();
 try{
  try{worker=await makeWorker(accurate,diagnostic);}catch(e){if(!accurate)throw e;diagnostic('Accurate model unavailable; using bundled model');accurate=false;worker=await makeWorker(false,diagnostic);}
  if(!alive())return null;
  const run=async(input,psm)=>{
   await worker.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'0'});
   const result=await timeout(worker.recognize(input.c,{}, {blocks:true,text:true}),45000,'Text recognition took too long');
   return parseBlocks(result.data.blocks,input.offset);
  };
  let best=await run(cropAndEnhance(img,true,true),6);
  if(alive()&&(best.accepted<12||best.accepted/Math.max(best.total,1)<.80||best.meanConfidence<82)){
   diagnostic('Trying a second reading pass');
   const next=await run(cropAndEnhance(img,false,false),3);
   if(next.score>best.score)best=next;
  }
  return {...best,accurate};
 }finally{if(worker)await worker.terminate().catch(()=>{});}
}
