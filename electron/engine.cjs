
const fs=require('node:fs/promises'),path=require('node:path');
const {app}=require('electron');
const {defaults,settings,createClient}=require('./engine-client.cjs');
module.exports=({ipcMain,sender,allowed,readFile})=>{
 const client=createClient(),operations=new Map();let configuration;
 const configFile=()=>path.join(app.getPath('userData'),'codeshield-connection.json');
 async function getConfig(){if(configuration)return configuration;try{configuration=settings(JSON.parse(await fs.readFile(configFile(),'utf8')));}catch{configuration={...defaults};}return configuration;}
 ipcMain.handle('engine:settings',async(event,value)=>{sender(event);if(value){if(operations.size)throw new Error('Wait for the CodeShield operation before changing its connection.');const next=settings(value);await fs.mkdir(path.dirname(configFile()),{recursive:true});await fs.writeFile(configFile(),JSON.stringify(next,null,2),'utf8');configuration=next;}return getConfig();});
 ipcMain.handle('engine:status',async event=>{sender(event);const config=await getConfig();try{const rows=await client.request(config,'/api/vulnerabilities',{timeout:2500});if(!Array.isArray(rows))throw new Error('Invalid findings response.');return {online:true,url:config.backendUrl};}catch(error){return {online:false,url:config.backendUrl,message:error.message};}});
 ipcMain.handle('engine:cancel',(event,id)=>{sender(event);operations.get(id)?.abort();return true;});
 ipcMain.handle('engine:run',async(event,input)=>{
  sender(event);if(!input||!['scan','fix'].includes(input.action)||typeof input.id!=='string'||!/^[a-f0-9-]{36}$/i.test(input.id))throw new Error('Invalid CodeShield operation.');
  if(operations.size)throw new Error('A CodeShield operation is already running.');
  const controller=new AbortController();operations.set(input.id,controller);
  try{
   const file=await allowed(input.filePath);if(!file.toLowerCase().endsWith('.java'))throw new Error('Open a Java file before scanning.');
   const original=await readFile(file);if(typeof input.original!=='string'||original.text!==input.original)throw new Error('Save the file before running CodeShield. Its disk contents must match the editor.');
   if(controller.signal.aborted)throw new Error('CodeShield operation cancelled.');
   const config=await getConfig();const result=input.action==='scan'?await client.scanScored(config,file,input.original,controller.signal,typeof input.referenceType==='string'?input.referenceType.slice(0,200):undefined):await client.fix(config,file,input.original,controller.signal,input.target);if((await readFile(file)).text!==input.original)throw new Error('The file changed on disk while CodeShield was checking it. Scan again.');return {filePath:file,...result};
  }
  finally{operations.delete(input.id);}
 });
 return ()=>{for(const controller of operations.values())controller.abort();operations.clear();};
};
