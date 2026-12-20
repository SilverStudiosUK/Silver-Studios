"use strict";
(()=>{
 const q=s=>document.querySelector(s),api=window.SilverAPI,tracking=window.SilverTracking;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 let session=null,rows=[],page="overview",filter="All",offset=0,busy=false,expiryTimer,epoch=0,hasMore=false,loaded=false,stale=false;
 const date=v=>{const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}):"Unknown date"};
 const notice=t=>q("#member-status").textContent=t;
 const pageInfo={
  overview:["Welcome to your dashboard","Keep track of your requests and the latest staff updates."],
  applications:["My applications","View progress and past application decisions."],
  appeals:["My appeals","View progress and past appeal decisions."],
  all:["My requests","View all your application and appeal tracking records."],
  completed:["Closed requests","View requests with a recorded final decision or closure."],
  updates:["Recent updates","The latest status recorded for each of your requests."],
  account:["My account","Manage your portal ID and sign-in information."]
 };
 const requestsPage=()=>["applications","appeals","all","completed"].includes(page);
 function lock(state){busy=state;for(const id of ["#member-reload","#more-requests"])q(id).disabled=state}
 function leave(text){
  clearTimeout(expiryTimer);epoch++;session=null;rows=[];offset=0;hasMore=false;loaded=false;stale=false;page="overview";filter="All";
  for(const id of ["#my-requests","#request-preview","#recent-preview","#recent-updates"])q(id).replaceChildren();
  for(const id of ["#count-applications","#count-appeals","#count-completed","#count-updates"])q(id).textContent="—";
  q("#portal-id").textContent="";q("#count-note").textContent="";q("#count-note").hidden=true;
  q("#member-dashboard").hidden=true;q("#member-login").hidden=false;q("#login-status").textContent=text;
  q("#discord-login").disabled=!tracking.configured;lock(false);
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
   card.append(make("p","mp-date","Received: "+date(r.created_at)+" · Updated: "+date(r.updated_at)),make("p","uid","Reference: "+r.id));
  }else{
   card.append(make("p","mp-date","Updated "+date(r.updated_at)));
   const open=make("button","mp-preview-button","View "+r.kind.toLowerCase());open.type="button";open.onclick=()=>go(r.kind==="Application"?"applications":"appeals");card.append(open);
  }
  return card;
 }
 function updateCard(r){
  const entry=make("article","mp-update"),top=make("div","item-head"),when=make("time","",date(r.updated_at));
  top.append(stateChip(r),when);entry.append(top,make("h3","",r.title),make("p","",r.message||"Current status: "+r.status));return entry;
 }
 function emptyText(){
  if(!loaded)return busy?"Loading your requests…":"Request data is unavailable. Use Refresh to try again.";
  if(hasMore)return "No matching requests in the loaded records. Load older requests to check the rest.";
  return "No matching requests recorded.";
 }
 function render(){
  const terminal=r=>tracking.terminal(r.status),recent=r=>{const d=Date.parse(r.updated_at),now=Date.now();return Number.isFinite(d)&&d>=now-7*86400000&&d<=now};
  const counts=[rows.filter(r=>r.kind==="Application"&&!terminal(r)).length,rows.filter(r=>r.kind==="Appeal"&&!terminal(r)).length,rows.filter(terminal).length,rows.filter(recent).length];
  ["#count-applications","#count-appeals","#count-completed","#count-updates"].forEach((id,i)=>q(id).textContent=loaded?String(counts[i]):"—");
  const countNote=q("#count-note");countNote.hidden=!loaded||(!hasMore&&!stale);countNote.textContent=stale?"Showing the last successfully loaded counts. Refresh to check for changes.":"Counts reflect "+rows.length+" loaded records. Load older requests for a fuller total.";
  const sorted=[...rows].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
  const preview=q("#request-preview"),updates=q("#recent-preview"),allUpdates=q("#recent-updates"),list=q("#my-requests");
  for(const el of [preview,updates,allUpdates,list])el.replaceChildren();
  for(const r of sorted.slice(0,3))preview.append(requestCard(r,true));
  for(const r of sorted.slice(0,3))updates.append(updateCard(r));
  for(const r of sorted)allUpdates.append(updateCard(r));
  if(!preview.children.length)preview.append(make("p","mp-empty card",loaded&&!hasMore?"No requests yet. Share your portal ID privately with authorised staff handling your request.":emptyText()));
  for(const el of [updates,allUpdates])if(!el.children.length)el.append(make("p","mp-empty",loaded&&!hasMore?"No request updates yet.":emptyText()));
  const matches=sorted.filter(r=>
   (page!=="applications"||r.kind==="Application")&&(page!=="appeals"||r.kind==="Appeal")&&(page!=="completed"||terminal(r))&&
   (page==="completed"||filter==="All"||filter==="Active"&&!terminal(r)||filter==="Closed"&&terminal(r)));
  for(const r of matches)list.append(requestCard(r));
  if(!list.children.length)list.append(make("p","mp-empty card",emptyText()));
  q("#more-requests").hidden=!hasMore||page==="account";
  for(const b of document.querySelectorAll(".mp-filters button")){b.hidden=page==="completed";b.setAttribute("aria-pressed",String(b.dataset.filter===filter))}
 }
 function go(next,focus=true){
  if(!Object.hasOwn(pageInfo,next)||!session)return;
  page=next;filter="All";q("#page-title").textContent=pageInfo[page][0];q("#page-subtitle").textContent=pageInfo[page][1];
  q("#overview-panel").hidden=page!=="overview";q("#requests-panel").hidden=!requestsPage();q("#updates-panel").hidden=page!=="updates";q("#account-panel").hidden=page!=="account";
  for(const b of document.querySelectorAll(".mp-nav button")){if(b.dataset.page===page)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
  render();if(focus)q("#page-title").focus();
 }
 async function load(reset){
  if(!session||busy)return;const token=session.access_token,uid=session.user.id,run=epoch;lock(true);notice("Loading requests…");if(!loaded)render();
  try{
   // Existing private data API and RLS remain unchanged. Never fetch another member's records.
   const next=await tracking.lookup(token,uid,reset?0:offset);
   if(run!==epoch)return;
   if(!Array.isArray(next)||next.some(r=>r.member_id!==uid))throw Error("Unexpected request data");
   const merged=new Map((reset?[]:rows).map(r=>[r.id,r]));for(const row of next)merged.set(row.id,row);
   rows=[...merged.values()];offset=(reset?0:offset)+next.length;hasMore=next.length===25;loaded=true;stale=false;render();
   notice("Last refreshed: "+date(new Date()));
  }catch(e){
   if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}
   stale=loaded;notice(loaded?"Could not refresh. Showing previously loaded records.":"Could not load requests. Try Refresh.");lock(false);render();
  }finally{if(run===epoch)lock(false)}
 }
 q("#discord-login").onclick=async()=>{q("#discord-login").disabled=true;q("#login-status").textContent="Opening Discord…";try{await tracking.login()}catch{q("#login-status").textContent="Unable to start Discord sign-in. Check the portal setup or try again.";q("#discord-login").disabled=false}};
 q("#member-reload").onclick=()=>load(true);q("#more-requests").onclick=()=>load(false);
 document.querySelectorAll(".mp-nav button").forEach(b=>b.onclick=()=>go(b.dataset.page));
 document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
 document.querySelectorAll(".mp-filters button").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
 q("#copy-id").onclick=async()=>{if(!session)return;try{await navigator.clipboard.writeText(session.user.id);if(session)notice("Portal ID copied.")}catch{if(session)notice("Select and copy your portal ID manually.")}};
 q("#member-signout").onclick=async()=>{const token=session?.access_token;leave("Signed out.");if(token)try{await api.signOut(token,"local")}catch{}};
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
   session={access_token:auth.access_token,user};q("#portal-id").textContent=user.id;q("#member-login").hidden=true;q("#member-dashboard").hidden=false;
   expiryTimer=setTimeout(()=>leave("Session expired. Sign in again."),Math.max(1000,(Number(auth.expires_in)||3600)*1000-10000));go("overview",false);await load(true);
  }catch{leave("Discord sign-in could not be verified. Try signing in again.")}
 })();
})();
