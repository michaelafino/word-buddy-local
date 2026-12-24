import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup,sentenceAt,parseBlocks,parseAnswer,keyFor,closestWord,detectPage,simpleText} from './core.js';
test('curated dictionary, inflections and ambiguous meanings',()=>{
 assert.equal(lookup('bark').length,2);assert.match(lookup('swirled')[0].definition,/around and around/);
 assert.ok(lookup('whispered').length);assert.equal(lookup('zzzz').length,0);
});
test('sentence boundaries and uncertain words',()=>{
 const words='A dog barked. The rough bark scratched his hand. Next line.'.split(' ').map(text=>({text}));
 assert.equal(sentenceAt(words,5),'The rough bark scratched his hand.');
 const broken=[{text:'Bad'},{text:'…',uncertain:true},{text:'Nice'},{text:'day.'}];
 assert.equal(sentenceAt(broken,2),'Nice day.');
});
const word=(text,x=10,y=20,confidence=94)=>({text,confidence,bbox:{x0:x,y0:y,x1:x+40,y1:y+12}});
const block=(...lines)=>[{paragraphs:[{lines:lines.map(words=>({words}))}]}];
test('OCR filters symbol-heavy and uncertain lines, maps crop offsets',()=>{
 const result=parseBlocks(block([word('=;',0),word('XN'),word('>'),word('|')],[word('The'),word('rough',50),word('bark',90),word('***',130,20,30)]),{x:50,y:100});
 assert.equal(result.accepted,3);assert.equal(result.paragraphs[0][0].bbox.x0,60);assert.equal(result.paragraphs[0][3].uncertain,true);
});
test('near taps prefer the correct row and reject distant blank areas',()=>{
 const p=[[word('first',10,20),word('second',70,20),word('next',10,48)]];
 assert.equal(closestWord(p,54,29,.5).i,0);
 assert.equal(closestWord(p,20,51,.5).i,2);
 assert.equal(closestWord(p,400,500,.5),null);
});
test('page detection trims dark borders but preserves a full white page',()=>{
 const w=100,h=100,gray=new Uint8Array(w*h).fill(25);
 for(let y=10;y<90;y++)for(let x=15;x<85;x++)gray[y*w+x]=220;
 const d=detectPage(gray,w,h);assert.ok(d.cropped);assert.ok(d.x<=15&&d.x>=10);assert.ok(d.width<80);
 assert.equal(detectPage(new Uint8Array(w*h).fill(225),w,h).cropped,false);
});
test('model cannot rewrite curated definition; hard explanations rejected',()=>{
 const r=parseAnswer('{"sense":0,"definition":"Circular motion","inThisSentence":"A vortex of cold air."}',lookup('swirled'));
 assert.equal(r.definition,'Moved around and around.');assert.equal(r.inThisSentence,'');
 assert.throws(()=>parseAnswer('{"definition":"Circular motion","inThisSentence":"It spun."}'));
 assert.equal(simpleText('The leaves went around and around.'),true);
 assert.throws(()=>parseAnswer('{"sense":4}',lookup('bark')));
 assert.equal(parseAnswer('{"sense":1,"definition":"wrong","inThisSentence":"The dog made a sound."}',lookup('bark')).definition,lookup('bark')[1].definition);
});
test('context-specific cache',()=>{assert.notEqual(keyFor('bark','dog'),keyFor('bark','tree'));assert.equal(keyFor('Bark!','dog'),keyFor('bark','dog'));});
