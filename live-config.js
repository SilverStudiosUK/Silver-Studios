// Load published content before the existing app.js starts.
// The public server indicator is manually maintained by the Staff Portal.
(()=>{
 const states={
   "Open":{color:"#75e2aa",bg:"#132d23",description:"Project London is open."},
   "Closed":{color:"#ff929e",bg:"#351d22",description:"Project London is currently closed."},
   "Maintenance":{color:"#f6c66b",bg:"#302719",description:"Project London is undergoing maintenance."},
   "In development":{color:"#adc5ff",bg:"#202840",description:"Project London is in development."},
   "Opening soon":{color:"#f6c66b",bg:"#302719",description:"Check back for an opening announcement."},
   "Not announced":{color:"#c0c3cd",bg:"#24262d",description:"The studio has not announced a server status yet."},
   "Status unavailable":{color:"#c0c3cd",bg:"#24262d",description:"Could not retrieve the latest status. Please try again later."}
 };
 function make(tag, cls, value){const el=document.createElement(tag);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el}
 function renderStatus(value,unavailable){
  const main=document.querySelector("main");if(!main)return;
  const valid=value&&typeof value.state==="string"&&Object.hasOwn(states,value.state)&&value.state!=="Status unavailable";
  const state=unavailable?"Status unavailable":valid?value.state:"Not announced";
  const info=states[state];
  const detail=!unavailable&&valid&&typeof value.message==="string"&&value.message.trim()?value.message.trim().slice(0,300):info.description;
  const style=make("style");style.textContent=`
  .ss-status{display:flex;align-items:center;justify-content:space-between;gap:18px;border:1px solid #34363e;border-radius:8px;margin-top:24px;padding:16px 20px;background:#15171c;color:#f0f1f5}
  .ss-status-title{display:block;font-size:.8rem;font-weight:750;letter-spacing:.10em;text-transform:uppercase;color:#acafb9;margin:0 0 4px}
  .ss-status-message{margin:0;font-size:.93rem;color:#d2d4dc;white-space:pre-wrap;overflow-wrap:anywhere}
  .ss-status-pill{display:inline-flex;align-items:center;gap:9px;padding:7px 12px;border-radius:6px;border:1px solid currentColor;font-size:.85rem;font-weight:750;flex-shrink:0}
  .ss-status-dot{width:9px;height:9px;border-radius:100%;background:currentColor;display:inline-block}
  @media(max-width:520px){.ss-status{align-items:flex-start;flex-direction:column;gap:12px;padding:14px;margin-top:16px}}
  `;document.head.append(style);
  const card=make("section","ss-status");card.setAttribute("aria-label","Project London server status");
  const body=make("div");body.append(make("span","ss-status-title","Project London • Server status"),make("p","ss-status-message",detail));
  const badge=make("span","ss-status-pill");badge.style.color=info.color;badge.style.backgroundColor=info.bg;
  const dot=make("span","ss-status-dot");dot.setAttribute("aria-hidden","true");badge.append(dot,make("span","",state));
  card.append(body,badge);main.prepend(card);
 }
 // Roadmap is read from the same public content row as the server status.
 const roadmapStates={
  "Planned":{color:"#c5c7d0",bg:"#282b33"},
  "In development":{color:"#a9c7ff",bg:"#202941"},
  "Testing":{color:"#f6cf87",bg:"#362a1a"},
  "Coming soon":{color:"#d7b9ff",bg:"#302346"},
  "Completed":{color:"#8ce4ae",bg:"#173326"},
  "On hold":{color:"#ffa8b1",bg:"#3a2029"}
 };
 function roadmapDate(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return "";
  const d=new Date(value+"T00:00:00Z");
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)return "";
  return d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
 }
 function roadmapEntryValid(r){return r&&typeof r.title==="string"&&typeof r.description==="string"&&Object.hasOwn(roadmapStates,r.status)&&Number.isInteger(r.progress)&&r.progress>=0&&r.progress<=100}
 function renderRoadmap(value,unavailable){
  const main=document.querySelector("main");if(!main||document.getElementById("roadmap"))return;
  const section=make("section","section ss-roadmap");section.id="roadmap";section.setAttribute("aria-labelledby","roadmap-heading");
  const head=make("div","section-head"),intro=make("div");
  intro.append(make("div","eyebrow","PROJECT LONDON"));const title=make("h2","","Development roadmap");title.id="roadmap-heading";
  intro.append(title,make("p","","Follow planned features, ongoing development and completed improvements."));head.append(intro);section.append(head);
  const style=make("style");style.textContent=`
   .ss-roadmap{scroll-margin-top:16px}
   .ss-roadmap .rm-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 22px}
   .ss-roadmap .rm-stat{padding:16px 18px;background:#17191f;border:1px solid #363943;border-radius:7px;min-width:0}
   .rm-stat strong{display:block;font-size:1.85rem;line-height:1.2;color:#f0f1f5;font-variant-numeric:tabular-nums}
   .rm-stat span{color:#b8bac3;font-size:.87rem}
   .ss-roadmap .rm-filters{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}
   .rm-filter{color:#d0d2dc;background:#1b1d23;border:1px solid #3b3e48;border-radius:5px;padding:7px 12px;font-size:.88rem;font-weight:650}
   .rm-filter[aria-pressed=true]{border-color:#ef6673;background:#48242d;color:#fff}
   .ss-roadmap .rm-group{margin:24px 0}
   .rm-group h3{font-size:1.1rem;margin:0 0 12px;display:flex;align-items:center;gap:8px}
   .rm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
   .rm-card{border:1px solid #373943;background:linear-gradient(150deg,#1b1d24,#14161b);padding:20px;border-radius:7px;min-width:0;display:flex;flex-direction:column;gap:12px}
   .rm-card h4{margin:0;font-size:1.13rem;line-height:1.4;overflow-wrap:anywhere}
   .ss-roadmap .rm-card p{font-size:.94rem;white-space:pre-wrap;overflow-wrap:anywhere}
   .rm-chip{align-self:flex-start;display:inline-block;padding:4px 9px;border:1px solid currentColor;border-radius:5px;font-size:.8rem;font-weight:700}
   .rm-progress{display:flex;flex-direction:column;gap:6px;margin-top:auto}
   .rm-progress span{color:#bfc1ca;font-size:.85rem}
   .rm-progress progress{width:100%;height:8px;border:0;border-radius:20px;overflow:hidden;appearance:none;background:#393c45;color:#e84b5a}
   .rm-progress progress::-webkit-progress-bar{background:#393c45}.rm-progress progress::-webkit-progress-value{background:#e84b5a}.rm-progress progress::-moz-progress-bar{background:#e84b5a}
   .rm-note{font-size:.85rem;color:#b0b2bc}
   @media(max-width:620px){.rm-grid{grid-template-columns:1fr}.ss-roadmap .rm-stat{padding:12px 9px}.rm-stat strong{font-size:1.45rem}.rm-stat span{font-size:.76rem}}
  `;document.head.append(style);
  const updates=document.querySelector("#updates");
  if(updates){updates.after(section);const shortcut=make("a","button secondary small","Development roadmap");shortcut.href="#roadmap";const header=updates.querySelector(".section-head");if(header)header.append(shortcut);else updates.append(shortcut)}
  else main.append(section);
  if(unavailable){section.append(make("p","empty","The latest roadmap is temporarily unavailable. Check back shortly."));return}
  const list=Array.isArray(value)?value.filter(roadmapEntryValid).slice(0,60):[];
  if(list.length===0){section.append(make("p","empty","No development milestones have been announced yet. Check back for future updates."));return}
  const active=["In development","Testing","Coming soon"];
  const stats=make("div","rm-stats");
  for(const [label,count] of [["Planned",list.filter(r=>r.status==="Planned").length],["In progress",list.filter(r=>active.includes(r.status)).length],["Completed",list.filter(r=>r.status==="Completed").length]]){
   const stat=make("div","rm-stat");stat.append(make("strong","",String(count)),make("span","",label));stats.append(stat);
  }
  section.append(stats);
  const filters=make("div","rm-filters");filters.setAttribute("role","group");filters.setAttribute("aria-label","Filter roadmap by status");
  const items=make("div");items.setAttribute("aria-live","polite");section.append(filters,items);
  function show(selected){
   items.replaceChildren();
   for(const status of Object.keys(roadmapStates)){
    if(selected!=="All"&&selected!==status)continue;
    const entries=list.filter(r=>r.status===status);if(!entries.length)continue;
    const group=make("div","rm-group"),heading=make("h3","",status+" ("+entries.length+")");heading.style.color=roadmapStates[status].color;group.append(heading);
    const grid=make("div","rm-grid");
    for(const entry of entries){
     const card=make("article","rm-card"),chip=make("span","rm-chip",status);chip.style.color=roadmapStates[status].color;chip.style.backgroundColor=roadmapStates[status].bg;
     card.append(chip,make("h4","",entry.title),make("p","",entry.description));
     const date=roadmapDate(entry.date);if(date)card.append(make("span","rm-note",(status==="Completed"?"Release date (recorded estimate): ":"Estimated release: ")+date));
     const progress=make("div","rm-progress"),bar=make("progress");bar.max=100;bar.value=entry.progress;bar.setAttribute("aria-label",entry.title+" progress");
     progress.append(make("span","",entry.progress+"% complete"),bar);card.append(progress);grid.append(card);
    }
    group.append(grid);items.append(group);
   }
   if(!items.children.length)items.append(make("p","empty","No features with this status."));
   for(const b of filters.children)b.setAttribute("aria-pressed",String(b.dataset.status===selected));
  }
  for(const status of ["All",...Object.keys(roadmapStates)]){
   const button=make("button","rm-filter",status);button.type="button";button.dataset.status=status;button.onclick=()=>show(status);filters.append(button);
  }
  show("All");section.append(make("p","rm-note","Progress is updated manually. Estimated dates may change."));
 }
 (async()=>{
  let timer,unavailable=true,value,roadmap;
  try{
   if(window.SilverAPI?.configured){
    const controller=new AbortController();
    timer=setTimeout(()=>controller.abort(),5000);
    const row=await window.SilverAPI.get(controller.signal);
    if(window.SilverContentValid(row.content)){
     window.SILVER_CONFIG=row.content;value=row.content.serverStatus;roadmap=row.content.roadmap;unavailable=false;
    }else if(row.content===null){unavailable=false;value=window.SILVER_CONFIG?.serverStatus;roadmap=window.SILVER_CONFIG?.roadmap}
   }
  }catch(e){console.warn("Live content unavailable; original content is being shown.")}
  finally{
   clearTimeout(timer);
   try{renderStatus(value,unavailable)}catch(e){console.warn("Server status indicator unavailable.")}
   try{renderRoadmap(roadmap,unavailable);if(location.hash==="#roadmap")document.getElementById("roadmap")?.scrollIntoView()}catch(e){console.warn("Roadmap unavailable.")}
   const s=document.createElement("script");s.src="app.js";document.body.append(s);
  }
 })();
})();
