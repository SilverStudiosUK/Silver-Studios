"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const el=(tag,cls="",txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const btn=(txt,fn,cls="")=>{const b=el("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const imageOK=s=>typeof s==="string"&&s.length<=150&&(!s||/^assets\/([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|avif)$/.test(s));
 const words=(s,min,max)=>typeof s==="string"&&s.trim().length>=min&&s.length<=max;
 const aliasOK=s=>words(s,2,40)&&/^[\p{L}\p{N}_. -]{2,40}$/u.test(s);
 const freshDept=()=>({name:"New department",description:"",image:"",visible:false,divisions:[]});
 const freshDivision=()=>({name:"New division",description:"",visible:false,ranks:[]});
 const freshRank=()=>({name:"New rank",image:"",members:[]});
 const freshMember=()=>({name:"",image:"",title:"",approved:false});
 const membersCount=ds=>ds.reduce((a,d)=>a+d.divisions.reduce((b,t)=>b+t.ranks.reduce((c,r)=>c+r.members.length,0),0),0);
 function checkDirectory(ds){
  if(!Array.isArray(ds)||ds.length>40)throw Error("Up to 40 departments are supported.");
  if(new TextEncoder().encode(JSON.stringify(ds)).length>450000)throw Error("Directory is too large. Remove unused records or shorten descriptions.");
  if(membersCount(ds)>3000)throw Error("Up to 3,000 personnel assignments are supported across the directory.");
  for(const d of ds){
   if(!words(d.name,1,100)||!words(d.description,0,800)||!imageOK(d.image)||typeof d.visible!=="boolean"||!Array.isArray(d.divisions)||d.divisions.length>40)throw Error("Check department names, descriptions, logos and division limits.");
   for(const t of d.divisions){
    if(!words(t.name,1,100)||!words(t.description,0,800)||typeof t.visible!=="boolean"||!Array.isArray(t.ranks)||t.ranks.length>60)throw Error("Check division details in "+d.name+".");
    for(const r of t.ranks){
     if(!words(r.name,1,80)||!imageOK(r.image)||!Array.isArray(r.members))throw Error("Check rank details in "+t.name+".");
     for(const m of r.members){
      if(!aliasOK(m.name)||!imageOK(m.image)||!words(m.title,0,100)||typeof m.approved!=="boolean")throw Error("Enter a valid gaming name (2–40 letters, numbers, spaces, underscores, dots or hyphens), local image path and optional role title for each member in "+r.name+".");
     }
    }
   }
  }
  return ds;
 }
 async function rpc(name,token=null,body={}){
  let u;try{u=new URL(base)}catch{throw Error("Directory service is not configured.")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_"))throw Error("Directory service is not configured.");
  const headers={apikey:key,Accept:"application/json","Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
  const r=await fetch(base+"/rest/v1/rpc/ss_department_directory_"+name,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(15000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership access required.":data?.message||"Directory service unavailable.");
  return data;
 }
 function avatar(path,name,cls){
  const mark=el("span",cls),fallback=el("span","dd-initials",String(name).trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]||"").join("").toUpperCase()||"SS");
  mark.append(fallback);mark.setAttribute("aria-hidden","true");
  if(path&&imageOK(path)){const img=el("img");img.alt="";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";img.addEventListener("load",()=>{fallback.hidden=true});img.addEventListener("error",()=>{img.remove();fallback.hidden=false});mark.append(img);img.src=path}
  return mark;
 }
 function publicProjection(ds){
  return ds.filter(d=>d.visible).map(d=>({name:d.name,description:d.description,image:d.image,divisions:d.divisions.filter(t=>t.visible).map(t=>({name:t.name,description:t.description,ranks:t.ranks.map(r=>({name:r.name,image:r.image,members:r.members.filter(m=>m.approved).map(m=>({name:m.name,image:m.image,title:m.title}))})).filter(r=>r.members.length)}))}));
 }
 function renderDirectory(root,ds){
  root.replaceChildren();
  if(!ds.length)return;
  const chooser=el("div","dd-dept-grid"),detail=el("div","dd-public-detail");
  let dindex=0,tindex=0;
  function selectDepartment(i){dindex=i;tindex=0;draw();chooser.children[i]?.focus()}
  function draw(){
   chooser.replaceChildren();
   ds.forEach((d,i)=>{
    const b=btn("",()=>selectDepartment(i),"career-card dd-dept-button");
    b.setAttribute("aria-pressed",String(i===dindex));b.append(avatar(d.image,d.name,"dd-logo"),el("strong","",d.name));
    if(d.description)b.append(el("p","",d.description));
    b.append(el("span","dd-explore",i===dindex?"Selected department":"View department →"));chooser.append(b);
   });
   const d=ds[dindex];detail.replaceChildren();
   const heading=el("div","dd-dept-heading");heading.append(avatar(d.image,d.name,"dd-logo"),el("h3","",d.name));detail.append(heading);
   if(d.description)detail.append(el("p","dd-description",d.description));
   if(!d.divisions.length)return;
   const filter=el("div","dd-division-filter"),label=el("label","","Division"),select=el("select");
   label.append(select);d.divisions.forEach((t,i)=>{const o=el("option","",t.name);o.value=String(i);select.append(o)});select.value=String(tindex);
   select.onchange=()=>{tindex=Number(select.value);drawTeam()};filter.append(label);detail.append(filter);
   const roster=el("div","dd-roster");detail.append(roster);
   function drawTeam(){
    const t=d.divisions[tindex];roster.replaceChildren(el("h4","dd-team-title",t.name));
    if(t.description)roster.append(el("p","dd-description",t.description));
    for(const r of t.ranks){
     if(!r.members.length)continue;
     const group=el("section","dd-rank"),title=el("h5","dd-rank-title");
     if(r.image)title.append(avatar(r.image,r.name,"dd-insignia"));
     title.append(document.createTextNode(r.name));group.append(title);
     const grid=el("div","leaders dd-personnel");
     for(const m of r.members){
      const card=el("article","leader-card dd-person-card");
      card.append(avatar(m.image,m.name,"dd-avatar"),el("h3","leader-name",m.name),el("p","dd-role",r.name));
      if(m.title)card.append(el("p","dd-person-title",m.title));
      grid.append(card);
     }
     group.append(grid);roster.append(group);
    }
   }
   drawTeam();
  }
  root.append(chooser,detail);draw();
 }
 async function home(){
  const section=document.querySelector("#department-directory");if(!section)return;
  const root=section.querySelector(".dd-content");if(!root)return;
  try{
   const ds=await rpc("public");if(!Array.isArray(ds))throw Error("Invalid directory response.");
   renderDirectory(root,ds);section.hidden=!ds.length;
   document.querySelectorAll("[data-dd-nav]").forEach(a=>a.hidden=!ds.length);
  }catch(e){console.warn("Department directory could not load.",e);section.hidden=true;document.querySelectorAll("[data-dd-nav]").forEach(a=>a.hidden=true)}
 }
 function founderView(root,token,active,setBusy){
  root.replaceChildren(el("h2","","Department directory"),el("p","hint","Manage Project London's in-game departments, divisions and ranks. Save here to publish independently of Save & publish. No Roblox or Discord permissions change."));
  const toolbar=el("div","dd-toolbar"),save=btn("Save & publish directory",doSave,"primary"),reload=btn("Reload saved directory",load),preview=btn("Preview public directory",showPreview);
  const feedback=el("p","dd-feedback"),editor=el("div","dd-editor"),previewBox=el("div","dd-preview");feedback.setAttribute("role","status");previewBox.hidden=true;
  toolbar.append(save,reload,preview);root.append(toolbar,feedback,editor,previewBox);
  save.disabled=preview.disabled=true;
  let ds=null,revision=0,di=0,ti=0,ri=0,dirty=false,working=false;
  function status(msg,ok=false){feedback.textContent=msg;feedback.classList.toggle("success",ok)}
  function changed(){dirty=true;previewBox.hidden=true;status("Unsaved directory changes. Save & publish directory to update the homepage.")}
  function choose(d=di,t=ti,r=ri){di=d;ti=t;ri=r;draw()}
  function field(parent,label,object,k,max,area=false){
   const lab=el("label","dd-field",label),input=el(area?"textarea":"input");
   input.value=object[k];input.maxLength=max;if(area)input.rows=3;
   lab.append(input);parent.append(lab);
   input.addEventListener("input",()=>{object[k]=input.value;
    // A changed public identity/photo requires fresh approval.
    if(Object.hasOwn(object,"approved")&&object.approved){object.approved=false;const c=parent.querySelector(".dd-approval input");if(c)c.checked=false}
    changed();
   });return input;
  }
  function check(parent,label,object,k,cls=""){
   const lab=el("label","dd-check "+cls),inp=el("input");inp.type="checkbox";inp.checked=object[k];lab.append(inp,el("span","",label));parent.append(lab);inp.onchange=()=>{object[k]=inp.checked;changed()};return inp;
  }
  function picker(parent,label,arr,i,onSelect){
   const lab=el("label","dd-field",label),select=el("select");
   if(!arr.length){const opt=el("option","","No entries yet");opt.value="";select.append(opt);select.disabled=true}
   arr.forEach((v,n)=>{const opt=el("option","",v.name||"Unnamed");opt.value=String(n);select.append(opt)});
   if(arr.length)select.value=String(i);select.onchange=()=>onSelect(Number(select.value));lab.append(select);parent.append(lab);return select;
  }
  function moves(parent,arr,i,onChange,label){
   const actions=el("div","dd-small-actions");
   const shift=delta=>{const j=i+delta;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];changed();onChange(j)};
   const up=btn("Move up",()=>shift(-1)),down=btn("Move down",()=>shift(1));up.disabled=i===0;down.disabled=i===arr.length-1;
   actions.append(up,down,btn("Remove "+label,()=>{if(!confirm("Remove this "+label+" and any entries inside it? Save to publish the removal."))return;arr.splice(i,1);changed();onChange(Math.max(0,i-1))},"remove"));parent.append(actions);
  }
  function template(){
   const d=freshDept();d.name="Metropolitan Police";d.description="Explore our in-game policing divisions.";
   for(const name of ["Command Team","Roads Policing Unit (RPU)","Criminal Investigation Department (CID)","Response Policing"]){
    const t=freshDivision();t.name=name;
    const titles=name==="Command Team"?["Commissioner","Deputy Commissioner","Assistant Commissioner"]:name.includes("CID")?["Detective Chief Inspector","Detective Inspector","Detective Sergeant","Detective Constable"]:["Chief Inspector","Inspector","Sergeant","Constable"];
    t.ranks=titles.map(name=>({...freshRank(),name}));d.divisions.push(t);
   }
   ds.push(d);changed();choose(ds.length-1,0,0);
  }
  function draw(){
   if(!active()||!ds)return;editor.replaceChildren();previewBox.hidden=true;
   const depCard=el("section","card dd-admin-card");depCard.append(el("h3","","Departments"));
   const depAdd=btn("Add department",()=>{ds.push(freshDept());changed();choose(ds.length-1,0,0)});depAdd.disabled=ds.length>=40;depCard.append(depAdd);
   if(!ds.length)depCard.append(btn("Add Metropolitan Police template",template),el("p","hint","Start from a template or create your own department. Templates are hidden until published."));
   editor.append(depCard);if(!ds.length)return;
   di=Math.min(di,ds.length-1);const d=ds[di];
   const dp=picker(depCard,"Select department",ds,di,i=>choose(i,0,0));
   const dn=field(depCard,"Department name",d,"name",100);dn.addEventListener("input",()=>dp.options[di].textContent=d.name||"Unnamed");
   field(depCard,"Public description",d,"description",800,true);field(depCard,"Logo path (optional)",d,"image",150).placeholder="assets/met-police.png";
   check(depCard,"Show department on homepage",d,"visible");
   moves(depCard,ds,di,i=>choose(i,0,0),"department");
   const divCard=el("section","card dd-admin-card");divCard.append(el("h3","","Divisions"));
   const divAdd=btn("Add division",()=>{d.divisions.push(freshDivision());changed();choose(di,d.divisions.length-1,0)});divAdd.disabled=d.divisions.length>=40;divCard.append(divAdd);editor.append(divCard);
   if(!d.divisions.length){divCard.append(el("p","hint","Add Command Team, RPU or another in-game division."));return}
   ti=Math.min(ti,d.divisions.length-1);const t=d.divisions[ti];
   const tp=picker(divCard,"Select division",d.divisions,ti,i=>choose(di,i,0));
   const tn=field(divCard,"Division name",t,"name",100);tn.addEventListener("input",()=>tp.options[ti].textContent=t.name||"Unnamed");
   field(divCard,"Public description",t,"description",800,true);check(divCard,"Show this division",t,"visible");moves(divCard,d.divisions,ti,i=>choose(di,i,0),"division");
   const rankCard=el("section","card dd-admin-card");rankCard.append(el("h3","","Ranks"),el("p","hint","Order highest to lowest using Move up and Move down. Unoccupied ranks are automatically hidden."));
   const rankAdd=btn("Add rank",()=>{t.ranks.push(freshRank());changed();choose(di,ti,t.ranks.length-1)});rankAdd.disabled=t.ranks.length>=60;rankCard.append(rankAdd);editor.append(rankCard);
   if(!t.ranks.length)return;
   ri=Math.min(ri,t.ranks.length-1);const r=t.ranks[ri];
   const rp=picker(rankCard,"Select rank",t.ranks,ri,i=>choose(di,ti,i));
   const rn=field(rankCard,"Rank name",r,"name",80);rn.addEventListener("input",()=>rp.options[ri].textContent=r.name||"Unnamed");
   field(rankCard,"Rank insignia path (optional)",r,"image",150).placeholder="assets/inspector.png";moves(rankCard,t.ranks,ri,i=>choose(di,ti,i),"rank");
   const roster=el("section","card dd-admin-card");roster.append(el("h3","","Personnel — "+r.name),el("p","hint","Multiple members may hold the same rank. Use gaming aliases and approved avatar art only. Never add real names, contact details or real-life photos. Each listing needs the member's agreement to public display."));editor.append(roster);
   for(const [i,m] of r.members.entries()){
    const card=el("article","dd-member-edit");card.append(el("h4","","Member "+(i+1)));
    field(card,"Public gaming name",m,"name",40);field(card,"Avatar path (optional)",m,"image",150).placeholder="assets/member-avatar.png";field(card,"Optional public role title",m,"title",100);
    check(card,"This member has agreed to public display of this name, image and role",m,"approved","dd-approval");
    const moveRow=el("div","dd-small-actions");
    const up=btn("Move up",()=>{[r.members[i-1],r.members[i]]=[m,r.members[i-1]];changed();draw()}),down=btn("Move down",()=>{[r.members[i+1],r.members[i]]=[m,r.members[i+1]];changed();draw()});up.disabled=i===0;down.disabled=i===r.members.length-1;
    moveRow.append(up,down,btn("Remove member",()=>{r.members.splice(i,1);changed();draw()},"remove"));card.append(moveRow);
    if(t.ranks.length>1){const mover=el("div","dd-move-rank"),sel=el("select");sel.setAttribute("aria-label","Move to rank");for(const [j,item] of t.ranks.entries()){if(j===ri)continue;const o=el("option","",item.name);o.value=String(j);sel.append(o)}
     mover.append(sel,btn("Move to rank",()=>{const j=Number(sel.value);r.members.splice(i,1);m.approved=false;t.ranks[j].members.push(m);changed();choose(di,ti,j)}));card.append(mover);
    }
    roster.append(card);
   }
   const add=btn("Add personnel",()=>{r.members.push(freshMember());changed();draw();const cards=editor.querySelectorAll(".dd-member-edit");cards[cards.length-1]?.querySelector("input")?.focus()},"primary");add.disabled=membersCount(ds)>=3000;roster.append(add);
  }
  async function load(){
   if(working||!active())return;if(dirty&&!confirm("Discard unsaved directory changes?"))return;
   working=true;setBusy(true);status("Loading saved directory…");
   try{const result=await rpc("get",token);if(!active())return;if(!Number.isInteger(result?.revision)||!Array.isArray(result.directory))throw Error("Invalid directory response.");ds=result.directory;revision=result.revision;di=ti=ri=0;dirty=false;draw();save.disabled=preview.disabled=false;status("Saved directory • revision "+revision,true)}
   catch(e){if(active())status(e.message)}
   finally{working=false;setBusy(false)}
  }
  async function doSave(){
   if(!ds||working||!active())return;
   try{checkDirectory(ds)}catch(e){status(e.message);return}
   if(!confirm("Publish this directory? Only visible departments and divisions and approved personnel will appear publicly."))return;
   working=true;setBusy(true);status("Saving directory…");
   try{const result=await rpc("save",token,{p_directory:ds,p_revision:revision});if(!active())return;if(!Number.isInteger(result?.revision)||!Array.isArray(result.directory))throw Error("Could not confirm save. Reload to check.");ds=result.directory;revision=result.revision;dirty=false;draw();status("Directory published • revision "+revision+". Refresh the homepage to see it.",true)}
   catch(e){if(active())status(e.message+" Your edits are still in this editor.")}
   finally{working=false;setBusy(false)}
  }
  function showPreview(){
   if(!ds||working)return;try{checkDirectory(ds);previewBox.hidden=false;previewBox.replaceChildren(el("h3","","Public preview"));const projected=publicProjection(ds);if(!projected.length)previewBox.append(el("p","hint","Nothing will appear until a department is visible."));else{const holder=el("div");previewBox.append(holder);renderDirectory(holder,projected)}previewBox.scrollIntoView({block:"nearest"})}catch(e){status(e.message)}
  }
  root.append(el("p","hint","Switching Staff Portal tabs discards unsaved directory edits. Publish only approved information. Images must be uploaded to your public repository’s assets folder first (PNG, JPG, JPEG, WebP or AVIF; simple filenames)."));
  void load();
 }
 window.SilverDepartments={founderView};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",home,{once:true});else void home();
})();
