import {createSecurityWorkspace} from './security-workspace.js';
import {createEditorGroups} from './editor-groups.js';
import {fileIcon} from './file-icons.js';
import {installWorkbenchControls,applyEditorPreferences,terminalPreferences,refreshWorkbenchControls,formattingIndent} from './workbench-controls.js';
import {installJavaSuggestions} from './java-completion.js';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import './style.css';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
monaco.editor.defineTheme('codeshield',{base:'vs-dark',inherit:true,rules:[{token:'keyword',foreground:'C4A1CB'},{token:'string',foreground:'D7B993'},{token:'comment',foreground:'74867B',fontStyle:'italic'},{token:'type.identifier',foreground:'7FC8B5'},{token:'number',foreground:'ABC4A3'}],colors:{'editor.background':'#1f2429','editor.foreground':'#c5cbd3','editorLineNumber.foreground':'#606d7c','editor.lineHighlightBackground':'#252b32','editor.selectionBackground':'#394b60','editorSuggestWidget.background':'#252c34','editorSuggestWidget.border':'#46515e','editorHoverWidget.background':'#252c34','editorHoverWidget.border':'#46515e'}});
self.MonacoEnvironment = {getWorker: () => new EditorWorker()};
const bridge = window.codeShield;
const app = document.getElementById('app');
app.innerHTML = '<header class="appHeader"><strong>◈ CodeShield <span>IDE</span></strong><div class="menuBar" role="menubar" aria-label="Application menu"><div class="topMenu"><button id="fileMenuTab" class="menuTab" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="fileMenu">File</button><div id="fileMenu" class="menuPopup" role="menu" aria-label="File" hidden><button id="openFile" role="menuitem"><span>Open File…</span></button><button id="openFolder" role="menuitem"><span>Open Folder…</span></button><div class="menuSeparator" role="separator"></div><button id="menuNewFile" role="menuitem"><span>New File…</span></button><button id="menuNewFolder" role="menuitem"><span>New Folder…</span></button><div class="menuSeparator" role="separator"></div><button id="menuFormat" role="menuitem"><span>Format Document</span><kbd>Shift+Alt+F</kbd></button><div class="menuSeparator" role="separator"></div><button id="save" role="menuitem"><span>Save</span><kbd>Ctrl+S</kbd></button></div></div><div class="topMenu"><button id="runMenuTab" class="menuTab" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="runMenu">Run</button><div id="runMenu" class="menuPopup" role="menu" aria-label="Run" hidden><button id="runJava" role="menuitem" title="Save, compile and run selected Java file"><span>Run Java</span></button><button id="menuStopRun" role="menuitem"><span>Stop Running Program</span></button></div></div><div class="topMenu"><button id="viewMenuTab" class="menuTab" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="viewMenu">View</button><div id="viewMenu" class="menuPopup" role="menu" aria-label="View" hidden><button id="menuExplorer" role="menuitem"><span>Explorer</span></button><button id="menuDashboard" role="menuitem"><span>CodeShield Dashboard</span></button><div class="menuSeparator" role="separator"></div><button id="terminalToggle" role="menuitem"><span>Terminal</span></button><button id="menuProblems" role="menuitem"><span>Problems</span></button></div></div></div><span class="subtitle">Secure Java development</span><span class="localBadge">LOCAL WORKSPACE</span><div class="layoutTools" role="group" aria-label="Layout controls"><button id="toggleExplorer" class="layoutButton" title="Toggle Explorer (Ctrl+B)" aria-label="Toggle Explorer" aria-pressed="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M9 4v16"/><path d="M5 7h2M5 10h2M5 13h2"/></svg></button><button id="quickTerminal" class="layoutButton" title="Toggle Terminal (Ctrl+backtick)" aria-label="Toggle terminal" aria-pressed="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 13h18m-14 3 2 1-2 1m4 0h4"/></svg></button></div></header><div class="shell"><nav aria-label="Views"><button id="explorerNav" title="Explorer">▤</button><button id="securityNav" title="CodeShield">◇</button></nav><aside id="explorerPanel"><div class="explorerHeading"><div class="panelTitle">EXPLORER</div><div class="fileTools" role="group" aria-label="Explorer actions"><button id="newFile" class="iconButton" title="New File" aria-label="New file"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3H5v18h8M13 3v6h6l-6-6Z"/><path d="M19 13v8m-4-4h8"/></svg></button><button id="newFolder" class="iconButton" title="New Folder" aria-label="New folder"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 20H3V5h7l2 3h9v4"/><path d="M19 14v8m-4-4h8"/></svg></button><button id="refreshTree" class="iconButton" title="Refresh Explorer" aria-label="Refresh explorer"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-2l2 2M4 17l2 2a7 7 0 0 0 12-2"/></svg></button></div></div><button id="projectName" class="projectRoot" title="Select project root, or open a folder">Open Folder…</button><div id="createHint" class="muted">Select a folder for new items.</div><div id="tree"><p class="muted">Open a Java project to browse its files.</p><button id="explorerOpenFolder">Open Folder…</button></div></aside><div id="explorerSplitter" class="splitter verticalSplitter" role="separator" tabindex="0" aria-label="Resize Explorer" aria-orientation="vertical" aria-controls="explorerPanel" aria-valuemin="180" aria-valuemax="540" aria-valuenow="240" title="Drag to resize Explorer. Double-click to reset."></div><main><div id="tabs"></div><div id="workbench"><section id="welcome"><div class="eyebrow">YOUR JAVA SECURITY WORKSPACE</div><h1>CodeShield IDE</h1><p>CodeShield IDE: AI-assisted secure Java development</p><button id="welcomeFolder" class="primary">Open Java project</button><button id="welcomeFile">Open Java file</button><div class="notice">Connect codeshield-engine in Settings, then open the CodeShield Dashboard to scan Java files and review AI patches.</div></section><div id="editor" hidden></div><section id="security" hidden><div class="eyebrow">CODESHIELD</div><h1>Security Dashboard</h1><p class="offline">● Backend not connected</p><p>Open a Java file to prepare your workspace. Backend actions are disabled during UI development.</p><button disabled>Scan file</button><button disabled>Generate and validate fix</button><div class="card"><h2>Findings</h2><p>No scan results. No backend request has been made.</p></div><div class="card"><h2>Patch Review</h2><p>Original code, proposed patch and validation details will appear here in a later phase.</p></div></section></div><div id="panelSplitter" class="splitter horizontalSplitter" role="separator" tabindex="0" aria-label="Resize bottom panel" aria-orientation="horizontal" aria-controls="bottomPanel" aria-valuemin="130" aria-valuemax="600" aria-valuenow="250" title="Drag to resize the bottom panel. Double-click to reset." hidden></div><section id="bottomPanel" hidden><div class="panelTabs"><button id="problemsTab">Problems <span id="problemCount">0</span></button><button id="terminalTab">Terminal</button><span class="spacer"></span><button id="stopRun" title="Send Ctrl+C to stop the running program">Stop</button><button id="closeTerminal" title="Close the active terminal tab">Close terminal</button><button id="maximizePanel" title="Maximize panel" aria-label="Maximize panel" aria-pressed="false">▴</button><button id="hidePanel" title="Hide panel">×</button></div><div id="problems"><p class="muted">No Java errors reported. Open a Java file to check it.</p></div><div id="terminal" hidden><div class="terminalStrip"><div id="terminalTabs" role="tablist" aria-label="Terminal sessions"></div><button id="newTerminal" title="New terminal" aria-label="New terminal">+</button></div><div id="terminalHosts"></div></div></section></main></div><footer><span id="message" role="status" aria-live="polite">Ready · Local workspace</span><span>Backend not connected</span><span id="language">No file selected</span></footer><div id="explorerContext" class="explorerContextMenu" role="menu" aria-label="File actions" hidden><button id="renameEntry" role="menuitem">Rename… <kbd>F2</kbd></button><button id="deleteEntry" role="menuitem">Move to Recycle Bin <kbd>Delete</kbd></button></div>';
const get = id => document.getElementById(id);
const editorPopups=document.createElement('div');editorPopups.className='monaco-editor vs-dark editorPopups';document.body.append(editorPopups);
const tabs = new Map();
let active, view = 'explorer', editor, editorGroups, security, saving = false;
let project, selectedParent, createDirectory=false, terminal, fit, terminalOpen=false, checking=false, javaBusy=false;
let explorerVisible=true,panelMaximized=false,explorerWidth=240,panelHeight=250,layoutFrame=0;
const terminalSessions=new Map();
let activeTerminal,terminalSequence=0,sessionReady=false,restoring=false,sessionTimer,selectedEntry,mutationBusy=false;
const expanded=new Set();
const checkTimers=new Map();
function message(text) {get('message').textContent=text;}
async function act(callback) {try {await callback();} catch(error) {message(error.message || 'Something went wrong.');}}
function showView() {
 get('security').hidden=view!=='security';
 get('welcome').hidden=view!=='explorer'||Boolean(active);
 if(get('settings'))get('settings').hidden=view!=='settings';
 if(get('patchReview'))get('patchReview').hidden=view!=='patch';
 security?.refresh();
 if(editorGroups)editorGroups.container.hidden=view!=='explorer'||!tabs.size;else get('editor').hidden=true;
 refreshWorkbenchControls();
 editorGroups?.layout();
}
function dirtyState() {bridge.dirty([...tabs.values()].some(tab=>tab.saved!==tab.model.getValue()));scheduleSession();}

