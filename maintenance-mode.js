"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const scopes={homepage:"Public homepage",members:"Members Portal",applications:"Applications",appeals:"Appeal tracking",bugs:"Bug reports",suggestions:"Website suggestions",ranks:"Roblox ranks",presence:"Members Online"};
 const pages={apply:"applications",applications:"applications",appeals:"appeals",bugs:"bugs",suggestions:"suggestions",ranks:"ranks",membersOnline:"presence"};
 const dateFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const longFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"short"});
 const make=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const button=(label,cls="")=>{const b=make("button",cls,label);b.type="button";return b};
 const link=(label,href,cls="")=>{const a=make("a",cls,label);a.href=href;return a};
 const field=(label,input)=>{const el=make("label","maint-field");el.append(make("span","",label),input);return el};
 const date=s=>s===null?NaN:Date.parse(s);
 const validDate=s=>s===null||typeof s==="string"&&Number.isFinite(date(s));
 const valid=d=>!!d&&typeof d.enabled==="boolean"&&Array.isArray(d.scopes)&&d.scopes.length<=8&&new Set(d.scopes).size===d.scopes.length&&d.scopes.every(s=>Object.hasOwn(scopes,s))&&typeof d.message==="string"&&d.message.length<=500&&validDate(d.starts_at)&&validDate(d.estimated_end)&&(!d.enabled||d.scopes.length>0&&d.message.trim().length>0);
 const asLondon=ms=>{const p=Object.fromEntries(dateFormat.formatToParts(ms).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute};
 function fromLondon(value){
  if(!value)return null;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||Number(value.slice(0,4))<2000||Number(value.slice(0,4))>2100)throw Error("Choose a valid UK date and time (2000–2100).");
  const nominal=Date.parse(value+":00Z");
  if(!Number.isFinite(nominal))throw Error("Invalid date/time.");
  const matches=[nominal,nominal-3600000].filter(ms=>asLondon(ms)===value);
  if(matches.length!==1)throw Error("That UK time is invalid, skipped or repeated. Choose another time.");
  return new Date(matches[0]).toISOString();
 }
 async function rpc(name,token=null,body={}){
  let url;try{url=new URL(base)}catch{throw Error("Maintenance service is not configured.")}
  if(url.protocol!=="https:"||!url.hostname.endsWith(".supabase.co")||url.pathname!=="/"||url.search||url.hash||url.username||url.password||!key.startsWith("sb_publishable_"))throw Error("Maintenance service is not configured.");
  const headers={apikey:key,Accept:"application/json","Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
  const r=await fetch(base+"/rest/v1/rpc/ss_maintenance_"+name,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership access required.":data?.message||"Maintenance service unavailable.");
  return data;
 }
 let current=null,loading=false,last=0,stale=false;
 const listeners=new Set();
 const blockedScope=scope=>!!(current?.active&&(current.scopes.includes(scope)||(scope!=="homepage"&&current.scopes.includes("members"))));
 const blockedPage=page=>page in pages&&blockedScope(pages[page]);
 const memberFull=()=>blockedScope("members");
 function subscribe(fn){listeners.add(fn);fn(current,stale);return ()=>listeners.delete(fn)}
 function emit(){for(const fn of listeners)try{fn(current,stale)}catch(e){console.error("Maintenance display unavailable",e)}}
 async function refresh(){
  if(loading||document.visibilityState==="hidden")return;
  loading=true;last=Date.now();
  try{const data=await rpc("public");if(!valid(data)||typeof data.active!=="boolean"||data.active&&!data.enabled)throw Error("Invalid maintenance response");
   if(JSON.stringify(current)!==JSON.stringify(data)||stale){current=data;stale=false;emit()}
  }catch{if(!stale){stale=true;emit()}}
  finally{loading=false}
 }
 function checkedDate(text,s){const row=make("p","maint-date");row.append(make("span","",text),make("strong","",s?longFormat.format(date(s)):"To be confirmed"));return row}
 function maintenanceCard(state,isMember,old){
  const card=make("section","maint-screen"),top=make("div","maint-brand"),logo=make("img");logo.alt="Silver Studios";logo.src="favicon.png";top.append(logo,make("div","","SILVER STUDIOS / PROJECT LONDON"));
  const art=make("div","maint-art");art.setAttribute("aria-hidden","true");
  const content=make("div","maint-content");
  const chip=make("span","maint-chip",old?"Last known status: maintenance":"Maintenance active");
  const h=make("h1","","We'll be back shortly.");h.tabIndex=-1;
  content.append(chip,h,make("p","maint-description",state.message),checkedDate("Estimated completion",state.estimated_end),make("p","maint-small","The estimate is not an automatic reopening time."));
  if(old)content.append(make("p","maint-small","We could not refresh the latest status. Please try again."));
  const actions=make("div","maint-actions"),retry=button("Check availability","maint-primary");retry.onclick=()=>{retry.disabled=true;void refresh().finally(()=>retry.disabled=false)};
  actions.append(retry,link("Staff Portal","admin.html","maint-link"));
  if(isMember)actions.append(link("Public website","./","maint-link"));
  content.append(actions);card.append(top,art,content);return card;
 }
 function installPublicDisplay(isMember){
  const main=document.querySelector(isMember?".mp-main":"#main");if(!main)return;
  const banner=make("aside","maint-banner");banner.hidden=true;banner.setAttribute("role","status");
  const panel=make("div","maint-panel");panel.hidden=true;main.before(banner,panel);
  subscribe((state,old)=>{
   const full=!!state?.active&&state.scopes.includes(isMember?"members":"homepage");
   document.body.classList.toggle(isMember?"maint-member-full":"maint-home-full",full);
   panel.hidden=!full;panel.replaceChildren();if(full)panel.append(maintenanceCard(state,isMember,old));
   const visible=state?.enabled&&!full&&(isMember?state.scopes.some(s=>s!=="homepage"):true);
   banner.hidden=!visible;banner.replaceChildren();
   if(visible){
    const heading=make("strong","",state.active?"Website maintenance":"Scheduled maintenance");
    const affected=state.scopes.map(s=>scopes[s]).join(", ");
    banner.append(heading,make("p","",state.message),make("p","maint-small","Affected: "+affected));
    if(!state.active&&state.starts_at)banner.append(make("p","maint-small","Starts: "+longFormat.format(date(state.starts_at))));
    if(state.estimated_end)banner.append(make("p","maint-small","Estimated completion: "+longFormat.format(date(state.estimated_end))));
    if(old)banner.append(make("p","maint-small","Last known status — unable to refresh."));
   }
  });
  let timer=setInterval(refresh,30000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-last>10000)void refresh()});
  window.addEventListener("pagehide",()=>clearInterval(timer));
  window.addEventListener("pageshow",e=>{if(e.persisted){clearInterval(timer);timer=setInterval(refresh,30000);void refresh()}});
  void refresh();
 }
 function founderView(root,token,active,setBusy){
  root.replaceChildren(make("h2","","Maintenance mode"),make("p","hint","Foundership only. The Staff Portal always remains accessible. Paused services retain existing records. Scheduled maintenance activates automatically; turn it off when work is complete."));
  const feedback=make("p","maint-feedback");feedback.setAttribute("role","status");const editor=make("div"),reload=button("Reload saved settings");root.append(reload,feedback,editor);
  let record=null,working=false,modified=false;
  function notice(text,good=false){feedback.textContent=text;feedback.classList.toggle("success",good)}
  async function save(data,confirmText){
   if(working||!active())return;
   if(!confirm(confirmText))return;
   working=true;setBusy(true);notice("Saving maintenance settings…");
   try{
    const saved=await rpc("save",token,{p_enabled:data.enabled,p_scopes:data.scopes,p_message:data.message,p_starts_at:data.starts_at,p_estimated_end:data.estimated_end,p_revision:record.revision});
    if(!valid(saved)||!Number.isInteger(saved.revision))throw Error("Could not confirm save. Reload to check.");
    if(active()){record=saved;modified=false;draw();notice(saved.enabled?"Maintenance settings saved. Visitors will see changes on refresh.":"Maintenance disabled. Normal operation restored.",true)}
   }catch(e){if(active())notice(e.message+" Unsaved changes remain in this form.")}
   finally{working=false;setBusy(false)}
  }
  function draw(){
   if(!record||!active())return;
   editor.replaceChildren();
   const form=make("form","card maint-editor"),enabled=make("input"),message=make("textarea"),start=make("input"),end=make("input");
   enabled.type="checkbox";enabled.checked=record.enabled;message.maxLength=500;message.value=record.message;message.rows=3;
   for(const [el,value] of [[start,record.starts_at],[end,record.estimated_end]]){el.type="datetime-local";el.min="2000-01-01T00:00";el.max="2100-12-31T23:59";el.step="60";el.value=value?asLondon(date(value)):""}
   const enableWrap=make("label","maint-check");enableWrap.append(enabled,make("span","","Enable maintenance mode"));
   const currentState=make("p","maint-saved",record.enabled?(record.starts_at&&date(record.starts_at)>Date.now()?"Saved: Scheduled":"Saved: Maintenance active"):"Saved: Normal operation");
   const group=make("fieldset","maint-group"),checks=new Map();group.append(make("legend","","Affected website areas"));
   const all=button("Select entire website"),clear=button("Clear selection");const quick=make("div","maint-actions");quick.append(all,clear);group.append(quick);
   for(const [scope,label] of Object.entries(scopes)){const check=make("input");check.type="checkbox";check.checked=record.scopes.includes(scope);checks.set(scope,check);const wrap=make("label","maint-check");wrap.append(check,make("span","",label));group.append(wrap)}
   all.onclick=()=>{for(const [k,check] of checks)check.checked=k==="homepage"||k==="members";modified=true};
   clear.onclick=()=>{for(const check of checks.values())check.checked=false;modified=true};
   const pair=make("div","maint-pair");pair.append(field("Scheduled start (UK; blank = now)",start),field("Estimated finish (UK; optional)",end));
   const saveBtn=button("Save maintenance settings","primary"),off=button("Disable maintenance now","maint-emergency");saveBtn.type="submit";off.disabled=!record.enabled;
   const controls=make("div","maint-actions");controls.append(saveBtn,off);
   form.append(currentState,enableWrap,group,field("Public maintenance message",message),pair,make("p","hint","Full Members Portal maintenance pauses all guarded member-service actions. Appeal tracking is a display restriction only; external appeal/support channels remain independent. Existing records and staff reviews are preserved. Changing tabs discards unsaved edits."),controls);
   editor.append(form);
   form.oninput=()=>{modified=true};
   form.onsubmit=e=>{
    e.preventDefault();if(working||!active())return;
    try{
     const data={enabled:enabled.checked,scopes:[...checks].filter(([,v])=>v.checked).map(([k])=>k),message:message.value.trim(),starts_at:fromLondon(start.value),estimated_end:fromLondon(end.value)};
     if(!valid(data)||data.starts_at&&data.estimated_end&&date(data.estimated_end)<=date(data.starts_at))throw Error("Choose affected areas, a public message, and valid dates. Estimated finish must follow the start.");
     void save(data,data.enabled?"Save these maintenance settings? Selected services may become unavailable.":"Save settings with maintenance disabled?");
    }catch(err){notice(err.message)}
   };
   // Emergency off never reads unsaved inputs and retains saved settings for later.
   off.onclick=()=>void save({...record,enabled:false},"Disable maintenance immediately and reopen services?");
  }
  async function load(){
   if(working||!active())return;
   if(modified&&!confirm("Discard unsaved maintenance settings?"))return;
   working=true;reload.disabled=true;editor.inert=true;notice("Loading saved settings…");
   try{const data=await rpc("get",token);if(!valid(data)||!Number.isInteger(data.revision))throw Error("Invalid maintenance settings.");if(active()){record=data;modified=false;draw();notice("")}}
   catch(e){if(active())notice(e.message)}
   finally{working=false;reload.disabled=false;editor.inert=false}
  }
  reload.onclick=()=>void load();void load();
 }
 window.SilverMaintenance={founderView,subscribe,blockedPage,blockedScope,memberFull,fromLondon};
 function boot(){if(document.querySelector("#home.hero"))installPublicDisplay(false);else if(document.querySelector(".mp-main"))installPublicDisplay(true)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
