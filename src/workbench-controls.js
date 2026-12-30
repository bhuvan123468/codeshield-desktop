
const defaults={fontSize:14,tabSize:4,wordWrap:false,minimap:false,lineNumbers:true,suggestions:true,terminalFontSize:13,fontFamily:'Cascadia Code'};
let preferences={...defaults},hooks;
try{const saved=JSON.parse(localStorage.getItem('codeshield.preferences')||'{}');for(const key of Object.keys(defaults))if(typeof saved[key]===typeof defaults[key])preferences[key]=saved[key];}catch{}
preferences.fontSize=Math.max(11,Math.min(24,preferences.fontSize));
preferences.tabSize=[2,4,8].includes(preferences.tabSize)?preferences.tabSize:4;
preferences.terminalFontSize=Math.max(11,Math.min(20,preferences.terminalFontSize));
if(!['Cascadia Code','Consolas','Courier New'].includes(preferences.fontFamily))preferences.fontFamily=defaults.fontFamily;
export function applyEditorPreferences(editor){
 if(!editor)return;
 editor.updateOptions({fontSize:preferences.fontSize,fontFamily:preferences.fontFamily+', Consolas, monospace',wordWrap:preferences.wordWrap?'on':'off',minimap:{enabled:preferences.minimap},lineNumbers:preferences.lineNumbers?'on':'off',quickSuggestions:preferences.suggestions,suggestOnTriggerCharacters:preferences.suggestions,tabSize:preferences.tabSize,insertSpaces:true});
 editor.getModel()?.updateOptions({tabSize:preferences.tabSize,insertSpaces:true});
}
export function formattingIndent(){return preferences.tabSize;}
export function terminalPreferences(){return {fontSize:preferences.terminalFontSize,fontFamily:preferences.fontFamily+', Consolas, monospace'};}
export function refreshWorkbenchControls(){
 if(!hooks)return;
 const current=hooks.current();
 document.getElementById('editorRun').disabled=!current?.java||hooks.busy();
 document.getElementById('editorRun').title=current?.java?'Save and run '+current.name+' (Ctrl+F5)':'Open a Java file to run it';
}
export function installWorkbenchControls(context){
 hooks=context;const get=id=>document.getElementById(id);
 const toolbar=document.createElement('div');toolbar.className='editorToolbar';
 toolbar.innerHTML='<div><button id="editorRun" class="editorRun" disabled><svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2v12l10-6z"/></svg> Run Java</button><button id="editorSettings" title="Open Settings (Ctrl+,)" aria-label="Open Settings">⚙</button></div>';
 document.querySelector('main').prepend(toolbar);
 const paletteButton=document.createElement('button');paletteButton.id='commandCenter';paletteButton.title='Command Palette (Ctrl+Shift+P)';paletteButton.innerHTML='<span>⌕</span><span>Search commands…</span><kbd>Ctrl+Shift+P</kbd>';
 document.querySelector('.menuBar').after(paletteButton);
 document.querySelector('.appHeader .subtitle').hidden=true;
 const settings=document.createElement('section');settings.id='settings';settings.hidden=true;
 settings.innerHTML='<div class="settingsHeader"><div><div class="eyebrow">MAKE IT YOURS</div><h1>Settings</h1><p>Changes apply immediately and stay on this computer.</p></div><button id="closeSettings" aria-label="Close Settings">×</button></div><div class="settingsGroup"><h2>Editor</h2><label class="settingRow"><span>Font size<small>Size of the code in the editor.</small></span><select id="prefFontSize"></select></label><label class="settingRow"><span>Font family<small>Uses the font if installed on your computer.</small></span><select id="prefFontFamily"></select></label><label class="settingRow"><span>Indent size<small>Number of spaces in each indent.</small></span><select id="prefTabSize"></select></label><label class="settingRow"><span>Word wrap<small>Keep long lines within the editor.</small></span><input id="prefWordWrap" type="checkbox"></label><label class="settingRow"><span>Minimap<small>Show a miniature overview of your code.</small></span><input id="prefMinimap" type="checkbox"></label><label class="settingRow"><span>Line numbers</span><input id="prefLineNumbers" type="checkbox"></label><label class="settingRow"><span>Automatic suggestions<small>Ctrl+Space can still request suggestions manually.</small></span><input id="prefSuggestions" type="checkbox"></label></div><div class="settingsGroup"><h2>Terminal</h2><label class="settingRow"><span>Font size<small>Applies to open and new terminal tabs.</small></span><select id="prefTerminalFontSize"></select></label></div><div class="settingsFoot"><span id="settingsStatus" role="status">Saved locally</span><button id="resetSettings">Reset settings</button></div>';
 get('workbench').append(settings);
 function options(id,values){for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=value;get(id).append(option);}}
 options('prefFontSize',Array.from({length:14},(_,i)=>i+11));options('prefTabSize',[2,4,8]);options('prefTerminalFontSize',Array.from({length:10},(_,i)=>i+11));options('prefFontFamily',['Cascadia Code','Consolas','Courier New']);
 const fields={fontSize:'prefFontSize',fontFamily:'prefFontFamily',tabSize:'prefTabSize',wordWrap:'prefWordWrap',minimap:'prefMinimap',lineNumbers:'prefLineNumbers',suggestions:'prefSuggestions',terminalFontSize:'prefTerminalFontSize'};
 function populate(){for(const [key,id]of Object.entries(fields)){if(typeof defaults[key]==='boolean')get(id).checked=preferences[key];else get(id).value=preferences[key];}}
 function persist(next){try{localStorage.setItem('codeshield.preferences',JSON.stringify(next));preferences=next;(hooks.editors?.()||[hooks.editor()]).forEach(applyEditorPreferences);hooks.models().forEach(model=>model.updateOptions({tabSize:preferences.tabSize,insertSpaces:true}));hooks.terminals().forEach(record=>{record.term.options.fontSize=preferences.terminalFontSize;record.term.options.fontFamily=terminalPreferences().fontFamily;});hooks.layout();get('settingsStatus').textContent='Saved locally';}catch(error){get('settingsStatus').textContent='Could not save settings: '+error.message;populate();}}
 for(const [key,id]of Object.entries(fields))get(id).onchange=()=>persist({...preferences,[key]:typeof defaults[key]==='boolean'?get(id).checked:typeof defaults[key]==='number'?Number(get(id).value):get(id).value});
 get('resetSettings').onclick=()=>{persist({...defaults});populate();};populate();
 const showSettings=()=>{hooks.setView('settings');get('closeSettings').focus();};
 get('editorSettings').onclick=showSettings;get('closeSettings').onclick=()=>{hooks.setView('explorer');hooks.editor()?.focus();};
 get('editorRun').onclick=()=>hooks.action('runJava');
 const dialog=document.createElement('dialog');dialog.id='commandPalette';
 dialog.innerHTML='<div class="paletteInputRow"><span aria-hidden="true">›</span><input id="commandInput" type="text" placeholder="Type a command…" autocomplete="off" role="combobox" aria-label="Command Palette" aria-autocomplete="list" aria-expanded="true" aria-controls="commandResults"></div><div id="commandResults" role="listbox" aria-label="Commands"></div><div class="paletteFooter"><span>↑ ↓ to choose</span><span>Enter to run · Esc to close</span></div>';
 document.body.append(dialog);
 let selected=0,filtered=[],previousFocus;
 const commands=[
 ['Split Editor Right','splitEditor','View','Ctrl+backslash'],['Single Editor','joinEditor','View'],['Clear Terminal','clearTerminal','Terminal'],['Rename Terminal','renameTerminal','Terminal'],['Open File…','openFile','File'],['Open Folder…','openFolder','File'],['New File…','menuNewFile','File'],['New Folder…','menuNewFolder','File'],['Save','save','File','Ctrl+S'],['Format Document','menuFormat','Editor','Shift+Alt+F'],['Run Java','runJava','Java','Ctrl+F5'],['Stop Running Program','menuStopRun','Java'],['Toggle Terminal',()=>hooks.toggleTerminal(),'View','Ctrl+backtick'],['New Terminal',()=>hooks.newTerminal(),'Terminal'],['Show Problems','menuProblems','View'],['Show Explorer','menuExplorer','View'],['CodeShield Dashboard','menuDashboard','View'],['Scan Java File','engineScan','CodeShield'],['Scan Project','securityProject','CodeShield'],['Scan History','securityHistory','CodeShield'],['Compare Scans','securityCompare','CodeShield'],['Export CSV Report','securityExport','CodeShield'],['Patch History','securityPatches','CodeShield'],['Ignored Findings','securityIgnored','CodeShield'],['Undo Last Fix','securityUndo','CodeShield'],['Auto-Fix and Validate','engineFix','CodeShield'],['Open Settings',showSettings,'Preferences','Ctrl+,'],['Reset Editor Settings',()=>{showSettings();get('resetSettings').focus();},'Preferences']];
 function execute(){const command=filtered[selected];if(!command)return;dialog.close();if(typeof command[1]==='function')Promise.resolve(command[1]()).catch(error=>hooks.notify(error.message));else hooks.action(command[1]);}
 function render(){
 const query=get('commandInput').value.replace(/^>/,'').trim().toLowerCase();filtered=commands.filter(command=>(command[0]+' '+command[2]).toLowerCase().includes(query));selected=Math.max(0,Math.min(selected,filtered.length-1));get('commandResults').replaceChildren();
 if(!filtered.length){const empty=document.createElement('p');empty.className='paletteEmpty';empty.textContent='No matching commands';get('commandResults').append(empty);get('commandInput').removeAttribute('aria-activedescendant');}
 filtered.forEach((command,index)=>{const row=document.createElement('div');row.className='commandOption'+(index===selected?' selected':'');row.id='commandOption'+index;row.setAttribute('role','option');row.setAttribute('aria-selected',String(index===selected));
 const label=document.createElement('span');label.textContent=command[2]+': '+command[0];const key=document.createElement('kbd');key.textContent=command[3]||'';row.append(label,key);row.onpointerdown=event=>event.preventDefault();row.onclick=()=>{selected=index;execute();};get('commandResults').append(row);
 if(index===selected){get('commandInput').setAttribute('aria-activedescendant',row.id);row.scrollIntoView({block:'nearest'});}
 });
 }
 function openPalette(){if(document.querySelector('dialog[open]'))return;previousFocus=document.activeElement;hooks.closeMenus();get('explorerContext').hidden=true;get('commandInput').value='';selected=0;dialog.showModal();render();get('commandInput').focus();}
 dialog.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus();});
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
 get('commandInput').oninput=()=>{selected=0;render();};
 get('commandInput').onkeydown=event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();selected=filtered.length?(selected+(event.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length:0;render();}else if(event.key==='Enter'){event.preventDefault();execute();}};
 paletteButton.onclick=openPalette;
 window.addEventListener('keydown',event=>{
 if((event.ctrlKey&&event.shiftKey&&event.code==='KeyP')||event.key==='F1'){event.preventDefault();event.stopImmediatePropagation();if(!dialog.open)openPalette();}
 else if(event.ctrlKey&&event.code==='Comma'){event.preventDefault();event.stopImmediatePropagation();if(!document.querySelector('dialog[open]'))showSettings();}
 else if(event.ctrlKey&&event.key==='F5'){event.preventDefault();event.stopImmediatePropagation();if(!document.querySelector('dialog[open]'))hooks.action('runJava');}
 },true);
 refreshWorkbenchControls();
}