function ensureEditors(){
 if(editorGroups)return;
 editorGroups=createEditorGroups(monaco,{
  tabs:()=>tabs,
  editorOptions:()=>({theme:'codeshield',occurrencesHighlight:'off',fixedOverflowWidgets:true,overflowWidgetsDomNode:editorPopups,automaticLayout:true,fontSize:14,fontFamily:'Cascadia Code, Consolas, monospace',minimap:{enabled:false},padding:{top:12},scrollBeyondLastLine:false}),
  apply:applyEditorPreferences,changed:scheduleSession,notify:message,
  focus:(instance,file)=>{editor=instance;active=file;get('language').textContent=file?tabs.get(file)?.model.getLanguageId()||'No file selected':'No file selected';refreshWorkbenchControls();},
  viewChanged:showView,
  release:file=>{const tab=tabs.get(file);if(!tab)return;clearTimeout(checkTimers.get(file));security?.clear(file);tab.model.dispose();tabs.delete(file);void bridge.release(file).catch(error=>message(error.message));renderProblems();dirtyState();}
 });
}
function renderTabs(){refreshWorkbenchControls();editorGroups?.render();}
function selectTab(file){ensureEditors();view='explorer';editorGroups.select(file);showView();scheduleSession();}
function openDocument(file) {
 if(!file)return;
 ensureEditors();
 if(!tabs.has(file.path)){
  const extension=file.name.split('.').pop().toLowerCase();
  const language={java:'java',json:'json',xml:'xml',md:'markdown',js:'javascript',ts:'typescript'}[extension]||'plaintext';
  const model=monaco.editor.createModel(file.text,language);
  if(!editor._sessionTracking){editor._sessionTracking=true;editor.onDidChangeCursorPosition(()=>scheduleSession());editor.onDidScrollChange(()=>scheduleSession());}
  const tab={path:file.path,name:file.name,model,saved:file.text,diagnostics:[]};tabs.set(file.path,tab);
  model.onDidChangeContent(()=>{security?.clear(tab.path);tab.diagnostics=[];monaco.editor.setModelMarkers(model,'Java compiler',[]);renderTabs();renderProblems();dirtyState();scheduleCheck(tab.path);});
  scheduleCheck(file.path);
 }
 selectTab(file.path);message(file.path);
}
async function branch(directory, container) {
 const entries=await bridge.list(directory);container.replaceChildren();
 for(const entry of entries){
  if(entry.directory){
   const details=document.createElement('details');details.dataset.path=entry.path;details.open=expanded.has(entry.path);const summary=document.createElement('summary');summary.append(fileIcon(entry.name,true),document.createTextNode(entry.name));
   const children=document.createElement('div');children.className='children';let loaded=false;
   summary.onclick=()=>selectEntry(entry);
   summary.dataset.entryPath=entry.path;summary.oncontextmenu=event=>openExplorerContext(event,entry);
   details.ontoggle=()=>{if(details.open){expanded.add(entry.path);if(!loaded)act(async()=>{await branch(entry.path,children);loaded=true;});}else expanded.delete(entry.path);scheduleSession();};
   details.append(summary,children);container.append(details);if(details.open){loaded=true;await branch(entry.path,children);}
  }else{
   const button=document.createElement('button');button.className='file';button.append(fileIcon(entry.name),document.createTextNode(entry.name));button.title=entry.path;button.dataset.entryPath=entry.path;button.oncontextmenu=event=>openExplorerContext(event,entry);
   button.onclick=()=>{selectEntry(entry);void act(async()=>{if(tabs.has(entry.path))selectTab(entry.path);else openDocument(await bridge.read(entry.path));});};
   container.append(button);
  }
 }
}
async function openFolder(){const folder=await bridge.openFolder();if(!folder)return;project=folder;showExplorerPanel();expanded.clear();chooseParent(folder.path);get('projectName').textContent=folder.name;await refreshTree();scheduleSession();message(folder.path);}
async function openFile(){openDocument(await bridge.openFile());}
async function save(){
 if(!active||saving)return;saving=true;
 try{const file=active,tab=tabs.get(file),snapshot=tab.model.getValue();await bridge.save(file,snapshot);tab.saved=snapshot;renderTabs();dirtyState();message('Saved '+tab.name);scheduleCheck(file,100);security?.onSaved(file);}
 finally{saving=false;}
}
get('openFolder').onclick=get('welcomeFolder').onclick=get('explorerOpenFolder').onclick=()=>act(openFolder);
get('openFile').onclick=get('welcomeFile').onclick=()=>act(openFile);
get('save').onclick=()=>act(save);
function showExplorerPanel(){explorerVisible=true;view='explorer';showView();syncLayoutButtons();scheduleLayout();scheduleSession();}
get('explorerNav').onclick=()=>{if(explorerVisible&&view==='explorer')toggleExplorerPanel();else showExplorerPanel();};
get('explorerNav').innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 3h12v15H8z M4 7v14h12"/></svg>';
get('securityNav').innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/></svg>';
get('securityNav').onclick=()=>{view='security';showView();scheduleSession();};
window.addEventListener('keydown',event=>{if(event.ctrlKey&&event.key.toLowerCase()==='s'){event.preventDefault();act(save);}});
if(!bridge){message('Open this interface through the Electron app to use local files.');for(const id of ['openFolder','openFile','save','welcomeFolder','welcomeFile'])get(id).disabled=true;}
showView();

