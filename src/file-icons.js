
const paths={
 file:'M5 2h8l4 4v14H5z M13 2v5h4',
 folder:'M2 5h7l2 2h9v12H2z',
 java:'M8 15h7v3H8z M15 15h2v2h-2 M7 20h10 M10 12c-4-3 5-3 1-6 M13 11c-2-2 4-3 2-6',
 code:'M8 6l-5 5 5 5 M15 6l5 5-5 5 M13 3l-3 16',
 json:'M8 3H6v6l-2 2 2 2v6h2 M15 3h2v6l2 2-2 2v6h-2',
 config:'M11 3v3 M11 16v3 M3 11h3 M16 11h3 M5 5l2 2 M15 15l2 2 M5 17l2-2 M15 7l2-2 M15 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
 markdown:'M3 5h17v13H3z M6 15V8l3 4 3-4v7 M15 11v4l3-3',
 archive:'M4 3h14v17H4z M10 3v3h3v3h-3v3h3v4h-3',
 image:'M3 3h17v17H3z M3 17l6-6 4 4 3-3 4 4 M15 7h1'
};
export function fileIcon(name,directory=false){
 const ext=name.split('.').pop().toLowerCase();
 const type=directory?'folder':ext==='java'?'java':['json'].includes(ext)?'json':['js','ts','html','css','xml','gradle','py','c','cpp','sh','bat','ps1'].includes(ext)?'code':['md','txt'].includes(ext)?'markdown':['properties','yml','yaml','toml','ini','env'].includes(ext)?'config':['class','jar','zip'].includes(ext)?'archive':['png','jpg','svg','ico'].includes(ext)?'image':'file';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 22 22');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.4');svg.setAttribute('aria-hidden','true');svg.classList.add('fileIcon','icon-'+type);
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[type]);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;
}
