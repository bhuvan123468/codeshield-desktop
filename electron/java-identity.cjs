
const path=require('node:path');
const identifier=/[\p{ID_Start}_$]/u,part=/[\p{ID_Continue}$]/u;
function tokensOf(source){
 const tokens=[];let depth=0,index=0;
 while(index<source.length){
  const start=index,c=source[index];
  if(/\s/.test(c)){index++;continue;}
  if(source.startsWith('//',index)){index=source.indexOf('\n',index+2);if(index<0)break;continue;}
  if(source.startsWith('/*',index)){const end=source.indexOf('*/',index+2);if(end<0)throw new Error('The AI returned an unfinished Java comment. Generate a new patch.');index=end+2;continue;}
  if(source.startsWith('"""',index)){
   index+=3;let closed=false;
   while(index<source.length){if(source[index]==='\\'){index+=2;continue;}if(source.startsWith('"""',index)){index+=3;closed=true;break;}index++;}
   if(!closed)throw new Error('The AI returned an unfinished Java text block. Generate a new patch.');continue;
  }
  if(c==='"'||c==="'"){index++;let closed=false;while(index<source.length){if(source[index]==='\\'){index+=2;continue;}if(source[index++]===c){closed=true;break;}}if(!closed)throw new Error('The AI returned an unfinished Java string. Generate a new patch.');continue;}
  if(identifier.test(c)){index++;while(index<source.length&&part.test(source[index]))index++;tokens.push({text:source.slice(start,index),start,end:index,depth});continue;}
  tokens.push({text:c,start,end:++index,depth});if(c==='{')depth++;if(c==='}')depth--;
 }
 return tokens;
}
function declarations(tokens){
 const output=[];
 for(let i=0;i<tokens.length-1;i++){
  const token=tokens[i],name=tokens[i+1];
  if(token.depth!==0||!['class','interface','enum','record'].includes(token.text)||tokens[i-1]?.text==='.'||!identifier.test(name.text[0]))continue;
  let publicType=false;
  for(let j=i-1;j>=0;j--){const t=tokens[j];if((t.depth===0&&[';','{'].includes(t.text))||(t.text==='}'&&t.depth===1))break;if(t.depth===0&&t.text==='public')publicType=true;}
  output.push({name:name.text,publicType});
 }
 return output;
}
function preserveIdentity(source,file){
 const expected=path.basename(file.replace(/\\/g,'/'),'.java');
 if(!/^[\p{ID_Start}_$][\p{ID_Continue}$]*$/u.test(expected))throw new Error('The Java filename is not a valid class name.');
 const tokens=tokensOf(source),types=declarations(tokens),names=new Set();
 for(const type of types){if(names.has(type.name))throw new Error('The AI returned duplicate top-level class '+type.name+'. Generate a new patch; alternative programs cannot be applied together.');names.add(type.name);}
 const publicTypes=types.filter(type=>type.publicType);
 if(publicTypes.length>1)throw new Error('The AI returned multiple public top-level types. Generate one complete file.');
 const primary=publicTypes[0]||(names.has(expected)?types.find(type=>type.name===expected):types.length===1?types[0]:undefined);
 if(!primary)throw new Error('The AI did not return one identifiable Java type for '+expected+'.java. Generate a new patch.');
 if(primary.name===expected)return {fixedCode:source,fileName:expected+'.java',nameCorrection:null};
 if(names.has(expected))throw new Error('The generated class cannot be renamed to '+expected+' because another top-level type already has that name.');
 let fixedCode=source;
 for(const token of [...tokens].reverse())if(token.text===primary.name)fixedCode=fixedCode.slice(0,token.start)+expected+fixedCode.slice(token.end);
 return {fixedCode,fileName:expected+'.java',nameCorrection:{from:primary.name,to:expected}};
}
module.exports={tokensOf,declarations,preserveIdentity};