function chooseParent(folder){selectedParent=folder;get('createHint').textContent='Create in: '+folder;}
async function refreshTree(){if(project){await branch(project.path,get('tree'));markTreeSelection();}}

let inlineEdit;
function cancelInlineEdit(){if(!inlineEdit||inlineEdit.pending)return;inlineEdit.original?.removeAttribute('hidden');inlineEdit.row.remove();inlineEdit=undefined;}
function beginInlineEdit(container,original,value,label,submit){
 cancelInlineEdit();if(inlineEdit)return;
 const row=document.createElement('div');row.className='inlineExplorerEdit';
 const input=document.createElement('input');input.type='text';input.value=value;input.maxLength=120;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label',label);
 const error=document.createElement('div');error.className='inlineExplorerError';error.setAttribute('role','alert');error.id='inlineExplorerError';error.hidden=true;input.setAttribute('aria-describedby',error.id);
 row.append(input,error);if(original){original.before(row);original.hidden=true;}else container.prepend(row);
 const state={row,input,original,pending:false};inlineEdit=state;
 input.onkeydown=async event=>{
  event.stopPropagation();
  if(event.key==='Escape'){event.preventDefault();cancelInlineEdit();original?.focus();return;}
  if(event.key!=='Enter'||state.pending)return;
  event.preventDefault();state.pending=true;input.readOnly=true;error.hidden=true;input.removeAttribute('aria-invalid');
  try{await submit(input.value);state.pending=false;if(inlineEdit===state)cancelInlineEdit();}
  catch(problem){state.pending=false;input.readOnly=false;error.textContent=problem.message;error.hidden=false;input.setAttribute('aria-invalid','true');input.focus();}
 };
 input.oninput=()=>{error.hidden=true;input.removeAttribute('aria-invalid');};
 input.onblur=()=>setTimeout(()=>{if(inlineEdit===state&&!state.pending&&!row.contains(document.activeElement))cancelInlineEdit();},100);
 input.focus();if(value){const dot=value.lastIndexOf('.');input.setSelectionRange(0,label==='Rename file'&&dot>0?dot:value.length);}
}
async function createItem(directory){
 if(!project){message('Open a project folder first.');return;}
 if(mutationBusy)return;cancelInlineEdit();if(inlineEdit)return;
 explorerVisible=true;view='explorer';showView();syncLayoutButtons();scheduleLayout();
 const parent=selectedParent||project.path;expanded.add(parent);await refreshTree();
 const folder=[...get('tree').querySelectorAll('details')].find(item=>item.dataset.path===parent);
 const container=parent===project.path?get('tree'):folder?.querySelector(':scope > .children');
 if(!container){message('Select a visible folder and try again.');return;}
 beginInlineEdit(container,null,'',directory?'New folder name':'New file name',async name=>{
  const result=await bridge.create(parent,name,directory);
  if(directory){expanded.add(result.path);selectedEntry={...result,directory:true};chooseParent(result.path);}
  await refreshTree();if(!directory)openDocument(result);message('Created '+result.name);scheduleSession();
 });
}
get('newFile').onclick=()=>act(()=>createItem(false));
get('newFolder').onclick=()=>act(()=>createItem(true));
get('projectName').onclick=()=>{if(project){selectedEntry=undefined;chooseParent(project.path);markTreeSelection();}else void act(openFolder);};
get('refreshTree').onclick=()=>act(async()=>{cancelInlineEdit();await refreshTree();});
function renderProblems(){
 const rows=[...tabs].flatMap(([file,tab])=>tab.diagnostics.map(item=>({...item,file,source:'Java compiler'}))).concat(security?.rows()||[]);
 get('problemCount').textContent=String(rows.length);get('problems').replaceChildren();
 if(!rows.length){const p=document.createElement('p');p.className='muted';p.textContent='No Java errors reported. Java checks run after a short typing pause.';get('problems').append(p);}
 for(const row of rows){const button=document.createElement('button');button.className='problem';
 button.textContent=(row.severity==='error'?'Error':row.severity==='warning'?'Warning':'Info')+' · '+(row.source||'Java compiler')+' · '+tabs.get(row.file).name+':'+row.line+' · '+row.message;
 button.onclick=()=>{selectTab(row.file);editor.setPosition({lineNumber:row.line,column:row.column});editor.revealLineInCenter(row.line);};get('problems').append(button);}
}
function applyDiagnostics(file,result){
 const tab=tabs.get(file);if(!tab)return;
 tab.diagnostics=result.diagnostics.filter(item=>item.path.toLowerCase()===file.toLowerCase());
 const markers=tab.diagnostics.map(item=>{const line=Math.min(tab.model.getLineCount(),Math.max(1,item.line)),max=tab.model.getLineMaxColumn(line);
 const column=Math.min(max,Math.max(1,item.column));
 return {severity:item.severity==='error'?monaco.MarkerSeverity.Error:monaco.MarkerSeverity.Warning,
 message:item.message,source:'Java compiler',startLineNumber:line,endLineNumber:line,startColumn:column,endColumn:Math.min(max,column+Math.max(1,(tab.model.getLineContent(line).slice(column-1).match(/^\w+/)||[''])[0].length))};});
 monaco.editor.setModelMarkers(tab.model,'Java compiler',markers);renderProblems();
}
function scheduleCheck(file,delay=1000){
 clearTimeout(checkTimers.get(file));const tab=tabs.get(file);if(!tab||tab.model.getLanguageId()!=='java')return;
 checkTimers.set(file,setTimeout(()=>{void checkJava(file);},delay));
}
async function checkJava(file){
 const tab=tabs.get(file);if(!tab)return;
 if(checking||javaBusy){scheduleCheck(file,400);return;}
 const version=tab.model.getVersionId();checking=true;
 try{const result=await bridge.checkJava(file,tab.model.getValue());if(tabs.has(file)&&tab.model.getVersionId()===version){applyDiagnostics(file,result);message(result.diagnostics.length?'Java check found '+result.diagnostics.length+' problem(s).':'Java check passed.');}}
 catch(error){message(error.message);}
 finally{checking=false;}
}
function showPanel(kind){
 get('bottomPanel').hidden=false;get('problems').hidden=kind!=='problems';get('terminal').hidden=kind!=='terminal';syncLayoutButtons();scheduleLayout();scheduleSession();
 if(kind==='terminal')return openTerminal();
 editorGroups?.layout();
}
async function createTerminal(name,profile=get('terminalProfile')?.value||'powershell'){
 if(terminalSessions.size>=8)throw new Error('Close a terminal tab before opening more than eight.');
 const id=crypto.randomUUID(),label=name||(profile==='cmd'?'Command Prompt ':'PowerShell ')+(++terminalSequence);
 const mount=document.createElement('div');mount.className='terminalSession';mount.dataset.terminalId=id;mount.setAttribute('role','tabpanel');mount.setAttribute('aria-label',label);
 get('terminalHosts').append(mount);
 const term=new Terminal({fontFamily:'Cascadia Code, Consolas, monospace',fontSize:13,cursorBlink:true,screenReaderMode:true,scrollback:3000,theme:{background:'#1f2429',foreground:'#c5cbd3'}});
 const addon=new FitAddon();Object.assign(term.options,terminalPreferences());term.loadAddon(addon);term.open(mount);
 const record={id,name:label,term,fit:addon,mount,live:true,profile};terminalSessions.set(id,record);
 term.onData(data=>{if(record.live)void bridge.writeTerminal(id,data).catch(error=>message(error.message));});
 try{await bridge.openTerminal(id,label,profile);}catch(error){terminalSessions.delete(id);term.dispose();mount.remove();throw error;}
 selectTerminal(id);scheduleSession();return id;
}
function renderTerminalTabs(){
 get('terminalTabs').replaceChildren();
 for(const [id,record]of terminalSessions){
  const wrapper=document.createElement('div');wrapper.className='terminalTab'+(id===activeTerminal?' active':'');
  const button=document.createElement('button');button.setAttribute('role','tab');button.setAttribute('aria-selected',String(id===activeTerminal));button.textContent=record.name+(record.live?'':' (exited)');
  button.dataset.terminalId=id;button.onclick=()=>selectTerminal(id);button.ondblclick=()=>renameTerminal(id);
  const close=document.createElement('button');close.textContent='×';close.title='Close '+record.name;close.setAttribute('aria-label','Close '+record.name);close.onclick=()=>act(()=>closeTerminalTab(id));
  wrapper.append(button,close);get('terminalTabs').append(wrapper);
 }
}
function selectTerminal(id){
 const record=terminalSessions.get(id);if(!record)return;
 activeTerminal=id;terminal=record.term;fit=record.fit;terminalOpen=record.live;
 for(const [key,item]of terminalSessions)item.mount.hidden=key!==id;
 renderTerminalTabs();scheduleLayout();if(!get('terminal').hidden)terminal.focus();scheduleSession();
}
async function closeTerminalTab(id){
 const record=terminalSessions.get(id);if(!record)return;
 if(!await bridge.closeTerminal(id))return;
 record.term.dispose();record.mount.remove();terminalSessions.delete(id);
 if(activeTerminal===id){activeTerminal=undefined;terminal=undefined;fit=undefined;terminalOpen=false;const next=terminalSessions.keys().next().value;if(next)selectTerminal(next);}
 renderTerminalTabs();scheduleSession();
}
async function openTerminal(){
 if(!terminalSessions.get(activeTerminal)?.live)await createTerminal();
 else selectTerminal(activeTerminal);
 fitTerminal();terminal?.focus();
}
function fitTerminal(){
 const record=terminalSessions.get(activeTerminal);
 if(record&&!get('terminal').hidden&&!get('bottomPanel').hidden){record.fit.fit();if(record.live)void bridge.resizeTerminal(record.id,record.term.cols,record.term.rows).catch(error=>message(error.message));}
 editorGroups?.layout();
}
bridge.onTerminalData(({id,data})=>{terminalSessions.get(id)?.term.write(data);});
bridge.onTerminalExit(({id,exitCode})=>{const record=terminalSessions.get(id);if(record){record.live=false;record.term.write('\r\n[Session ended: '+exitCode+']\r\n');if(id===activeTerminal)terminalOpen=false;renderTerminalTabs();}});
get('newTerminal').onclick=()=>act(async()=>{get('bottomPanel').hidden=false;get('problems').hidden=true;get('terminal').hidden=false;syncLayoutButtons();await createTerminal();});

