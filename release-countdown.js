"use strict";
(()=>{
 const cfg=window.SILVER_BACKEND||{},base=String(cfg.url||"").replace(/\/$/,""),key=String(cfg.publishableKey||"");
 const states=["Scheduled","Postponed","Released"],artPattern=/^assets\/[A-Za-z0-9_-][A-Za-z0-9_-]{0,79}\.(png|jpg|jpeg|webp)$/;
 const london="Europe/London",dateFormat=new Intl.DateTimeFormat("en-GB",{timeZone:london,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const make=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const button=(label,cls="")=>{const b=make("button",cls,label);b.type="button";return b};
 const field=(label,input)=>{const el=make("label","rc-field");el.append(make("span","",label),input);return el};
 const parseDate=s=>typeof s==="string"&&s?Date.parse(s):NaN;
 const validArtwork=s=>typeof s==="string"&&(s===""||artPattern.test(s));
 const valid=data=>!!data&&typeof data.published==="boolean"&&typeof data.title==="string"&&data.title.length<=100&&typeof data.description==="string"&&data.description.length<=800&&states.includes(data.status)&&validArtwork(data.artwork)&&(data.release_at===null||Number.isFinite(parseDate(data.release_at)))&&(!data.published||data.title.trim().length>=3&&(data.status!=="Scheduled"||Number.isFinite(parseDate(data.release_at))));
 const asLondon=ms=>{const p=Object.fromEntries(dateFormat.formatToParts(ms).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute};
 function fromLondon(value){
  if(!value)return null;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||Number(value.slice(0,4))<2000||Number(value.slice(0,4))>2100)throw Error("Choose a valid UK date and time (2000–2100).");
  const nominal=Date.parse(value+":00Z");
  if(!Number.isFinite(nominal))throw Error("Invalid date/time.");
  const matches=[nominal,nominal-3600000].filter(ms=>asLondon(ms)===value);
  if(matches.length!==1)throw Error("This UK time is skipped, repeated or invalid because of the clock change. Choose another time.");
  return new Date(matches[0]).toISOString();
 }
 const longDate=ms=>new Intl.DateTimeFormat("en-GB",{timeZone:london,day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"short"}).format(ms);
 async function rpc(name,token=null,body={}){
  let url;try{url=new URL(base)}catch{throw Error("Release service is not configured.")}
  if(url.protocol!=="https:"||!url.hostname.endsWith(".supabase.co")||url.pathname!=="/"||url.search||url.hash||url.username||url.password||!key.startsWith("sb_publishable_"))throw Error("Release service is not configured.");
  const headers={apikey:key,Accept:"application/json","Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
  const r=await fetch(base+"/rest/v1/rpc/ss_release_countdown_"+name,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(r.status===401||r.status===403?"Foundership access required. Sign in with an authorised account.":data?.message||"Release service unavailable. Try again.");
  return data;
 }
 function renderCard(root,data,now=()=>Date.now()){
  const card=make("article","rc-card"),art=make("img","rc-art");art.alt="";art.loading="lazy";art.decoding="async";
  const defaultArt="london-after-dark.png";art.src=data.artwork||defaultArt;
  art.onerror=()=>{if(data.artwork&&art.getAttribute("src")!==defaultArt)art.src=defaultArt;else art.hidden=true};
  const body=make("div","rc-body"),head=make("div","rc-head");
  const title=make("h3","rc-title",data.title||"Untitled release"),badge=make("span","rc-badge");
  head.append(title,badge);body.append(head);
  if(data.description)body.append(make("p","rc-description",data.description));
  const grid=make("div","rc-grid");grid.setAttribute("role","timer");grid.setAttribute("aria-live","off");
  const digits=["Days","Hours","Minutes","Seconds"].map(unit=>{const el=make("div","rc-digit"),num=make("strong","","00");el.append(num,make("span","",unit));grid.append(el);return num});
  const message=make("p","rc-message");message.setAttribute("role","status");
  const date=make("p","rc-date"),target=parseDate(data.release_at);
  if(Number.isFinite(target)){const time=make("time","",longDate(target));time.dateTime=new Date(target).toISOString();date.append(make("span","","Release date: "),time)}
  else date.textContent="Release date to be confirmed.";
  body.append(grid,message,date);card.append(art,body);root.replaceChildren(card);
  let previous="";
  function tick(){
   const remaining=Math.max(0,Math.ceil((target-now())/1000)),scheduled=data.status==="Scheduled"&&Number.isFinite(target);
   const next=data.status==="Released"?"Released":data.status==="Postponed"?"Postponed":scheduled&&remaining===0?"Time reached":"Coming soon";
   if(previous!==next){
    previous=next;badge.textContent=next;badge.dataset.state=next;
    message.textContent=next==="Released"?"The update has been marked as released.":next==="Postponed"?"This update has been postponed. Check back for a confirmed release time.":next==="Time reached"?"The scheduled release time has been reached. Awaiting confirmation from Silver Studios.":"";
    date.hidden=next==="Postponed"||next==="Released";
   }
   grid.hidden=!scheduled||remaining===0;
   if(scheduled&&remaining>0){
    const values=[Math.floor(remaining/86400),Math.floor(remaining/3600)%24,Math.floor(remaining/60)%60,remaining%60];
    for(let i=0;i<4;i++)digits[i].textContent=String(values[i]).padStart(2,"0");
   }
  }
  tick();return tick;
 }
 function publicView(){
  if(!document.querySelector("#home.hero")||document.getElementById("release-countdown"))return;
  const main=document.querySelector("main");if(!main)return;
  const section=make("section","section rc-section");section.id="release-countdown";section.hidden=true;
  section.setAttribute("aria-labelledby","rc-heading");
  const heading=make("h2","","Next update");heading.id="rc-heading";
  const content=make("div","rc-content");section.append(heading,content);
  const updates=document.querySelector("#updates")||document.querySelector("#support");
  if(updates)updates.before(section);else main.append(section);
  let ticking=null,loading=false,lastLoad=0,signature="",stopped=false,clock=()=>Date.now();
  function hide(){clearInterval(ticking);ticking=null;signature="";section.hidden=true;content.replaceChildren()}
  async function load(){
   if(loading||stopped||document.visibilityState==="hidden")return;
   loading=true;lastLoad=Date.now();
   try{
    const started=performance.now(),data=await rpc("public"),received=performance.now();
    if(stopped)return;
    if(data?.published===false){hide();return}
    if(!valid(data)||data.published!==true||!Number.isFinite(parseDate(data.server_now)))throw Error("Invalid release data");
    const sig=JSON.stringify([data.title,data.description,data.release_at,data.status,data.artwork]);
    // Use the database time plus elapsed monotonic time, not the visitor's wall clock.
    const serverNow=parseDate(data.server_now)+Math.max(0,(received-started)/2);
    clock=()=>serverNow+performance.now()-received;
    if(sig!==signature){signature=sig;clearInterval(ticking);const tick=renderCard(content,data,()=>clock());ticking=setInterval(tick,1000)}
    section.hidden=false;
   }catch{if(!stopped)hide()}
   finally{loading=false}
  }
  // Refresh content once per minute; seconds are calculated in the browser.
  let refresh=setInterval(load,60000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-lastLoad>10000)void load()});
  window.addEventListener("pagehide",()=>{stopped=true;clearInterval(refresh);hide()});
  window.addEventListener("pageshow",e=>{if(e.persisted){stopped=false;clearInterval(refresh);refresh=setInterval(load,60000);void load()}});
  void load();
 }
 function founderView(root,token,active,setBusy){
  root.replaceChildren(make("h2","","Update countdown"),make("p","hint","Foundership only. Save here to change the public homepage independently of Save & publish. Switching tabs discards unsaved countdown changes. Upload custom artwork to your repository’s assets folder first. Do not include personal information."));
  const feedback=make("p","rc-feedback");feedback.setAttribute("role","status");
  const editor=make("div"),reload=button("Reload saved release");root.append(reload,feedback,editor);
  let record=null,working=false,modified=false;
  function status(text,good=false){feedback.textContent=text;feedback.classList.toggle("success",good)}
  function draw(){
   if(!record||!active())return;
   editor.replaceChildren();
   const form=make("form","card rc-editor"),title=make("input"),description=make("textarea"),local=make("input"),state=make("select"),art=make("input"),published=make("input");
   title.maxLength=100;title.placeholder="e.g. Winter Update";title.value=record.title;
   description.maxLength=800;description.value=record.description;
   local.type="datetime-local";local.min="2000-01-01T00:00";local.max="2100-12-31T23:59";local.step="60";
   local.value=Number.isFinite(parseDate(record.release_at))?asLondon(parseDate(record.release_at)):"";
   for(const v of states){const opt=make("option","",v);opt.value=v;state.append(opt)}
   state.value=record.status;art.maxLength=95;art.placeholder="assets/winter-update.png (optional)";art.value=record.artwork;
   published.type="checkbox";published.checked=record.published;
   const pair=make("div","rc-pair");pair.append(field("Release date and time (UK)",local),field("Release status",state));
   const visibility=make("label","rc-toggle");visibility.append(published,make("span","","Display countdown on homepage"));
   const controls=make("div","rc-actions"),save=button("Save release","primary"),previewBtn=button("Preview"),preview=make("section","rc-preview");preview.hidden=true;
   save.type="submit";controls.append(save,previewBtn);
   form.append(make("p","hint",record.published?"Current release is visible on the website.":"Current release is hidden."),field("Update title",title),field("Public description",description),pair,field("Custom artwork path",art),make("p","hint","Leave artwork blank to use the existing London After Dark image. Allowed: assets/filename.png, .jpg, .jpeg or .webp. UK clock-change times that are ambiguous or do not exist are rejected."),visibility,controls,preview);
   editor.append(form);
   function collect(){
    const artwork=art.value.trim(),data={title:title.value.trim(),description:description.value.trim(),release_at:fromLondon(local.value),status:state.value,artwork,published:published.checked,revision:record.revision};
    if(!valid(data))throw Error("Check the title, date and artwork path. A visible scheduled update needs a title and release date.");
    return data;
   }
   form.oninput=()=>{modified=true};
   previewBtn.onclick=()=>{try{const data=collect();preview.hidden=false;preview.replaceChildren(make("p","hint","Preview — not yet published"));const contents=make("div");preview.append(contents);renderCard(contents,data);status("Preview created. Save to publish your changes.")}catch(e){status(e.message)}};
   form.onsubmit=async e=>{
    e.preventDefault();if(working||!active())return;
    let data;try{data=collect();if(data.published&&data.status==="Scheduled"&&parseDate(data.release_at)<=Date.now())throw Error("Choose a future release time, or mark the release as Postponed or Released.")}catch(err){status(err.message);return}
    if(!confirm(data.published?"Save and display this release on the public website?":"Save this release and hide it from the homepage?"))return;
    working=true;setBusy(true);status("Saving release…");
    try{
     const saved=await rpc("save",token,{p_title:data.title,p_description:data.description,p_release_at:data.release_at,p_status:data.status,p_artwork:data.artwork,p_published:data.published,p_revision:data.revision});
     if(!valid(saved)||!Number.isInteger(saved.revision))throw Error("Could not confirm the save. Reload to check the release.");
     if(active()){record=saved;modified=false;draw();status(saved.published?"Release published. Visitors will see it on their next refresh.":"Release saved and hidden.",true)}
    }catch(err){if(active())status(err.message+" Your unsaved edits are still here.")}
    finally{working=false;setBusy(false)}
   };
  }
  async function load(){
   if(working||!active())return;
   if(modified&&!confirm("Discard unsaved countdown edits and reload?"))return;
   working=true;reload.disabled=true;editor.inert=true;status("Loading release settings…");
   try{const data=await rpc("get",token);if(!valid(data)||!Number.isInteger(data.revision))throw Error("Invalid release settings.");if(active()){record=data;modified=false;draw();status("")}}
   catch(e){if(active())status(e.message)}
   finally{working=false;reload.disabled=false;editor.inert=false}
  }
  reload.onclick=()=>void load();void load();
 }
 window.SilverReleaseCountdown={founderView,fromLondon};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",publicView,{once:true});else publicView();
})();
