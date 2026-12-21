"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||""),bucket="silver-fleet-images";
 const el=(tag,cls="",s)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(s!==undefined)x.textContent=s;return x};
 const btn=(s,fn,cls="")=>{const b=el("button",cls,s);b.type="button";b.onclick=fn;return b};
 const clone=x=>JSON.parse(JSON.stringify(x)),uid=()=>crypto.randomUUID(),kinds={vehicle:"Vehicle",uniform:"Uniform"};
 const pathOK=p=>typeof p==="string"&&/^[a-f0-9-]{36}\.jpg$/.test(p);
 const valid=x=>x&&Array.isArray(x.departments)&&Array.isArray(x.items)&&x.departments.length<=80&&x.items.length<=150&&x.departments.every(d=>d&&typeof d.id==="string"&&typeof d.name==="string"&&typeof d.visible==="boolean")&&x.items.every(i=>i&&typeof i.id==="string"&&typeof i.department==="string"&&Object.hasOwn(kinds,i.kind)&&typeof i.name==="string"&&typeof i.description==="string"&&typeof i.visible==="boolean"&&Array.isArray(i.images)&&i.images.length<=4&&i.images.every(pathOK));
 function headers(token,json=true){
  const u=new URL(base);if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_"))throw Error("Fleet backend not configured.");
  return {apikey:key,...(json?{"Content-Type":"application/json"}:{}),...(token?{Authorization:"Bearer "+token}:{})};
 }
 async function call(url,opts,timeout=15000){
  const r=await fetch(base+url,{...opts,cache:"no-store",signal:AbortSignal.timeout(timeout)});
  const j=await r.json().catch(()=>null);if(!r.ok)throw Error(j?.message||j?.error||"Gallery request failed ("+r.status+").");return j;
 }
 const rpc=(name,token,data={})=>call("/rest/v1/rpc/ss_fleet_showcase_"+name,{method:"POST",headers:headers(token),body:JSON.stringify(data)});
 async function signed(path,token){
  if(!pathOK(path))throw Error("Invalid image.");
  const j=await call("/storage/v1/object/sign/"+bucket+"/"+path,{method:"POST",headers:headers(token),body:JSON.stringify({expiresIn:300})});
  const raw=j?.signedURL||j?.signedUrl;if(typeof raw!=="string")throw Error("Image unavailable.");
  const url=new URL(raw.startsWith("/object/sign/")?base+"/storage/v1"+raw:raw,base);
  if(url.origin!==new URL(base).origin||url.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||!url.searchParams.has("token"))throw Error("Invalid image URL.");return url.href;
 }
 function photo(path,name,token,lazy=true){
  const holder=el("div","fs-photo"),image=el("img");image.alt=name;image.decoding="async";const state=el("span","fs-image-status","Loading image…");holder.append(image,state);image.hidden=true;
  async function show(){try{const url=await signed(path,token);if(!holder.isConnected)return;image.onload=()=>{image.hidden=false;state.hidden=true};image.onerror=()=>{image.hidden=true;state.hidden=false;state.textContent="Image unavailable"};image.src=url}catch{state.textContent="Image unavailable"}}
  if(lazy&&"IntersectionObserver" in window){const obs=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){obs.disconnect();void show()}},{rootMargin:"150px"});obs.observe(holder)}else void show();
  return holder;
 }
 function lightbox(item,start=0){
  const old=document.querySelector(".fs-lightbox");if(old)old.remove();
  const d=el("dialog","fs-lightbox"),box=el("div","fs-viewer"),title=el("h3","",item.name),body=el("div"),controls=el("div","fs-row");let idx=start;
  const counter=el("span");const paint=()=>{body.replaceChildren(photo(item.images[idx],item.name+" – image "+(idx+1),null,false));counter.textContent=(idx+1)+" / "+item.images.length};
  const close=btn("Close",()=>d.close()),prev=btn("Previous",()=>{idx=(idx+item.images.length-1)%item.images.length;paint()}),next=btn("Next",()=>{idx=(idx+1)%item.images.length;paint()});
  prev.disabled=next.disabled=item.images.length<2;controls.append(prev,counter,next,close);box.append(title,body,controls);d.append(box);document.body.append(d);d.addEventListener("close",()=>d.remove());d.showModal();paint();
 }
 function select(options,value,onChange){
  const s=el("select");for(const [v,n] of options){const o=el("option","",n);o.value=v;s.append(o)}s.value=value;s.onchange=()=>onChange(s.value);return s;
 }
 function field(label,control){const l=el("label","fs-field");l.append(el("span","",label),control);return l}
 function input(value,max,change,multi=false){const n=el(multi?"textarea":"input");n.value=value;n.maxLength=max;n.oninput=()=>change(n.value);if(multi)n.rows=4;return n}
 function check(label,value,change){const c=el("input");c.type="checkbox";c.checked=value;c.onchange=()=>change(c.checked);const l=el("label","fs-check");l.append(c,el("span","",label));return l}
 function publicGallery(root,layout){
  let kind="all",dep="all",query="";
  const tools=el("div","fs-filters"),search=input("",120,v=>{query=v.toLowerCase().trim();paint()});search.placeholder="Search vehicles or uniforms";search.setAttribute("aria-label","Search vehicles or uniforms");
  const depts=select([["all","All departments"],...layout.departments.filter(d=>layout.items.some(i=>i.department===d.id)).map(d=>[d.id,d.name])],dep,v=>{dep=v;paint()});depts.setAttribute("aria-label","Department");
  const type=el("div","v2-fleet-tabs");type.setAttribute("role","group");type.setAttribute("aria-label","Item type");
  for(const [value,name] of [["all","All items"],["vehicle","Vehicles"],["uniform","Uniforms"]]){
   const b=btn(name,()=>{kind=value;paint()});b.dataset.kind=value;type.append(b);
  }
  const results=el("div","fs-results");tools.append(search,depts,type);root.replaceChildren(tools,results);
  function paint(){
   results.replaceChildren();for(const b of type.children)b.setAttribute("aria-pressed",String(b.dataset.kind===kind));let count=0;
   for(const d of layout.departments){
    if(dep!=="all"&&dep!==d.id)continue;
    const rows=layout.items.filter(i=>i.department===d.id&&(kind==="all"||kind===i.kind)&&(!query||(i.name+" "+i.description+" "+d.name).toLowerCase().includes(query)));
    if(!rows.length)continue;count+=rows.length;
    const grid=el("div","fs-grid");for(const i of rows){
     const card=el("article","fs-card");
     if(i.images.length){const b=btn("",()=>lightbox(i),"fs-photo-button");b.setAttribute("aria-label","View photos of "+i.name);b.append(photo(i.images[0],i.name,null));if(i.images.length>1)b.append(el("span","fs-count",i.images.length+" photos"));card.append(b)}
     else card.append(el("div","fs-placeholder",kinds[i.kind]));
     const info=el("div","fs-card-info");info.append(el("span","fs-kind",kinds[i.kind]),el("h3","",i.name));if(i.description)info.append(el("p","",i.description));card.append(info);grid.append(card);
    }
    results.append(el("h3","fs-department",d.name),grid);
   }
   if(!count)results.append(el("p","fs-empty",layout.items.length?"No matching vehicles or uniforms.":"Fleet and uniform photos will appear here when published."));
  }paint();
 }
 async function homepage(){
  const root=document.getElementById("fleet-showcase-content");if(!root)return;let request=0,previous="";
  async function refresh(){
   const mark=++request;
   try{const r=await rpc("public",null);if(mark!==request)return;if(!r||typeof r.available!=="boolean"||!valid(r.layout))throw Error("Invalid gallery response.");
    const json=JSON.stringify(r);if(json===previous)return;previous=json;document.querySelector(".fs-lightbox")?.close();
    if(r.available)publicGallery(root,r.layout);else root.replaceChildren(el("p","fs-empty","This gallery is currently unavailable."));
   }catch{if(mark===request&&!previous)root.replaceChildren(el("p","fs-empty","Gallery temporarily unavailable."))}
  }
  window.SilverMaintenance?.subscribe(()=>{void refresh()});void refresh();setInterval(()=>{if(!document.hidden)void refresh()},60000);
 }
 async function jpeg(file){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>20*1024*1024||file.size===0)throw Error("Choose a JPG, PNG or WebP image under 20 MB.");
  const img=await createImageBitmap(file);try{
   if(img.width*img.height>48000000)throw Error("Image dimensions are too large.");
   const c=document.createElement("canvas"),ctx=c.getContext("2d",{alpha:false});let scale=Math.min(1,1600/Math.max(img.width,img.height));
   for(let n=0;n<8;n++){
    c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
    ctx.fillStyle="#16191e";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",Math.max(.54,.88-n*.05)));if(blob&&blob.size<=512000)return blob;scale*=.82;
   }throw Error("Image could not be compressed.");
  }finally{img.close()}
 }
 async function upload(file,token){
  const blob=await jpeg(file),path=uid()+".jpg";
  await call("/storage/v1/object/"+bucket+"/"+path,{method:"POST",headers:{...headers(token,false),"Content-Type":"image/jpeg","x-upsert":"false","cache-control":"max-age=300"},body:blob},45000);return path;
 }
 async function cleanup(token){
  const paths=await rpc("cleanup",token);
  if(!Array.isArray(paths)||paths.length>200||!paths.every(pathOK))throw Error("Invalid cleanup response.");
  if(paths.length)await call("/storage/v1/object/"+bucket,{method:"DELETE",headers:headers(token),body:JSON.stringify({prefixes:paths})},45000);
  return paths.length;
 }
 function staffView(root,token,active,setBusy){
  root.classList.add("fs-admin");let record=null,layout=null,selected=null,dirty=false,running=false;
  const status=el("p","fs-status","Loading gallery…"),meta=el("p","fs-meta"),workspace=el("div","fs-workspace"),toolbar=el("div","fs-row");
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const save=btn("Save draft",()=>persist(false)),publish=btn("Publish gallery",()=>persist(true),"primary"),reload=btn("Reload saved gallery",()=>load(true)),clean=btn("Remove unused uploads",()=>run(async()=>{if(dirty)throw Error("Save your draft before cleaning unused images.");const n=await cleanup(token);status.textContent=n+" unused images cleaned up."}));
  toolbar.append(save,publish,reload,clean);
  root.append(el("h2","","Fleets & uniforms"),el("p","hint","Foundership only. Add game departments and upload images straight from your device. Only published, visible entries appear on the homepage. Save before changing tabs. Use game screenshots only, without personal information."),toolbar,meta,status,workspace);
  const mark=()=>{dirty=true;meta.textContent="Unsaved changes • Published revision "+record.published_revision};
  const run=async(fn)=>{if(running||!active())return;running=true;setBusy(true);try{await fn()}catch(e){if(active())status.textContent=e.message||"Gallery action failed."}finally{running=false;setBusy(false)}};
  async function load(ask=false){if(ask&&dirty&&!confirm("Discard unsaved changes?"))return;await run(async()=>{const r=await rpc("get",token);if(!valid(r?.published)||(r.draft!==null&&!valid(r.draft))||!Number.isInteger(r.revision)||!Number.isInteger(r.published_revision))throw Error("Invalid catalogue response.");if(!active())return;record=r;layout=clone(r.draft||r.published);dirty=false;selected=layout.items[0]?.id||null;render();status.textContent="Saved gallery loaded."})}
  async function persist(publishNow){if(!layout)return;if(publishNow&&!confirm("Publish this gallery for all website visitors?"))return;await run(async()=>{
   const r=await rpc("save",token,{p_layout:layout,p_revision:record.revision,p_publish:publishNow});if(!active())return;record=r;dirty=false;layout=clone(r.draft||r.published);render();status.textContent=publishNow?"Gallery published.":"Private draft saved.";
   // Unused media can be freed with the manual cleanup button after saving.
  })}
  function reorder(list,index,delta){if(index+delta<0||index+delta>=list.length)return;[list[index],list[index+delta]]=[list[index+delta],list[index]];mark();render()}
  function arrows(list,index){const up=btn("↑",()=>reorder(list,index,-1)),down=btn("↓",()=>reorder(list,index,1));up.setAttribute("aria-label","Move up");down.setAttribute("aria-label","Move down");up.disabled=index===0;down.disabled=index===list.length-1;return [up,down]}
  function render(){
   if(!active()||!layout)return;
   meta.textContent=dirty?"Unsaved changes • Published revision "+record.published_revision:(record.draft?"Private draft saved":"No unpublished draft")+" • Published revision "+record.published_revision;
   const dp=el("section","fs-panel");dp.append(el("h3","","Departments"));
   const addrow=el("div","fs-row"),name=input("",80,()=>{});name.placeholder="Department name";name.setAttribute("aria-label","New department name");
   const add=btn("Add department",()=>{const n=name.value.trim();if(!n||layout.departments.some(d=>d.name.toLowerCase()===n.toLowerCase())){status.textContent="Enter a unique department name.";return}if(layout.departments.length>=80)return;layout.departments.push({id:uid(),name:n,visible:true});mark();render()});addrow.append(name,add);dp.append(addrow);
   layout.departments.forEach((d,index)=>{
    const line=el("div","fs-dept-edit"),n=input(d.name,80,v=>{d.name=v;mark()});n.setAttribute("aria-label","Department name");
    line.append(n,check("Visible",d.visible,v=>{d.visible=v;mark()}),...arrows(layout.departments,index),btn("Remove",()=>{if(!confirm("Remove this department and its entries from the draft?"))return;layout.departments.splice(index,1);layout.items=layout.items.filter(i=>i.department!==d.id);mark();render()}));dp.append(line);
   });
   const items=el("section","fs-panel");items.append(el("h3","","Vehicles & uniforms"));
   const addItem=kind=>{if(!layout.departments.length){status.textContent="Add a department first.";return}if(layout.items.length>=150)return;const i={id:uid(),department:layout.departments[0].id,kind,name:"New "+kind,description:"",visible:true,images:[]};layout.items.push(i);selected=i.id;mark();render()};
   const actions=el("div","fs-row");actions.append(btn("+ Add vehicle",()=>addItem("vehicle")),btn("+ Add uniform",()=>addItem("uniform")));items.append(actions);
   const list=el("div","fs-item-list");layout.items.forEach((i,index)=>{const row=el("div","fs-item-row"),b=btn(i.name+" • "+kinds[i.kind]+(i.visible?"":" • Hidden"),()=>{selected=i.id;render()});b.setAttribute("aria-current",String(i.id===selected));row.append(b,...arrows(layout.items,index));list.append(row)});items.append(list);
   const edit=el("section","fs-panel");const item=layout.items.find(i=>i.id===selected);
   if(item){
    edit.append(el("h3","","Edit "+kinds[item.kind].toLowerCase()),field("Name",input(item.name,120,v=>{item.name=v;mark()})),field("Department",select(layout.departments.map(d=>[d.id,d.name]),item.department,v=>{item.department=v;mark()})),field("Type",select(Object.entries(kinds),item.kind,v=>{item.kind=v;mark()})),field("Description (optional)",input(item.description,800,v=>{item.description=v;mark()},true)),check("Visible when published",item.visible,v=>{item.visible=v;mark()}));
    edit.append(el("h4","","Photos ("+item.images.length+"/4)"));
    const photos=el("div","fs-thumbs");item.images.forEach((p,index)=>{const thumb=el("div","fs-thumb");thumb.append(photo(p,item.name+" photo "+(index+1),token,false));const bar=el("div","fs-row");bar.append(...arrows(item.images,index),btn("Remove",()=>{item.images.splice(index,1);mark();render()}));thumb.append(bar);photos.append(thumb)});edit.append(photos);
    const drop=el("div","fs-drop"),picker=el("input");picker.type="file";picker.accept="image/jpeg,image/png,image/webp";picker.multiple=true;picker.disabled=item.images.length>=4;picker.setAttribute("aria-label","Upload gallery photos");
    drop.append(el("strong","","Drag and drop photos here"),el("p","","JPG, PNG or WebP • Automatically compressed • Up to 4 photos"),picker);
    async function addFiles(files){if(!files.length)return;if(files.length>4-item.images.length){status.textContent="Choose no more than "+(4-item.images.length)+" additional photos.";return}await run(async()=>{let n=0,errors=[];for(const file of files){status.textContent="Uploading photo "+(n+1)+"…";try{const p=await upload(file,token);item.images.push(p);mark();n++}catch(e){errors.push(e.message)}}render();status.textContent=n+" photos uploaded. Save your draft to keep them."+(errors.length?" "+errors.join(" "):"")})}
    picker.onchange=()=>void addFiles(Array.from(picker.files));drop.ondragover=e=>{e.preventDefault();drop.classList.add("fs-drag")};drop.ondragleave=()=>drop.classList.remove("fs-drag");drop.ondrop=e=>{e.preventDefault();drop.classList.remove("fs-drag");void addFiles(Array.from(e.dataTransfer.files))};
    edit.append(drop,btn("Remove this entry",()=>{if(confirm("Remove this item from the draft?")){layout.items=layout.items.filter(i=>i.id!==item.id);selected=layout.items[0]?.id||null;mark();render()}}));
   }else edit.append(el("p","","Select an item or add a vehicle or uniform."));
   workspace.replaceChildren(dp,items,edit);
  }
  void load();
 }
 window.SilverFleetShowcase={staffView};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",homepage);else void homepage();
})();
