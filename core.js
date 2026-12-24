import {dictionary} from './dictionary.js';
export const cleanWord = s => String(s??'').trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
export function lookup(word){
 const w=cleanWord(word).toLowerCase(), candidates=[w];
 if(w.endsWith('ies'))candidates.push(w.slice(0,-3)+'y');
 if(w.endsWith('ing')){const s=w.slice(0,-3);candidates.push(s,s+'e',s.slice(0,-1));}
 if(w.endsWith('ed')){const s=w.slice(0,-2);candidates.push(s,s+'e',s.slice(0,-1));}
 if(w.endsWith('s'))candidates.push(w.slice(0,-1),w.slice(0,-2));
 if(w.endsWith('ly'))candidates.push(w.slice(0,-2));
 for(const k of candidates)if(Object.hasOwn(dictionary,k))return dictionary[k];return [];
}
export function sentenceAt(words,index){
 let a=index,b=index;
 while(a>0&&index-a<30&&!/[.!?][”"']?$/.test(words[a-1].text)&&!words[a-1].uncertain)a--;
 while(b<words.length-1&&b-index<30&&!/[.!?][”"']?$/.test(words[b].text)&&!words[b+1].uncertain)b++;
 return words.slice(a,b+1).map(w=>w.text).join(' ');
}
const lexical=s=>/^[“”"'‘’(\[]?[A-Za-z]+(?:['’\-][A-Za-z]+)*[.!?,;:…”"’')\]]*$/.test(s);
export function parseBlocks(blocks,offset={x:0,y:0}) {
 const result=[];let total=0,accepted=0,confidenceSum=0;
 for(const b of blocks||[])for(const p of b.paragraphs||[]){
  const words=[];
  for(const l of p.lines||[]){
   const tokens=(l.words||[]).filter(w=>w.text?.trim()&&w.bbox);
   total+=tokens.length;
   const good=tokens.filter(w=>{const t=cleanWord(w.text);return lexical(w.text.trim())&&(w.confidence??100)>=55&&(t.length!==1||/^[ai]$/i.test(t))&&(t.length<=2||/[aeiouy]/i.test(t));});
   const single=good.filter(w=>cleanWord(w.text).length===1&&!/^[ai]$/i.test(cleanWord(w.text))).length;
   const quality=good.length/tokens.length;
   // reject symbol-heavy/mostly nonsense lines rather than turn them into clickable words.
   if(!tokens.length||!good.length||quality<.60||single/good.length>.30){if(words.length&&!words.at(-1).uncertain)words.push({text:'…',uncertain:true});continue;}
   for(const w of tokens){
    if(!good.includes(w)){if(words.length&&!words.at(-1).uncertain)words.push({text:'…',uncertain:true});continue;}
    const q=w.bbox;if(q.x1<=q.x0||q.y1<=q.y0)continue;
    accepted++;confidenceSum+=w.confidence??100;
    words.push({text:w.text.trim(),confidence:w.confidence??100,bbox:{x0:q.x0+offset.x,y0:q.y0+offset.y,x1:q.x1+offset.x,y1:q.y1+offset.y}});
   }
  }
  if(words.some(w=>!w.uncertain))result.push(words);
 }
 return {paragraphs:result,total,accepted,meanConfidence:accepted?confidenceSum/accepted:0,score:accepted*(accepted/Math.max(total,1))*(accepted?confidenceSum/accepted/100:0)};
}
export function closestWord(paragraphs,x,y,scale=1){
 let best=null;for(let p=0;p<paragraphs.length;p++)for(let i=0;i<paragraphs[p].length;i++){
  const w=paragraphs[p][i], b=w.bbox;if(!b||w.uncertain)continue;
  const dx=Math.max(b.x0-x,0,x-b.x1),dy=Math.max(b.y0-y,0,y-b.y1),h=b.y1-b.y0;
  if(dx>Math.max(10/scale,h*.40)||dy>Math.max(10/scale,h*.40))continue;
  const d=dx*dx+dy*dy*5+((y-(b.y0+b.y1)/2)/Math.max(h,1))**2;
  if(!best||d<best.d)best={p,i,d};
 } return best;
}
const difficult=/\b(?:circular motion|vortex|monstrous|reluctance|unwilling|hesitant|apprehension|apprehensive|uncomfortable|involuntary|characterized|signifies|indicates|represents|circumstances|phenomenon|subsequently|possess|intense rotation|rotational|movement of air)\b/i;
export function simpleText(s,{max=15}={}){
 if(typeof s!=='string')return false;
 const t=s.trim();return t.length>0&&t.length<=125&&t.split(/\s+/).length<=max&&!difficult.test(t)&&!/[{}<>\[\]]|https?:\/\//.test(t);
}
export function parseAnswer(raw,meanings=[]){
 const s=String(raw||'').trim(),match=s.match(/\{[\s\S]*\}/);if(!match)throw Error('No answer');
 const r=JSON.parse(match[0]);
 let definition;
 if(meanings.length===1)definition=meanings[0].definition;
 else if(meanings.length>1){if(!Number.isInteger(r.sense)||!meanings[r.sense])throw Error('Unknown meaning');definition=meanings[r.sense].definition;}
 else {if(!simpleText(r.definition))throw Error('Hard definition');definition=r.definition.trim();}
 return {definition,inThisSentence:simpleText(r.inThisSentence)?r.inThisSentence.trim():'',sense:meanings.length===1?0:r.sense};
}
export function keyFor(word,context){return JSON.stringify([cleanWord(word).toLowerCase(),context.trim()]);}
// Detect dark borders around a light rectangular page; conservative bounds.
export function detectPage(gray,w,h){
 const bright=gray.filter(v=>v>125).length/gray.length;
 const rows=[],cols=[];
 for(let y=0;y<h;y++){let n=0;for(let x=0;x<w;x++)n+=gray[y*w+x]>125;rows.push(n/w);}
 for(let x=0;x<w;x++){let n=0;for(let y=0;y<h;y++)n+=gray[y*w+x]>125;cols.push(n/h);}
 function run(a,threshold){let best=[0,0],start=0;while(start<a.length){while(start<a.length&&a[start]<threshold)start++;let end=start;while(end<a.length&&a[end]>=threshold)end++;if(end-start>best[1]-best[0])best=[start,end];start=end+1;}return best;}
 const [x0,x1]=run(cols,.42),[y0,y1]=run(rows,.42);
 if(bright<.22||(x1-x0)<w*.49||(y1-y0)<h*.49||(x1-x0)*(y1-y0)>w*h*.94)return {x:0,y:0,width:w,height:h,cropped:false};
 const pad=2,x=Math.max(0,x0-pad),y=Math.max(0,y0-pad);
 return {x,y,width:Math.min(w,x1+pad)-x,height:Math.min(h,y1+pad)-y,cropped:true};
}