get('terminalToggle').onclick=get('terminalTab').onclick=()=>act(()=>showPanel('terminal'));
get('problemsTab').onclick=()=>act(()=>showPanel('problems'));
get('hidePanel').onclick=()=>{get('bottomPanel').hidden=true;editorGroups?.layout();};
get('stopRun').onclick=()=>act(()=>bridge.stopTerminal(activeTerminal));
get('closeTerminal').onclick=()=>act(()=>closeTerminalTab(activeTerminal));
window.addEventListener('resize',fitTerminal);
get('runJava').onclick=()=>act(async()=>{
 const file=active,tab=tabs.get(file);
 if(!tab||tab.model.getLanguageId()!=='java'){message('Open or create a Java file before running.');return;}
 if(javaBusy){message('A Java launch is already in progress.');return;}
 javaBusy=true;get('runJava').disabled=true;refreshWorkbenchControls();
 try{
  if(checking){message('Waiting for the current Java check…');while(checking)await new Promise(resolve=>setTimeout(resolve,50));}
  await save();clearTimeout(checkTimers.get(file));await showPanel('terminal');if(terminalSessions.get(activeTerminal)?.profile==='cmd'){const ps=[...terminalSessions.values()].find(item=>item.profile==='powershell'&&item.live);if(ps)selectTerminal(ps.id);else await createTerminal(undefined,'powershell');}message('Compiling '+tab.name+'…');
  const result=await bridge.runJava(file,activeTerminal);
  if(tabs.has(file)&&tab.saved===tab.model.getValue())applyDiagnostics(file,result);
  if(result.success)message('Java launched in the terminal. Use Stop or Ctrl+C to stop it.');
  else{showPanel('problems');message('Fix the compiler errors before running.');}
 }finally{javaBusy=false;get('runJava').disabled=false;refreshWorkbenchControls();}
});


