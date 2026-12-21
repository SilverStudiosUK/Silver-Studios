"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const scopes={homepage:"Public homepage",members:"Members Portal",applications:"Applications",appeals:"Retired appeal tracking",bugs:"Bug reports",suggestions:"Website suggestions",ranks:"Roblox ranks",presence:"Members Online",staffhub:"Staff Hub"};
 const homeSections={"section:hb-about":"About the community","section:careers":"Public applications","section:leadership":"Leadership","section:rules":"Community rules","section:updates":"Development updates","section:roadmap":"Development roadmap","section:known-issues":"Known issues","section:fleet-showcase":"Fleets & uniforms"};
 const memberScopes=["members","applications","appeals","bugs","suggestions","ranks","presence","staffhub"];
 const scopeOK=s=>typeof s==="string"&&(Object.hasOwn(scopes,s)||Object.hasOwn(homeSections,s)||s==="seasonal"||/^section:custom-[a-f0-9-]{36}$/.test(s));
 const validCatalogue=a=>Array.isArray(a)&&a.length<=20&&a.every(c=>c&&typeof c.scope==="string"&&/^section:custom-[a-f0-9-]{36}$/.test(c.scope)&&typeof c.label==="string"&&c.label.length<=100&&typeof c.visible==="boolean")&&new Set(a.map(c=>c.scope)).size===a.length;
 const labelFor=(scope,d)=>scopes[scope]||homeSections[scope]||(scope==="seasonal"?"Seasonal themes":d?.catalogue?.find(c=>c.scope===scope)?.label||"Custom section");
 const pages={apply:"applications",applications:"applications",bugs:"bugs",suggestions:"suggestions",ranks:"ranks",membersOnline:"presence",staffHub:"staffhub"};
 const dateFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const longFormat=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"short"});
 const make=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const button=(label,cls="")=>{const b=make("button",cls,label);b.type="button";return b};
 const link=(label,href,cls="")=>{const a=make("a",cls,label);a.href=href;return a};
 const field=(label,input)=>{const el=make("label","maint-field");el.append(make("span","",label),input);return el};
 const date=s=>s===null?NaN:Date.parse(s);
 const validDate=s=>s===null||typeof s==="string"&&Number.isFinite(date(s));
 const valid=d=>!!d&&typeof d.enabled==="boolean"&&Array.isArray(d.scopes)&&d.scopes.length<=38&&new Set(d.scopes).size===d.scopes.length&&d.scopes.every(scopeOK)&&typeof d.message==="string"&&d.message.length<=500&&validDate(d.starts_at)&&validDate(d.estimated_end)&&(!d.enabled||d.scopes.length>0&&d.message.trim().length>0)&&d.scope_messages&&typeof d.scope_messages==="object"&&!Array.isArray(d.scope_messages)&&Object.entries(d.scope_messages).every(([k,v])=>d.scopes.includes(k)&&typeof v==="string"&&v.length<=500&&v.trim().length>0);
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
  const r=await fetch(base+"/rest/v1/rpc/ss_maintenance_"+name+"_v2",{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership access required.":data?.message||"Maintenance service unavailable.");
  return data;
 }
 let current=null,loading=false,last=0,stale=false,lastSuccess=0,preview=false;
 const listeners=new Set();
 const blockedScope=scope=>!!(current?.active&&(current.scopes.includes(scope)||(memberScopes.includes(scope)&&current.scopes.includes("members"))));
 const blockedPage=page=>page in pages&&blockedScope(pages[page]);
 const memberFull=()=>blockedScope("members");
 const messageFor=(scope,state=current)=>state?.scope_messages?.[scope]||(memberScopes.includes(scope)&&state?.scopes?.includes("members")?state.scope_messages?.members:null)||state?.message||"Temporarily paused for maintenance.";
 const messageForPage=page=>Object.hasOwn(pages,page)&&blockedPage(page)?messageFor(pages[page]):"";
 function subscribe(fn){listeners.add(fn);fn(current,stale);return ()=>listeners.delete(fn)}
 function emit(){document.body.classList.toggle("maint-seasonal-paused",blockedScope("seasonal"));for(const fn of listeners)try{fn(current,stale)}catch(e){console.error("Maintenance display unavailable",e)}}
 async function refresh(){
  if(loading||document.visibilityState==="hidden")return false;
  loading=true;last=Date.now();
  try{const data=await rpc("public");if(!valid(data)||!validCatalogue(data.catalogue)||typeof data.active!=="boolean"||data.active&&!data.enabled)throw Error("Invalid maintenance response");
   lastSuccess=Date.now();
   if(JSON.stringify(current)!==JSON.stringify(data)||stale){current=data;stale=false;emit()}
   return true;
  }catch{if(!stale){stale=true;emit()}return false;}
  finally{loading=false}
 }
 function checkedDate(text,s){const row=make("p","maint-date");row.append(make("span","",text),make("strong","",s?longFormat.format(date(s)):"To be confirmed"));return row}
 function maintenanceCard(state,isMember,old){
  const card=make("section","maint-screen"),top=make("div","maint-brand"),logo=make("img");logo.alt="Silver Studios";logo.src="favicon.png";top.append(logo,make("div","","SILVER STUDIOS / PROJECT LONDON"));
  const art=make("div","maint-art");art.setAttribute("aria-hidden","true");
  const content=make("div","maint-content");
  const chip=make("span","maint-chip",old?"Last known status: maintenance":"Maintenance active");
  const h=make("h1","","We'll be back shortly.");h.tabIndex=-1;
  content.append(chip,h,make("p","maint-description",messageFor(isMember?"members":"homepage",state)),checkedDate("Estimated completion",state.estimated_end),make("p","maint-small","The estimate is not an automatic reopening time."));
  if(old)content.append(make("p","maint-small","We could not refresh the latest status. Please try again."));
  const actions=make("div","maint-actions"),retry=button("Check availability","maint-primary");const feedback=make("p","maint-check-result",old?"Unable to retrieve the latest status.":lastSuccess?"Last checked: "+longFormat.format(lastSuccess):"Waiting for status check.");feedback.setAttribute("role","status");
  retry.onclick=async()=>{
   if(loading){feedback.textContent="A status check is already in progress.";return;}
   if(Date.now()-last<5000){feedback.textContent="Please wait a few seconds before checking again.";return;}
   retry.disabled=true;retry.textContent="Checking…";feedback.textContent="Contacting the website status service…";
   try{const ok=await refresh();feedback.textContent=ok?(current?.active?"Maintenance is still active.":"Website is available.")+" Checked "+longFormat.format(lastSuccess):"Unable to check right now. Please try again.";}
   finally{retry.disabled=false;retry.textContent="Check website status";}
  };
  retry.textContent="Check website status";
  actions.append(retry,link("Staff Portal","admin.html","maint-link"));
  if(isMember)actions.append(link("Public website","./","maint-link"));
  content.append(actions,feedback);card.append(top,art,content);return card;
 }
 // Keep original sections in place for Homepage Builder, live data renderers and anchors.
 // A single notice inside each affected section replaces its visual content only.
 function installSectionNotices(main){
  const applied=new Map();
  let observer;
  function sync(){
   observer?.disconnect();
   try{
    const wanted=new Map();
    if(!preview&&current?.active&&!current.scopes.includes("homepage")){
     for(const scope of current.scopes.filter(s=>s.startsWith("section:"))){
      const id=scope.slice(8),node=document.getElementById(id);
      if(node&&node.parentElement===main)wanted.set(node,scope);
     }
    }
    for(const [node,notice] of applied)if(!wanted.has(node)){notice.remove();node.classList.remove("maint-section-paused");applied.delete(node)}
    for(const [node,scope] of wanted){
     let notice=applied.get(node);
     if(!notice||notice.parentElement!==node){
      notice=make("div","maint-section-notice");notice.setAttribute("role","status");node.prepend(notice);applied.set(node,notice);
     }
     node.classList.add("maint-section-paused");
     const label=labelFor(scope,current),msg=messageFor(scope,current),sig=JSON.stringify([label,msg,current.estimated_end,stale]);
     if(notice.dataset.signature!==sig){
      notice.dataset.signature=sig;
      notice.replaceChildren(make("span","maint-chip","Temporarily unavailable"),make("h2","",label),make("p","maint-description",msg));
      if(current.estimated_end)notice.append(make("p","maint-small","Estimated completion: "+longFormat.format(date(current.estimated_end))));
      if(stale)notice.append(make("p","maint-small","Last known status — unable to refresh."));
     }
    }
   }finally{observer?.observe(main,{childList:true,subtree:true})}
  }
  observer=new MutationObserver(sync);subscribe(sync);
 }
 function installPublicDisplay(isMember){
  const main=document.querySelector(isMember?".mp-main":"#main");if(!main)return;
  const banner=make("aside","maint-banner");banner.hidden=true;banner.setAttribute("role","status");
  const panel=make("div","maint-panel");panel.hidden=true;main.before(banner,panel);
  subscribe((state,old)=>{
   const full=!!state?.active&&state.scopes.includes(isMember?"members":"homepage")&&(!preview||isMember);
   document.body.classList.toggle(isMember?"maint-member-full":"maint-home-full",full);
   panel.hidden=!full;panel.replaceChildren();if(full)panel.append(maintenanceCard(state,isMember,old));
   const affectedScopes=state?.scopes.filter(s=>!isMember||memberScopes.includes(s)||s==="seasonal")||[];
   const visible=preview&&!isMember||state?.enabled&&!full&&affectedScopes.length>0;
   banner.hidden=!visible;banner.replaceChildren();
   if(preview&&!isMember){banner.append(make("strong","","Foundership preview — visitors still see the normal maintenance restrictions."),link("Return to Staff Portal","admin.html","maint-link"));}
   else if(visible){
    const heading=make("strong","",state.active?"Website maintenance":"Scheduled maintenance");
    const affected=affectedScopes.map(s=>labelFor(s,state)).join(", ");
    banner.append(heading,make("p","",state.message),make("p","maint-small","Affected: "+affected));
    if(!state.active&&state.starts_at)banner.append(make("p","maint-small","Starts: "+longFormat.format(date(state.starts_at))));
    if(state.estimated_end)banner.append(make("p","maint-small","Estimated completion: "+longFormat.format(date(state.estimated_end))));
    const custom=affectedScopes.filter(s=>state.scope_messages?.[s]);
    if(custom.length){const details=make("details","maint-details");details.append(make("summary","","Individual service notices"));
     for(const scope of custom){const item=make("div","maint-notice-detail");item.append(make("strong","",labelFor(scope,state)),make("p","",messageFor(scope,state)));details.append(item)}banner.append(details)}
    if(old)banner.append(make("p","maint-small","Last known status — unable to refresh."));
   }
  });
  if(!isMember){
   installSectionNotices(main);
   let verifying=false;
   async function verifyPreview(){
    if(verifying)return;verifying=true;let next=false;
    try{
     if(sessionStorage.getItem("ss-v2-preview")==="yes"){
      const token=sessionStorage.getItem("ss-v2-staff-tab");
      if(token){const user=await window.SilverAPI.user(token);next=!!user?.id&&await window.SilverAPI.rank(token,user.id)==="Foundership";}
     }
    }catch{}
    finally{verifying=false;}
    if(preview!==next){preview=next;emit();}
   }
   void verifyPreview();
   const previewTimer=setInterval(()=>{if(document.visibilityState==="visible")void verifyPreview()},30000);
   window.addEventListener("pagehide",()=>{clearInterval(previewTimer);preview=false;emit()},{once:true});window.addEventListener("pageshow",()=>void verifyPreview());
  }
  startPolling();
 }
 function startPolling(){
  let timer=setInterval(refresh,30000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-last>10000)void refresh()});
  window.addEventListener("pagehide",()=>clearInterval(timer));
  window.addEventListener("pageshow",e=>{if(e.persisted){clearInterval(timer);timer=setInterval(refresh,30000);void refresh()}});
  void refresh();
 }
 function founderView(root,token,active,setBusy){
  root.replaceChildren(make("h2","","Maintenance mode V2"),make("p","hint","Foundership only. The Staff Portal always remains accessible. Paused services retain existing records. Scheduled maintenance activates automatically; turn it off when work is complete. New homepage and seasonal controls are display restrictions, not data access controls."));
  const feedback=make("p","maint-feedback");feedback.setAttribute("role","status");const editor=make("div"),reload=button("Reload saved settings");root.append(reload,feedback,editor);
  let record=null,working=false,modified=false;
  function notice(text,good=false){feedback.textContent=text;feedback.classList.toggle("success",good)}
  async function save(data,confirmText){
   if(working||!active())return;
   if(!confirm(confirmText))return;
   working=true;setBusy(true);notice("Saving maintenance settings…");
   try{
    const saved=await rpc("save",token,{p_enabled:data.enabled,p_scopes:data.scopes,p_message:data.message,p_starts_at:data.starts_at,p_estimated_end:data.estimated_end,p_revision:record.revision,p_scope_messages:data.scope_messages});
    if(!valid(saved)||!validCatalogue(saved.catalogue)||!Number.isInteger(saved.revision))throw Error("Could not confirm save. Reload to check.");
    if(active()){record=saved;modified=false;draw();notice(saved.enabled?"Maintenance settings saved. Visitors will see changes on refresh.":"Maintenance disabled. Normal operation restored.",true)}
    void refresh();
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
   const group=make("fieldset","maint-group"),checks=new Map(),messages=new Map();group.append(make("legend","","Affected website areas"));
   const all=button("Select entire website"),clear=button("Clear selection");const quick=make("div","maint-actions");quick.append(all,clear);group.append(quick);
   function area(scope,label){
    const row=make("div","maint-area"),check=make("input");check.type="checkbox";check.checked=record.scopes.includes(scope);checks.set(scope,check);
    const wrap=make("label","maint-check");wrap.append(check,make("span","",label));row.append(wrap);
    const text=make("textarea");text.maxLength=500;text.rows=2;text.value=record.scope_messages[scope]||"";text.placeholder="Blank uses the general maintenance message";
    const custom=field("Optional individual notice",text);custom.classList.add("maint-custom-message");custom.hidden=!check.checked;messages.set(scope,{text,custom});
    check.onchange=()=>{custom.hidden=!check.checked;modified=true};row.append(custom);group.append(row);
   }
   group.append(make("h3","maint-group-heading","Public homepage"));
   area("homepage",scopes.homepage+" (entire page)");for(const [k,label] of Object.entries(homeSections))area(k,label);
   group.append(make("h3","maint-group-heading","Custom homepage sections"));
   if(!record.catalogue.length)group.append(make("p","hint","Publish a custom section in Homepage Builder, then reload these settings."));
   for(const c of record.catalogue)area(c.scope,c.label+(c.visible?"":" (hidden in builder)"));
   for(const k of record.scopes.filter(s=>s.startsWith("section:custom-")&&!record.catalogue.some(c=>c.scope===s)))area(k,"Removed custom section (clear this selection)");
   group.append(make("h3","maint-group-heading","Website appearance"));area("seasonal","Pause seasonal themes and effects (all pages)");
   group.append(make("h3","maint-group-heading","Members Portal"));
   for(const k of memberScopes.filter(k=>k!=="appeals"))area(k,k==="members"?"Entire Members Portal":scopes[k]);
   if(record.scopes.includes("appeals"))area("appeals","Retired appeal tracking (clear this selection)");
   function setSelection(full){for(const [k,check] of checks){check.checked=full&&["homepage","members","seasonal"].includes(k);messages.get(k).custom.hidden=!check.checked}modified=true}
   all.onclick=()=>setSelection(true);clear.onclick=()=>setSelection(false);
   const pair=make("div","maint-pair");pair.append(field("Scheduled start (UK; blank = now)",start),field("Estimated finish (UK; optional)",end));
   const saveBtn=button("Save maintenance settings","primary"),off=button("Disable maintenance now","maint-emergency");saveBtn.type="submit";off.disabled=!record.enabled;
   const controls=make("div","maint-actions");controls.append(saveBtn,off);
   form.append(currentState,enableWrap,group,field("Public maintenance message",message),pair,make("p","hint","Full Members Portal maintenance pauses all guarded member-service actions. Homepage section and seasonal restrictions are display-only; public data and external links remain accessible. Support, Home hero and Staff Portal cannot be individually paused. Seasonal settings and schedules are retained. Existing records and reviews are preserved. Estimated finish does not reopen automatically. Changing tabs discards unsaved edits."),controls);
   editor.append(form);
   const history=make("div","card maint-history");history.append(make("h3","","Recent maintenance history"));
   for(const h of (Array.isArray(record.history)?record.history:[])){
    const row=make("div","maint-history-row");row.append(make("strong","",h.action),make("p","maint-small",Number.isFinite(date(h.created_at))?longFormat.format(date(h.created_at)):""));
    if(Array.isArray(h.sections))row.append(make("p","maint-small",h.sections.filter(k=>k!=="maintenance").map(k=>labelFor(k,record)).join(", ")));
    history.append(row);
   }
   if(!record.history?.length)history.append(make("p","hint","No maintenance changes recorded yet."));editor.append(history);

   form.oninput=()=>{modified=true};
   form.onsubmit=e=>{
    e.preventDefault();if(working||!active())return;
    try{
     const data={enabled:enabled.checked,scopes:[...checks].filter(([,v])=>v.checked).map(([k])=>k),message:message.value.trim(),starts_at:fromLondon(start.value),estimated_end:fromLondon(end.value),scope_messages:{}};
     for(const k of data.scopes){const value=messages.get(k).text.value.trim();if(value)data.scope_messages[k]=value}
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
   try{const data=await rpc("get",token);if(!valid(data)||!validCatalogue(data.catalogue)||!Number.isInteger(data.revision))throw Error("Invalid maintenance settings.");if(active()){record=data;modified=false;draw();notice("")}}
   catch(e){if(active())notice(e.message)}
   finally{working=false;reload.disabled=false;editor.inert=false}
  }
  reload.onclick=()=>void load();void load();
 }
 window.SilverMaintenance={founderView,subscribe,blockedPage,blockedScope,memberFull,fromLondon,messageForPage};
 function boot(){if(document.querySelector("#home.hero"))installPublicDisplay(false);else if(document.querySelector(".mp-main"))installPublicDisplay(true);else if(document.querySelector("#dashboard"))startPolling()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
