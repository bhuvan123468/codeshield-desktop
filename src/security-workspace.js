
import {createDashboardView} from './dashboard-view.js';
import {createSecurityTools} from './security-tools.js';

export function patchReviewReasons(candidate){
 const reasons=[];
 if(candidate.status!=='SAFE')reasons.push('Backend status: '+candidate.status+'.');
 if(!Number.isFinite(candidate.safetyScore)||candidate.safetyScore<0||candidate.safetyScore>100){
  reasons.push('The backend did not report a valid safety score.');
 }else if(candidate.safetyScore<80)reasons.push('Safety score '+candidate.safetyScore+'/100 is below 80.');
 if(candidate.originalVulnerabilityFixed!==true)reasons.push('The backend did not confirm that the original vulnerability was fixed.');
 if(!Number.isInteger(candidate.vulnerabilitiesFound)||candidate.vulnerabilitiesFound<0){
  reasons.push('The backend did not report a valid remaining findings count.');
 }else if(candidate.vulnerabilitiesFound>0){
  reasons.push(candidate.vulnerabilitiesFound+' security finding(s) remain.');
 }
 if(candidate.compilation?.success!==true){
  const diagnostic=candidate.compilation?.message||candidate.compilation?.diagnostics?.map(item=>'Line '+(item.line||'?')+': '+item.message).join(' · ')||'Java compiler check was unavailable.';
  reasons.push('Java compilation: '+diagnostic);
 }
 return reasons;
}

