const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const fs = require('node:fs/promises');
if(!app.isPackaged && process.env.CODESHIELD_TEST_DATA) app.setPath('userData',process.env.CODESHIELD_TEST_DATA);
const path = require('node:path');
const crypto = require('node:crypto');
let window, workspace, dirty = false, closeApproved=false, closeRequested=false;
const granted = new Map();
const digest = text => crypto.createHash('sha256').update(text).digest('hex');
function sender(event) {
 if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) throw new Error('Untrusted request.');
}
async function allowed(candidate) {
 if (typeof candidate !== 'string') throw new Error('Invalid file path.');
 const resolved = await fs.realpath(candidate);
 const relative = workspace ? path.relative(workspace, resolved) : '..';
 if (!granted.has(resolved) && !(workspace && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) throw new Error('Choose a project folder or open this file first.');
 return resolved;
}
async function readFile(candidate) {
 const resolved = await allowed(candidate);
 const info = await fs.stat(resolved);
 if (!info.isFile() || info.size > 2 * 1024 * 1024) throw new Error('Open a text file smaller than 2 MB.');
 const text = await fs.readFile(resolved, 'utf8');
 if (text.includes('\0')) throw new Error('Binary files cannot be edited.');
 if (!granted.get(resolved)) granted.set(resolved, digest(text));
 return { path: resolved, name: path.basename(resolved), text };
}
ipcMain.handle('files:folder', async event => {
 sender(event);
 const result = await dialog.showOpenDialog(window, { properties:['openDirectory'] });
 if (result.canceled) return null;
 workspace = await fs.realpath(result.filePaths[0]);
 return {path:workspace, name:path.basename(workspace)};
});
ipcMain.handle('files:open', async event => {
 sender(event);
 const result = await dialog.showOpenDialog(window, {properties:['openFile'], filters:[{name:'Java and text files',extensions:['java','txt','md','json','xml','properties','gradle']},{name:'All files',extensions:['*']}]});
 if (result.canceled) return null;
 const resolved = await fs.realpath(result.filePaths[0]);
 if (!granted.has(resolved)) granted.set(resolved, null);
 return readFile(resolved);
});
ipcMain.handle('files:list', async (event, candidate) => {
 sender(event);
 const resolved = await allowed(candidate);
 const entries = await fs.readdir(resolved, {withFileTypes:true});
 return entries.filter(entry => !entry.isSymbolicLink())
  .map(entry => ({name:entry.name,path:path.join(resolved,entry.name),directory:entry.isDirectory()}))
  .sort((a,b) => Number(b.directory)-Number(a.directory) || a.name.localeCompare(b.name));
});
ipcMain.handle('files:read', async (event, candidate) => {sender(event);return readFile(candidate);});
ipcMain.handle('files:save', async (event, candidate, text) => {
 sender(event);
 const resolved = await allowed(candidate);
 if (!granted.has(resolved) || typeof text !== 'string' || Buffer.byteLength(text) > 2*1024*1024) throw new Error('Invalid save request.');
 const current = await fs.readFile(resolved,'utf8');
 if (digest(current) !== granted.get(resolved)) throw new Error('The file changed outside this IDE. Reopen it before saving.');
 await fs.writeFile(resolved,text,'utf8');
 granted.set(resolved,digest(text));
 return true;
});
ipcMain.handle('security:export',async(event,text)=>{sender(event);if(typeof text!=='string'||Buffer.byteLength(text)>8*1024*1024)throw new Error('Invalid security report.');const chosen=await dialog.showSaveDialog(window,{title:'Export CodeShield report',defaultPath:'CodeShield-report.csv',filters:[{name:'CSV report',extensions:['csv']}]});if(chosen.canceled||!chosen.filePath)return false;await fs.writeFile(chosen.filePath,text,'utf8');return true;});
ipcMain.on('files:dirty', (event, value) => {sender(event);dirty=Boolean(value);});
const cleanupEngine=require('./engine.cjs')({ipcMain,sender,allowed,readFile});
require('./java-completion.cjs')({ipcMain,sender});
const cleanupServices = require('./services.cjs')({ipcMain,sender,allowed,readFile,getWorkspace:()=>workspace,getWindow:()=>window});
require('./workspace.cjs')({ipcMain,sender,allowed,granted,readFile,getWorkspace:()=>workspace,setWorkspace:value=>{workspace=value;},getWindow:()=>window,approveClose:()=>{closeApproved=true;window.close();}});
app.whenReady().then(() => {
 Menu.setApplicationMenu(null);
 window = new BrowserWindow({width:1280,height:840,minWidth:760,minHeight:480,title:'CodeShield IDE',
  backgroundColor:'#11151e',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 window.webContents.setWindowOpenHandler(() => ({action:'deny'}));
 window.webContents.on('will-navigate', event => event.preventDefault());
 window.webContents.session.setPermissionRequestHandler((_contents,_permission,callback) => callback(false));
 window.on('close', event => {
  if(closeApproved)return;
  event.preventDefault();if(closeRequested)return;
  const choice=dirty?dialog.showMessageBoxSync(window,{type:'question',message:'Keep unsaved edits for the next session?',detail:'You can recover drafts when you reopen the IDE.',buttons:['Keep editing','Keep drafts and close','Discard drafts and close'],defaultId:1,cancelId:0}):1;
  if(choice===0)return;
  closeRequested=true;window.webContents.send('session:capture-close',{keepDrafts:choice!==2});
  setTimeout(()=>{closeRequested=false;},10000).unref();
 });
 window.on('closed',()=>{cleanupEngine();void cleanupServices();});
 window.loadFile(path.join(__dirname,'../dist/index.html'));
});
app.on('window-all-closed', () => app.quit());
