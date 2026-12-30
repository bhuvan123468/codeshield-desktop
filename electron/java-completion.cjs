
const {execFile}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs/promises');
function run(file,args){return new Promise((resolve,reject)=>execFile(file,args,{windowsHide:true,timeout:7000,maxBuffer:1024*1024},(error,stdout,stderr)=>error?reject(new Error('Java suggestions need a JDK with javap. Check that Java is installed.')):resolve(stdout+'\n'+stderr)));}
module.exports=({ipcMain,sender})=>{
 let tool;const cache=new Map();
 async function javap(){
  if(!tool)tool=(async()=>{const details=await run('java',['-XshowSettings:properties','-version']);const home=/^\s*java\.home\s*=\s*(.+)$/m.exec(details)?.[1].trim();if(!home)throw new Error('Cannot locate the installed JDK.');const file=path.join(home,'bin','javap.exe');await fs.access(file);return file;})();
  try{return await tool;}catch(error){tool=undefined;throw error;}
 }
 ipcMain.handle('java:members',async(event,className)=>{
  sender(event);if(typeof className!=='string'||className.length>180||!/^java\.(?:[A-Za-z_$][\w$]*\.)+[A-Za-z_$][\w$]*$/.test(className))throw new Error('Only standard JDK classes can be inspected.');
  if(cache.has(className))return cache.get(className);
  if(cache.size>=100)cache.delete(cache.keys().next().value);
  const task=(async()=>{
   const output=await run(await javap(),['-public',className]),members=[];
   for(const line of output.split(/\r?\n/)){
    const method=/^\s+public\s+(.+?)\s+([\w$]+)\(([^)]*)\)/.exec(line);
    if(method){members.push({name:method[2],parameters:method[3],signature:line.trim().replace(/;$/,''),static:/\bstatic\b/.test(method[1]),method:true});continue;}
    const field=/^\s+public\s+(.+?)\s+([\w$]+);/.exec(line);
    if(field)members.push({name:field[2],signature:line.trim().replace(/;$/,''),static:/\bstatic\b/.test(field[1]),method:false});
   }return members;
  })();cache.set(className,task);
  try{return await task;}catch(error){cache.delete(className);throw error;}
 });
};
