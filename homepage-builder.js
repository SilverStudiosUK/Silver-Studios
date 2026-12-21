"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const builtins=[
 ["hb-about","About",false],["careers","Applications",true],["leadership","Leadership",true],
 ["rules","Rules",true],["updates","Updates",true],["roadmap","Roadmap",false],["known-issues","Live bug tracker",false],["fleet-showcase","Fleets & Uniforms",true],["support","Community links",true]];
 const types={text:"Text section",announcement:"Announcement banner",gallery:"Image gallery",faq:"Frequently asked questions",milestones:"Milestones",links:"Featured links"};
 const defaults=()=>builtins.map(([id,label,nav])=>({id,kind:"builtin",label,visible:true,nav,title:"",body:"",items:[]}));
 const labels=Object.fromEntries(builtins.map(([id,label])=>[id,label]));
 const destinations=[["#home","Home"],...builtins.map(([id,label])=>["#"+id,label]),["members.html","Members Portal"]];
 const clone=o=>JSON.parse(JSON.stringify(o));
 const el=(t,c="",s)=>{const n=document.createElement(t);if(c)n.className=c;if(s!==undefined)n.textContent=s;return n};
 const btn=(s,fn,c="")=>{const b=el("button",c,s);b.type="button";b.onclick=fn;return b};
 const textOK=(s,min,max)=>typeof s==="string"&&s.trim().length>=min&&s.length<=max;
 const assetOK=s=>typeof s==="string"&&s.length<=150&&/^assets\/([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|avif)$/.test(s);
 const newItem=kind=>({title:kind==="faq"?"New question":"New item",text:"",image:"",link:kind==="links"?"members.html":"",linkLabel:kind==="links"?"Open Members Portal":""});
 const newBlock=kind=>({id:"custom-"+crypto.randomUUID(),kind,label:types[kind].slice(0,40),visible:true,nav:false,title:types[kind],body:"",items:[]});
 function valid(layout){
  if(!Array.isArray(layout)||layout.length<9||layout.length>29||new TextEncoder().encode(JSON.stringify(layout)).length>145000)return false;
  const ids=new Set();
  for(const b of layout){
   if(!b||typeof b!=="object"||!textOK(b.id,1,48)||ids.has(b.id)||!textOK(b.label,1,40)||typeof b.nav!=="boolean"||typeof b.visible!=="boolean"||!textOK(b.body,0,1200)||!Array.isArray(b.items)||b.items.length>12)return false;
   ids.add(b.id);
   if(Object.hasOwn(labels,b.id)){
    if(b.kind!=="builtin"||b.title!==""||b.body!==""||b.items.length||b.id==="support"&&(!b.nav||!b.visible))return false;
    continue;
   }
   if(!/^custom-[a-f0-9-]{36}$/.test(b.id)||!Object.hasOwn(types,b.kind)||!textOK(b.title,1,100))return false;
   if(["text","announcement"].includes(b.kind)&&b.items.length)return false;
   for(const i of b.items){
    if(!i||!textOK(i.title,1,120)||!textOK(i.text,0,600))return false;
    if(b.kind==="gallery"?!assetOK(i.image):i.image!=="")return false;
    if(b.kind==="links"?(!destinations.some(d=>d[0]===i.link)||!textOK(i.linkLabel,1,40)):(i.link!==""||i.linkLabel!==""))return false;
   }
  }
  return builtins.every(([id])=>ids.has(id));
 }
 async function rpc(name,token=null,data={}){
  let u;try{u=new URL(base)}catch{throw Error("Homepage builder backend is not configured.")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_"))throw Error("Homepage builder backend is not configured.");
  const headers={apikey:key,"Content-Type":"application/json",Accept:"application/json"};if(token)headers.Authorization="Bearer "+token;
  const r=await fetch(base+"/rest/v1/rpc/ss_homepage_builder_"+name,{method:"POST",headers,body:JSON.stringify(data),cache:"no-store",signal:AbortSignal.timeout(15000)});
  const body=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership access required.":body?.message||"Homepage builder service unavailable.");
  return body;
 }
 // Renders only text and approved local assets/links. Never accepts HTML or JavaScript.
 function customSection(b,preview=false){
  const section=el("section","section hb-custom hb-kind-"+b.kind);
  if(!preview)section.id=b.id;
  const h=el("h2","",b.title);section.append(h);
  if(b.body)section.append(el("p","hb-copy",b.body));
  if(b.kind==="text"||b.kind==="announcement")return section;
  const items=el("div","hb-items");
  for(const i of b.items){
   if(b.kind==="faq"){
    const d=el("details","hb-custom-card"),summary=el("summary","",i.title);d.append(summary,el("p","hb-copy",i.text));items.append(d);continue;
   }
   const card=el("article","hb-custom-card");
   if(b.kind==="gallery"&&assetOK(i.image)){
    const img=el("img","hb-image");img.src=i.image;img.alt=i.title;img.loading="lazy";
    img.onerror=()=>{img.hidden=true;card.insertBefore(el("p","hb-image-missing","Image unavailable"),card.firstChild)};card.append(img);
   }
   card.append(el("h3","",i.title));if(i.text)card.append(el("p","hb-copy",i.text));
   if(b.kind==="links"&&destinations.some(d=>d[0]===i.link)){
    if(preview)card.append(el("span","hb-preview-link",i.linkLabel));
    else{const a=el("a","button secondary",i.linkLabel);a.href=i.link;card.append(a)}
   }
   items.append(card);
  }
  section.append(items);return section;
 }
 function closeMobileNav(){
  const nav=document.getElementById("navigation"),toggle=document.querySelector(".menu-toggle");
  if(nav&&toggle){nav.classList.remove("open");toggle.setAttribute("aria-expanded","false")}
 }
 function applyPublic(main,layout){
  const nav=document.getElementById("navigation");
  const existing=new Map(nav?Array.from(nav.querySelectorAll("a[href^='#']")).map(a=>[a.getAttribute("href").slice(1),a]):[]);
  const hidden=new Set(layout.filter(b=>!b.visible).map(b=>b.id));
  const nodes=new Map();
  for(const b of layout)if(b.kind!=="builtin")nodes.set(b.id,customSection(b));
  const newNav=new Map();
  if(nav){
   const staff=nav.querySelector('a[href="admin.html"]');
   const insertLink=a=>nav.insertBefore(a,staff?.parentElement===nav?staff:null);
   // Keep Home, Staff Portal and settings; reuse existing section links/listeners.
   for(const b of layout){
    const a=existing.get(b.id)||el("a","",b.label);
    a.href="#"+b.id;a.textContent=b.id==="support"?"Community links":b.id==="known-issues"?"Live bug tracker":b.label;a.addEventListener("click",closeMobileNav);
    newNav.set(b.id,a);
    if(b.nav&&b.visible)insertLink(a);else a.remove();
   }
   if(hidden.has("careers")&&!nav.querySelector('a[href="members.html"]')){
    const a=el("a","","Members Portal");a.href="members.html";insertLink(a);
   }
   nav.classList.add("hb-nav");
  }
  let observer;
  const sync=()=>{
   observer?.disconnect();
   try{
    const desired=[];
    for(const b of layout){
     const n=b.kind==="builtin"?document.getElementById(b.id):nodes.get(b.id);
     if(!n)continue;
     n.classList.add("hb-managed");n.hidden=!b.visible;desired.push(n);
    }
    const order=Array.from(main.children).filter(n=>desired.includes(n));
    if(order.length!==desired.length||order.some((n,i)=>n!==desired[i]))main.append(...desired);
    for(const a of main.querySelectorAll('a[href^="#"]')){
     // Don't interfere with external-link fallbacks (all point to locked Support).
     const hide=hidden.has(a.getAttribute("href").slice(1));
     a.classList.toggle("hb-hidden-link",hide);
     if(a.parentElement?.parentElement?.classList.contains("quick-strip"))a.parentElement.classList.toggle("hb-hidden-link",hide);
    }
    for(const b of layout){
     const a=newNav.get(b.id);
     if(a&&b.nav&&b.visible)a.hidden=!document.getElementById(b.id);
    }
   }finally{observer?.observe(main,{childList:true,subtree:true})}
  };
  observer=new MutationObserver(sync);sync();
 }
 async function homepage(){
  const main=document.querySelector("#main"),hero=document.querySelector("#home.hero");
  if(!main||!hero)return;
  try{
   const r=await rpc("public");
   if(r&&Number.isInteger(r.revision)&&r.revision>0&&valid(r.layout))applyPublic(main,r.layout);
  }catch{ /* The original homepage remains available if the builder is unavailable. */ }
 }

 const validRecord=r=>r&&valid(r.published)&&(r.draft===null||valid(r.draft))&&Number.isInteger(r.revision)&&Number.isInteger(r.published_revision)&&Array.isArray(r.history)&&r.history.every(h=>Number.isInteger(h.revision)&&typeof h.published_at==="string"&&Number.isFinite(Date.parse(h.published_at)));
 function staffView(view,token,active,setBusy){
  view.classList.add("hb-editor");
  const heading=el("h2","","Homepage builder"),
   hint=el("p","hint","Foundership only. Edit the layout, save a private draft, then publish separately from Save & publish. The hero, server status, quick links and support access remain available. Built-in content stays editable in your existing tabs. Save your draft before switching tabs or signing out. Do not include private information."),
   notice=el("p","hb-status","Loading saved layout…"),workspace=el("div","hb-workspace");
  notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");
  let record=null,layout=[],selected="hb-about",mobile=false,dirty=false,loading=false;
  const toolbar=el("div","hb-toolbar"),status=el("p","hb-state");
  const save=btn("Save draft",()=>persist(false)),publish=btn("Publish homepage",()=>persist(true),"primary"),reload=btn("Reload saved layout",()=>load(true)),reset=btn("Reset to default layout",()=>{
   if(confirm("Replace the editor layout with the original layout? This is not public until you publish.")){layout=defaults();selected=layout[0].id;mark();render()}
  });
  toolbar.append(save,publish,reload,reset);
  const region=el("div","hb-builder-grid"),list=el("div","hb-list"),edit=el("div","hb-edit"),preview=el("div","hb-preview"),history=el("div","hb-history");
  region.append(list,edit,preview);workspace.append(toolbar,status,region,history);workspace.hidden=true;
  view.append(heading,hint,notice,workspace);
  function buttons(){
   save.disabled=loading||!dirty;publish.disabled=loading;reload.disabled=loading;reset.disabled=loading;
   status.textContent=record?"Published revision "+record.published_revision+" · "+(dirty?"Unsaved editor changes":record.draft?"Private draft saved":"Editor matches published layout"):"";
  }
  function mark(){dirty=true;buttons()}
  async function run(task){
   if(loading||!active())return;
   loading=true;buttons();setBusy(true);
   try{await task()}catch(e){if(active())notice.textContent=e.message||"Request failed."}
   finally{if(active()){loading=false;setBusy(false);buttons()}}
  }
  function adopt(r){
   if(!validRecord(r))throw Error("Invalid layout response. Check the SQL installation.");
   record=r;layout=clone(r.draft??r.published);if(!layout.some(b=>b.id===selected))selected=layout[0].id;
   dirty=false;workspace.hidden=false;render();
  }
  function load(ask=false){
   if(ask&&dirty&&!confirm("Discard unsaved editor changes and reload?"))return;
   return run(async()=>{const r=await rpc("get",token);if(!active())return;adopt(r);notice.textContent="Ready. Changes are private until published."});
  }
  function persist(isPublish){
   if(!valid(layout)){notice.textContent="Check required titles, navigation labels, gallery image paths and section limits before saving.";return}
   if(isPublish&&!confirm("Publish this layout to every homepage visitor? Existing content and seasonal themes are unchanged."))return;
   return run(async()=>{
    const r=await rpc("save",token,{p_layout:layout,p_revision:record.revision,p_publish:isPublish});
    if(!active())return;adopt(r);
    notice.textContent=isPublish?"Homepage published. Refresh the public website to see it.":"Draft saved. The public homepage is unchanged.";
   });
  }
  function stageHistory(rev){
   if(!confirm("Load this previous layout into the editor, replacing unsaved changes? It will not publish automatically."))return;
   return run(async()=>{
    const old=await rpc("history",token,{p_revision:rev});if(!active())return;
    if(!valid(old))throw Error("This history entry is no longer available.");
    layout=clone(old);selected=layout[0].id;mark();render();notice.textContent="Revision "+rev+" restored to the editor. Publish to make it live.";
   });
  }
  function field(label,value,onChange,{max=100,area=false,placeholder=""}={}){
   const wrap=el("label","hb-field");wrap.append(el("span","",label));
   const input=el(area?"textarea":"input");input.value=value;input.maxLength=max;input.placeholder=placeholder;if(area)input.rows=3;
   input.oninput=()=>{onChange(input.value);mark();renderPreview()};wrap.append(input);return wrap;
  }
  function check(label,val,fn,locked=false){
   const wrap=el("label","hb-check"),input=el("input");input.type="checkbox";input.checked=val;input.disabled=locked;
   input.onchange=()=>{fn(input.checked);mark();renderList();renderPreview()};
   wrap.append(input,el("span","",label));return wrap;
  }
  function options(choices,value,onChange){
   const select=el("select");
   for(const [v,t] of choices){const o=el("option","",t);o.value=v;select.append(o)}
   select.value=value;select.onchange=()=>onChange(select.value);return select;
  }
  function move(i,d){
   if(i+d<0||i+d>=layout.length)return;
   [layout[i],layout[i+d]]=[layout[i+d],layout[i]];mark();render();
  }
  function renderList(){
   list.replaceChildren(el("h3","","Page sections"),el("p","hint","Top of page: Server status · Hero · Quick links (fixed)"));
   layout.forEach((b,i)=>{
    const row=el("div","hb-list-row"),text=btn((b.kind==="builtin"?labels[b.id]:(b.title||types[b.kind]))+(b.visible?"":" · Hidden"),()=>{selected=b.id;renderList();renderEdit()},"hb-select");
    text.setAttribute("aria-current",String(selected===b.id));
    const up=btn("↑",()=>move(i,-1),"hb-move"),down=btn("↓",()=>move(i,1),"hb-move");
    up.disabled=i===0;down.disabled=i===layout.length-1;
    up.setAttribute("aria-label","Move "+(b.title||b.label)+" up");down.setAttribute("aria-label","Move "+(b.title||b.label)+" down");
    row.append(text,up,down);list.append(row);
   });
   const add=el("div","hb-add"),select=options(Object.entries(types),"text",()=>{}),addButton=btn("Add section",()=>{
    if(layout.length>=29)return;
    const b=newBlock(select.value);layout.push(b);selected=b.id;mark();render();
   });
   select.setAttribute("aria-label","New section type");addButton.disabled=layout.length>=29;
   add.append(select,addButton);list.append(add,el("p","hint",(layout.length-9)+" / 20 custom sections"));
  }
  function renderEdit(){
   edit.replaceChildren();
   const b=layout.find(x=>x.id===selected);if(!b)return;
   edit.append(el("h3","",b.kind==="builtin"?labels[b.id]:types[b.kind]),
    field("Navigation label",b.label,v=>b.label=v,{max:40}),
    check("Show section on homepage",b.visible,v=>b.visible=v,b.id==="support"),
    check("Show link in navigation",b.nav,v=>b.nav=v,b.id==="support"));
   if(b.kind==="builtin"){
    edit.append(el("p","hint",b.id==="support"?"Community links and their navigation link cannot be hidden.":"Use the existing Staff Portal tabs to edit this section’s content."));return;
   }
   edit.append(field("Section heading",b.title,v=>{b.title=v;renderList()}),field("Section description / text",b.body,v=>b.body=v,{max:1200,area:true}));
   if(!["text","announcement"].includes(b.kind)){
    edit.append(el("h4","","Items"));
    b.items.forEach((it,i)=>{
     const card=el("div","hb-item-edit");
     card.append(field(b.kind==="faq"?"Question":"Item title",it.title,v=>it.title=v,{max:120}),
      field(b.kind==="faq"?"Answer":"Description",it.text,v=>it.text=v,{area:true,max:600}));
     if(b.kind==="gallery")card.append(field("Repository image path (required)",it.image,v=>it.image=v,{max:150,placeholder:"assets/london.png"}));
     if(b.kind==="links"){
      const wrap=el("label","hb-field");wrap.append(el("span","","Link destination"),options(destinations,it.link,v=>{it.link=v;mark();renderPreview()}));
      card.append(wrap,field("Button label",it.linkLabel,v=>it.linkLabel=v,{max:40}));
     }
     card.append(btn("Remove item",()=>{b.items.splice(i,1);mark();renderEdit();renderPreview()}));edit.append(card);
    });
    const add=btn("Add item",()=>{b.items.push(newItem(b.kind));mark();renderEdit();renderPreview()});add.disabled=b.items.length>=12;edit.append(add);
   }
   edit.append(btn("Delete custom section",()=>{if(confirm("Delete this section from the editor?")){layout=layout.filter(x=>x!==b);selected=layout[0].id;mark();render()}},"hb-delete"));
  }
  function renderPreview(){
   preview.replaceChildren();
   const controls=el("div","hb-toolbar"),desktop=btn("Desktop",()=>{mobile=false;renderPreview()}),phone=btn("Mobile",()=>{mobile=true;renderPreview()});
   desktop.setAttribute("aria-pressed",String(!mobile));phone.setAttribute("aria-pressed",String(mobile));controls.append(desktop,phone);
   preview.append(el("h3","","Layout preview"),el("p","hint","Illustrative preview of order, visibility and custom content. Existing live sections are represented by placeholders."),controls);
   const viewport=el("div","hb-preview-window"+(mobile?" hb-phone":""));
   const nav=el("div","hb-preview-nav");nav.append(el("b","","SILVER STUDIOS"),el("span","","Home"));
   layout.filter(b=>b.visible&&b.nav).forEach(b=>nav.append(el("span","",b.label)));
   if(layout.find(b=>b.id==="careers")?.visible===false)nav.append(el("span","","Members Portal"));
   nav.append(el("span","","Staff Portal"));
   const hero=el("div","hb-preview-hero");hero.append(el("small","","PROJECT LONDON"),el("h2","","Your story starts in London."),el("p","","Server status · Play on Roblox · Quick links"));
   viewport.append(nav,hero);
   for(const b of layout.filter(b=>b.visible)){
    if(b.kind==="builtin")viewport.append(el("div","hb-preview-placeholder",labels[b.id]+" — existing content"));
    else viewport.append(customSection(b,true));
   }
   preview.append(viewport);
  }
  function renderHistory(){
   history.replaceChildren(el("h3","","Published layout history"),el("p","hint","Restore any of the last 21 published layouts into the editor. This does not restore old leadership, rules or other content."));
   for(const h of record.history){
    const row=el("div","hb-history-row");
    const date=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"}).format(new Date(h.published_at));
    row.append(el("span","","Revision "+h.revision+" · "+date+(h.revision===record.published_revision?" · Live":"")),btn("Restore",()=>stageHistory(h.revision)));history.append(row);
   }
  }
  function render(){renderList();renderEdit();renderPreview();renderHistory();buttons()}
  void load();
 }
 window.SilverHomepageBuilder={staffView};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",homepage);else void homepage();
})();
