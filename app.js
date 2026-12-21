"use strict";
const cfg=window.SILVER_CONFIG;
const el=(tag,cls,text)=>{const node=document.createElement(tag); if(cls)node.className=cls;if(text!==undefined) node.textContent=text;return node};
const safeUrl=value=>{try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}};
const dialog=document.querySelector("#notice");
let previousFocus;
function notice(label,message){
 previousFocus=document.activeElement;
 document.querySelector("#notice-title").textContent=label;
 document.querySelector("#notice-text").textContent=message;
 if(typeof dialog.showModal==="function"&&!dialog.open){dialog.showModal()}else if(!dialog.open){alert(message)}
}
document.querySelector("#close-dialog").onclick=()=>dialog.close();
document.querySelector("#dismiss-dialog").onclick=()=>dialog.close();
dialog.addEventListener("close",()=>previousFocus?.focus());
function bindLink(a,url,label,description){
 const valid=safeUrl(url); if(valid){a.href=valid;a.target="_blank";a.rel="noopener noreferrer"}
 else {a.href="#";a.addEventListener("click",e=>{e.preventDefault();notice(label,description||"This link has not been configured yet. Please check back later.")})}
}
document.querySelectorAll("[data-link]").forEach(a=>bindLink(a,cfg.links[a.dataset.link],a.textContent.trim()));
if(safeUrl(cfg.links.roblox)&&safeUrl(cfg.links.discord))document.querySelector("#link-notice").hidden=true;
const statuses={"Open":"open","Closed":"closed","Closing soon":"soon","Opening soon":"soon","To be confirmed":"pending"};
function renderCareers(filter="all"){
 const grid=document.querySelector("#careers-grid");grid.replaceChildren();
 const list=cfg.careers.filter(c=>filter==="all"||c.status===filter);
 if(!list.length){grid.append(el("p","empty","No applications currently listed with this status."));return}
 list.forEach(c=>{
  const card=el("article","career-card"); const top=el("div","career-top");top.append(el("span","role-symbol",c.symbol),el("span","status "+(statuses[c.status]||"pending"),c.status));card.append(top,el("h3","",c.name),el("p","",c.description));
  const a=el("a","career-action",c.status==="Open"?"Apply now":c.status==="Closed"?"Applications closed":"View application status");
  if(c.status==="Open") bindLink(a,c.url,c.name,"The application is marked open, but its form link has not been configured yet.");
  else {a.href="#";a.addEventListener("click",e=>{e.preventDefault();notice(c.name,"Application status: "+c.status+". Check back for recruitment updates.")})}
  card.append(a);grid.append(card);
 });
}
renderCareers();
(async()=>{
 const status=document.querySelector("#v2-recruitment-status");if(!status)return;
 try{const backend=window.SILVER_BACKEND;if(!window.SilverAPI?.configured)throw Error("Not configured");
  const res=await fetch(backend.url.replace(/\/$/,"")+"/rest/v1/rpc/ss_v2_recruitment_summary",{method:"POST",headers:{apikey:backend.publishableKey,"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(6000),cache:"no-store"});
  if(!res.ok)throw Error("Unavailable");const d=await res.json();if(!Number.isSafeInteger(d.open)||d.open<0)throw Error("Invalid status");
  status.textContent=d.open?d.open+" open "+(d.open===1?"application":"applications"):"No applications open at the moment";
 }catch{status.textContent="Check current availability in the Members Portal."}
})();
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{
 document.querySelectorAll(".filter").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-pressed",String(x===b))}); renderCareers(b.dataset.filter)
});
const teams=new Map();
for(const l of cfg.leadership){if(!teams.has(l.role))teams.set(l.role,[]);teams.get(l.role).push(l);}
for(const [role,people] of teams){
 const card=el("article","leader-card v2-team"),header=el("div","v2-team-head");
 header.append(el("h3","",role),el("span","v2-team-count",people.length+" "+(people.length===1?"member":"members")));card.append(header);
 const names=el("div","v2-team-members");
 for(const person of people){const row=el("div","v2-person");row.append(el("span","leader-mark",person.name.slice(0,1).toUpperCase()),el("div","leader-name",person.name));names.append(row);}
 card.append(names);
 const duties=el("div","v2-team-duties");duties.append(el("h4","","Rank duties"));
 const byDuty=new Map();
 for(const person of people){const description=person.description||"";if(!byDuty.has(description))byDuty.set(description,[]);byDuty.get(description).push(person.name);}
 for(const [description,owners] of byDuty){if(byDuty.size>1)duties.append(el("strong","",owners.join(", ")));duties.append(el("p","",description||"No duties listed."));}
 card.append(duties);document.querySelector("#leadership-grid").append(card);
}
cfg.rules.forEach((r,i)=>{
 const d=el("details","rule");const s=el("summary");s.append(el("span","rule-number",String(i+1).padStart(2,"0")),el("span","",r.title),el("span","rule-plus","+"));d.append(s,el("p","",r.detail));document.querySelector("#rules-list").append(d);
});
const ruleSearch=document.querySelector("#rule-search");
if(ruleSearch)ruleSearch.addEventListener("input",()=>{
 const q=ruleSearch.value.trim().toLowerCase();let count=0;
 document.querySelectorAll("#rules-list .rule").forEach(rule=>{const match=rule.textContent.toLowerCase().includes(q);rule.hidden=!match;if(match)count++;});
 document.querySelector("#rule-results").textContent=q?count+" matching "+(count===1?"rule":"rules"):"";
});
[...cfg.updates].sort((a,b)=>Number(b.tag.toLowerCase()==="pinned")-Number(a.tag.toLowerCase()==="pinned")).forEach(u=>{
 const c=el("article","update-card");c.dataset.category=u.tag;c.append(el("span","update-tag",u.tag),el("h3","",u.title),el("p","",u.description));if(u.date)c.append(el("time","",u.date));if(safeUrl(u.url)){const a=el("a","career-action","Read update");bindLink(a,u.url,u.title);c.append(a)}document.querySelector("#updates-grid").append(c)
});
const newsCategory=document.querySelector("#news-category"),newsSearch=document.querySelector("#news-search");
if(newsCategory&&newsSearch){
 for(const tag of new Set(cfg.updates.map(u=>u.tag))){if(tag){const option=el("option","",tag);option.value=tag;newsCategory.append(option);}}
 const applyNews=()=>{let count=0;for(const card of document.querySelectorAll("#updates-grid .update-card")){const match=(!newsCategory.value||card.dataset.category===newsCategory.value)&&card.textContent.toLowerCase().includes(newsSearch.value.trim().toLowerCase());card.hidden=!match;if(match)count++;}document.querySelector("#news-empty").hidden=count>0;};
 newsCategory.onchange=applyNews;newsSearch.oninput=applyNews;applyNews();
}
const toggle=document.querySelector(".menu-toggle"),nav=document.querySelector("#navigation");
function setMenu(open){toggle.setAttribute("aria-expanded",String(open));nav.classList.toggle("open",open)}
toggle.onclick=()=>setMenu(toggle.getAttribute("aria-expanded")!=="true");
nav.querySelectorAll("a").forEach(a=>a.onclick=()=>setMenu(false));
document.addEventListener("keydown",e=>{if(e.key==="Escape")setMenu(false)});
document.querySelector("#year").textContent=new Date().getFullYear();
