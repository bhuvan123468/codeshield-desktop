
const {test}=require('node:test'),assert=require('node:assert/strict');
const {preserveIdentity}=require('../electron/java-identity.cjs');
test('preserves filename, constructor, and Java type uses without changing strings/comments',()=>{
 const source='public class SecureDemo {\n // SecureDemo is just a comment\n String label = "SecureDemo";\n public SecureDemo() {}\n SecureDemo copy() { return new SecureDemo(); }\n}';
 const result=preserveIdentity(source,'D:\\DemoPrograms\\VulnerableDemo.java');
 assert.match(result.fixedCode,/public class VulnerableDemo/);assert.match(result.fixedCode,/public VulnerableDemo\(\)/);assert.match(result.fixedCode,/return new VulnerableDemo/);
 assert.match(result.fixedCode,/"SecureDemo"/);assert.match(result.fixedCode,/\/\/ SecureDemo is just a comment/);assert.deepEqual(result.nameCorrection,{from:'SecureDemo',to:'VulnerableDemo'});
});
test('keeps already-correct types and package-private helper classes',()=>{
 const source='package demo; public class Test {} class Helper {}';assert.equal(preserveIdentity(source,'Test.java').fixedCode,source);
});
test('rejects duplicate classes, multiple public types, and name collisions',()=>{
 assert.throws(()=>preserveIdentity('class A {} class A {}','Test.java'),/duplicate/);
 assert.throws(()=>preserveIdentity('public class A {} public class B {}','Test.java'),/multiple public/);
 assert.throws(()=>preserveIdentity('public class Wrong {} class Test {}','Test.java'),/already has that name/);
});
test('handles records, nested types, comments and text blocks',()=>{
 const text='public record Wrong(String name) { static class Nested {} String description() { return """\nWrong { class Fake }\n"""; } }';
 const result=preserveIdentity(text,'Example.java');assert.match(result.fixedCode,/public record Example/);assert.match(result.fixedCode,/Wrong \{ class Fake \}/);
});
test('validation receives the corrected class name',async()=>{
 const {createClient,defaults}=require('../electron/engine-client.cjs');
 const row={id:1,filePath:'D:/Test.java',lineNumber:1,vulnerabilityType:'Hardcoded Credentials',severity:'HIGH',cvssScore:7.5};
 const values=[[],'Scan completed',[row],{status:'SUCCESS',fixedCode:'public class SecureDemo {}'},{status:'SAFE',safetyScore:100,originalVulnerabilityFixed:true,vulnerabilitiesFound:0}],calls=[];
 const api=createClient(async(url,options)=>{calls.push({url,body:options.body&&JSON.parse(options.body)});const value=values.shift();return new Response(typeof value==='string'?value:JSON.stringify(value));});
 const result=await api.fix({...defaults,aiProvider:'backend'},'D:/Test.java','public class Test {}');
 assert.equal(calls[4].body.patchedCode,'public class Test {}');assert.equal(result.nameCorrection.to,'Test');
});
test('100 score with a compiler filename error has an explicit review reason',async()=>{
 const {patchReviewReasons}=await import('../src/security-workspace.js');
 const reasons=patchReviewReasons({status:'SAFE',safetyScore:100,originalVulnerabilityFixed:true,vulnerabilitiesFound:0,compilation:{success:false,diagnostics:[{line:1,message:'class SecureDemo is public, should be declared in a file named SecureDemo.java'}]}});
 assert.equal(reasons.length,1);assert.match(reasons[0],/SecureDemo/);
 assert.deepEqual(patchReviewReasons({status:'SAFE',safetyScore:100,originalVulnerabilityFixed:true,vulnerabilitiesFound:0,compilation:{success:true}}),[]);
});
test('a SAFE response still requires review when findings remain or the count is missing',async()=>{
 const {patchReviewReasons}=await import('../src/security-workspace.js');
 const candidate={status:'SAFE',safetyScore:82,originalVulnerabilityFixed:true,compilation:{success:true}};
 assert.match(patchReviewReasons({...candidate,vulnerabilitiesFound:1}).join(' '),/1 security finding/);
 assert.match(patchReviewReasons(candidate).join(' '),/remaining findings count/);
});

test('missing or malformed scores cannot offer ordinary Apply Fix',async()=>{
 const {patchReviewReasons}=await import('../src/security-workspace.js');
 const clean={status:'SAFE',originalVulnerabilityFixed:true,vulnerabilitiesFound:0,compilation:{success:true}};
 for(const safetyScore of [undefined,null,'100',NaN,Infinity,-1,101]){
  assert.match(patchReviewReasons({...clean,safetyScore}).join(' '),/valid safety score/);
 }
 assert.deepEqual(patchReviewReasons({...clean,safetyScore:100}),[]);
});
