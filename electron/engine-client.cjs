const {preserveIdentity}=require('./java-identity.cjs');

const defaults=Object.freeze({backendUrl:'http://127.0.0.1:8080',ollamaUrl:'http://127.0.0.1:11434',timeoutSeconds:120,aiProvider:'ollama'});
function normalizeUrl(value){const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw new Error('Use an HTTP(S) URL without passwords, query parameters, or fragments.');if(url.hostname==='localhost')url.hostname='127.0.0.1';return url.href.replace(/\/$/,'');}
function settings(value={}){return {backendUrl:normalizeUrl(value.backendUrl||defaults.backendUrl),ollamaUrl:normalizeUrl(value.ollamaUrl||defaults.ollamaUrl),timeoutSeconds:Math.max(5,Math.min(600,Number(value.timeoutSeconds)||120)),aiProvider:value.aiProvider==='backend'?'backend':'ollama'};}
const pathKey=value=>String(value||'').replace(/\\/g,'/').toLowerCase();
function findingsFor(rows,file,baseline=new Set()){
 if(!Array.isArray(rows))throw new Error('The backend returned an invalid findings list.');
 const output=new Map();
 for(const row of rows){
  if(pathKey(row.filePath)!==pathKey(file)||baseline.has(String(row.id)))continue;
  if(!Number.isInteger(row.lineNumber)||row.lineNumber<1||typeof row.vulnerabilityType!=='string')continue;
  const entry={id:row.id,filePath:file,lineNumber:row.lineNumber,vulnerabilityType:row.vulnerabilityType.slice(0,200),severity:String(row.severity||'INFORMATION').toUpperCase(),cvssScore:Number.isFinite(row.cvssScore)?row.cvssScore:0,cweId:String(row.cweId||''),description:String(row.description||''),timestamp:row.timestamp};
  const key=entry.vulnerabilityType.toLowerCase()+'|'+entry.lineNumber;
  if(!output.has(key)||output.get(key).cvssScore<entry.cvssScore)output.set(key,entry);
 }
 return [...output.values()].sort((a,b)=>b.cvssScore-a.cvssScore||a.lineNumber-b.lineNumber);
}
function stripFences(text){return String(text||'').trim().replace(/^\x60{3}(?:java)?\s*\r?\n/i,'').replace(/\r?\n\x60{3}\s*$/,'').trim();}
function createClient(fetchImpl=fetch){
 async function request(config,endpoint,{body,signal,ollama=false,timeout}={}){
  const controller=new AbortController();const abort=()=>controller.abort(signal?.reason);if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  let timedOut=false;const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeout||config.timeoutSeconds*1000);
  try{
   const response=await fetchImpl((ollama?config.ollamaUrl:config.backendUrl)+endpoint,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal,redirect:'error'});
   if(!response.ok)throw new Error('CodeShield '+(ollama?'Ollama':'backend')+' HTTP '+response.status+'.');
   const text=await response.text();if(text.length>12*1024*1024)throw new Error('Backend response is too large.');
   if(endpoint==='/api/scan'){if(/^(Failed to parse|Scan failed)/i.test(text.trim()))throw new Error(text.trim());return text;}
   try{return JSON.parse(text);}catch{throw new Error('CodeShield returned an invalid JSON response.');}
  }catch(error){
   if(timedOut)throw new Error('CodeShield request timed out. Increase the timeout in Settings or try again.');
   if(signal?.aborted)throw new Error('CodeShield operation cancelled.');
   if(error instanceof TypeError||error.code==='ECONNREFUSED')throw new Error(ollama?'Cannot reach Ollama. Start Ollama and load the model configured in your backend.':'Cannot reach the CodeShield backend. Start codeshield-engine on port 8080, or check its URL in Settings.');
   throw error;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }
 async function scan(config,file,signal){
  const baseline=await request(config,'/api/vulnerabilities',{signal});if(!Array.isArray(baseline))throw new Error('Invalid findings response.');
  const seen=new Set(baseline.map(row=>String(row.id)));
  const message=await request(config,'/api/scan',{body:{filePath:file},signal});
  const rows=await request(config,'/api/vulnerabilities',{signal});
  return {message,findings:findingsFor(rows,file,seen)};
 }
 async function validate(config,vulnType,code,signal){
  const result=await request(config,'/api/validate-patch',{body:{originalVulnType:vulnType,patchedCode:code},signal});
  if(result.status==='ERROR'||result.error)throw new Error('The backend could not validate the code.');
  if(!Number.isFinite(result.safetyScore)||result.safetyScore<0||result.safetyScore>100||typeof result.status!=='string')throw new Error('The backend returned an invalid validation result.');
  return result;
 }
 async function scanScored(config,file,original,signal,referenceType){
  const scanned=await scan(config,file,signal),type=referenceType||scanned.findings[0]?.vulnerabilityType||'No original vulnerability';
  const validation=await validate(config,type,original,signal);
  return {...scanned,validation,referenceType:type,checkedAt:new Date().toISOString()};
 }
 async function fix(config,file,original,signal,target){
  if(config.aiProvider==='ollama')await request(config,'/api/tags',{signal,ollama:true,timeout:2500});
  const scanned=await scan(config,file,signal);
  const vulnerability=target?scanned.findings.find(item=>item.lineNumber===target.lineNumber&&item.vulnerabilityType===target.vulnerabilityType):scanned.findings[0];
  if(!vulnerability)return {...scanned,status:'NO_VULNERABILITIES_FOUND'};
  const generated=await request(config,'/api/generate-fix',{body:{vulnType:vulnerability.vulnerabilityType,originalCode:original},signal});
  if(generated.status!=='SUCCESS'||typeof generated.fixedCode!=='string')throw new Error('The backend could not generate a fix. Check its AI provider and model.');
  const cleanedCode=stripFences(generated.fixedCode);if(!cleanedCode||/^(Failed to connect|AI failed|Error\b)/i.test(cleanedCode))throw new Error('The AI returned an error instead of Java code.');
  const identity=preserveIdentity(cleanedCode,file),fixedCode=identity.fixedCode;
  const validation=await validate(config,vulnerability.vulnerabilityType,fixedCode,signal);
  return {...scanned,...validation,...identity,fixedCode,targetedVulnerability:vulnerability.vulnerabilityType,originalCvssScore:vulnerability.cvssScore};
 }
 return {request,scan,scanScored,validate,fix};
}
module.exports={defaults,settings,pathKey,findingsFor,stripFences,createClient};
