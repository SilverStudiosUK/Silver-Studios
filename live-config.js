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
  for(const [label,count] of [["Planned",list.filter(r=>r.status==="Planned").length],["In progress",list.filter(r=>active.includes(r.status)).length],["Completed",list.filter(r=>r.status==="Completed").length],["On hold",list.filter(r=>r.status==="On hold").length]]){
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
 // Known issues are public summaries, not member reports or support tickets.
 const issueStates={
  "Investigating":{color:"#f6cf87",bg:"#362a1a"},
  "Confirmed":{color:"#ffc09b",bg:"#37271f"},
  "Fix in progress":{color:"#a9c7ff",bg:"#202941"},
  "Monitoring":{color:"#d7b9ff",bg:"#302346"},
  "Resolved":{color:"#8ce4ae",bg:"#173326"}
 };
 const impactLevels={
  "Low":{color:"#c5c7d0",bg:"#282b33",order:0},
  "Medium":{color:"#f6cf87",bg:"#362a1a",order:1},
  "High":{color:"#ffc09b",bg:"#37271f",order:2},
  "Critical":{color:"#ffa8b1",bg:"#3a2029",order:3}
 };
 function issueValid(item){return item&&typeof item.title==="string"&&typeof item.description==="string"&&Object.hasOwn(issueStates,item.status)&&Object.hasOwn(impactLevels,item.severity)&&typeof item.workaround==="string"&&typeof item.date==="string"}
 function renderIssues(value,unavailable){
  const main=document.querySelector("main");if(!main||document.getElementById("known-issues"))return;
  const section=make("section","section ss-issues");section.id="known-issues";section.setAttribute("aria-labelledby","issues-heading");
  const head=make("div","section-head"),intro=make("div");
  intro.append(make("div","eyebrow","PROJECT LONDON"));const title=make("h2","","Live bug tracker");title.id="issues-heading";
  intro.append(title,make("p","","Recent anonymous reports and published development notices."));head.append(intro);section.append(head);
  const style=make("style");style.textContent=`
   .ss-issues .is-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:20px}
   .ss-issues .is-stat{padding:16px 18px;border:1px solid #363943;background:#17191f;border-radius:7px;min-width:0}
   .ss-issues .is-stat strong{display:block;font-size:1.8rem;line-height:1.2;color:#f0f1f5}
   .ss-issues .is-stat span{font-size:.86rem;color:#b8bac3}
   .ss-issues .is-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:20px}
   .is-filter{font:inherit;font-size:.86rem;font-weight:650;border:1px solid #41444d;border-radius:5px;background:#1d2026;color:#d1d3dc;padding:8px 12px;cursor:pointer}
   .is-filter[aria-pressed=true]{background:#48242d;color:#fff;border-color:#ef6673}
   .is-search{font:inherit;font-size:.93rem;color:#f0f1f5;background:#17191f;border:1px solid #41444d;border-radius:5px;padding:9px 12px;min-width:0;width:100%;max-width:260px}
   .is-search:focus-visible{outline:2px solid #ff8390;outline-offset:2px}
   .is-list{display:grid;gap:12px}
   .is-card{background:linear-gradient(145deg,#1b1d24,#14161b);border:1px solid #373943;border-left:3px solid #5d626f;border-radius:7px;padding:18px 20px;min-width:0;display:grid;gap:10px}
   .is-cardtop{display:flex;align-items:start;justify-content:space-between;flex-wrap:wrap;gap:8px}
   .is-card h3{font-size:1.15rem;line-height:1.35;margin:0;overflow-wrap:anywhere}
   .is-badges{display:flex;gap:7px;flex-wrap:wrap}
   .is-chip{font-size:.8rem;font-weight:700;padding:4px 9px;border:1px solid currentColor;border-radius:5px}
   .ss-issues .is-card p{max-width:none;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.93rem}
   .is-workaround{border-left:2px solid #525764;background:#20232a;padding:10px 12px;border-radius:3px}
   .is-workaround strong{display:block;font-size:.82rem;margin-bottom:4px;color:#dedfe5}
   .is-date{font-size:.82rem;color:#afb2bb}
   @media(max-width:600px){.ss-issues .is-stat{padding:12px 8px}.ss-issues .is-stat strong{font-size:1.45rem}.ss-issues .is-stat span{font-size:.76rem}.is-card{padding:15px}.is-search{max-width:none}}
  `;document.head.append(style);
  const roadmap=document.getElementById("roadmap")||document.querySelector("#roadmap"),updates=document.querySelector("#updates");
  const preceding=roadmap||updates;
  if(preceding){preceding.after(section);const link=make("a","button secondary small","Live bug tracker");link.href="#known-issues";(preceding.querySelector(".section-head")||preceding).append(link)}
  else main.append(section);
  const queue=make("div","v2-public-bug-queue");section.append(queue);queue.append(make("p","empty","Loading the live bug tracker…"));
  let loadingQueue=false;
  async function refreshQueue(){
   if(loadingQueue||document.visibilityState==="hidden"||section.hidden||main.getClientRects().length===0||section.classList.contains("maint-section-paused"))return;
   loadingQueue=true;
   try{
    const backend=window.SILVER_BACKEND;
    if(!window.SilverAPI?.configured)throw Error("Not configured");
    const response=await fetch(backend.url.replace(/\/$/,"")+"/rest/v1/rpc/ss_v2_public_bug_queue",{method:"POST",headers:{apikey:backend.publishableKey,"Content-Type":"application/json"},body:"{}",cache:"no-store",signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error("Unavailable");
    const data=await response.json();
    if(!data||!data.counts||!Array.isArray(data.recent))throw Error("Invalid data");
    const stats=make("div","is-stats");
    const count=k=>Number.isSafeInteger(data.counts[k])&&data.counts[k]>=0?data.counts[k]:0;
    for(const [label,n] of [["Awaiting review",count("Submitted")],["Being reviewed",count("Investigating")+count("Confirmed")+count("Fix in progress")],["Resolved",count("Resolved")]]){const stat=make("div","is-stat");stat.append(make("strong","",String(n)),make("span","",label));stats.append(stat);}
    const rows=make("div","v2-bug-rows");
    for(const r of data.recent.slice(0,30)){
     if(!["Vehicles","Map / environment","UI / menus","Game mechanics","Performance","Other"].includes(r.category)||!["Submitted","Investigating","Confirmed","Fix in progress","Resolved","Duplicate","Closed"].includes(r.status))continue;
     const row=make("div","v2-bug-row");row.append(make("strong","",r.category),make("span","is-chip",r.status==="Submitted"?"Received":r.status),make("span","is-date",roadmapDate(r.day)||""));rows.append(row);
    }
    if(!rows.children.length)rows.append(make("p","empty","No bug reports yet."));
    queue.replaceChildren(stats,make("h3","","Latest reports"),rows,make("p","is-date","Last checked: "+new Date().toLocaleTimeString("en-GB")+" · Reporter details and descriptions are private."));
   }catch{queue.replaceChildren(make("p","empty","Live report data is temporarily unavailable."));}
   finally{loadingQueue=false;}
  }
  void refreshQueue();const queueTimer=setInterval(refreshQueue,45000);window.addEventListener("pagehide",()=>clearInterval(queueTimer),{once:true});
  section.append(make("h3","","Published issue notices"));
  if(unavailable){section.append(make("p","empty","Published issue notices are temporarily unavailable."));return}
  const list=Array.isArray(value)?value.filter(issueValid).slice(0,60):[];
  if(!list.length){section.append(make("p","empty","No known issues have been published yet."));return}
  const stats=make("div","is-stats");
  for(const [label,count] of [["Active issues",list.filter(x=>x.status!=="Resolved").length],["Fix in progress",list.filter(x=>x.status==="Fix in progress").length],["Resolved",list.filter(x=>x.status==="Resolved").length]]){
   const stat=make("div","is-stat");stat.append(make("strong","",String(count)),make("span","",label));stats.append(stat);
  }
  section.append(stats);
  const controls=make("div","is-controls"),search=make("input","is-search");search.type="search";search.placeholder="Search known issues";search.setAttribute("aria-label","Search known issues");
  const filters=make("div","is-controls");filters.style.marginBottom="0";filters.setAttribute("role","group");filters.setAttribute("aria-label","Filter issue status");controls.append(search,filters);
  const results=make("div","is-list");results.setAttribute("aria-live","polite");section.append(controls,results);
  let selected="All";
  function show(){
   results.replaceChildren();const query=search.value.trim().toLowerCase();
   const items=list.filter(x=>(selected==="All"||selected==="Active"&&x.status!=="Resolved"||x.status===selected)&&(!query||(x.title+" "+x.description+" "+x.status+" "+x.severity+" "+x.workaround).toLowerCase().includes(query)));
   items.sort((a,b)=>Number(a.status==="Resolved")-Number(b.status==="Resolved")||impactLevels[b.severity].order-impactLevels[a.severity].order||b.date.localeCompare(a.date));
   for(const issue of items){
    const card=make("article","is-card");card.style.borderLeftColor=issueStates[issue.status].color;
    const top=make("div","is-cardtop"),badges=make("div","is-badges");
    for(const [label,colors] of [[issue.status,issueStates[issue.status]],[issue.severity+" impact",impactLevels[issue.severity]]]){
     const chip=make("span","is-chip",label);chip.style.color=colors.color;chip.style.backgroundColor=colors.bg;badges.append(chip);
    }
    top.append(make("h3","",issue.title),badges);card.append(top,make("p","",issue.description));
    if(issue.workaround.trim()){const workaround=make("div","is-workaround");workaround.append(make("strong","","Temporary workaround"),make("p","",issue.workaround));card.append(workaround)}
    const date=roadmapDate(issue.date);if(date)card.append(make("span","is-date","Last updated: "+date));
    results.append(card);
   }
   if(!items.length)results.append(make("p","empty","No issues match your search or filter."));
   for(const b of filters.children)b.setAttribute("aria-pressed",String(b.dataset.status===selected));
  }
  for(const state of ["All","Active",...Object.keys(issueStates)]){
   const button=make("button","is-filter",state);button.type="button";button.dataset.status=state;button.onclick=()=>{selected=state;show()};filters.append(button);
  }
  search.addEventListener("input",show);show();
 }
 (async()=>{
  let timer,unavailable=true,value,roadmap,knownIssues;
  try{
   if(window.SilverAPI?.configured){
    const controller=new AbortController();
    timer=setTimeout(()=>controller.abort(),5000);
    const row=await window.SilverAPI.get(controller.signal);
    if(window.SilverContentValid(row.content)){
     window.SILVER_CONFIG=row.content;value=row.content.serverStatus;roadmap=row.content.roadmap;knownIssues=row.content.knownIssues;unavailable=false;
    }else if(row.content===null){unavailable=false;value=window.SILVER_CONFIG?.serverStatus;roadmap=window.SILVER_CONFIG?.roadmap;knownIssues=window.SILVER_CONFIG?.knownIssues}
   }
  }catch(e){console.warn("Live content unavailable; original content is being shown.")}
  finally{
   clearTimeout(timer);
   try{
    const nav=document.querySelector("#navigation");
    if(nav&&!nav.querySelector('a[href="members.html"]')){
     const link=make("a","","Members Portal");link.href="members.html";nav.append(link);
     const css=make("style");css.textContent="@media(min-width:761px){#navigation{flex-wrap:wrap;gap:8px 13px;justify-content:flex-end}#navigation a{white-space:nowrap}}";
     document.head.append(css);
    }
    const footer=document.querySelector("footer");
    if(footer&&!footer.querySelector('a[href="members.html"]')){
     const link=make("a","","Members Portal");link.href="members.html";footer.append(link);
    }
   }catch{}
   try{renderStatus(value,unavailable)}catch(e){console.warn("Server status indicator unavailable.")}
   try{renderRoadmap(roadmap,unavailable);if(location.hash==="#roadmap")document.getElementById("roadmap")?.scrollIntoView()}catch(e){console.warn("Roadmap unavailable.")}
   try{renderIssues(knownIssues,unavailable);if(location.hash==="#known-issues")document.getElementById("known-issues")?.scrollIntoView()}catch(e){console.warn("Known issues unavailable.")}
   const s=document.createElement("script");s.src="app.js?v=3";document.body.append(s);
  }
 })();
})();
