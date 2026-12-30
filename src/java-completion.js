
const common={String:'java.lang.String',StringBuilder:'java.lang.StringBuilder',System:'java.lang.System',Math:'java.lang.Math',Integer:'java.lang.Integer',Long:'java.lang.Long',Double:'java.lang.Double',Boolean:'java.lang.Boolean',Character:'java.lang.Character',Object:'java.lang.Object',Thread:'java.lang.Thread',Scanner:'java.util.Scanner',List:'java.util.List',ArrayList:'java.util.ArrayList',Map:'java.util.Map',HashMap:'java.util.HashMap',Set:'java.util.Set',HashSet:'java.util.HashSet',Arrays:'java.util.Arrays',Collections:'java.util.Collections',Optional:'java.util.Optional',Files:'java.nio.file.Files',Path:'java.nio.file.Path',Paths:'java.nio.file.Paths',LocalDate:'java.time.LocalDate'};
const keywords='abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long native new null package private protected public record return sealed short static strictfp super switch synchronized this throw throws transient try var void volatile while true false'.split(' ');
const dollar='$';
const snippets=[
 ['main','public static void main(String[] args) {\n\t'+dollar+'{0}\n}','Main method'],
 ['sout','System.out.println('+dollar+'{1:value});','Print to terminal'],
 ['fori','for (int '+dollar+'{1:i} = 0; '+dollar+'{1:i} < '+dollar+'{2:count}; '+dollar+'{1:i}++) {\n\t'+dollar+'{0}\n}','Indexed loop'],
 ['foreach','for ('+dollar+'{1:String} '+dollar+'{2:item} : '+dollar+'{3:items}) {\n\t'+dollar+'{0}\n}','For-each loop'],
 ['trycatch','try {\n\t'+dollar+'{1}\n} catch ('+dollar+'{2:Exception} '+dollar+'{3:e}) {\n\t'+dollar+'{0}\n}','Try / catch']];
function escapeRegex(text){return text.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');}
export function installJavaSuggestions(monaco,bridge,notify){
 const cache=new Map();let warned=false;
 return monaco.languages.registerCompletionItemProvider('java',{
  triggerCharacters:['.'],
  async provideCompletionItems(model,position,context,token){
   const word=model.getWordUntilPosition(position),range={startLineNumber:position.lineNumber,endLineNumber:position.lineNumber,startColumn:word.startColumn,endColumn:word.endColumn};
   const before=model.getValueInRange({startLineNumber:1,startColumn:1,endLineNumber:position.lineNumber,endColumn:position.column}),text=model.getValue();
   const lineTokens=monaco.editor.tokenize(model.getLineContent(position.lineNumber),'java')[0];
   const tokenAt=lineTokens?.find((item,index)=>item.offset<=position.column-2&&(!lineTokens[index+1]||lineTokens[index+1].offset>position.column-2));
   if(tokenAt&&/comment|string/.test(tokenAt.type))return {suggestions:[]};
   const member=/([\w$]+(?:\.[\w$]+)*)\.\w*$/.exec(before);
   if(member){
    const receiver=member[1];let type,isStatic=false;
    if(receiver==='System.out'||receiver==='System.err')type='java.io.PrintStream';
    else if(common[receiver]){type=common[receiver];isStatic=true;}
    else{
     const declaration=new RegExp('\\b([A-Z][\\w$]*)(?:\\s*<[^;={}]+>)?\\s+'+escapeRegex(receiver)+'\\b').exec(text);
     const simple=declaration?.[1];
     if(simple){type=new RegExp('\\bimport\\s+(java\\.[\\w.]+\\.'+escapeRegex(simple)+')\\s*;').exec(text)?.[1]||common[simple];}
     if(!type){const imported=new RegExp('\\bimport\\s+(java\\.[\\w.]+\\.'+escapeRegex(receiver)+')\\s*;').exec(text);if(imported){type=imported[1];isStatic=true;}}
    }
    if(!type)return {suggestions:[]};
    try{
     if(!cache.has(type))cache.set(type,bridge.javaMembers(type));
     const entries=await cache.get(type);if(token.isCancellationRequested||model.isDisposed())return {suggestions:[]};
     return {suggestions:entries.filter(item=>!isStatic||item.static).map(item=>({
      label:{label:item.name,description:item.method?'('+item.parameters+')':''},
      kind:item.method?monaco.languages.CompletionItemKind.Method:monaco.languages.CompletionItemKind.Field,
      detail:item.signature,documentation:'From your installed JDK · '+type,range,
      insertText:item.method?item.name+'('+(item.parameters?dollar+'{1}':'')+')':item.name,
      insertTextRules:monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
     }))};
    }catch(error){cache.delete(type);if(!warned){warned=true;notify(error.message);}return {suggestions:[]};}
   }
   const suggestions=keywords.map(label=>({label,insertText:label,kind:monaco.languages.CompletionItemKind.Keyword,range}));
   for(const [label,insertText,detail]of snippets)suggestions.push({label,insertText,detail,kind:monaco.languages.CompletionItemKind.Snippet,insertTextRules:monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,range});
   for(const [label,detail]of Object.entries(common))suggestions.push({label,insertText:label,detail:detail+' · add an import if required',kind:monaco.languages.CompletionItemKind.Class,range});
   const names=new Set();for(const source of text.matchAll(/\b(?:class|interface|record|enum|[A-Za-z_$][\w$]*(?:<[^;={}]+>)?)\s+([A-Za-z_$][\w$]*)\s*(?=[=;,(])/g))names.add(source[1]);
   for(const match of text.matchAll(/\b(?:class|interface|record|enum)\s+([A-Za-z_$][\w$]*)/g))names.add(match[1]);
   for(const label of names)suggestions.push({label,insertText:label,detail:'Name from this file',kind:monaco.languages.CompletionItemKind.Variable,range});
   return {suggestions};
  }
 });
}
