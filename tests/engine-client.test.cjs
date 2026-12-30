
const {test}=require('node:test'),assert=require('node:assert/strict');
const {defaults,settings,findingsFor,stripFences,createClient}=require('../electron/engine-client.cjs');
const file='D:\\Project\\Test.java',row={id:2,filePath:'d:/project/test.java',lineNumber:2,vulnerabilityType:'SQL Injection',severity:'HIGH',cvssScore:9.1};
const response=value=>new Response(typeof value==='string'?value:JSON.stringify(value),{status:200});
test('paths, new IDs, deduplication, and line validity',()=>{
 const rows=findingsFor([{...row,id:1},row,{...row,id:3}, {...row,id:4,filePath:'D:/Other.java'}, {...row,id:5,lineNumber:0}],file,new Set(['1']));
 assert.equal(rows.length,1);assert.equal(rows[0].filePath,file);
});
test('scan ignores old database rows',async()=>{
 let step=0;const api=createClient(async()=>[response([{...row,id:1}]),response('Scan completed successfully'),response([{...row,id:1},row])][step++]);
 assert.equal((await api.scan(defaults,file)).findings.length,1);
});
test('fix chooses fresh vulnerability and sends whole file for generation and validation',async()=>{
 const calls=[],original='class Test {}',fence=String.fromCharCode(96).repeat(3);
 const queue=[[{...row,id:1,vulnerabilityType:'Old'}],'Scan completed successfully',[{...row,id:1,vulnerabilityType:'Old'},row],{status:'SUCCESS',fixedCode:fence+'java\n'+original+'\n'+fence},{status:'SAFE',safetyScore:100,originalVulnerabilityFixed:true,vulnerabilitiesFound:0}];
 const api=createClient(async(url,options)=>{calls.push({url,body:options.body&&JSON.parse(options.body)});return response(queue.shift());});
 const result=await api.fix({...defaults,aiProvider:'backend'},file,original);assert.equal(result.fixedCode,original);assert.equal(calls[3].body.vulnType,'SQL Injection');assert.equal(calls[3].body.originalCode,original);assert.equal(calls[4].body.patchedCode,original);
});
test('scan reports parse failure even when HTTP status is 200',async()=>{let n=0;const api=createClient(async()=>response(n++?'Failed to parse file.':[]));await assert.rejects(api.scan(defaults,file),/Failed to parse/);});
test('generation ERROR cannot become an applicable SAFE patch',async()=>{
 const queue=[[],'Scan completed',[row],{status:'ERROR',fixedCode:'Failed to connect to Ollama'}];
 const api=createClient(async()=>response(queue.shift()));await assert.rejects(api.fix({...defaults,aiProvider:'backend'},file,'class Test {}'),/could not generate/);
});
test('offline, cancellation and timeout messages',async()=>{
 await assert.rejects(createClient(async()=>{throw new TypeError('fetch failed');}).request(defaults,'/api/vulnerabilities'),/Cannot reach the CodeShield backend/);
 const hang=async(_url,{signal})=>new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);signal.addEventListener('abort',()=>reject(signal.reason),{once:true});});
 const api=createClient(hang);await assert.rejects(api.request(defaults,'/api/vulnerabilities',{timeout:15}),/timed out/);
 const controller=new AbortController(),task=api.request(defaults,'/api/vulnerabilities',{signal:controller.signal});controller.abort();await assert.rejects(task,/cancelled/);
});
test('configuration rejects credentials and unsafe URL schemes',()=>{assert.throws(()=>settings({backendUrl:'file:///D:/'}));assert.throws(()=>settings({backendUrl:'http://user:password@127.0.0.1'}));assert.equal(settings({backendUrl:'http://localhost:8080/'}).backendUrl,defaults.backendUrl);assert.equal(settings({timeoutSeconds:999}).timeoutSeconds,600);});

test('saved-file rescans validate the exact saved code without calling AI',async()=>{
 const calls=[],source='class Test {}';
 const queue=[[],'Scan completed',[],{status:'SAFE',safetyScore:100,originalVulnerabilityFixed:true,vulnerabilitiesFound:0}];
 const api=createClient(async(url,options)=>{calls.push({url,body:options.body&&JSON.parse(options.body)});return response(queue.shift());});
 const result=await api.scanScored(defaults,file,source,undefined,'Hardcoded Credentials');
 assert.equal(result.findings.length,0);assert.equal(result.validation.safetyScore,100);
 assert.equal(calls[3].body.originalVulnType,'Hardcoded Credentials');assert.equal(calls[3].body.patchedCode,source);
 assert.equal(calls.some(call=>/tags|generate-fix/.test(call.url)),false);assert.ok(result.checkedAt);
});

