"use strict";
(()=>{
 const nav=document.querySelector("#navigation");if(!nav)return;
 const groupMap={"#hb-about":"Community","#leadership":"Community","#rules":"Community","#updates":"Community","#support":"Community","#careers":"Departments","#fleet-showcase":"Departments","#roadmap":"Development","#known-issues":"Development","members.html":"Portals","admin.html":"Portals"};
 const make=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s)e.textContent=s;return e};
 const groups=["Community","Departments","Development","Portals","More"];
 let observer;
 function close(except){for(const d of nav.querySelectorAll(".work-drop[open]"))if(d!==except)d.open=false;}
 function rebuild(){
  observer?.disconnect();
  const links=[...nav.querySelectorAll("a[href]")];const settings=[...nav.querySelectorAll(".ss-settings-trigger")];
  const old=nav.querySelectorAll(".work-drop");for(const d of old)d.remove();
  const buckets=new Map(groups.map(g=>[g,[]]));let home;
  for(const a of links){const href=a.getAttribute("href");if(href==="#home"){home=a;continue;}buckets.get(groupMap[href]||"More").push(a);}
  if(home)nav.prepend(home);
  for(const [name,items] of buckets){if(!items.length)continue;const d=make("details","work-drop"),summary=make("summary","",name),list=make("div","work-drop-list");d.append(summary,list);list.append(...items);nav.append(d);d.addEventListener("toggle",()=>{if(d.open)close(d)});}
  nav.append(...settings);nav.classList.add("work-nav");active();observer?.observe(nav,{childList:true,subtree:true});
 }
 observer=new MutationObserver(rebuild);rebuild();
 nav.addEventListener("click",e=>{if(e.target.closest("a")){close();nav.classList.remove("open");document.querySelector(".menu-toggle")?.setAttribute("aria-expanded","false");}});
 document.addEventListener("click",e=>{if(!nav.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){const d=nav.querySelector(".work-drop[open]");if(d)d.querySelector("summary").focus();close();}});
 function active(){const hash=location.hash||"#home";for(const a of nav.querySelectorAll("a")){if(a.getAttribute("href")===hash)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}}
 window.addEventListener("hashchange",active);active();
})();
