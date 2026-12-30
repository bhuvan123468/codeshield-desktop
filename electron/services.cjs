const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
module.exports = function register({ ipcMain, sender, allowed, readFile, getWorkspace, getWindow }) {
 let compiler, compiling=false;
 const temporary = new Set();
 const send = (channel,data) => {const window=getWindow();if(window&&!window.isDestroyed())window.webContents.send(channel,data);};
 async function removeTemporary(directory) {
  if(path.dirname(directory)!==os.tmpdir()||!path.basename(directory).startsWith('codeshield-java-'))throw new Error('Invalid compiler output path.');
  await fs.rm(directory,{recursive:true,force:true});temporary.delete(directory);
 }
 const terminals=new Map();
 const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
 function terminalById(id){
  const record=terminals.get(id);
  if(!record?.child)throw new Error('This terminal has ended. Open a new terminal.');
  return record;
 }
 function startTerminal(id,name,profile='powershell'){
  if(!['powershell','cmd'].includes(profile))throw new Error('Choose PowerShell or Command Prompt.');
  if(!validId(id))throw new Error('Invalid terminal identifier.');
  const previous=terminals.get(id);
  if(previous?.child)return {id,name:previous.name};
  if(!previous&&terminals.size>=8)throw new Error('Up to eight terminal tabs can be open. Close one before adding another.');
  const pty=require('node-pty');
  const child=pty.spawn(profile==='cmd'?'cmd.exe':'powershell.exe',profile==='cmd'?['/d']:['-NoLogo','-NoProfile','-NoExit','-Command','Remove-Module PSReadLine -ErrorAction SilentlyContinue'],{name:'xterm-256color',cols:100,rows:16,cwd:getWorkspace()||os.homedir(),env:{...process.env}});
  const record={child,profile,name:typeof name==='string'?name.slice(0,50):'PowerShell'};terminals.set(id,record);
  child.onData(data=>send('terminal:data',{id,data}));
  child.onExit(({exitCode})=>{if(terminals.get(id)===record)record.child=null;send('terminal:exit',{id,exitCode});});
  return {id,name:record.name};
 }

 ipcMain.handle('files:create',async(event,parent,name,directory)=>{
  sender(event);
  if(!getWorkspace())throw new Error('Open a project folder first.');
  if(typeof name!=='string'||!name.trim()||name.length>120||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)||name==='.'||name==='..')throw new Error('Use a valid single file or folder name.');
  parent=await allowed(parent);const relative=path.relative(getWorkspace(),parent);
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw new Error('Create items inside the open project.');
  const target=path.join(parent,name);
  if(directory)await fs.mkdir(target);else await fs.writeFile(target,'',{flag:'wx'});
  return directory?{path:target,name,directory:true}:readFile(target);
 });
 ipcMain.handle('terminal:open',(event,id,name,profile)=>{sender(event);return startTerminal(id,name,profile);});
 ipcMain.handle('terminal:rename',(event,id,name)=>{sender(event);if(typeof name!=='string'||!name.trim()||name.length>50)throw new Error('Terminal names must contain 1–50 characters.');const record=terminals.get(id);if(!record)throw new Error('This terminal no longer exists.');record.name=name.trim();return true;});
 ipcMain.handle('terminal:write',(event,id,data)=>{sender(event);if(typeof data!=='string'||data.length>1048576)throw new Error('Invalid terminal input.');terminalById(id).child.write(data);});
 ipcMain.handle('terminal:resize',(event,id,cols,rows)=>{sender(event);if(Number.isInteger(cols)&&Number.isInteger(rows)&&cols>=2&&cols<=500&&rows>=2&&rows<=200)terminals.get(id)?.child?.resize(cols,rows);});
 ipcMain.handle('terminal:stop',(event,id)=>{sender(event);terminals.get(id)?.child?.write('\x03');});
 ipcMain.handle('terminal:close',async(event,id)=>{
  sender(event);const record=terminals.get(id);if(!record)return true;
  if(record.child){const {dialog}=require('electron');const answer=await dialog.showMessageBox(getWindow(),{type:'warning',message:'Close '+record.name+'?',detail:'Any program running in this terminal will stop.',buttons:['Cancel','Close terminal'],defaultId:0,cancelId:0});if(answer.response!==1)return false;}
  terminals.delete(id);record.child?.kill();return true;
 });

 async function compile(candidate,draft){
  if(compiling)throw new Error('A Java check is already running. Try again in a moment.');
  const file=await allowed(candidate);if(!file.toLowerCase().endsWith('.java'))throw new Error('Select a saved Java file.');
  compiling=true;let outputDirectory;
  try{
   if(draft!==undefined&&typeof draft!=='string')throw new Error('Invalid Java source.');
   const source=draft===undefined?await fs.readFile(file,'utf8'):draft;if(Buffer.byteLength(source)>2*1024*1024)throw new Error('Java checks support files up to 2 MB.');
   const packageName=/^\s*package\s+([\w.]+)\s*;/m.exec(source)?.[1];
   let sourceRoot=path.dirname(file);
   if(packageName){for(const segment of packageName.split('.').reverse()){if(path.basename(sourceRoot)!==segment)throw new Error('The package declaration must match the source folders.');sourceRoot=path.dirname(sourceRoot);}}
   outputDirectory=await fs.mkdtemp(path.join(os.tmpdir(),'codeshield-java-'));temporary.add(outputDirectory);
   const inputFile=draft===undefined?file:path.join(outputDirectory,path.basename(file));
   if(draft!==undefined)await fs.writeFile(inputFile,source,'utf8');
   const output=await new Promise((resolve,reject)=>{
    compiler=spawn('javac',['-J-Duser.language=en','-J-Duser.country=US','-proc:none','-encoding','UTF-8','-Xdiags:verbose','-d',outputDirectory,'-sourcepath',sourceRoot,inputFile],{cwd:path.dirname(file),windowsHide:true});
    let text='',exceeded=false;const timer=setTimeout(()=>{exceeded=true;compiler?.kill();},30000);
    const collect=data=>{text+=data.toString();if(text.length>1048576){exceeded=true;compiler?.kill();}};
    compiler.stdout.on('data',collect);compiler.stderr.on('data',collect);
    compiler.on('error',()=>{clearTimeout(timer);reject(new Error('Java compiler not found. Configure a JDK with javac on PATH.'));});
    compiler.on('close',code=>{clearTimeout(timer);compiler=undefined;exceeded?reject(new Error('Java check exceeded its time or output limit.')):resolve({code,text});});
   });
   const lines=output.text.split(/\r?\n/),diagnostics=[];
   for(let index=0;index<lines.length;index++){
    const match=/^(.*\.java):(\d+): (error|warning): (.*)$/.exec(lines[index]);if(!match)continue;
    const caret=lines[index+2]?.indexOf('^')??-1;
    diagnostics.push({path:path.resolve(path.dirname(file),match[1])===inputFile?file:path.resolve(path.dirname(file),match[1]),line:Number(match[2]),column:caret<0?1:caret+1,severity:match[3],message:match[4]});
   }
   const className=(packageName?packageName+'.':'')+path.basename(file,'.java');
   if(output.code!==0){await removeTemporary(outputDirectory);outputDirectory=undefined;if(!diagnostics.length)throw new Error(output.text.trim()||'Java compilation failed.');}
   return {path:file,diagnostics,success:output.code===0,output:output.text,outputDirectory,className};
  }catch(error){if(outputDirectory)await removeTemporary(outputDirectory);throw error;}
  finally{compiling=false;}
 }
 ipcMain.handle('java:check',async(event,file,draft)=>{sender(event);const result=await compile(file,draft);if(result.outputDirectory)await removeTemporary(result.outputDirectory);return {path:result.path,diagnostics:result.diagnostics,success:result.success};});
 const quote=value=>"'"+value.replace(/'/g,"''")+"'";
 ipcMain.handle('java:run',async(event,file,id)=>{
  sender(event);if(terminalById(id).profile!=='powershell')throw new Error('Run Java uses a PowerShell terminal.');const result=await compile(file);
  if(result.success){
   terminalById(id).child.write('& java -cp '+quote(result.outputDirectory)+' '+quote(result.className)+'\r');
  }
  return {path:result.path,diagnostics:result.diagnostics,success:result.success};
 });
 return async()=>{for(const record of terminals.values())record.child?.kill();terminals.clear();compiler?.kill();for(const directory of temporary)await removeTemporary(directory).catch(()=>{});};
};