const menuTabs = [...document.querySelectorAll('.menuTab')];
function closeMenus(restoreFocus=false){
 const expandedTab=menuTabs.find(tab=>tab.getAttribute('aria-expanded')==='true');
 for(const tab of menuTabs){tab.setAttribute('aria-expanded','false');get(tab.getAttribute('aria-controls')).hidden=true;}
 if(restoreFocus)expandedTab?.focus();
}
function openMenu(tab,focusItem=false){
 closeMenus();tab.setAttribute('aria-expanded','true');const menu=get(tab.getAttribute('aria-controls'));menu.hidden=false;
 if(focusItem)menu.querySelector('button:not(:disabled)')?.focus();
}
for(const tab of menuTabs){
 tab.addEventListener('click',()=>{const wasOpen=tab.getAttribute('aria-expanded')==='true';closeMenus();if(!wasOpen)openMenu(tab);});
 tab.addEventListener('pointerenter',()=>{if(menuTabs.some(item=>item.getAttribute('aria-expanded')==='true'))openMenu(tab);});
 tab.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'){event.preventDefault();openMenu(tab,true);}
  else if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();const index=menuTabs.indexOf(tab);const next=menuTabs[(index+(event.key==='ArrowRight'?1:-1)+menuTabs.length)%menuTabs.length];const isOpen=tab.getAttribute('aria-expanded')==='true';next.focus();if(isOpen)openMenu(next,true);}
 });
}
for(const menu of document.querySelectorAll('.menuPopup')){
 menu.addEventListener('keydown',event=>{
  const items=[...menu.querySelectorAll('button:not(:disabled)')],index=items.indexOf(document.activeElement);
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus();
  }else if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
   event.preventDefault();const tab=menuTabs.find(item=>item.getAttribute('aria-controls')===menu.id),position=menuTabs.indexOf(tab);
   openMenu(menuTabs[(position+(event.key==='ArrowRight'?1:-1)+menuTabs.length)%menuTabs.length],true);
  }
 });
 for(const item of menu.querySelectorAll('button'))item.addEventListener('click',()=>closeMenus());
}
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.topMenu'))closeMenus();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenus(true);});
document.addEventListener('focusin',event=>{if(!event.target.closest('.topMenu'))closeMenus();});
get('menuNewFile').onclick=()=>act(()=>createItem(false));
get('menuNewFolder').onclick=()=>act(()=>createItem(true));
get('menuStopRun').onclick=()=>act(()=>bridge.stopTerminal(activeTerminal));
get('menuExplorer').onclick=()=>{view='explorer';showView();};
get('menuDashboard').onclick=()=>{view='security';showView();scheduleSession();};
get('menuProblems').onclick=()=>act(()=>showPanel('problems'));