export function createSecurityWorkspace(monaco,bridge,hooks){
 const get=id=>document.getElementById(id),results=new Map(),reports=new Map(),references=new Map();let job,patch,diff,originalModel,modifiedModel,online=false,extras,visual;
 const dashboard=get('security');
 dashboard.innerHTML='<div class="securityHeading"><div><div class="eyebrow">CODESHIELD ENGINE</div><h1>Security Dashboard</h1></div><button id="engineRefresh">Check connection</button></div><div id="engineConnection" class="engineConnection"><i></i><span>Checking backend…</span></div><p id="engineFile">Open a Java file to begin.</p><div class="engineActions"><button id="engineScan" class="primary">Scan file</button><button id="engineFix">Auto-fix and validate</button><button id="engineViewPatch" hidden>Review patch</button></div><div id="engineProgress" role="status" hidden><span class="engineSpinner"></span><span id="engineProgressText"></span><button id="engineCancel">Cancel</button></div><p id="engineMessage" role="status"></p><div class="card"><h2>Latest scan findings</h2><div id="engineFindings"></div></div><div class="card" id="engineSavedResult" hidden><p id="engineSavedFile"></p><div id="engineSavedBadge" class="engineBadge"></div><h2 id="engineSavedScore"></h2><p id="engineSavedDetails"></p><p id="engineSavedReason" class="patchReason"></p><p class="muted">This score is for the code saved on disk, checked without generating a new AI fix.</p></div><div class="card" id="engineResult" hidden><p id="engineResultFile"></p><div id="engineBadge" class="engineBadge"></div><h2 id="engineScore"></h2><p id="engineValidation"></p><p id="engineReviewReason" class="patchReason"></p><p class="muted">The score comes from your engine’s vulnerability checks. Review the diff and test the program before applying.</p></div>';
 const review=document.createElement('section');review.id='patchReview';review.hidden=true;
 review.innerHTML='<div class="patchHeading"><div><div class="eyebrow">PATCH REVIEW · ORIGINAL / PROPOSED</div><h2 id="patchTitle"></h2><p id="patchScore"></p><p id="patchJavaCheck"></p><p id="patchNameCorrection"></p><p id="patchReviewReason" class="patchReason"></p></div><div><button id="patchApply" class="primary">Apply Fix</button><button id="patchDiscard">Discard</button></div></div><div id="patchErrorList" hidden></div><div class="patchFileLabels"><span id="patchOriginalName"></span><span id="patchProposedName"></span></div><div id="patchDiff"></div>';
 get('workbench').append(review);
 const footer=document.querySelector('footer span:nth-child(2)');footer.id='securityStatus';footer.title='Open CodeShield Dashboard';footer.onclick=()=>hooks.view('security');footer.tabIndex=0;footer.onkeydown=event=>{if(event.key==='Enter')hooks.view('security');};
 function say(text){text=String(text).replace(/^Error invoking remote method '[^']+': Error: /,'');get('engineMessage').textContent=text;hooks.notify(text);}

 function renderSavedReport(file){
  const report=reports.get(file?.path);get('engineSavedResult').hidden=!report;if(!report)return;
  const {validation,compilation,findings}=report;
  const reasons=patchReviewReasons({...validation,compilation}),safe=reasons.length===0&&findings.length===0;
  get('engineSavedFile').textContent='Current saved file · '+file.name;
  get('engineSavedBadge').textContent=safe?'SAFE':compilation?.success!==true?'JAVA ERROR':findings.length?'FINDINGS REMAIN':validation.status;
  get('engineSavedBadge').className='engineBadge '+(safe?'safe':validation.safetyScore>=50?'review':'unsafe');
  get('engineSavedScore').textContent='Current file score: '+validation.safetyScore+' / 100';
  get('engineSavedDetails').textContent=findings.length+' current finding(s) · Java check: '+(compilation?.success?'passed':'needs review')+' · Checked '+new Date(report.checkedAt).toLocaleTimeString();
  get('engineSavedReason').textContent=reasons.join(' ');
 }
 function refresh(){
  extras?.refresh();const file=hooks.current(),rows=results.get(file?.path)||[];renderSavedReport(file);get('engineFile').textContent=file?file.name:'Open a Java file to begin.';
  get('engineScan').disabled=Boolean(job);get('engineFix').disabled=Boolean(job);get('engineViewPatch').hidden=!patch;get('engineResult').hidden=!patch||patch.filePath!==file?.path;
  footer.textContent=(online?'CodeShield':'Backend offline')+' · '+rows.length+' issue'+(rows.length===1?'':'s');
  visual?.update({file,rows,report:reports.get(file?.path),busy:Boolean(job),online});
 }
 async function status(){try{const state=await bridge.engineStatus();online=state.online;get('engineConnection').classList.toggle('online',online);get('engineConnection').querySelector('span').textContent=online?'Backend connected · '+state.url:'Backend offline';refresh();}catch{online=false;get('engineConnection').querySelector('span').textContent='Backend offline';refresh();}}
 function clear(file){extras?.clear(file);reports.delete(file);if(results.has(file)){results.delete(file);const tab=hooks.tabs().get(file);if(tab&&!tab.model.isDisposed())monaco.editor.setModelMarkers(tab.model,'CodeShield',[]);hooks.problems();}if(patch?.filePath===file){discard(false);say('The file changed. Generate a new patch for the updated code.');}refresh();}
 function applyFindings(file,findings){
  extras?.rememberRows(file,findings);findings=extras?extras.visible(findings):findings;results.set(file,findings);const tab=hooks.tabs().get(file);if(!tab){refresh();return;}
  monaco.editor.setModelMarkers(tab.model,'CodeShield',findings.map(row=>{
   const line=Math.min(tab.model.getLineCount(),Math.max(1,row.lineNumber)),text=tab.model.getLineContent(line),start=Math.max(1,text.search(/\S/)+1),end=Math.max(start+1,text.trimEnd().length+1);
   return {source:'CodeShield',severity:['HIGH','CRITICAL'].includes(row.severity)?monaco.MarkerSeverity.Error:row.severity==='MEDIUM'?monaco.MarkerSeverity.Warning:monaco.MarkerSeverity.Info,message:row.vulnerabilityType+' · CVSS '+row.cvssScore+(row.cweId?' · '+row.cweId:'')+(row.description?'\n'+row.description:''),startLineNumber:line,endLineNumber:line,startColumn:start,endColumn:end};
  }));hooks.problems();refresh();
 }
 function discard(navigate=true){
  patch=undefined;get('engineResult').hidden=true;diff?.dispose();diff=undefined;originalModel?.dispose();modifiedModel?.dispose();originalModel=modifiedModel=undefined;get('engineViewPatch').hidden=true;if(navigate)hooks.view('security');
 }
 function showPatch(candidate){
  discard(false);patch=candidate;
  const reasons=patchReviewReasons(candidate),safe=reasons.length===0;
  get('engineResultFile').textContent='Proposed patch · '+candidate.name;
  get('engineReviewReason').textContent=reasons.length?'Why review is needed: '+reasons.join(' '):'All engine and Java compilation checks passed.';
  get('patchReviewReason').textContent=reasons.length?'Apply Anyway because: '+reasons.join(' '):'All checks passed. Review the diff before applying.';
  get('patchNameCorrection').textContent=candidate.nameCorrection?'Preserved filename: renamed generated '+candidate.nameCorrection.from+' to '+candidate.nameCorrection.to+' before validation.':'Class name preserved for '+candidate.name+'.';
  get('patchOriginalName').textContent='Original · '+candidate.name;get('patchProposedName').textContent='Proposed · '+candidate.name;
  get('engineResult').hidden=false;get('engineBadge').textContent=safe?'SAFE':candidate.status==='UNSAFE'?'UNSAFE':'NEEDS REVIEW';get('engineBadge').className='engineBadge '+(safe?'safe':candidate.safetyScore>=50?'review':'unsafe');
  get('engineScore').textContent='Safety score: '+candidate.safetyScore+' / 100';
  get('engineValidation').textContent='Original vulnerability '+(candidate.originalVulnerabilityFixed?'fixed':'not confirmed fixed')+' · Remaining findings: '+candidate.vulnerabilitiesFound;
  get('patchTitle').textContent=candidate.targetedVulnerability+' · '+candidate.name;
  get('patchScore').textContent='Engine: '+candidate.status+' · Safety '+candidate.safetyScore+'/100 · CVSS '+candidate.originalCvssScore;
  get('patchJavaCheck').textContent=candidate.compilation?.success?'Java compiler check passed.':'Java compiler check needs review: '+String(candidate.compilation?.message||candidate.compilation?.diagnostics?.map(item=>item.message).join(' · ')||'Check unavailable').slice(0,500);
  get('patchApply').textContent=safe?'Apply Fix':'Apply Anyway';get('patchApply').disabled=false;
  hooks.view('patch');
  originalModel=monaco.editor.createModel(candidate.original,'java');modifiedModel=monaco.editor.createModel(candidate.fixedCode,'java');
  diff=monaco.editor.createDiffEditor(get('patchDiff'),{theme:'codeshield',occurrencesHighlight:'off',readOnly:true,originalEditable:false,automaticLayout:true,renderSideBySide:true,minimap:{enabled:false},scrollBeyondLastLine:false});
  diff.setModel({original:originalModel,modified:modifiedModel});

  const diagnostics=candidate.compilation?.diagnostics||[];
  monaco.editor.setModelMarkers(modifiedModel,'CodeShield patch compiler',diagnostics.filter(item=>!item.path||item.path.replace(/\\/g,'/').toLowerCase()===candidate.filePath.replace(/\\/g,'/').toLowerCase()).map(item=>{
   const line=Math.max(1,Math.min(modifiedModel.getLineCount(),item.line||1)),max=modifiedModel.getLineMaxColumn(line),start=Math.min(max,Math.max(1,item.column||1));
   return {source:'Java compiler (AI proposal)',severity:item.severity==='warning'?monaco.MarkerSeverity.Warning:monaco.MarkerSeverity.Error,message:item.message,startLineNumber:line,endLineNumber:line,startColumn:start,endColumn:Math.min(max,start+Math.max(1,(modifiedModel.getLineContent(line).slice(start-1).match(/^\w+/)||[''])[0].length))};
  }));
  get('patchErrorList').replaceChildren();get('patchErrorList').hidden=diagnostics.length===0;
  for(const item of diagnostics){
   const button=document.createElement('button');button.className='patchErrorItem';button.textContent='AI proposal · Line '+item.line+': '+item.message;button.onclick=()=>{const editor=diff.getModifiedEditor(),line=Math.max(1,Math.min(modifiedModel.getLineCount(),item.line||1));editor.setPosition({lineNumber:line,column:1});editor.revealLineInCenter(line);editor.focus();};get('patchErrorList').append(button);
  }

refresh();
 }
 async function run(action,target,filePath){
  if(job||extras?.busy()){say('A CodeShield operation is already running.');return;}
  const selected=filePath?hooks.tabs().get(filePath):null;const current=selected?{path:selected.path,name:selected.name}:hooks.current();if(!current?.path.toLowerCase().endsWith('.java')){say('Open a Java file before running CodeShield.');return;}
  discard(false);if(action==='scan')reports.delete(current.path);hooks.view('security');
  const id=crypto.randomUUID();job={id,filePath:current.path};get('engineProgress').hidden=false;get('engineProgressText').textContent=action==='fix'?'Scanning, generating and validating the patch…':'Scanning Java file…';get('engineMessage').textContent='';refresh();
  try{
   const original=await hooks.prepare(current.path);if(job?.cancelled){say('CodeShield operation cancelled.');return;}
   const response=await bridge.engineRun({id,action,filePath:current.path,original,target,referenceType:references.get(current.path)});
   if(!job||job.id!==id)return;
   const tab=hooks.tabs().get(current.path);
   if(!tab||tab.model.getValue()!==original){say('The file changed during the request. Run CodeShield again on its current contents.');return;}
   online=true;get('engineConnection').classList.add('online');get('engineConnection').querySelector('span').textContent='Backend connected';
   response.findings=await extras.prepareRows(current.path,response.findings,original);if(tab.model.isDisposed()||tab.model.getValue()!==original){say('The file changed. Scan again.');return;}applyFindings(current.path,response.findings);
   if(action==='fix'&&response.fixedCode){references.set(current.path,response.targetedVulnerability);get('engineProgressText').textContent='Checking the proposed Java…';let compilation;try{compilation=await hooks.compile(current.path,response.fixedCode);}catch(error){compilation={success:false,diagnostics:[],message:error.message};}if(job?.cancelled){say('CodeShield operation cancelled.');return;}if(tab.model.isDisposed()||tab.model.getValue()!==original){say('The file changed. Generate a new patch.');return;}extras.record(current.path,{findings:response.findings});showPatch({...response,original,name:tab.name,compilation});say('Patch generated and validated. Review the differences before applying.');}

   else {
    if(action==='scan'&&response.validation){
     get('engineProgressText').textContent='Checking Java and updating the saved-file score…';
     let compilation;try{compilation=await hooks.compile(current.path,original);}catch(error){compilation={success:false,message:error.message,diagnostics:[]};}
     if(job?.cancelled){say('CodeShield operation cancelled.');return;}
     if(tab.model.isDisposed()||tab.model.getValue()!==original){say('The file changed. Scan again for a current score.');return;}
     extras.record(current.path,response,compilation);reports.set(current.path,{validation:response.validation,compilation,findings:response.findings,checkedAt:response.checkedAt});
     if(response.referenceType!=='No original vulnerability')references.set(current.path,response.referenceType);
     say('Scan completed: '+response.findings.length+' finding(s). Current file score: '+response.validation.safetyScore+'/100.');
    }else say(response.status==='NO_VULNERABILITIES_FOUND'?'No current vulnerabilities to fix.':'Scan completed: '+response.findings.length+' finding(s).');
   }

  }catch(error){say(error.message);void status();}
  finally{job=undefined;get('engineProgress').hidden=true;refresh();}
 }
 async function applyPatch(){
  if(job||extras?.busy()){say('Wait for the CodeShield operation before applying a patch.');return;}
  const candidate=patch;if(!candidate)return;
  const tab=hooks.tabs().get(candidate.filePath);
  if(!tab||tab.model.getValue()!==candidate.original){say('The original file changed. Discard this patch and generate a new one.');return;}
  if(patchReviewReasons(candidate).length&&!confirm('This patch needs review or has Java compiler errors. Apply it anyway after reviewing the diff?'))return;
  get('patchApply').disabled=true;
  try{
   const disk=await bridge.read(candidate.filePath);if(tab.model.isDisposed()||tab.model.getValue()!==candidate.original)throw new Error('The file changed while preparing to apply. Generate a new patch.');if(disk.text!==candidate.original)throw new Error('The file changed on disk. The patch has not been applied.');
   hooks.jump(candidate.filePath,1);const editor=hooks.editor();editor.pushUndoStop();editor.executeEdits('CodeShield',[{range:tab.model.getFullModelRange(),text:candidate.fixedCode}]);editor.pushUndoStop();
   const applied=tab.model.getValue();await bridge.save(candidate.filePath,applied);hooks.saved(candidate.filePath,applied);extras.applied(candidate);discard(false);hooks.view('security');say('Fix applied and saved. Re-scanning…');await run('scan');
  }catch(error){say(error.message);}finally{get('patchApply').disabled=false;}
 }
 extras=createSecurityTools(bridge,{...hooks,rows:file=>results.get(file)||[],busy:()=>Boolean(job),publish:applyFindings,scan:file=>run('scan',undefined,file)});
 visual=createDashboardView({jump:hooks.jump,findingActions:(parent,row,file)=>extras.findingActions(parent,row,file),scans:()=>extras.scans()});
 get('engineScan').onclick=()=>run('scan');get('engineFix').onclick=()=>run('fix');get('engineCancel').onclick=()=>{if(job){job.cancelled=true;void bridge.engineCancel(job.id);get('engineProgressText').textContent='Cancelling…';}};get('engineRefresh').onclick=status;get('engineViewPatch').onclick=()=>hooks.view('patch');
 get('patchDiscard').onclick=()=>{if(patch)extras.patchDecision(patch,'Discarded');discard();say('Patch discarded.');};get('patchApply').onclick=()=>{void applyPatch();};
 monaco.editor.registerCommand('codeshield.autoFix',(_accessor,target)=>{void run('fix',target);});
 monaco.languages.registerCodeActionProvider('java',{provideCodeActions(model,range,context){const marker=context.markers.find(item=>item.source==='CodeShield');if(!marker)return {actions:[],dispose(){}};const tab=[...hooks.tabs().values()].find(item=>item.model===model);const row=results.get(tab?.path)?.find(item=>item.lineNumber===marker.startLineNumber);return {actions:row?[{title:'CodeShield: Auto-Fix and Validate',kind:'quickfix',diagnostics:[marker],command:{id:'codeshield.autoFix',title:'CodeShield: Auto-Fix and Validate',arguments:[{lineNumber:row.lineNumber,vulnerabilityType:row.vulnerabilityType}]}}]:[],dispose(){}};}});
 const connection=document.createElement('div');connection.className='settingsGroup engineSettings';
 connection.innerHTML='<h2>CodeShield connection</h2><label class="settingRow"><span>Backend URL</span><input id="engineBackendUrl" type="url"></label><label class="settingRow"><span>AI provider<small>Matches the provider used by your backend.</small></span><select id="engineProvider"><option value="ollama">Local Ollama</option><option value="backend">Backend-managed API</option></select></label><label class="settingRow"><span>Ollama URL</span><input id="engineOllamaUrl" type="url"></label><label class="settingRow"><span>Request timeout (seconds)</span><input id="engineTimeout" type="number" min="5" max="600"></label><button id="engineSaveSettings">Save connection</button><p id="engineSettingsMessage" role="status"></p>';
 get('settings').append(connection);
 async function loadSettings(){try{const config=await bridge.engineSettings();get('engineBackendUrl').value=config.backendUrl;get('engineOllamaUrl').value=config.ollamaUrl;get('engineTimeout').value=config.timeoutSeconds;get('engineProvider').value=config.aiProvider;}catch(error){get('engineSettingsMessage').textContent=error.message;}}
 get('engineSaveSettings').onclick=async()=>{try{await bridge.engineSettings({backendUrl:get('engineBackendUrl').value,ollamaUrl:get('engineOllamaUrl').value,timeoutSeconds:Number(get('engineTimeout').value),aiProvider:get('engineProvider').value});get('engineSettingsMessage').textContent='Connection saved.';await status();}catch(error){get('engineSettingsMessage').textContent=error.message;}};
 void loadSettings();void status();refresh();
 return {refresh,clear,onSaved:file=>extras.onSaved(file),scan:()=>run('scan'),fix:()=>run('fix'),rows:()=>[...results].flatMap(([file,list])=>list.map(row=>({file,line:row.lineNumber,column:1,severity:['CRITICAL','HIGH'].includes(row.severity)?'error':row.severity==='MEDIUM'?'warning':'information',message:row.vulnerabilityType+' · CVSS '+row.cvssScore,source:'CodeShield'})))};
}
