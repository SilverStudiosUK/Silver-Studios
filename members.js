"use strict";
(()=>{
 const q=s=>document.querySelector(s),api=window.SilverAPI,tracking=window.SilverTracking,bugs=window.SilverBugs,A=window.SilverApplications;
 // The published Appeals Discord link is shared with the homepage.
 async function connectAppeals(){
  try{const row=await api.get(AbortSignal.timeout(5000));const url=new URL(row.content.links.appeals);
   if(url.protocol!=="https:"||url.username||url.password||!["discord.gg","discord.com","www.discord.com"].includes(url.hostname)||((url.hostname!=="discord.gg")&&!url.pathname.startsWith("/invite/")))return;
   for(const a of document.querySelectorAll("[data-appeals-link]")){a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";}
  }catch{} // A failed lookup leaves the homepage fallback intact.
 }
 void connectAppeals();
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 let refreshRanks=null,refreshSuggestions=null,presence=null,staffHub=null;
 let session=null,rows=[],page="overview",filter="All",offset=0,busy=false,expiryTimer,epoch=0,hasMore=false,loaded=false,stale=false;
 let bugRows=[],bugOffset=0,bugMore=false,bugLoaded=false,bugBusy=false,bugStale=false;
 let appRows=[],appOffset=0,appMore=false,appLoaded=false,appBusy=false,appStale=false,forms=[],formsOffset=0,formsMore=false,formsBusy=false,formSaving=false;
 const allRows=()=>[...rows.filter(r=>r.kind==="Application"),...appRows.map(r=>({...r,kind:"Application",title:r.form_snapshot.title,message:r.staff_message,centre:r}))];
 const date=v=>{const d=new Date(v);return Number.isFinite(d.getTime())?(window.SilverPersonalisation?.formatDate(d)||d.toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})):"Unknown date"};
 const notice=t=>q("#member-status").textContent=t;
 const pageInfo={
  overview:["Welcome to your dashboard","Keep track of your requests and the latest staff updates."],
  staffHub:["Staff Hub","Your verified staff resources and services."],
  membersOnline:["Members Online","See who chooses to share their presence in the portal."],
  apply:["Apply for a role","Choose an available application and submit it here."],
  applications:["My applications","View progress and past application decisions."],
  all:["My requests","View all your application tracking records."],
  completed:["Closed requests","View requests with a recorded final decision or closure."],
  updates:["Recent updates","The latest status recorded for each of your requests."],
  bugs:["Bug reports","Submit game issues and follow staff progress privately."],
  ranks:["My Roblox ranks","View the ranks of your verified linked Roblox account."],
  suggestions:["Website suggestions","Submit ideas, vote on approved suggestions and track staff responses."],
  profile:["My profile","Personalise your local dashboard profile."],
  settings:["Settings","Choose how the website looks on this browser."],
  account:["My account","Manage your portal ID and sign-in information."]
 };
 const maintenance=window.SilverMaintenance;
 const paused=key=>!!maintenance?.blockedPage(key);
 const requestsPage=()=>["applications","all","completed"].includes(page);
 function lock(state){busy=state;for(const id of ["#member-reload","#more-requests"])q(id).disabled=state}
 function leave(text){
  staffHub?.close();staffHub=null;q("#staff-hub-panel").replaceChildren();q("#staff-hub-panel").hidden=true;q("#staff-hub-back").hidden=true;q("#staff-hub-nav").hidden=true;q("#staff-hub-check-status").textContent="Checking Discord role…";q(".mp-shell").classList.remove("staff-hub-open");
  const closing=presence?.close();presence=null;q("#presence-panel").replaceChildren();q("#presence-panel").hidden=true;q("#presence-sidebar-status").textContent="Visibility: Private";
  window.SilverPersonalisation?.clearProfile();q("#profile-panel").replaceChildren();q("#settings-panel").replaceChildren();
  refreshRanks=null;refreshSuggestions=null;q("#ranks-panel").replaceChildren();q("#suggestions-panel").replaceChildren();
  appRows=[];appOffset=0;appMore=false;appLoaded=false;appBusy=false;appStale=false;forms=[];formsOffset=0;formsMore=false;formsBusy=false;formSaving=false;
  for(const id of ["#application-forms","#application-form","#application-status"])q(id).replaceChildren();
  clearTimeout(expiryTimer);epoch++;session=null;rows=[];offset=0;hasMore=false;loaded=false;stale=false;page="overview";filter="All";
  for(const id of ["#my-requests","#request-preview","#recent-preview","#recent-updates"])q(id).replaceChildren();
  for(const id of ["#count-applications","#count-completed","#count-updates"])q(id).textContent="—";
  bugRows=[];bugOffset=0;bugMore=false;bugLoaded=false;bugBusy=false;bugStale=false;q("#my-bugs").replaceChildren();q("#bug-form").reset();q("#bug-filter").value="All";q("#bug-status").textContent="";q("#count-bugs").textContent="—";bugLock(false);
  q("#portal-id").textContent="";q("#count-note").textContent="";q("#count-note").hidden=true;
  q("#member-dashboard").hidden=true;q("#member-login").hidden=false;q("#login-status").textContent=text;
  q("#discord-login").disabled=!tracking.configured;lock(false);return closing;
 }
 function stateChip(r){
  const s=make("span","mp-state",r.status);s.dataset.final=String(tracking.terminal(r.status));s.dataset.positive=String(["Accepted","Granted"].includes(r.status));return s;
 }
 function requestCard(r,compact=false){
  const card=make("article","card mp-request"),top=make("div","item-head"),title=make("div");
  title.append(make("div","mp-kicker",r.kind),make("h2","",r.title));top.append(title,stateChip(r));card.append(top);
  if(!compact){
   const progress=make("div","mp-current");progress.append(make("strong","","Current stage: "+r.status));
   const flow=make("div","mp-flow");const stages=tracking.stages[r.kind]||[];
   for(const s of [...stages.filter(s=>!tracking.terminal(s)),"Decision / closure"]){
    const current=s===r.status||s==="Decision / closure"&&tracking.terminal(r.status);
    const chip=make("span","mp-step"+(current?" current":""),s);if(current)chip.setAttribute("aria-current","step");flow.append(chip);
   }progress.append(flow);card.append(progress);
   if(r.message){const note=make("div","mp-note");note.append(make("strong","","Staff update"),make("p","",r.message));card.append(note)}
   if(r.centre)card.append(A.answersView(r.centre));
   card.append(make("p","mp-date","Received: "+date(r.created_at)+" · Updated: "+date(r.updated_at)),make("p","uid","Reference: "+r.id));
  }else{
   card.append(make("p","mp-date","Updated "+date(r.updated_at)));
   const open=make("button","mp-preview-button","View "+r.kind.toLowerCase());open.type="button";open.onclick=()=>go("applications");card.append(open);
  }
  return card;
 }
 function updateCard(r){
  const entry=make("article","mp-update"),top=make("div","item-head"),when=make("time","",date(r.updated_at));
  top.append(stateChip(r),when);entry.append(top,make("h3","",r.title),make("p","",r.message||"Current status: "+r.status));return entry;
 }
 function emptyText(){
  if(!loaded||!appLoaded)return busy||appBusy?"Loading your requests…":"Request data is unavailable. Use Refresh to try again.";
  if(hasMore||appMore)return "No matching requests in the loaded records. Load older requests to check the rest.";
  return "No matching requests recorded.";
 }
 function render(){
  const terminal=r=>tracking.terminal(r.status),recent=r=>{const d=Date.parse(r.updated_at),now=Date.now();return Number.isFinite(d)&&d>=now-7*86400000&&d<=now};
  const rows=allRows();
  const counts=[rows.filter(r=>r.kind==="Application"&&!terminal(r)).length,rows.filter(terminal).length,rows.filter(recent).length];
  ["#count-applications","#count-completed","#count-updates"].forEach((id,i)=>q(id).textContent=loaded&&appLoaded?String(counts[i]):"—");
  const countNote=q("#count-note");countNote.hidden=loaded&&appLoaded&&!hasMore&&!appMore&&!stale&&!appStale;countNote.textContent=!loaded||!appLoaded?"Some request counts are unavailable until both sources load.":stale||appStale?"Showing the last successfully loaded counts. Refresh to check for changes.":"Counts reflect "+rows.length+" loaded records. Load older requests for a fuller total.";
  const sorted=[...rows].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
  const preview=q("#request-preview"),updates=q("#recent-preview"),allUpdates=q("#recent-updates"),list=q("#my-requests");
  for(const el of [preview,updates,allUpdates,list])el.replaceChildren();
  for(const r of sorted.slice(0,3))preview.append(requestCard(r,true));
  for(const r of sorted.slice(0,3))updates.append(updateCard(r));
  for(const r of sorted)allUpdates.append(updateCard(r));
  if(!preview.children.length)preview.append(make("p","mp-empty card",loaded&&appLoaded&&!hasMore&&!appMore?"No requests yet. Share your portal ID privately with authorised staff handling your request.":emptyText()));
  for(const el of [updates,allUpdates])if(!el.children.length)el.append(make("p","mp-empty",loaded&&appLoaded&&!hasMore&&!appMore?"No request updates yet.":emptyText()));
  const matches=sorted.filter(r=>
   (page!=="applications"||r.kind==="Application")&&(page!=="completed"||terminal(r))&&
   (page==="completed"||filter==="All"||filter==="Active"&&!terminal(r)||filter==="Closed"&&terminal(r)));
  for(const r of matches)list.append(requestCard(r));
  if(!list.children.length)list.append(make("p","mp-empty card",emptyText()));
  q("#more-requests").hidden=(!hasMore&&!appMore)||["account","bugs","apply","ranks","suggestions","profile","settings","membersOnline","staffHub"].includes(page);
  for(const b of document.querySelectorAll(".mp-filters button")){b.hidden=page==="completed";b.setAttribute("aria-pressed",String(b.dataset.filter===filter))}
 }
 function go(next,focus=true){
  if(!Object.hasOwn(pageInfo,next)||!session)return;
  if(paused(next)){notice(maintenance?.messageForPage?.(next)||"This service is temporarily paused for maintenance.");return;}
  if(page==="membersOnline"&&next!=="membersOnline")presence?.unmount();
  if(page==="staffHub"&&next!=="staffHub")staffHub?.unmount();
  page=next;filter="All";q("#page-title").textContent=pageInfo[page][0];q("#page-subtitle").textContent=pageInfo[page][1];
  q("#overview-panel").hidden=page!=="overview";q("#requests-panel").hidden=!requestsPage();q("#updates-panel").hidden=page!=="updates";q("#account-panel").hidden=page!=="account";q("#ranks-panel").hidden=page!=="ranks";q("#suggestions-panel").hidden=page!=="suggestions";q("#bugs-panel").hidden=page!=="bugs";q("#apply-panel").hidden=page!=="apply";
  q("#presence-panel").hidden=page!=="membersOnline";
  q("#staff-hub-panel").hidden=page!=="staffHub";q("#staff-hub-back").hidden=page!=="staffHub";q(".mp-shell").classList.toggle("staff-hub-open",page==="staffHub");
  if(page==="staffHub"){if(staffHub)staffHub.mount(q("#staff-hub-panel"));else q("#staff-hub-panel").textContent="Staff Hub unavailable. Refresh the website.";}
  if(page==="membersOnline"){if(presence){const run=epoch;presence.mount(q("#presence-panel"),()=>run===epoch&&page==="membersOnline"&&!!session)}else q("#presence-panel").textContent="Members Online is unavailable. Refresh the website.";}
  q("#profile-panel").hidden=page!=="profile";q("#settings-panel").hidden=page!=="settings";
  q("#member-reload").hidden=["profile","settings"].includes(page);
  const personal=window.SilverPersonalisation;
  if(personal){personal.applyProfile(session.user);if(page==="overview"){const name=personal.nickname(session.user);if(name)q("#page-title").textContent="Welcome, "+name;}if(page==="profile")personal.profileView(q("#profile-panel"),session.user);if(page==="settings")personal.settingsView(q("#settings-panel"));}
  else if(["profile","settings"].includes(page))q("#"+page+"-panel").textContent="Personalisation could not load. Refresh the website.";
  for(const b of document.querySelectorAll(".mp-nav button")){if(b.dataset.page===page)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
  render();renderBugs();if(page==="suggestions"&&!refreshSuggestions){const run=epoch,token=session.access_token;refreshSuggestions=window.SilverSuggestions.memberView(q("#suggestions-panel"),token,()=>run===epoch&&session?.access_token===token)}if(page==="ranks"&&!refreshRanks){const run=epoch,token=session.access_token;refreshRanks=window.SilverGroupRanks.showMember(q("#ranks-panel"),token,()=>run===epoch&&session?.access_token===token)}if(page==="apply"&&!forms.length&&!formsBusy)loadForms(true);if(page==="bugs"&&!bugLoaded&&!bugBusy)loadBugs(true);if(focus)q("#page-title").focus();
 }
 async function load(reset){
  if(!session||busy)return;const token=session.access_token,uid=session.user.id,run=epoch;lock(true);notice("Loading requests…");if(!loaded)render();
  try{
   // Existing private data API and RLS remain unchanged. Never fetch another member's records.
   const next=await tracking.lookup(token,uid,reset?0:offset);
   if(run!==epoch)return;
   if(!Array.isArray(next)||next.some(r=>r.member_id!==uid))throw Error("Unexpected request data");
   const merged=new Map((reset?[]:rows).map(r=>[r.id,r]));for(const row of next)if(row.kind==="Application")merged.set(row.id,row);
   rows=[...merged.values()];offset=(reset?0:offset)+next.length;hasMore=next.length===25;loaded=true;stale=false;render();
   notice("Last refreshed: "+date(new Date()));
  }catch(e){
   if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}
   stale=loaded;notice(loaded?"Could not refresh. Showing previously loaded records.":"Could not load requests. Try Refresh.");lock(false);render();
  }finally{if(run===epoch)lock(false)}
 }
 function bugLock(state){bugBusy=state;for(const id of ["#bug-submit","#more-bugs"])q(id).disabled=state}
 function bugNotice(t){q("#bug-status").textContent=t}
 function bugOptions(el,options){for(const value of options){const o=make("option","",value);o.value=value;el.append(o)}}
 bugOptions(q("#bug-category"),bugs.categories);bugOptions(q("#bug-impact"),bugs.impacts);bugOptions(q("#bug-filter"),["All","Active",...bugs.statuses]);
 function renderBugs(){
  const total=bugRows.filter(r=>!bugs.terminal(r.status)).length;
  const count=q("#count-bugs");count.textContent=bugLoaded?String(total)+(bugMore?"+":""):"—";count.title=bugStale?"Previously loaded data":bugMore?"At least this many in loaded reports":"Open bug reports";
  const list=q("#my-bugs");list.replaceChildren();const f=q("#bug-filter").value;
  const sorted=[...bugRows].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
  for(const r of sorted.filter(r=>f==="All"||!f||f==="Active"&&!bugs.terminal(r.status)||f===r.status)){
   const card=make("article","card mp-request"),head=make("div","item-head"),title=make("div"),badge=make("span","mp-state",r.status);
   title.append(make("div","mp-kicker",r.category+" · "+r.impact),make("h2","",r.title));
   badge.dataset.final=String(bugs.terminal(r.status));badge.dataset.positive=String(r.status==="Resolved");head.append(title,badge);card.append(head);
   const detail=make("details","mp-bug-detail");detail.append(make("summary","","Your report"),make("p","",r.description));if(r.steps)detail.append(make("strong","","Normal gameplay steps"),make("p","",r.steps));card.append(detail);
   if(r.staff_message){const note=make("div","mp-note");note.append(make("strong","","Staff update"),make("p","",r.staff_message));card.append(note)}
   card.append(make("p","mp-date","Submitted: "+date(r.created_at)+" · Updated: "+date(r.updated_at)),make("p","uid","Reference: "+r.id));list.append(card);
  }
  if(!list.children.length)list.append(make("p","mp-empty card",!bugLoaded?(bugBusy?"Loading reports…":"Reports unavailable. Use Refresh to try again."):bugMore?"No matches in loaded reports. Load older reports to check the rest.":"No matching bug reports."));
  q("#more-bugs").hidden=!bugMore;
 }
 async function loadBugs(reset,preserveNotice=false){
  if(!session||bugBusy)return;const run=epoch,token=session.access_token,uid=session.user.id;bugLock(true);if(!preserveNotice)bugNotice("Loading bug reports…");renderBugs();
  try{
   const next=await bugs.list(token,{uid,offset:reset?0:bugOffset});if(run!==epoch)return;
   if(!Array.isArray(next)||next.some(r=>r.member_id!==uid))throw Error("Unexpected report data");
   const merged=new Map((reset?[]:bugRows).map(r=>[r.id,r]));for(const row of next)if(row.kind==="Application")merged.set(row.id,row);
   bugRows=[...merged.values()];bugOffset=(reset?0:bugOffset)+next.length;bugMore=next.length===25;bugLoaded=true;bugStale=false;
   if(!preserveNotice)bugNotice(bugMore?"Showing loaded reports only. Load older reports to see more.":"");renderBugs();
  }catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}bugStale=bugLoaded;bugNotice((preserveNotice?"Report saved. ":"")+(bugLoaded?"Could not refresh. Showing previous reports.":"Could not load reports. Try Refresh."));bugLock(false);renderBugs()}
  finally{if(run===epoch)bugLock(false)}
 }
 q("#bug-filter").onchange=renderBugs;
 q("#more-bugs").onclick=()=>loadBugs(false);
 q("#bug-form").onsubmit=async e=>{
  e.preventDefault();if(!session||bugBusy)return;
  const run=epoch,token=session.access_token,uid=session.user.id;bugLock(true);bugNotice("Submitting bug report…");
  try{
   const r=await bugs.create(token,{category:q("#bug-category").value,impact:q("#bug-impact").value,title:q("#bug-title").value,description:q("#bug-description").value,steps:q("#bug-steps").value});
   if(run!==epoch)return;if(r.member_id!==uid)throw Error("Could not verify the report. Refresh before retrying.");
   q("#bug-form").reset();q("#bug-filter").value="All";bugLock(false);bugNotice("Bug report submitted. Reference: "+r.id);await loadBugs(true,true);
  }catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}bugNotice(e.message+" If submission was interrupted, refresh before retrying.")}
  finally{if(run===epoch)bugLock(false)}
 };
 async function loadApplications(reset){
  if(!session||appBusy)return;const run=epoch,uid=session.user.id,token=session.access_token;appBusy=true;render();
  try{const next=await A.list(token,{uid,offset:reset?0:appOffset});if(run!==epoch)return;if(!Array.isArray(next)||next.some(r=>r.member_id!==uid))throw Error("Unexpected application data");
   const merged=new Map((reset?[]:appRows).map(r=>[r.id,r]));next.forEach(r=>merged.set(r.id,r));appRows=[...merged.values()];appOffset=(reset?0:appOffset)+next.length;appMore=next.length===25;appLoaded=true;appStale=false;
  }catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}appStale=appLoaded;notice("Could not load new applications. Use Refresh to try again.")}
  finally{if(run===epoch){appBusy=false;render()}}
 }
 const appNotice=t=>q("#application-status").textContent=t;
 function drawForms(){
  const list=q("#application-forms");list.replaceChildren();for(const f of forms){
   const card=make("article","card mp-request"),head=make("div","item-head");head.append(make("h2","",f.title),make("span","mp-state",f.state));card.append(head,make("p","",f.description));const b=make("button","primary",f.state==="Open"?"Start application":"Applications closed");b.disabled=f.state!=="Open";b.onclick=()=>openForm(f);card.append(b);list.append(card)
  }if(!forms.length)list.append(make("p","hint","No application forms available."));q("#more-forms").hidden=!formsMore;
 }
 async function loadForms(reset){
  if(!session||formsBusy)return;const run=epoch,token=session.access_token;formsBusy=true;q("#more-forms").disabled=true;appNotice("Loading application forms…");
  try{const data=await A.listForms(token,{published:true,offset:reset?0:formsOffset});if(run!==epoch)return;if(!Array.isArray(data)||data.some(f=>!["Open","Closed"].includes(f.state)))throw Error("Unexpected forms");
   forms=reset?data:[...forms,...data];formsOffset=(reset?0:formsOffset)+data.length;formsMore=data.length===25;drawForms();appNotice("");
  }catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}appNotice("Could not load forms. Use Refresh to try again.")}
  finally{if(run===epoch){formsBusy=false;q("#more-forms").disabled=false}}
 }
 q("#more-forms").onclick=()=>loadForms(false);
 function openForm(f){
  if(!session||formSaving)return;
  const target=q("#application-form");if(target.children.length&&!confirm("Discard the current unsent form?"))return;
  target.replaceChildren();const form=make("form","card mp-panel mp-application-form"),fields=[];
  form.append(make("h2","",f.title),make("p","",f.description),make("p","hint","* Required. Do not include personal information. Maximum five submissions per 24 hours and one active application per form."));
  for(const question of f.questions){const field=A.field(question,"apply");fields.push([question.id,field]);form.append(field.wrap)}
  const submit=make("button","primary","Submit application"),cancel=make("button","","Cancel");submit.type="submit";cancel.type="button";cancel.onclick=()=>{if(!formSaving&&confirm("Discard this unsent form?"))target.replaceChildren()};form.append(submit,cancel);target.append(form);target.scrollIntoView({block:"start"});
  form.onsubmit=async e=>{e.preventDefault();if(!session||formSaving)return;const run=epoch,uid=session.user.id,token=session.access_token,answers=Object.fromEntries(fields.map(([id,field])=>[id,field.value()]));formSaving=true;submit.disabled=true;cancel.disabled=true;appNotice("Submitting application…");
   try{const r=await A.submit(token,f,answers);if(run!==epoch)return;if(r.member_id!==uid)throw Error("Submission could not be verified.");target.replaceChildren();appNotice("");appRows=[r,...appRows.filter(a=>a.id!==r.id)];await loadApplications(true);if(run!==epoch)return;go("applications");notice("Application submitted. Reference: "+r.id)}
   catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}appNotice(e.message+" Your unsent answers are still here. Check My applications before retrying.");target.scrollIntoView({block:"start"})}
   finally{if(run===epoch){formSaving=false;submit.disabled=false;cancel.disabled=false}}
  };
 }
 q("#discord-login").onclick=async()=>{q("#discord-login").disabled=true;q("#login-status").textContent="Opening Discord…";try{await tracking.login()}catch{q("#login-status").textContent="Unable to start Discord sign-in. Check the portal setup or try again.";q("#discord-login").disabled=false}};
 function createPresence(){
  if(!session||presence||paused("membersOnline"))return;
  try{presence=window.SilverPresence?.create(session.access_token,s=>q("#presence-sidebar-status").textContent="Visibility: "+s)||null}catch{presence=null}
 }
 function syncMaintenance(){
  for(const b of document.querySelectorAll(".mp-nav button,[data-go]")){
   const key=b.dataset.page||b.dataset.go;const blocked=paused(key);
   // These are navigation buttons; do not change submission form controls.
   b.disabled=blocked;if(blocked){b.dataset.maintPaused="true";b.title=maintenance?.messageForPage?.(key)||"Temporarily paused for maintenance"}else if(b.dataset.maintPaused){delete b.dataset.maintPaused;b.removeAttribute("title")}
  }
  if(session&&paused("membersOnline")&&presence){void presence.close();presence=null;q("#presence-panel").replaceChildren();q("#presence-sidebar-status").textContent="Visibility: Private";}
  if(session&&!paused("membersOnline")&&!presence)createPresence();
  if(session&&paused(page)){const detail=maintenance?.messageForPage?.(page);go("overview",false);notice(detail||"That service is temporarily paused for maintenance.");}
 }
 maintenance?.subscribe(syncMaintenance);
 q("#staff-hub-check").onclick=()=>staffHub?.verify();
 q("#member-reload").onclick=()=>page==="staffHub"?staffHub?.refresh():page==="membersOnline"?presence?.refresh():page==="suggestions"?refreshSuggestions?.():page==="ranks"?refreshRanks?.():Promise.all([...(page!=="bugs"?[load(true),loadApplications(true)]:[]),...(page==="apply"?[loadForms(true)]:[]),...(page==="bugs"||page==="overview"?[loadBugs(true)]:[])]);q("#more-requests").onclick=()=>Promise.all([...(hasMore?[load(false)]:[]),...(appMore?[loadApplications(false)]:[])]);
 document.querySelectorAll(".mp-nav button").forEach(b=>b.onclick=()=>go(b.dataset.page));
 document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
 document.querySelectorAll(".mp-filters button").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
 q("#copy-id").onclick=async()=>{if(!session)return;try{await navigator.clipboard.writeText(session.user.id);if(session)notice("Portal ID copied.")}catch{if(session)notice("Select and copy your portal ID manually.")}};
 q("#member-signout").onclick=async()=>{const token=session?.access_token;const closing=leave("Signed out.");if(closing)await Promise.race([closing,new Promise(resolve=>setTimeout(resolve,1500))]);if(token)try{await api.signOut(token,"local")}catch{}};
 window.addEventListener("pagehide",()=>{if(session)leave("Sign in again to view your requests.")});
 (async()=>{
  if(!tracking.configured){q("#login-status").textContent="Portal not configured. Contact the project owner.";q("#discord-login").disabled=true;return}
  const query=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1)),code=query.get("code");
  if(!code&&!query.has("error")&&!fragment.has("error")&&!fragment.has("access_token"))return;
  history.replaceState(null,"",location.pathname);q("#discord-login").disabled=true;
  if(!code){tracking.clearVerifier();leave("Sign-in was cancelled or failed. Please try again.");return}
  q("#login-status").textContent="Verifying sign-in…";
  try{
   const auth=await tracking.exchange(code);if(!auth?.access_token)throw Error("No session");const user=await api.user(auth.access_token);
   if(!tracking.uuid(user?.id)||!user.app_metadata?.providers?.includes("discord")&&user.app_metadata?.provider!=="discord")throw Error("Discord required");
   session={access_token:auth.access_token,user};window.SilverPersonalisation?.applyProfile(user);
   const hubEpoch=epoch;const hubToken=session.access_token;
   staffHub=window.SilverStaffHub?.connect(hubToken,()=>hubEpoch===epoch&&session?.access_token===hubToken,(ok,msg)=>{q("#staff-hub-nav").hidden=!ok;q("#staff-hub-check-status").textContent=msg;window.SilverPersonalisation?.setStaff(ok);});
   if(staffHub)void staffHub.verify();else q("#staff-hub-check-status").textContent="Staff Hub is unavailable.";
   if(!paused("membersOnline"))createPresence();
   q("#portal-id").textContent=user.id;q("#member-login").hidden=true;q("#member-dashboard").hidden=false;
   expiryTimer=setTimeout(()=>leave("Session expired. Sign in again."),Math.max(1000,(Number(auth.expires_in)||3600)*1000-10000));const landing=window.SilverPersonalisation?.portalPrefs().landing||"overview";go(paused(landing)?"overview":landing,false);await Promise.all([load(true),loadBugs(true),loadApplications(true)]);
  }catch{leave("Discord sign-in could not be verified. Try signing in again.")}
 })();
})();