function savedDimension(key,fallback){
 try{const value=Number(localStorage.getItem(key));return Number.isFinite(value)&&value>0?value:fallback;}catch{return fallback;}
}
function layoutBounds(){
 const shellHeight=document.querySelector('.shell').clientHeight;
 return {explorerMax:Math.max(180,Math.min(540,window.innerWidth-52-340)),panelMax:Math.max(130,shellHeight-36-170)};
}
function persistDimension(key,value){try{localStorage.setItem(key,String(value));}catch{/* Layout can still resize if storage is unavailable. */}}
function setExplorerWidth(value,persist=true){
 explorerWidth=Math.round(Math.max(180,Math.min(layoutBounds().explorerMax,value)));
 document.documentElement.style.setProperty('--explorer-width',explorerWidth+'px');
 get('explorerSplitter').setAttribute('aria-valuenow',String(explorerWidth));
 get('explorerSplitter').setAttribute('aria-valuemax',String(layoutBounds().explorerMax));
 if(persist)persistDimension('codeshield.explorerWidth',explorerWidth);
 scheduleLayout();
}
function setPanelHeight(value,persist=true){
 panelHeight=Math.round(Math.max(130,Math.min(layoutBounds().panelMax,value)));
 document.documentElement.style.setProperty('--panel-height',panelHeight+'px');
 get('panelSplitter').setAttribute('aria-valuenow',String(panelHeight));
 get('panelSplitter').setAttribute('aria-valuemax',String(layoutBounds().panelMax));
 if(persist)persistDimension('codeshield.panelHeight',panelHeight);
 scheduleLayout();
}
function scheduleLayout(){
 if(layoutFrame)return;
 layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;fitTerminal();});
}
function syncLayoutButtons(){
 document.querySelector('.appHeader').hidden=false;
 const panelVisible=!get('bottomPanel').hidden;
 get('explorerPanel').hidden=!explorerVisible;
 get('explorerSplitter').hidden=!explorerVisible;
 get('panelSplitter').hidden=!panelVisible||panelMaximized;
 get('toggleExplorer').setAttribute('aria-pressed',String(explorerVisible));
 get('quickTerminal').setAttribute('aria-pressed',String(panelVisible&&!get('terminal').hidden));
 document.querySelector('main').classList.toggle('panelMaximized',panelVisible&&panelMaximized);
 get('maximizePanel').setAttribute('aria-pressed',String(panelVisible&&panelMaximized));
 get('maximizePanel').title=panelMaximized?'Restore panel size':'Maximize panel';
 get('maximizePanel').setAttribute('aria-label',panelMaximized?'Restore panel size':'Maximize panel');
 get('maximizePanel').textContent=panelMaximized?'▾':'▴';
}
function hideBottomPanel(){
 get('bottomPanel').hidden=true;panelMaximized=false;syncLayoutButtons();scheduleLayout();scheduleSession();
}
function toggleTerminalPanel(){
 if(!get('bottomPanel').hidden&&!get('terminal').hidden){hideBottomPanel();if(editor&&active)editor.focus();}
 else return showPanel('terminal');
}
function toggleExplorerPanel(){
 explorerVisible=!explorerVisible;syncLayoutButtons();scheduleLayout();scheduleSession();
}
function resizeWithPointer(handle,kind){
 let start;
 handle.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  event.preventDefault();handle.focus();handle.setPointerCapture(event.pointerId);
  start={pointerId:event.pointerId,x:event.clientX,y:event.clientY,width:explorerWidth,height:panelHeight};
  document.body.classList.add(kind==='explorer'?'resizingColumns':'resizingRows');
 });
 handle.addEventListener('pointermove',event=>{
  if(!start||start.pointerId!==event.pointerId)return;
  if(kind==='explorer')setExplorerWidth(start.width+event.clientX-start.x,false);
  else setPanelHeight(start.height+start.y-event.clientY,false);
 });
 const finish=()=>{
  if(!start)return;
  start=undefined;document.body.classList.remove('resizingColumns','resizingRows');
  persistDimension(kind==='explorer'?'codeshield.explorerWidth':'codeshield.panelHeight',kind==='explorer'?explorerWidth:panelHeight);
 };
 handle.addEventListener('pointerup',event=>{finish();if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);});
 handle.addEventListener('pointercancel',finish);handle.addEventListener('lostpointercapture',finish);
 handle.addEventListener('dblclick',()=>{if(kind==='explorer')setExplorerWidth(240);else setPanelHeight(250);});
 handle.addEventListener('keydown',event=>{
  const step=event.shiftKey?40:10;
  if(kind==='explorer'&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
   event.preventDefault();setExplorerWidth(event.key==='Home'?180:event.key==='End'?layoutBounds().explorerMax:explorerWidth+(event.key==='ArrowRight'?step:-step));
  }else if(kind==='panel'&&['ArrowUp','ArrowDown','Home','End'].includes(event.key)){
   event.preventDefault();setPanelHeight(event.key==='Home'?130:event.key==='End'?layoutBounds().panelMax:panelHeight+(event.key==='ArrowUp'?step:-step));
  }
 });
}
get('quickTerminal').onclick=()=>act(toggleTerminalPanel);
get('toggleExplorer').onclick=toggleExplorerPanel;
get('maximizePanel').onclick=()=>{panelMaximized=!panelMaximized;syncLayoutButtons();scheduleLayout();};
get('hidePanel').onclick=hideBottomPanel;
get('menuExplorer').onclick=showExplorerPanel;
window.addEventListener('keydown',event=>{
 if(event.ctrlKey&&!event.altKey&&event.code==='Backquote'){event.preventDefault();act(toggleTerminalPanel);}
 if(event.ctrlKey&&!event.altKey&&event.code==='KeyB'){event.preventDefault();toggleExplorerPanel();}
});
window.addEventListener('resize',()=>{setExplorerWidth(explorerWidth,false);setPanelHeight(panelHeight,false);});
resizeWithPointer(get('explorerSplitter'),'explorer');
resizeWithPointer(get('panelSplitter'),'panel');
new ResizeObserver(scheduleLayout).observe(get('workbench'));
setExplorerWidth(savedDimension('codeshield.explorerWidth',240),false);
setPanelHeight(savedDimension('codeshield.panelHeight',250),false);
syncLayoutButtons();

function pathKey(value){return value.replaceAll('\\','/').toLowerCase();}
function under(file,parent){return pathKey(file)===pathKey(parent)||pathKey(file).startsWith(pathKey(parent)+'/');}
function markTreeSelection(){for(const element of document.querySelectorAll('[data-entry-path]'))element.classList.toggle('treeSelected',element.dataset.entryPath===selectedEntry?.path);}
function selectEntry(entry){selectedEntry=entry;chooseParent(entry.directory?entry.path:entry.path.slice(0,Math.max(entry.path.lastIndexOf('\\'),entry.path.lastIndexOf('/'))));markTreeSelection();}
function openExplorerContext(event,entry){
 event.preventDefault();selectEntry(entry);closeMenus();const menu=get('explorerContext');menu.hidden=false;
 menu.style.left=Math.min(event.clientX,window.innerWidth-260)+'px';menu.style.top=Math.min(event.clientY,window.innerHeight-110)+'px';get('renameEntry').focus();
}
document.addEventListener('pointerdown',event=>{if(!event.target.closest('#explorerContext'))get('explorerContext').hidden=true;});

