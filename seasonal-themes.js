"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const root=document.documentElement;
 const effects={none:"None",snow:"Falling snow",fog:"Animated fog",confetti:"Confetti"};
 const pages={homepage:"Public homepage",members:"Members Portal",admin:"Staff Portal"};
 const el=(tag,cls="",txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const button=(txt,fn,cls="")=>{const b=el("button",cls,txt);b.type="button";b.onclick=fn;return b};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const hex=s=>typeof s==="string"&&/^#[0-9a-f]{6}$/i.test(s);
 const dark=s=>hex(s)&&rgb(s).every(v=>v<=95);
 const luminance=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
 const toHex=xs=>"#"+xs.map(x=>Math.round(x).toString(16).padStart(2,"0")).join("");
 function visibleAccent(t){let s=t.accent;for(let i=0;i<20&&Math.min(contrast(s,t.panel),contrast(s,t.background))<4.5;i++)s=toHex(rgb(s).map(x=>x+(255-x)*.16));return s}
 const textOK=(s,min,max)=>typeof s==="string"&&s.trim().length>=min&&s.length<=max;
 const assetOK=s=>typeof s==="string"&&s.length<=150&&(!s||/^assets\/([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|avif)$/.test(s));
 const validTheme=t=>!!t&&typeof t.id==="string"&&/^[a-z0-9-]{1,48}$/.test(t.id)&&textOK(t.name,1,80)&&hex(t.accent)&&dark(t.background)&&dark(t.panel)&&assetOK(t.art)&&assetOK(t.logo)&&assetOK(t.favicon)&&textOK(t.greeting,0,280)&&Object.hasOwn(effects,t.effect)&&Array.isArray(t.pages)&&t.pages.length>0&&t.pages.length<=3&&new Set(t.pages).size===t.pages.length&&t.pages.every(p=>Object.hasOwn(pages,p));
 const validDate=x=>x===null||typeof x==="string"&&Number.isFinite(Date.parse(x))&&Date.parse(x)>=Date.parse("2000-01-01T00:00:00Z")&&Date.parse(x)<Date.parse("2101-01-01T00:00:00Z");
 const validRecord=r=>!!r&&Array.isArray(r.themes)&&r.themes.length<=24&&r.themes.every(validTheme)&&new Set(r.themes.map(t=>t.id)).size===r.themes.length&&Number.isInteger(r.revision)&&r.revision>=0&&typeof r.enabled==="boolean"&&(r.selected_id===null||r.themes.some(t=>t.id===r.selected_id))&&(!r.enabled||r.selected_id!==null)&&validDate(r.starts_at)&&validDate(r.ends_at)&&(!r.starts_at||!r.ends_at||Date.parse(r.ends_at)>Date.parse(r.starts_at));
 const zone=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const longZone=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"});
 function toLondon(s){if(!s)return "";const p=Object.fromEntries(zone.formatToParts(new Date(s)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute}
 function fromLondon(s){if(!s)return null;if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)||Number(s.slice(0,4))<2000||Number(s.slice(0,4))>2100)throw Error("Choose a valid UK date/time.");
  const ms=Date.parse(s+":00Z");if(!Number.isFinite(ms))throw Error("Invalid date/time.");
  const found=[ms,ms-3600000].filter(x=>toLondon(new Date(x).toISOString())===s);
  if(found.length!==1)throw Error("That UK time is skipped or repeated. Choose a different time.");
  return new Date(found[0]).toISOString();
 }
 async function rpc(name,token=null,body={}){
  let u;try{u=new URL(base)}catch{throw Error("Seasonal theme service is not configured.")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_"))throw Error("Seasonal theme service is not configured.");
  const headers={apikey:key,Accept:"application/json","Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
  const r=await fetch(base+"/rest/v1/rpc/ss_seasonal_"+name,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(12000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership or Ownership access required.":data?.message||"Theme service unavailable.");
  return data;
 }
 const vars=["--season-bg","--season-panel","--season-accent","--season-button","--season-button-text","--season-art","--season-logo"];
 function palette(node,t){
  node.style.setProperty("--season-bg",t.background);node.style.setProperty("--season-panel",t.panel);
  node.style.setProperty("--season-accent",visibleAccent(t));node.style.setProperty("--season-button",t.accent);
  node.style.setProperty("--season-button-text",luminance(t.accent)>.179?"#111111":"#ffffff");
  node.style.setProperty("--season-art",'url("'+(t.art||"london-after-dark.png")+'")');
  node.style.setProperty("--season-logo",'url("'+(t.logo||"favicon.png")+'")');
 }
 const storageKey="silver-studios.seasonal-appearance.v1";
 let pref={disabled:false,motion:false};
 function readPrefs(){try{const p=JSON.parse(localStorage.getItem(storageKey)||"null");pref={disabled:p?.disabled===true,motion:p?.motion===true}}catch{}}
 function savePrefs(){try{localStorage.setItem(storageKey,JSON.stringify(pref))}catch{}}
 let state=null,expiryTimer=null,poll=null,fetching=false,lastFetch=0,scene=null,bar=null,fx=null,prefer=null,originalIcons=[],appliedKey="";
 function currentPage(){return document.querySelector("#home.hero")?"homepage":document.querySelector(".mp-header")?"members":document.querySelector("#dashboard")?"admin":null}
 function restore(){
  delete document.body.dataset.seasonal;for(const v of vars)document.body.style.removeProperty(v);
  for(const [link,href] of originalIcons){if(href===null)link.removeAttribute("href");else link.setAttribute("href",href)}
  fx?.remove();fx=null;appliedKey="";
 }
 function isMaintenance(){return document.body.classList.contains("maint-home-full")||document.body.classList.contains("maint-member-full")||document.body.classList.contains("maint-seasonal-paused")}
 function apply(){
  if(!bar)return;
  const t=state?.theme,eligible=t&&validTheme(t)&&t.pages.includes(scene)&&!isMaintenance()&&(!state.expires||performance.now()<state.expires);
  if(!eligible){restore();bar.hidden=true;return}
  bar.hidden=false;
  const personal= (root.dataset.ssTheme&&root.dataset.ssTheme!=="london")||root.dataset.ssContrast==="true"||prefer?.matches===true;
  const display=!pref.disabled&&!personal&&root.dataset.ssSeasonal!=="false";
  const motion=display&&!pref.motion&&root.dataset.ssEffects!=="false"&&root.dataset.ssMotion!=="true"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const signature=display?JSON.stringify([t,motion]):"";
  if(appliedKey!==signature){
   restore();
   if(display){
    document.body.dataset.seasonal=t.id;palette(document.body,t);
    if(t.favicon)for(const [link] of originalIcons)link.href=t.favicon;
    if(motion&&t.effect!=="none"){
     fx=el("div","season-fx season-"+t.effect);fx.setAttribute("aria-hidden","true");
     if(t.effect!=="fog")for(let i=0;i<24;i++){
      const flake=el("span");flake.style.setProperty("--x",(i*37%100)+"%");flake.style.setProperty("--dur",(9+(i*7%9))+"s");flake.style.setProperty("--delay",(-(i*13%17))+"s");flake.style.setProperty("--size",(2+(i*3%5))+"px");fx.append(flake);
     }
     document.body.append(fx);
    }
    appliedKey=signature;
   }
  }
  const info=bar.querySelector(".season-info"),tog=bar.querySelector(".season-toggle"),mo=bar.querySelector(".season-motion");
  info.textContent=personal?"Seasonal theme available — your appearance preferences take priority.":(pref.disabled||root.dataset.ssSeasonal==="false")?"Seasonal appearance disabled on this browser.":(t.greeting||t.name);
  tog.textContent=(pref.disabled||root.dataset.ssSeasonal==="false")?"Enable seasonal styling":"Use regular theme";tog.setAttribute("aria-pressed",String(!pref.disabled&&root.dataset.ssSeasonal!=="false"));tog.disabled=!!personal||root.dataset.ssSeasonal==="false";
  mo.textContent=(pref.motion||root.dataset.ssEffects==="false")?"Enable effects":"Disable effects";mo.setAttribute("aria-pressed",String(!pref.motion));mo.hidden=t.effect==="none"||!display;mo.disabled=root.dataset.ssEffects==="false";
 }
 function setPublic(data){
  if(!data||!(data.theme===null||validTheme(data.theme))||!validDate(data.ends_at)||typeof data.server_now!=="string"||!Number.isFinite(Date.parse(data.server_now)))throw Error("Invalid theme response.");
  clearTimeout(expiryTimer);
  const left=data.ends_at?Date.parse(data.ends_at)-Date.parse(data.server_now):null;
  state={theme:data.theme,expires:left===null?null:performance.now()+Math.max(0,left)};
  if(left!==null)expiryTimer=setTimeout(()=>{apply();void refresh()},Math.max(0,Math.min(left+30,2147483647)));
  apply();
 }
 async function refresh(){
  if(fetching||document.visibilityState==="hidden"||!scene)return;
  fetching=true;lastFetch=Date.now();
  try{setPublic(await rpc("public"))}
  catch{state=null;clearTimeout(expiryTimer);apply()}
  finally{fetching=false}
 }
 function start(){
  scene=currentPage();if(!scene)return;
  readPrefs();prefer=window.matchMedia("(forced-colors: active)");originalIcons=[...document.querySelectorAll('link[rel~="icon"]')].map(l=>[l,l.getAttribute("href")]);
  bar=el("aside","season-bar");bar.hidden=true;const text=el("span","season-info");
  const tog=button("Use regular theme",()=>{pref.disabled=!pref.disabled;savePrefs();apply()},"season-toggle");
  const mo=button("Disable effects",()=>{pref.motion=!pref.motion;savePrefs();apply()},"season-motion");
  const controls=el("div","season-bar-controls");controls.append(tog,mo);bar.append(text,controls);
  const header=scene==="homepage"?document.querySelector(".header"):scene==="members"?document.querySelector(".mp-header"):document.querySelector("header");if(!header)return;header.after(bar);
  prefer.addEventListener("change",apply);window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",apply);
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:["data-ss-theme","data-ss-contrast","data-ss-motion","data-ss-background","data-ss-seasonal","data-ss-effects"]});
  new MutationObserver(apply).observe(document.body,{attributes:true,attributeFilter:["class"]});
  window.addEventListener("storage",e=>{if(e.key===storageKey||e.key===null){readPrefs();apply()}});
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){apply();if(Date.now()-lastFetch>10000)void refresh()}});
  poll=setInterval(refresh,60000);window.addEventListener("pagehide",()=>{clearInterval(poll);clearTimeout(expiryTimer)});window.addEventListener("pageshow",e=>{if(e.persisted){clearInterval(poll);poll=setInterval(refresh,60000);apply();void refresh()}});
  void refresh();
 }
 const makeTheme=()=>({id:"custom-"+crypto.randomUUID(),name:"New theme",accent:"#f3ce82",background:"#101f21",panel:"#1c3430",art:"",logo:"",favicon:"",greeting:"",effect:"none",pages:["homepage","members"]});
 function staffView(container,token,active,setBusy){
  container.replaceChildren(el("h2","","Seasonal Theme Manager"),el("p","hint","Foundership and Ownership. Create themes and publish or schedule one at a time. Saving here is separate from the website’s Save & publish button."));
  const top=el("div","season-actions"),message=el("p","season-feedback"),workspace=el("div","season-editor");
  message.setAttribute("role","status");container.append(top,message,workspace);
  const save=button("Save & publish theme",()=>publish(false),"primary"),reset=button("Restore London After Dark",restoreDefault,"season-reset"),reload=button("Reload saved themes",load);
  save.disabled=reset.disabled=true;top.append(save,reset,reload);
  let saved=null,draft=null,selected=null,dirty=false,working=false;
  function notice(v,good=false){message.textContent=v;message.classList.toggle("success",good)}
  function change(){dirty=true;notice("Unsaved changes. Save & publish to apply them.")}
  function field(parent,label,value,handler,{type="text",max=150,placeholder="",area=false}={}){
   const wrap=el("label","season-field",label),i=el(area?"textarea":"input");if(!area)i.type=type;else i.rows=3;
   i.value=value??"";i.maxLength=max;i.placeholder=placeholder;
   if(type==="datetime-local"){i.min="2000-01-01T00:00";i.max="2100-12-31T23:59";i.step="60"}
   i.addEventListener("input",()=>handler(i.value));wrap.append(i);parent.append(wrap);return i;
  }
  function select(parent,label,values,value,handler){
   const wrap=el("label","season-field",label),i=el("select");
   for(const [k,v] of values){const op=el("option","",v);op.value=k;i.append(op)}
   i.value=value??"";i.onchange=()=>handler(i.value);wrap.append(i);parent.append(wrap);return i;
  }
  function check(parent,label,value,handler){
   const l=el("label","season-check"),i=el("input");i.type="checkbox";i.checked=value;i.onchange=()=>handler(i.checked);l.append(i,el("span","",label));parent.append(l);return i;
  }
  function status(r){if(!r.enabled)return "Saved: London After Dark";if(r.ends_at&&Date.parse(r.ends_at)<=Date.now())return "Saved event finished — London After Dark";const name=r.themes.find(t=>t.id===r.selected_id)?.name||"Theme";return r.starts_at&&Date.parse(r.starts_at)>Date.now()?"Scheduled: "+name+" — "+longZone.format(new Date(r.starts_at))+" UK time":"Active: "+name+(r.ends_at?" · Ends "+longZone.format(new Date(r.ends_at))+" UK time":"")}
  function draw(){
   if(!draft||!active())return;workspace.replaceChildren();
   const config=el("section","card season-admin-card");config.append(el("h3","","Publication & schedule"),el("p","season-saved",status(saved)));
   check(config,"Enable selected seasonal theme",draft.enabled,v=>{draft.enabled=v;change()});
   const published=select(config,"Theme to publish",[["","Choose a theme"],...draft.themes.map(t=>[t.id,t.name])],draft.selected_id,v=>{draft.selected_id=v||null;change()});
   const dates=el("div","season-pair");field(dates,"Start date and time (UK; blank = now)",draft.startText,v=>{draft.startText=v;change()},{type:"datetime-local"});field(dates,"Finish date and time (UK; blank = manual reset)",draft.endText,v=>{draft.endText=v;change()},{type:"datetime-local"});config.append(dates,el("p","hint","Only one published or scheduled theme at a time. The database clock controls when it starts and ends; a finished event returns to London After Dark. Save a future schedule to replace the current one."));workspace.append(config);
   const editor=el("section","card season-admin-card"),actions=el("div","season-actions");editor.append(el("h3","","Theme collection (up to 24)"));
   const add=button("Create custom theme",()=>{const t=makeTheme();draft.themes.push(t);selected=t.id;change();draw()});add.disabled=draft.themes.length>=24;actions.append(add);editor.append(actions);workspace.append(editor);
   if(!draft.themes.length){editor.append(el("p","hint","Create a custom theme to begin."));return}
   const t=draft.themes.find(v=>v.id===selected)||draft.themes[0];selected=t.id;
   const picker=select(editor,"Edit theme",draft.themes.map(t=>[t.id,t.name]),selected,v=>{selected=v;draw()});
   const duplicate=button("Duplicate theme",()=>{const next={...clone(t),id:makeTheme().id,name:(t.name+" copy").slice(0,80)};draft.themes.push(next);selected=next.id;change();draw()});duplicate.disabled=draft.themes.length>=24;
   actions.append(duplicate,button("Delete theme",()=>{if(!confirm("Remove this theme from your collection? Changes are saved only when you publish."))return;draft.themes=draft.themes.filter(x=>x.id!==t.id);if(draft.selected_id===t.id){draft.selected_id=null;draft.enabled=false;draft.startText=draft.endText=""}selected=draft.themes[0]?.id||null;change();draw()},"remove"));
   const view=el("div","season-live-preview"),previewHead=el("h3","","Live preview"),sample=el("div","season-sample");view.append(previewHead,sample);
   const paint=()=>{
    sample.replaceChildren();if(!validTheme(t)){sample.append(el("p","","Complete valid theme details to preview. Background and panel colours must remain dark."));return}
    palette(sample,t);sample.dataset.theme=t.id;
    const brand=el("div","season-sample-brand");brand.append(el("span","season-sample-mark"),el("strong","","SILVER STUDIOS"));
    const card=el("div","season-sample-card");card.append(el("p","season-preview-label",t.name),el("h2","","PROJECT LONDON."),el("p","",t.greeting||"Explore the city."),el("span","season-sample-button","Play on Roblox"));sample.append(brand,card);
   };
   const update=(k,v)=>{t[k]=v;change();paint()};
   field(editor,"Theme name",t.name,v=>{update("name",v);picker.options[picker.selectedIndex].textContent=v||"Unnamed theme";for(const op of published.options)if(op.value===t.id)op.textContent=v||"Unnamed theme"},{max:80});
   const colors=el("div","season-colors");for(const [k,l] of [["accent","Accent / buttons"],["background","Dark background"],["panel","Dark panels"]])field(colors,l,t[k],v=>update(k,v),{type:"color"});editor.append(colors);
   editor.append(el("p","hint","Use dark panel/background colours (each RGB channel ≤ 95). Accent text is adjusted for readability."));
   field(editor,"Background artwork path (optional)",t.art,v=>update("art",v),{placeholder:"assets/christmas-london.webp"});
   field(editor,"Header logo path (optional)",t.logo,v=>update("logo",v),{placeholder:"assets/christmas-logo.png"});
   field(editor,"Browser favicon path (optional)",t.favicon,v=>update("favicon",v),{placeholder:"assets/christmas-icon.png"});
   field(editor,"Public seasonal greeting (optional)",t.greeting,v=>update("greeting",v),{max:280,area:true});
   select(editor,"Animated effect",Object.entries(effects),t.effect,v=>update("effect",v));
   const group=el("fieldset","season-page-group");group.append(el("legend","","Apply to pages"));
   for(const [k,l] of Object.entries(pages))check(group,l,t.pages.includes(k),v=>{update("pages",v?[...t.pages,k]:t.pages.filter(x=>x!==k))});editor.append(group,view);
   editor.append(button("Use this theme for publication",()=>{draft.selected_id=t.id;draft.enabled=true;change();draw()},"primary"));
   paint();
  }
  function accept(r){if(!validRecord(r))throw Error("Invalid saved theme settings.");saved=clone(r);draft={...clone(r),startText:toLondon(r.starts_at),endText:toLondon(r.ends_at)};if(!draft.themes.some(t=>t.id===selected))selected=r.selected_id||r.themes[0]?.id||null;dirty=false;draw();save.disabled=reset.disabled=false}
  async function load(){
   if(working||!active())return;if(dirty&&!confirm("Discard unsaved theme changes?"))return;
   working=true;setBusy(true);notice("Loading themes…");
   try{const r=await rpc("get",token);if(active()){accept(r);notice("Loaded saved themes • revision "+r.revision,true)}}catch(e){if(active())notice(e.message)}finally{working=false;setBusy(false)}
  }
  async function send(r,confirmation){
   if(!validRecord(r)){notice("Check theme names, dark colours, image paths, selected pages and dates.");return}
   if(!confirm(confirmation))return;
   working=true;setBusy(true);notice("Saving seasonal themes…");
   try{const response=await rpc("save",token,{p_themes:r.themes,p_selected_id:r.selected_id,p_enabled:r.enabled,p_starts_at:r.starts_at,p_ends_at:r.ends_at,p_revision:r.revision});if(active()){accept(response);notice(status(response)+" • revision "+response.revision,true)}void refresh()}
   catch(e){if(active())notice(e.message+" Unsaved changes remain.")}
   finally{working=false;setBusy(false)}
  }
  function publish(){
   if(working||!draft||!active())return;
   let r;try{r={themes:clone(draft.themes),selected_id:draft.selected_id,enabled:draft.enabled,starts_at:fromLondon(draft.startText),ends_at:fromLondon(draft.endText),revision:saved.revision};if(!r.enabled){r.starts_at=null;r.ends_at=null}if(r.enabled&&r.ends_at&&Date.parse(r.ends_at)<=Date.now())throw Error("Choose a finish time in the future.");if(r.enabled&&r.starts_at&&r.ends_at&&Date.parse(r.ends_at)<=Date.parse(r.starts_at))throw Error("Finish must be after start.");if(r.enabled&&!r.selected_id)throw Error("Choose a theme to publish.")}
   catch(e){notice(e.message);return}
   void send(r,"Save theme collection and "+(r.enabled?"publish/schedule the selected theme":"keep the regular theme")+"?");
  }
  function restoreDefault(){
   if(working||!saved||!active())return;
   const r={...clone(saved),enabled:false,starts_at:null,ends_at:null};
   void send(r,"Restore London After Dark now? This cancels the current schedule and discards any unsaved editor changes. Saved themes are retained.");
  }
  container.append(el("p","hint","Only local image paths in assets/ are allowed. Upload approved artwork to GitHub first; public repository images remain publicly accessible even when inactive. No custom HTML or external image links. Switching Staff Portal tabs discards unsaved edits."));
  void load();
 }
 window.SilverSeasonal={staffView};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
