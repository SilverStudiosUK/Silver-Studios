"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const names={announcement:"Announcements",handbook:"Staff handbook",meeting:"Meetings",task:"My tasks",training:"Training"};
 const tabs={overview:"Overview",...names,requests:"Staff requests",promotion:"Promotion requests",leave:"Leave of absence"};
 const types={requests:"Staff request",promotion:"Promotion request",leave:"Leave of absence"};
 const el=(tag,cls="",txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const button=(txt,fn,cls="")=>{const b=el("button",cls,txt);b.type="button";b.onclick=fn;return b};
 const note=(t)=>el("p","sh-note",t);
 const card=()=>el("article","card sh-card");
 const chip=t=>el("span","sh-chip",t);
 const field=(t,e)=>{const l=el("label","sh-field");l.append(el("span","",t),e);return l};
 const input=(v="",max=120,type="text")=>{const i=el("input");i.type=type;i.value=v??"";i.maxLength=max;return i};
 const area=(v="",max=3000)=>{const i=el("textarea");i.value=v??"";i.maxLength=max;i.rows=4;return i};
 const select=(list,v)=>{const s=el("select");for(const [value,label] of list){const o=el("option","",label);o.value=value;s.append(o)}if(v!==undefined)s.value=v;return s};
 const format=t=>new Date(t).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"});
 const heading=(title,detail)=>{const x=el("div","sh-heading");x.append(el("h2","",title));if(detail)x.append(note(detail));return x};
 function backend(){
  let u;try{u=new URL(base)}catch{throw Error("Staff Hub backend is not configured.")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_"))throw Error("Staff Hub backend is not configured.");
 }
 async function call(path,token,body){
  backend();if(!token)throw Error("Sign in required.");
  const r=await fetch(base+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(25000)});
  const d=await r.json().catch(()=>null);
  if(!r.ok||!d)throw Error(r.status===401?"Please sign in again.":r.status===403?"Access denied.":d?.message||"Staff Hub is unavailable.");
  return d;
 }
 const rpc=(name,token,body={})=>call("/rest/v1/rpc/ss_staff_hub_"+name,token,body);
 const member=(token,action,payload={})=>call("/functions/v1/staff-hub",token,{action,payload});
 function connect(token,alive,report){
  let mounted=null,version=0,active="overview",data=null,inFlight=false,timer=null,rank="",closed=false,lastCheck=0;
  const valid=()=>!closed&&alive(),display=()=>valid()&&mounted?.isConnected,stop=()=>{clearInterval(timer);timer=null};
  const setAccess=(ok,msg)=>{if(valid())report(ok,msg)};
  function locked(message){
   data=null;rank="";if(display()){mounted.replaceChildren(heading("Staff Hub locked",message),button("Check Discord roles again",()=>void run("dashboard"),"primary"))}setAccess(false,message);
  }
  async function run(action,payload={}){
   if(!valid()||inFlight)return;
   const runVersion=version;inFlight=true;
   if(display()&&action!=="verify"){mounted.inert=true;}
   try{
    // Avoid the database's one-second per-user rate limit when navigating quickly.
    const delay=Math.max(0,1200-(Date.now()-lastCheck));if(delay)await new Promise(r=>setTimeout(r,delay));
    if(!valid()||runVersion!==version)return;
    lastCheck=Date.now();const result=await member(token,action,payload);
    if(!valid()||runVersion!==version)return;
    if(result.allowed!==true){locked(result.message||"Staff access denied.");return}
    rank=result.rank;setAccess(true,"Discord staff role verified: "+rank);
    if(action!=="verify"){
     if(!Array.isArray(result.items)||!Array.isArray(result.requests))throw Error("Unexpected Staff Hub response.");
     data=result;if(display())render();
    }else if(display()&&data){const r=mounted.querySelector(".sh-rank");if(r)r.textContent="Verified · "+rank;}
   }catch(e){if(valid()&&runVersion===version)locked(e.message||"Staff Hub unavailable.")}
   finally{inFlight=false;if(display()){mounted.inert=false;if(runVersion!==version&&!data&&!document.hidden)void run("dashboard");}}
  }
  function resource(i){
   const c=card();c.append(el("h3","",i.title));if(i.due)c.append(note(i.due));if(i.body)c.append(el("p","sh-copy",i.body));
   if(["task","training"].includes(i.kind)){
    c.append(chip(i.status));if(i.status!=="Completed"){const a=el("div","sh-actions");a.append(button("In progress",()=>void run("progress",{id:i.id,status:"In progress"})),button("Submit for review",()=>void run("progress",{id:i.id,status:"Submitted"}),"primary"));c.append(a)}
   }return c;
  }
  function requestView(container,type){
   const c=card(),title=input(),body=area("",1800),form=el("form","sh-form");
   title.required=true;form.append(el("h3","","Submit "+type.toLowerCase()),field(type==="Leave of absence"?"Dates (e.g. 24–28 December)":"Subject",title),field("Optional note",body),note("Use only community-related information. Do not include real names, private contact details, medical details or passwords."));
   const b=el("button","primary","Submit request");b.type="submit";form.append(b);form.onsubmit=e=>{e.preventDefault();void run("request",{kind:type,title:title.value.trim(),body:body.value.trim()})};c.append(form);container.append(c);
   const rs=data.requests.filter(r=>r.kind===type);container.append(el("h3","","My "+type.toLowerCase()+"s"));
   if(!rs.length)container.append(note("No requests yet."));
   for(const r of rs){const a=card();a.append(el("h3","",r.title),chip(r.status),note(format(r.created_at)),el("p","sh-copy",r.body));if(r.response)a.append(el("strong","","Management response"),el("p","sh-copy",r.response));container.append(a)}
  }
  function render(){
   if(!display()||!data)return;
   mounted.replaceChildren();
   const top=el("div","sh-banner"),info=el("div");info.append(el("h2","","Staff Hub"),el("p","sh-rank","Verified · "+rank),note("Silver Studios · Project London"));
   top.append(info,button("Refresh Discord roles",()=>void run("dashboard")));mounted.append(top);
   const layout=el("div","sh-layout"),nav=el("nav","sh-nav"),main=el("div","sh-main");nav.setAttribute("aria-label","Staff Hub sections");
   for(const [k,v] of Object.entries(tabs)){const b=button(v,()=>{active=k;render()});if(k===active)b.setAttribute("aria-current","page");nav.append(b)}
   layout.append(nav,main);mounted.append(layout);
   if(active==="overview"){
    const stats=el("div","sh-stats"),items=data.items;
    for(const [title,n,k] of [["Open tasks",items.filter(i=>i.kind==="task"&&i.status!=="Completed").length,"task"],["Training",items.filter(i=>i.kind==="training"&&i.status!=="Completed").length,"training"],["Meetings",items.filter(i=>i.kind==="meeting").length,"meeting"],["Open requests",data.requests.filter(r=>["Pending","Under review"].includes(r.status)).length,"requests"]]){
     const c=button("",()=>{active=k;render()},"sh-stat");c.append(el("strong","",String(n)),el("span","",title));stats.append(c)
    }main.append(heading("Staff overview"),stats,el("h3","","Latest announcements"));
    const announcements=items.filter(i=>i.kind==="announcement").slice(0,3);if(!announcements.length)main.append(note("No announcements yet."));for(const i of announcements)main.append(resource(i));
   }else if(types[active]){main.append(heading(tabs[active]));requestView(main,types[active])}
   else{main.append(heading(tabs[active]));const items=data.items.filter(i=>i.kind===active);if(!items.length)main.append(note("Nothing published here yet."));for(const i of items)main.append(resource(i))}
  }
  const hide=()=>{stop();version++;if(mounted){mounted.inert=false;mounted.replaceChildren()}mounted=null;data=null;rank=""};
  const refreshVisible=()=>{if(display()&&!document.hidden)void run(data?"verify":"dashboard")};
  const visibility=()=>{if(document.hidden&&display()){data=null;rank="";version++;mounted.replaceChildren(note("Checking staff access…"));mounted.inert=false;}else refreshVisible();};
  document.addEventListener("visibilitychange",visibility);
  return {
   verify:()=>run("verify"),
   mount(node){hide();mounted=node;active="overview";node.replaceChildren(note("Verifying your Discord staff role…"));void run("dashboard");timer=setInterval(refreshVisible,60000)},
   refresh:()=>run("dashboard"),unmount:hide,
   close(){closed=true;hide();document.removeEventListener("visibilitychange",visibility)}
  };
 }
 function adminView(root,token,mode,alive,setBusy){
  let data=null,busy=false,tab="items";
  const status=el("p","sh-note");status.setAttribute("role","status");
  const content=el("div","sh-admin-content");root.replaceChildren(heading(mode==="settings"?"Staff Hub role settings":"Staff Hub management",mode==="settings"?"Foundership only. Discord role mappings grant access to the separate Staff Hub, never to this Staff Portal.":"Management+ only. Publish resources, review submissions and update staff requests."),status,content);
  async function load(action="list",payload={}){
   if(busy||!alive())return;busy=true;setBusy(true);status.textContent="Saving / loading…";
   try{
    data=mode==="settings"?await rpc(action==="save"?"config_save":"config_get",token,payload):await rpc("admin",token,{p_action:action,p_payload:payload});
    if(alive()){status.textContent=action==="list"?"Loaded.":"Saved.";render()}
   }catch(e){if(alive())status.textContent=e.message}
   finally{busy=false;setBusy(false)}
  }
  function settings(){
   const c=card(),enabled=el("input");enabled.type="checkbox";enabled.checked=data.enabled;const guild=input(data.guild_id,20);
   guild.inputMode="numeric";const rows=el("div","sh-role-list");let roleList=data.roles.map(r=>({...r}));
   const renderRoles=()=>{rows.replaceChildren();roleList.forEach((r,i)=>{
    const line=el("div","sh-role-row"),id=input(r.id,20),label=input(r.label,80);id.inputMode="numeric";id.oninput=()=>r.id=id.value.trim();label.oninput=()=>r.label=label.value;
    const actions=el("div","sh-actions");const up=button("↑",()=>{[roleList[i-1],roleList[i]]=[roleList[i],roleList[i-1]];renderRoles()}),down=button("↓",()=>{[roleList[i+1],roleList[i]]=[roleList[i],roleList[i+1]];renderRoles()});up.disabled=i===0;down.disabled=i===roleList.length-1;actions.append(up,down,button("Remove",()=>{roleList.splice(i,1);renderRoles()}));line.append(field("Discord role ID",id),field("Displayed rank",label),actions);rows.append(line)
   });};renderRoles();
   c.append(field("Enable Staff Hub",enabled),field("Discord server ID",guild),note("Add only staff roles. Highest priority goes first. Do not add @everyone or ordinary member roles."),rows,button("Add staff role",()=>{if(roleList.length<40){roleList.push({id:"",label:""});renderRoles()}}),button("Save role settings",()=>void load("save",{p_enabled:enabled.checked,p_guild_id:guild.value.trim(),p_roles:roleList.map(r=>({id:r.id.trim(),label:r.label.trim()})),p_revision:data.revision}),"primary"));content.append(c)
  }
  function editItem(i=null){
   const c=card(),kind=select(Object.entries(names).map(([k,v])=>[k,v]),i?.kind||"announcement"),title=input(i?.title),body=area(i?.body),due=input(i?.due,100),target=input(i?.assigned_to||"",36);
   const form=el("form","sh-form");title.required=true;kind.disabled=!!i;target.disabled=!!i;
   const assign=field("Assigned portal ID (optional — blank = all staff)",target);const sync=()=>{assign.hidden=!["task","training"].includes(kind.value);if(assign.hidden&&!i)target.value=""};kind.onchange=sync;sync();
   form.append(el("h3","",i?"Edit "+i.title:"Create staff resource"),field("Type",kind),field("Title",title),field("Details",body),field("Date / due date (UK, optional)",due),assign,note("Use roleplay/community information only. Do not publish personal data. Type and assignment cannot be changed after creation; archive and recreate if necessary."));
   const b=el("button","primary",i?"Save changes":"Publish resource");b.type="submit";form.append(b);
   if(i)form.append(button("Archive resource",()=>{if(confirm("Archive this resource? Existing progress is retained."))void load("archive_item",{id:i.id,revision:i.revision})}));
   form.onsubmit=e=>{e.preventDefault();void load("save_item",{id:i?.id||"",revision:i?.revision??null,kind:kind.value,title:title.value,body:body.value,due:due.value,assigned_to:target.value.trim()})};c.append(form);return c
  }
  function render(){
   content.replaceChildren(button("Reload saved data",()=>void load()));
   if(mode==="settings"){settings();return}
   const bar=el("div","sh-actions");for(const [k,v] of [["items","Resources"],["progress","Task & training reviews"],["requests","Staff requests"]]){const b=button(v,()=>{tab=k;render()});if(tab===k)b.setAttribute("aria-current","page");bar.append(b)}content.append(bar);
   if(tab==="items"){content.append(editItem());for(const i of data.items){const c=card();c.append(el("h3","",i.title),chip(names[i.kind]),note(i.assigned_to?"Assigned to portal ID: "+i.assigned_to:"All staff"),button("Edit resource",()=>{c.replaceWith(editItem(i))}));content.append(c)}}
   if(tab==="requests"){
    content.append(note("Up to 200 records, open requests first. Do not ask for private personal or medical details."));
    if(!data.requests.length)content.append(note("No staff requests yet."));
    for(const r of data.requests){const c=card(),s=select(["Pending","Under review","Approved","Declined"].map(v=>[v,v]),r.status),reply=area(r.response,1000);
     c.append(el("h3","",r.title),chip(r.kind),note("Portal ID: "+r.member_id+" · "+format(r.created_at)),el("p","sh-copy",r.body),field("Status",s),field("Response visible to requester",reply),button("Save decision",()=>void load("review_request",{id:r.id,revision:r.revision,status:s.value,response:reply.value}),"primary"));content.append(c)}
   }
   if(tab==="progress"){
    content.append(note("Latest 200 task and training progress records. Only management can mark work completed."));
    if(!data.progress.length)content.append(note("No submissions yet."));
    for(const p of data.progress){const c=card();c.append(el("h3","",p.title),chip(p.status),note("Portal ID: "+p.member_id+" · "+format(p.updated_at)),button(p.status==="Completed"?"Reopen":"Mark completed",()=>void load("review_progress",{item_id:p.item_id,member_id:p.member_id,updated_at:p.updated_at,status:p.status==="Completed"?"Pending":"Completed"}),"primary"));content.append(c)}
   }
  }
  void load();
 }
 window.SilverStaffHub={connect,adminView};
})();
