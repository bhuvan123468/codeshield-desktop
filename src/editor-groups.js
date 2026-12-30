
import {fileIcon} from './file-icons.js';
export function createEditorGroups(monaco,options){
 const container=document.createElement('div');container.id='editorGroups';container.hidden=true;
 const original=document.getElementById('editor'),originalTabs=document.getElementById('tabs');
 original.before(container);
 const groups=[];let focused,ratio=.5,resizing=false;
 function fileFor(instance){const model=instance?.getModel();return [...options.tabs()].find(([,tab])=>tab.model===model)?.[0];}
 function makeGroup(index){
  const pane=document.createElement('section');pane.className='editorGroup';pane.dataset.group=String(index);pane.setAttribute('aria-label',index?'Right editor group':'Left editor group');
  const bar=index?document.createElement('div'):originalTabs;bar.className='editorGroupTabs';if(index)bar.id='rightTabs';
  const host=index?document.createElement('div'):original;host.className='editorHost';host.hidden=false;if(index)host.id='rightEditor';
  pane.append(bar,host);container.append(pane);
  const instance=monaco.editor.create(host,options.editorOptions());
  const group={pane,bar,host,instance,files:new Set(),positions:new Map()};
  groups.push(group);focused=group;
  instance.onDidFocusEditorText(()=>activate(group));
  instance.onDidChangeCursorPosition(options.changed);instance.onDidScrollChange(options.changed);
  return group;
 }
 function activate(group){
  focused=group;for(const item of groups)item.pane.classList.toggle('focusedGroup',item===group);
  options.focus(group.instance,fileFor(group.instance));render();
 }
 function select(file,group=focused||groups[0]){
  if(!options.tabs().has(file))return;if(!group)group=makeGroup(0);
  const current=fileFor(group.instance);if(current)group.positions.set(current,group.instance.saveViewState());
  group.files.add(file);group.instance.setModel(options.tabs().get(file).model);
  const position=group.positions.get(file)||options.tabs().get(file).position;if(position)group.instance.restoreViewState(position);
  options.apply(group.instance);activate(group);group.instance.focus();options.changed();
 }
 function removeTab(file,group){
  const tab=options.tabs().get(file);if(!tab)return;
  const elsewhere=groups.some(item=>item!==group&&item.files.has(file));
  if(!elsewhere&&tab.saved!==tab.model.getValue()&&!confirm('Discard unsaved changes to '+tab.name+'?'))return;
  if(fileFor(group.instance)===file){group.instance.setModel(null);group.files.delete(file);const next=group.files.values().next().value;if(next)select(next,group);}
  group.files.delete(file);group.positions.delete(file);
  if(!elsewhere)options.release(file);
  if(groups.length===2&&!group.files.size){closeSplit(group);return;}
  activate(focused||group);options.changed();options.viewChanged();
 }
 function render(){
  for(const group of groups){
   group.bar.replaceChildren();
   for(const file of [...group.files]){
    const tab=options.tabs().get(file);if(!tab){group.files.delete(file);continue;}
    const wrapper=document.createElement('div');wrapper.className='tab'+(file===fileFor(group.instance)?' active':'');
    const button=document.createElement('button');button.append(fileIcon(tab.name),document.createTextNode(tab.name+(tab.saved!==tab.model.getValue()?' ●':'')));button.title=file;button.onclick=()=>{select(file,group);options.viewChanged();};
    const close=document.createElement('button');close.textContent='×';close.title='Close '+tab.name;close.onclick=()=>removeTab(file,group);wrapper.append(button,close);group.bar.append(wrapper);
   }
  }
 }
 const divider=document.createElement('div');divider.id='editorGroupSplitter';divider.className='groupSplitter';divider.hidden=true;divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-label','Resize editor groups');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-valuemin','25');divider.setAttribute('aria-valuemax','75');divider.setAttribute('aria-valuenow','50');
 function layout(){container.style.setProperty('--group-ratio',(ratio*100)+'%');divider.setAttribute('aria-valuenow',String(Math.round(ratio*100)));for(const group of groups)group.instance.layout();}
 function resize(value){ratio=Math.max(.25,Math.min(.75,value));layout();options.changed();}
 divider.onpointerdown=event=>{event.preventDefault();resizing=true;divider.setPointerCapture(event.pointerId);};
 divider.onpointermove=event=>{if(resizing){const bounds=container.getBoundingClientRect();resize((event.clientX-bounds.left)/bounds.width);}};
 divider.onpointerup=()=>{resizing=false;};divider.onpointercancel=()=>{resizing=false;};divider.ondblclick=()=>resize(.5);
 divider.onkeydown=event=>{if(['ArrowLeft','ArrowRight','Home'].includes(event.key)){event.preventDefault();resize(event.key==='Home'?.5:ratio+(event.key==='ArrowRight'?.05:-.05));}};
 function split(){
  const first=focused||groups[0];if(!first||!fileFor(first.instance)){options.notify('Open a file before splitting the editor.');return;}
  if(groups.length===2){activate(groups[1]);groups[1].instance.focus();return;}
  const file=fileFor(first.instance),second=makeGroup(1);first.pane.after(divider);divider.hidden=false;container.classList.add('isSplit');select(file,second);options.viewChanged();layout();
 }
 function closeSplit(remove=groups[1]){
  if(groups.length<2)return;
  const keep=groups.find(item=>item!==remove);
  for(const file of remove.files)keep.files.add(file);
  const selected=fileFor(keep.instance)||fileFor(remove.instance);
  remove.instance.setModel(null);remove.instance.dispose();remove.pane.remove();groups.splice(groups.indexOf(remove),1);
  keep.bar.id='tabs';keep.host.id='editor';keep.pane.dataset.group='0';keep.pane.setAttribute('aria-label','Left editor group');divider.hidden=true;container.classList.remove('isSplit');
  if(selected)select(selected,keep);else activate(keep);layout();options.changed();options.viewChanged();
 }
 function forget(file){for(const group of groups){group.files.delete(file);group.positions.delete(file);if(fileFor(group.instance)===file){group.instance.setModel(null);const next=group.files.values().next().value;if(next&&options.tabs().has(next))group.instance.setModel(options.tabs().get(next).model);}}activate(focused||groups[0]);}
 function remap(convert){for(const group of groups){group.files=new Set([...group.files].map(convert));group.positions=new Map([...group.positions].map(([file,position])=>[convert(file),position]));}render();}
 function snapshot(){for(const group of groups){const file=fileFor(group.instance);if(file)group.positions.set(file,group.instance.saveViewState());}return {ratio,focused:groups.indexOf(focused),groups:groups.map(group=>({files:[...group.files],active:fileFor(group.instance),positions:[...group.positions]}))};}
 function restore(state){
  if(!state?.groups?.length)return;const existing=options.tabs();if(!existing.size)return;
  for(const file of existing.keys())groups[0].files.add(file);
  if(state.groups.length>1&&groups.length===1){select(existing.keys().next().value,groups[0]);split();}
  state.groups.slice(0,2).forEach((stored,index)=>{const group=groups[index];if(!group)return;group.files=new Set((stored.files||[]).filter(file=>existing.has(file)));group.positions=new Map(stored.positions||[]);const selected=group.files.has(stored.active)?stored.active:group.files.values().next().value;if(selected)select(selected,group);});
  if(Number.isFinite(state.ratio))ratio=Math.max(.25,Math.min(.75,state.ratio));
  const target=groups[state.focused]||groups[0];activate(target);layout();render();
 }
 makeGroup(0);focused=groups[0];activate(focused);
 return {container,select,render,split,closeSplit,forget,remap,snapshot,restore,layout,instances:()=>groups.map(group=>group.instance),fileFor};
}