function requestRename(){
 if(!selectedEntry||mutationBusy)return;const target={...selectedEntry};get('explorerContext').hidden=true;
 const original=[...get('tree').querySelectorAll('[data-entry-path]')].find(item=>item.dataset.entryPath===target.path);
 if(!original)return;
 beginInlineEdit(original.parentElement,original,target.name,target.directory?'Rename folder':'Rename file',name=>renameItem(target,name));
}
get('renameEntry').onclick=requestRename;
async function renameItem(renameTarget,name){
 if(mutationBusy)throw new Error('Wait for the current file operation.');mutationBusy=true;editor?.updateOptions({readOnly:true});
 try{
 const result=await bridge.rename(renameTarget.path,name);
 const remap=file=>under(file,result.previous)?result.path+file.slice(result.previous.length):file;
 const next=new Map();
 for(const [file,tab]of tabs){const changed=remap(file);if(changed!==file){security?.clear(file);clearTimeout(checkTimers.get(file));tab.path=changed;tab.name=changed.split(/[\\/]/).pop();tab.diagnostics=[];monaco.editor.setModelMarkers(tab.model,'Java compiler',[]);monaco.editor.setModelLanguage(tab.model,({java:'java',json:'json',xml:'xml',md:'markdown',js:'javascript',ts:'typescript'})[tab.name.split('.').pop().toLowerCase()]||'plaintext');}next.set(changed,tab);}
 tabs.clear();for(const pair of next)tabs.set(...pair);editorGroups?.remap(remap);
 if(active)active=remap(active);
 const folders=[...expanded].map(remap);expanded.clear();folders.forEach(folder=>expanded.add(folder));
 selectedParent=remap(selectedParent||project.path);selectedEntry={...renameTarget,path:result.path,name:result.path.split(/[\\/]/).pop()};
 await refreshTree();renderTabs();renderProblems();chooseParent(selectedParent);for(const file of tabs.keys())scheduleCheck(file);dirtyState();message('Renamed '+selectedEntry.name);
 }finally{mutationBusy=false;editor?.updateOptions({readOnly:false});}
}
async function trashSelected(){
 get('explorerContext').hidden=true;if(!selectedEntry||mutationBusy)return;const target=selectedEntry;
 if([...tabs].some(([file,tab])=>under(file,target.path)&&tab.saved!==tab.model.getValue())){message('Save or close unsaved edits in this item before deleting it.');return;}
 mutationBusy=true;editor?.updateOptions({readOnly:true});
 try{const result=await bridge.trash(target.path);if(!result.deleted)return;
 for(const [file,tab]of [...tabs])if(under(file,target.path)){clearTimeout(checkTimers.get(file));security?.clear(file);editorGroups?.forget(file);if(active===file){editor.setModel(null);active=undefined;}tab.model.dispose();tabs.delete(file);}
 if(!active&&tabs.size)selectTab(tabs.keys().next().value);
 for(const folder of [...expanded])if(under(folder,target.path))expanded.delete(folder);
 selectedEntry=undefined;chooseParent(project.path);await refreshTree();renderTabs();renderProblems();showView();dirtyState();message('Moved to Recycle Bin.');
 }finally{mutationBusy=false;editor?.updateOptions({readOnly:false});}
}
get('deleteEntry').onclick=()=>act(trashSelected);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')get('explorerContext').hidden=true;
 if(!event.target.matches('input')&&event.target.closest('#tree')&&selectedEntry){if(event.key==='F2'){event.preventDefault();requestRename();}else if(event.key==='Delete'){event.preventDefault();act(trashSelected);}}
 if(event.shiftKey&&event.altKey&&event.code==='KeyF'){event.preventDefault();act(formatDocument);}
});
monaco.languages.registerDocumentFormattingEditProvider('java',{async provideDocumentFormattingEdits(model,options,token){
 const tab=[...tabs.values()].find(item=>item.model===model);if(!tab)return [];
 const version=model.getVersionId();message('Formatting Java…');
 try{const formatted=await bridge.formatJava(tab.path,model.getValue(),formattingIndent());if(token.isCancellationRequested||model.isDisposed()||model.getVersionId()!==version)return [];message('Java formatted. Press Ctrl+Z to undo.');return [{range:model.getFullModelRange(),text:formatted}];}
 catch(error){message('Cannot format Java: '+error.message);return [];}
}});
async function formatDocument(){if(!active||tabs.get(active)?.model.getLanguageId()!=='java'){message('Open a Java file to format it.');return;}editor.focus();await editor.getAction('editor.action.formatDocument').run();}
get('menuFormat').onclick=()=>act(formatDocument);
function captureSession(keepDrafts=true){
 if(active&&tabs.has(active))tabs.get(active).position=editor.saveViewState();
 return {files:[...tabs].map(([path,tab])=>({path,position:tab.position,...(keepDrafts&&tab.saved!==tab.model.getValue()?{draft:tab.model.getValue()}:{})})),active,expanded:[...expanded],explorerVisible,view,panel:get('bottomPanel').hidden?null:get('terminal').hidden?'problems':'terminal',terminalNames:[...terminalSessions.values()].map(item=>item.name),terminalProfiles:[...terminalSessions.values()].map(item=>item.profile),editorLayout:editorGroups?.snapshot(),activeTerminalIndex:[...terminalSessions.keys()].indexOf(activeTerminal)};
}
function scheduleSession(){if(!sessionReady||restoring)return;clearTimeout(sessionTimer);sessionTimer=setTimeout(()=>{void bridge.saveSession(captureSession()).catch(error=>message('Session could not be saved: '+error.message));},350);}
bridge.onCloseRequested(options=>{clearTimeout(sessionTimer);void bridge.finishClose(captureSession(options.keepDrafts)).catch(error=>message('Could not preserve your session: '+error.message));});
async function restorePreviousSession(){
 restoring=true;
 try{
 const state=await bridge.restoreSession();if(!state)return;
 if(state.workspace){project=state.workspace;get('projectName').textContent=project.name;chooseParent(project.path);for(const folder of state.expanded||[])expanded.add(folder);await refreshTree();}
 for(const file of state.files||[]){openDocument(file);const tab=tabs.get(file.path);if(typeof file.draft==='string')tab.model.setValue(file.draft);tab.position=file.position;}
 if(state.active&&tabs.has(state.active))selectTab(state.active);
 explorerVisible=state.explorerVisible!==false;
 for(const [index,name]of (state.terminalNames||[]).entries())await createTerminal(name,state.terminalProfiles?.[index]||'powershell');
 editorGroups?.restore(state.editorLayout);
 terminalSequence=terminalSessions.size;
 const ids=[...terminalSessions.keys()];if(ids[state.activeTerminalIndex])selectTerminal(ids[state.activeTerminalIndex]);
 if(state.panel)await showPanel(state.panel);else get('bottomPanel').hidden=true;
 view=state.view==='security'?'security':'explorer';showView();syncLayoutButtons();scheduleLayout();
 message(state.warnings?.length?state.warnings.join(' '):'Previous workspace restored. Terminal tabs use fresh shells.');
 }catch(error){message('Could not restore the previous session: '+error.message);}
 finally{restoring=false;sessionReady=true;dirtyState();}
}

