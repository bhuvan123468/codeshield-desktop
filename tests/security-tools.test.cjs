const test=require('node:test'),assert=require('node:assert/strict');
const load=()=>import(require('node:url').pathToFileURL(require('node:path').join(__dirname,'../src/security-tools.js')).href);
test('CSV quotes text and neutralizes spreadsheet formulas',async()=>{const {csvCell}=await load();assert.equal(csvCell('a"b'),'"a""b"');assert.equal(csvCell(' =SUM(A1)'), '"\' =SUM(A1)"');assert.equal(csvCell('plain'),'"plain"');});
test('summary includes all severity levels and accepts case differences',async()=>{const {severityCounts}=await load();assert.equal(severityCounts([{severity:'high'},{severity:'HIGH'},{severity:'LOW'}]),'CRITICAL: 0 · HIGH: 2 · MEDIUM: 0 · LOW: 1');});
test('comparison preserves zero scores and distinguishes missing scores',async()=>{const {compareScans}=await load();const value=compareScans({date:'before',findings:[1],score:0},{date:'after',findings:[],score:100});assert.match(value,/score 0/);assert.match(value,/Change: -1 findings/);});
