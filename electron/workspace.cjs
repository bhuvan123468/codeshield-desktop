const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {app,dialog,shell}=require('electron');
const inside=(root,file)=>{const rel=path.relative(root,file);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
const hash=text=>crypto.createHash('sha256').update(text).digest('hex');
function validName(name){
 if(typeof name!=='string'||!name.trim()||name.length>120||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)||name==='.'||name==='..')throw new Error('Use a valid single file or folder name.');
}
module.exports=function register({ipcMain,sender,allowed,granted,getWorkspace,setWorkspace,getWindow,readFile,approveClose}){
 const sessionFile=()=>path.join(app.getPath('userData'),'workspace-session.json');
 let writeQueue=Promise.resolve(),formatter;
 async function snapshot(state){
  if(!state||!Array.isArray(state.files)||state.files.length>64)throw new Error('Invalid workspace session.');
  const files=[];
  for(const item of state.files){
   if(!item||typeof item.path!=='string')continue;
   try{
    const file=await allowed(item.path);
    if(!granted.has(file))continue;
    const stored={path:file,baseHash:granted.get(file)};
    if(typeof item.draft==='string'){
     if(Buffer.byteLength(item.draft)>2*1024*1024)throw new Error('A draft exceeds the session size limit.');
     stored.draft=item.draft;
    }
    if(item.position&&typeof item.position==='object')stored.position=item.position;
    files.push(stored);
   }catch(error){if(error.message.includes('session size'))throw error;}
  }
  const root=getWorkspace();
  const output={version:1,workspace:root||null,files,active:typeof state.active==='string'?state.active:null,
   expanded:Array.isArray(state.expanded)?state.expanded.filter(item=>typeof item==='string'&&root&&inside(root,item)).slice(0,200):[],
   explorerVisible:state.explorerVisible!==false,view:state.view==='security'?'security':'explorer',
   panel:state.panel==='terminal'||state.panel==='problems'?state.panel:null,
   terminalNames:Array.isArray(state.terminalNames)?state.terminalNames.filter(item=>typeof item==='string').slice(0,8).map(item=>item.slice(0,50)):[],
   activeTerminalIndex:Number.isInteger(state.activeTerminalIndex)?state.activeTerminalIndex:0,
   terminalProfiles:Array.isArray(state.terminalProfiles)?state.terminalProfiles.slice(0,8).map(item=>item==='cmd'?'cmd':'powershell'):[]};
  if(state.editorLayout&&Array.isArray(state.editorLayout.groups)){
   const paths=new Set(files.map(item=>item.path));output.editorLayout={ratio:Number.isFinite(state.editorLayout.ratio)?Math.max(.25,Math.min(.75,state.editorLayout.ratio)):.5,focused:state.editorLayout.focused===1?1:0,groups:state.editorLayout.groups.slice(0,2).map(group=>({files:Array.isArray(group.files)?group.files.filter(file=>paths.has(file)):[],active:paths.has(group.active)?group.active:null,positions:Array.isArray(group.positions)?group.positions.filter(item=>Array.isArray(item)&&paths.has(item[0])&&item[1]&&typeof item[1]==='object').slice(0,64):[]}))};
  }
  const serialized=JSON.stringify(output);
  if(Buffer.byteLength(serialized)>16*1024*1024)throw new Error('Session exceeds 16 MB; save some open drafts first.');
  await fs.mkdir(path.dirname(sessionFile()),{recursive:true});
  const temporary=sessionFile()+'.tmp';
  await fs.writeFile(temporary,serialized,'utf8');await fs.rename(temporary,sessionFile());
 }
 function save(state){const task=writeQueue.then(()=>snapshot(state));writeQueue=task.catch(()=>{});return task;}
 ipcMain.handle('session:save',async(event,state)=>{sender(event);await save(state);return true;});
 ipcMain.handle('session:finish-close',async(event,state)=>{sender(event);await save(state);approveClose();return true;});
 ipcMain.handle('session:restore',async event=>{
  sender(event);const warnings=[];let stored;
  try{const info=await fs.stat(sessionFile());if(info.size>16*1024*1024)throw new Error('Session file is too large.');stored=JSON.parse(await fs.readFile(sessionFile(),'utf8'));}
  catch(error){return {files:[],warnings:error.code==='ENOENT'?[]:['The previous session could not be read. Your files were not modified.']};}
  if(stored.version!==1||!Array.isArray(stored.files))return {files:[],warnings:['The previous session format is unsupported.']};
  let workspace;
  if(typeof stored.workspace==='string'){
   try{const root=await fs.realpath(stored.workspace);if((await fs.stat(root)).isDirectory()){setWorkspace(root);workspace={path:root,name:path.basename(root)};}}
   catch{warnings.push('The previous project folder no longer exists.');}
  }
  const files=[];
  for(const item of stored.files.slice(0,64)){
   if(!item||typeof item.path!=='string')continue;
   try{
    const file=await fs.realpath(item.path);granted.set(file,null);const document=await readFile(file);
    if(typeof item.draft==='string'&&Buffer.byteLength(item.draft)<=2*1024*1024){
     document.draft=item.draft;
     if(typeof item.baseHash==='string'&&/^[a-f0-9]{64}$/.test(item.baseHash)&&hash(document.text)!==item.baseHash){
      granted.set(file,item.baseHash);warnings.push(document.name+' changed while the IDE was closed. Its draft was recovered, but saving is blocked until you resolve the external change.');
     }
    }
    if(item.position&&typeof item.position==='object')document.position=item.position;
    files.push(document);
   }catch{warnings.push('Skipped a missing or unreadable file: '+path.basename(item.path));}
  }
  return {...stored,workspace,files,warnings};
 });
 ipcMain.handle('files:release',async(event,candidate)=>{sender(event);if(typeof candidate==='string')granted.delete(candidate);});
 async function mutationTarget(candidate){
  if(!getWorkspace())throw new Error('Open a project folder first.');
  const file=await allowed(candidate);
  if(file.toLowerCase()===getWorkspace().toLowerCase())throw new Error('The project root cannot be renamed or deleted from this view.');
  if(!inside(getWorkspace(),file))throw new Error('Only files inside the current project can be changed.');
  return file;
 }
 ipcMain.handle('files:rename',async(event,candidate,name)=>{
  sender(event);validName(name);const previous=await mutationTarget(candidate),next=path.join(path.dirname(previous),name);
  if(previous===next)return {previous,path:next};
  if(previous.toLowerCase()!==next.toLowerCase()){try{await fs.lstat(next);throw new Error('An item with that name already exists.');}catch(error){if(error.code!=='ENOENT')throw error;}}
  await fs.rename(previous,next);
  for(const [file,digest]of [...granted])if(inside(previous,file)){granted.delete(file);granted.set(path.join(next,path.relative(previous,file)),digest);}
  return {previous,path:next};
 });
 ipcMain.handle('files:trash',async(event,candidate)=>{
  sender(event);const file=await mutationTarget(candidate);
  const response=await dialog.showMessageBox(getWindow(),{type:'warning',message:'Move '+path.basename(file)+' to the Recycle Bin?',detail:'You can restore it from the Windows Recycle Bin.',buttons:['Cancel','Move to Recycle Bin'],defaultId:0,cancelId:0});
  if(response.response!==1)return {deleted:false};
  await shell.trashItem(file);
  for(const existing of [...granted.keys()])if(inside(file,existing))granted.delete(existing);
  return {deleted:true,path:file};
 });
 ipcMain.handle('java:format',async(event,candidate,text,indent)=>{
  sender(event);const file=await allowed(candidate);
  if(!file.toLowerCase().endsWith('.java')||typeof text!=='string'||Buffer.byteLength(text)>2*1024*1024)throw new Error('Open a Java text file smaller than 2 MB to format it.');
  formatter ||= Promise.all([import('prettier'),import('prettier-plugin-java')]);
  const [prettier,plugin]=await formatter;
  try{return await prettier.format(text,{parser:'java',plugins:[plugin.default||plugin],tabWidth:[2,4,8].includes(indent)?indent:4,useTabs:false,printWidth:100,endOfLine:text.includes('\r\n')?'crlf':'lf'});}
  catch(error){throw new Error('Java formatting failed. Fix syntax errors first. '+error.message);}
 });
};