const profileSelect=document.createElement('select');profileSelect.id='terminalProfile';profileSelect.setAttribute('aria-label','New terminal shell');
for(const [value,label]of [['powershell','PowerShell'],['cmd','Command Prompt']]){const option=document.createElement('option');option.value=value;option.textContent=label;profileSelect.append(option);}
get('newTerminal').before(profileSelect);
const renameTerminalButton=document.createElement('button');renameTerminalButton.id='renameTerminal';renameTerminalButton.textContent='Rename';renameTerminalButton.title='Rename active terminal';
const clearTerminalButton=document.createElement('button');clearTerminalButton.id='clearTerminal';clearTerminalButton.textContent='Clear';clearTerminalButton.title='Clear terminal output';
profileSelect.before(renameTerminalButton,clearTerminalButton);
function renameTerminal(id){
 const record=terminalSessions.get(id);if(!record)return;
 const button=[...get('terminalTabs').querySelectorAll('[role=tab]')].find(item=>item.dataset.terminalId===id);if(!button||button.querySelector('input'))return;
 const input=document.createElement('input');input.className='terminalNameInput';input.value=record.name;input.maxLength=50;input.setAttribute('aria-label','Terminal name');button.replaceChildren(input);
 let done=false;const finish=save=>{if(done)return;done=true;const name=input.value.trim();if(save&&name){record.name=name;void bridge.renameTerminal(id,name).catch(error=>message(error.message));scheduleSession();}renderTerminalTabs();};
 input.onclick=event=>event.stopPropagation();input.onkeydown=event=>{event.stopPropagation();if(event.key==='Enter'){event.preventDefault();finish(true);}if(event.key==='Escape'){event.preventDefault();finish(false);}};
 input.onblur=()=>finish(true);input.focus();input.select();
}
renameTerminalButton.onclick=()=>renameTerminal(activeTerminal);
clearTerminalButton.onclick=()=>{terminalSessions.get(activeTerminal)?.term.clear();};

installJavaSuggestions(monaco,bridge,message);
installWorkbenchControls({
 editors:()=>editorGroups?.instances()||[],editor:()=>editor,current:()=>{const tab=tabs.get(active);return tab?{name:tab.name,java:tab.model.getLanguageId()==='java'}:null;},
 busy:()=>javaBusy,models:()=>[...tabs.values()].map(tab=>tab.model),terminals:()=>[...terminalSessions.values()],
 setView:value=>{view=value;showView();scheduleLayout();scheduleSession();},
 layout:scheduleLayout,notify:message,closeMenus,
 action:id=>get(id)?.click(),toggleTerminal:toggleTerminalPanel,
 newTerminal:async()=>{get('bottomPanel').hidden=false;get('problems').hidden=true;get('terminal').hidden=false;syncLayoutButtons();await createTerminal();}
});
const splitButton=document.createElement('button');splitButton.id='splitEditor';splitButton.textContent='Split Editor';splitButton.title='Split editor right (Ctrl+backslash)';splitButton.onclick=()=>{view='explorer';ensureEditors();editorGroups.split();showView();};
const joinButton=document.createElement('button');joinButton.id='joinEditor';joinButton.textContent='Single Editor';joinButton.title='Merge editor groups';joinButton.onclick=()=>editorGroups?.closeSplit();
get('editorSettings').before(splitButton,joinButton);
window.addEventListener('keydown',event=>{if(event.ctrlKey&&event.code==='Backslash'){event.preventDefault();if(!document.querySelector('dialog[open]')){ensureEditors();editorGroups.split();}}},true);
const sidebarNav=document.querySelector('.shell > nav');sidebarNav.classList.add('sidebarNavigation');document.querySelector('.shell').prepend(sidebarNav);
const sidebarCommands=document.createElement('button');sidebarCommands.id='sidebarCommands';sidebarCommands.title='Commands (Ctrl+Shift+P)';sidebarCommands.setAttribute('aria-label','Commands');sidebarCommands.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';sidebarCommands.onclick=()=>get('commandCenter').click();sidebarNav.append(sidebarCommands,get('editorSettings'));
get('explorerNav').innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 5h7l2 3h9v12H3z"/></svg>';
const layoutTools=document.querySelector('.layoutTools');document.querySelector('.appHeader').append(layoutTools);layoutTools.prepend(get('editorRun'),get('splitEditor'),get('joinEditor'));document.querySelector('.editorToolbar').hidden=true;
get('splitEditor').setAttribute('aria-label','Split editor right');get('splitEditor').innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M12 4v16"/></svg>';
get('joinEditor').setAttribute('aria-label','Merge editor groups');get('joinEditor').innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="m10 9-3 3 3 3m4-6 3 3-3 3"/></svg>';
get('editorRun').setAttribute('aria-label','Run Java');get('editorRun').innerHTML='<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2v12l10-6z"/></svg>';

security=createSecurityWorkspace(monaco,bridge,{
 tabs:()=>tabs,editor:()=>editor,project:()=>project,
 current:()=>{const tab=tabs.get(active);return tab?{path:tab.path,name:tab.name}:null;},
 notify:message,problems:renderProblems,
 compile:async(file,code)=>{while(checking||javaBusy)await new Promise(resolve=>setTimeout(resolve,100));checking=true;try{return await bridge.checkJava(file,code);}finally{checking=false;}},
 view:value=>{view=value;showView();scheduleLayout();},
 jump:(file,line)=>{if(!tabs.has(file))return;selectTab(file);editor.setPosition({lineNumber:Math.min(line,tabs.get(file).model.getLineCount()),column:1});editor.revealLineInCenter(line);},
 prepare:async file=>{const tab=tabs.get(file);if(!tab)throw new Error('The Java file was closed.');const snapshot=tab.model.getValue();await bridge.save(file,snapshot);tab.saved=snapshot;renderTabs();dirtyState();return snapshot;},
 saved:(file,text)=>{const tab=tabs.get(file);if(tab)tab.saved=text;renderTabs();dirtyState();scheduleCheck(file,100);}
});
void restorePreviousSession();


