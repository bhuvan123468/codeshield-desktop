import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSecurityWorkspace} from '../src/security-workspace.js';

// Minimal DOM/Monaco/bridge fixtures exercise real renderer event handlers.
test('remaining findings require explicit review; clean proposals apply, save and rescan',async()=>{
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.className='';this.value='';this.hidden=false;this._text='';this.classList={add:(v)=>this.className+=' '+v,remove:(v)=>this.className=this.className.split(' ').filter(c=>c!==v).join(' '),toggle:(v,b)=>b?this.classList.add(v):this.classList.remove(v)};}
 set textContent(t){this._text=String(t);this.children=[];} get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
 set innerHTML(markup){
  this.replaceChildren();const parents=[this], voids=new Set(['input','br','i-impossible']);
  for(const chunk of markup.match(/<[^>]*>|[^<]+/g)||[]){
   let parent=parents.at(-1);if(chunk.startsWith('</')){parents.pop();continue;}
   if(!chunk.startsWith('<')){parent._text+=chunk;continue;}
   const [,tag]=/^<([\w-]+)/.exec(chunk);const e=new Element(tag);
   for(const a of chunk.matchAll(/([\w-]+)(?:="([^"]*)")?/g)){if(a[1]===tag&&a.index===1)continue;e.setAttribute(a[1],a[2]??'');}
   parent.append(e);if(!voids.has(tag)&&!chunk.endsWith('/>'))parents.push(e);
  }
 }
 setAttribute(k,v){if(k==='class')this.className=v;else if(k==='data-level')this.dataset.level=v;else if(k==='hidden')this.hidden=true;else this[k]=v;}
 append(...els){for(const e of els){e.remove();this.children.push(e);e.parentElement=this;}}
 remove(){if(this.parentElement){const p=this.parentElement;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}}
 before(e){const p=this.parentElement;e.remove();p.children.splice(p.children.indexOf(this),0,e);e.parentElement=p;}
 after(e){const p=this.parentElement;e.remove();p.children.splice(p.children.indexOf(this)+1,0,e);e.parentElement=p;}
 replaceChildren(...els){for(const child of this.children)child.parentElement=null;this.children=[];this._text='';this.append(...els);}
 matches(s){return s[0]==='.'?this.className.split(/\s+/).includes(s.slice(1)):s[0]==='#'?this.id===s.slice(1):this.tag===s;}
 querySelectorAll(s){return this.children.flatMap(e=>[...(e.matches(s)?[e]:[]),...e.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 closest(s){return this.matches(s)?this:this.parentElement?.closest(s);}
 showModal(){this.open=true;} close(){this.open=false;} focus(){} click(){return this.onclick?.();}
}
const body=new Element('body');body.innerHTML='<section id="workbench"><div id="security"></div></section><div id="settings"></div><footer><span></span><span></span></footer>';
globalThis.document={body,createElement:tag=>new Element(tag),getElementById:id=>body.querySelector('#'+id),querySelector:s=>s==='footer span:nth-child(2)'?body.querySelector('footer').children[1]:body.querySelector(s)};
const stored=new Map();globalThis.localStorage={setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)};let confirmAnswer=false;let confirmations=0;globalThis.confirm=()=>{confirmations++;return confirmAnswer;};
const get=id=>document.getElementById(id);
const file='C:/fixture/Demo.java', other='C:/fixture/Other.java', dirty='C:/fixture/Draft.java', original='class Demo { String password = "fixture-only"; }', fixed='class Demo { String value = System.getenv("DEMO"); }', broken='class Demo {';
const disk=new Map([[file,original],[other,'class Other {}'],[dirty,'class Draft {}']]);const views=[],notices=[],jumps=[],markers=[],requests=[],cancelled=[];
const row={lineNumber:1,vulnerabilityType:'Hardcoded Credentials',severity:'HIGH',cvssScore:7.5,cweId:'CWE-798',description:'Fixture finding'};
const makeModel=(s)=>({s,getValue(){return this.s},getLineCount:()=>1,getLineContent(){return this.s},getLineMaxColumn(){return this.s.length+1},getFullModelRange:()=>({}),isDisposed:()=>false,dispose(){}});
const main=makeModel(original);const tabs=new Map([[file,{path:file,name:'Demo.java',model:main,saved:original}],[dirty,{path:dirty,name:'Draft.java',model:makeModel('unsaved'),saved:'class Draft {}'}]]);
let codeActions,patchMode='clean',capturedCsv,modelCall,online=true,diffJump,gate,config={backendUrl:'http://fixture',ollamaUrl:'http://fixture-ollama',timeoutSeconds:120,aiProvider:'backend'};
const edits={pushUndoStop(){},executeEdits(_origin,changes){main.s=changes[0].text;}};
const bridge={
 engineStatus:async()=>({online,url:config.backendUrl}),engineSettings:async(value)=>value?(config=value):config,
 engineRun:async req=>{requests.push(req);if(gate&&req.filePath===file){let wait=gate;await wait;}const dirtySource=req.original.includes('String password');const findings=dirtySource?[row]:[];if(req.action==='fix')return {findings,filePath:file,fixedCode:patchMode==='bad'?broken:fixed,targetedVulnerability:row.vulnerabilityType,originalCvssScore:7.5,safetyScore:patchMode==='clean'?100:82,status:patchMode==='review'?'NEEDS REVIEW':'SAFE',originalVulnerabilityFixed:true,vulnerabilitiesFound:patchMode==='clean'?0:1};
 const validation={status:dirtySource?'NEEDS REVIEW':'SAFE',safetyScore:dirtySource?63:100,originalVulnerabilityFixed:!dirtySource,vulnerabilitiesFound:findings.length};return {findings,validation,referenceType:row.vulnerabilityType,checkedAt:new Date().toISOString()};},
 engineCancel:async id=>cancelled.push(id),read:async p=>({text:disk.get(p)}),save:async(p,s)=>disk.set(p,s),
 list:async p=>p==='C:/fixture'?[{path:file,name:'Demo.java'},{path:other,name:'Other.java'},{path:dirty,name:'Draft.java'},{path:'C:/fixture/target',name:'target',directory:true},{path:'C:/fixture/readme.md',name:'readme.md'}]:assert.fail('skipped folder traversed'),
 securityExport:async s=>{capturedCsv=s;return true;}
};
const hooks={current:()=>({path:file,name:'Demo.java'}),tabs:()=>tabs,project:()=>({path:'C:/fixture'}),notify:t=>notices.push(t),view:v=>views.push(v),jump:(...a)=>jumps.push(a),problems(){},prepare:async p=>disk.get(p),compile:async(_p,s)=>s===broken?{success:false,diagnostics:[{line:1,column:1,message:'Syntax error',severity:'error'}]}:{success:true,diagnostics:[]},editor:()=>edits,saved:(p,s)=>{tabs.get(p).saved=s;}};
const monaco={MarkerSeverity:{Error:8,Warning:4,Info:2},editor:{setModelMarkers:(m,o,r)=>markers.push({m,o,r}),createModel:(s)=>makeModel(s),registerCommand(_n,f){modelCall=f;},createDiffEditor(){return {dispose(){},setModel(){},getModifiedEditor(){return {setPosition:p=>diffJump=p,revealLineInCenter(){},focus(){}}}};}},languages:{registerCodeActionProvider(_l,p){codeActions=p;}}};
const workspace=createSecurityWorkspace(monaco,bridge,hooks);
const wait=async (fn)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw new Error('fixture timed out: '+notices.slice(-3).join(' | '));};

await wait(()=>get('engineConnection').textContent.includes('connected'));
for(const mode of ['remaining','review']){
 patchMode=mode;
 await workspace.fix();
 assert.equal(get('patchJavaCheck').textContent,'Java compiler check passed.');
 assert.equal(get('patchApply').textContent,'Apply Anyway');
 assert.equal(get('engineBadge').textContent,'NEEDS REVIEW');
 assert.match(get('patchReviewReason').textContent,/1 security finding/);
 const beforeConfirm=confirmations,beforeRequests=requests.length;
 get('patchApply').click();
 assert.equal(confirmations,beforeConfirm+1);
 assert.equal(disk.get(file),original);
 assert.equal(main.getValue(),original);
 assert.equal(requests.length,beforeRequests);
 get('patchDiscard').click();
 assert.equal(get('engineResult').hidden,true);
}
patchMode='clean';
await workspace.fix();
assert.equal(get('patchApply').textContent,'Apply Fix');
assert.equal(get('engineBadge').textContent,'SAFE');
const beforeConfirm=confirmations;
get('patchApply').click();
await wait(()=>disk.get(file)===fixed&&get('engineSavedScore').textContent.includes('100 / 100')&&get('engineProgress').hidden);
assert.equal(confirmations,beforeConfirm);
assert.equal(main.getValue(),fixed);
assert.equal(tabs.get(file).saved,fixed);
assert.equal(requests.at(-1).action,'scan');
assert.equal(requests.at(-1).original,fixed);
assert.equal(workspace.rows().length,0);
assert.equal(get('engineSavedBadge').textContent,'SAFE');
assert.equal(get('engineResult').hidden,true);
});
