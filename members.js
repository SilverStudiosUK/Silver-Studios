"use strict";
(()=>{
 const q=s=>document.querySelector(s),api=window.SilverAPI,tracking=window.SilverTracking;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 let session=null,rows=[],filter="All",offset=0,busy=false,expiryTimer,epoch=0,hasMore=false;
 const date=v=>new Date(v).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
 const notice=(t)=>q("#member-status").textContent=t;
 function lock(state){busy=state;for(const id of ["#member-reload","#more-requests","#member-signout"])q(id).disabled=state}
 function leave(text){clearTimeout(expiryTimer);epoch++;session=null;rows=[];offset=0;hasMore=false;filter="All";q("#my-requests").replaceChildren();q("#portal-id").textContent="";q("#member-dashboard").hidden=true;q("#member-login").hidden=false;q("#login-status").textContent=text;q("#discord-login").disabled=!tracking.configured;lock(false)}
 function render(){
  const list=q("#my-requests");list.replaceChildren();
  for(const r of rows.filter(r=>filter==="All"||r.kind===filter)){
   const card=make("article","card mp-request"),top=make("div","item-head"),title=make("div"),state=make("span","mp-state",r.status);
   state.dataset.final=String(tracking.terminal(r.status));state.dataset.positive=String(["Accepted","Granted"].includes(r.status));title.append(make("div","mp-kicker",r.kind),make("h2","",r.title));top.append(title,state);card.append(top);
   const progress=make("div","mp-current");progress.append(make("strong","","Current stage: "+r.status));
   const flow=make("div","mp-flow");const stages=tracking.stages[r.kind]||[];
   for(const s of [...stages.filter(s=>!tracking.terminal(s)),"Decision / closure"]){
    const current=s===r.status||s==="Decision / closure"&&tracking.terminal(r.status);
    const chip=make("span","mp-step"+(current?" current":""),s);if(current)chip.setAttribute("aria-current","step");flow.append(chip);
   }progress.append(flow);card.append(progress);
   if(r.message){const note=make("div","mp-note");note.append(make("strong","","Staff update"),make("p","",r.message));card.append(note)}
   card.append(make("p","mp-date","Received: "+date(r.created_at)+" · Updated: "+date(r.updated_at)),make("p","uid","Reference: "+r.id));list.append(card);
  }
  if(!list.children.length)list.append(make("p","card",hasMore?"No matching requests in the loaded records. Load more to check older records.":"No "+(filter==="All"?"requests":filter.toLowerCase()+"s")+" recorded. If you submitted one, share your portal ID privately with the staff handling it."));
  q("#more-requests").hidden=!hasMore;
  for(const b of document.querySelectorAll(".mp-tabs button"))b.setAttribute("aria-pressed",String(b.dataset.kind===filter));
 }
 async function load(reset){
  if(!session||busy)return;const token=session.access_token,run=epoch;lock(true);notice("Loading requests…");
  try{const next=await tracking.lookup(token,session.user.id,reset?0:offset);if(run!==epoch)return;rows=reset?next:[...rows,...next.filter(r=>!rows.some(x=>x.id===r.id))];offset=(reset?0:offset)+next.length;hasMore=next.length===25;render();notice("")}
  catch(e){if(run!==epoch)return;if(e.status===401){leave("Session expired. Sign in again.");return}notice("Could not load requests. Try Refresh. No records are changed.")}
  finally{if(run===epoch)lock(false)}
 }
 q("#discord-login").onclick=async()=>{q("#discord-login").disabled=true;q("#login-status").textContent="Opening Discord…";try{await tracking.login()}catch{q("#login-status").textContent="Unable to start Discord sign-in. Check the portal setup or try again.";q("#discord-login").disabled=false}};
 q("#member-reload").onclick=()=>load(true);q("#more-requests").onclick=()=>load(false);
 document.querySelectorAll(".mp-tabs button").forEach(b=>b.onclick=()=>{filter=b.dataset.kind;render()});
 q("#copy-id").onclick=async()=>{try{await navigator.clipboard.writeText(session.user.id);notice("Portal ID copied.")}catch{notice("Select and copy your portal ID manually.")}};
 q("#member-signout").onclick=async()=>{const token=session?.access_token;leave("Signed out.");if(token)try{await api.signOut(token,"local")}catch{}};
 window.addEventListener("pagehide",()=>{if(session)leave("Sign in again to view your requests.")});
 (async()=>{
  if(!tracking.configured){q("#login-status").textContent="Portal not configured. Contact the project owner.";q("#discord-login").disabled=true;return}
  const query=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1)),code=query.get("code");
  if(!code&&!query.has("error")&&!fragment.has("error")&&!fragment.has("access_token"))return;
  history.replaceState(null,"",location.pathname);q("#discord-login").disabled=true;
  if(!code){tracking.clearVerifier();leave("Sign-in was cancelled or failed. Please try again.");return}
  q("#login-status").textContent="Verifying sign-in…";
  try{const auth=await tracking.exchange(code);if(!auth?.access_token)throw Error("No session");const user=await api.user(auth.access_token);
   if(!tracking.uuid(user?.id)||!user.app_metadata?.providers?.includes("discord")&&user.app_metadata?.provider!=="discord")throw Error("Discord required");
   session={access_token:auth.access_token,user};q("#portal-id").textContent=user.id;q("#member-login").hidden=true;q("#member-dashboard").hidden=false;
   expiryTimer=setTimeout(()=>leave("Session expired. Sign in again."),Math.max(1000,(Number(auth.expires_in)||3600)*1000-10000));await load(true);
  }catch{leave("Discord sign-in could not be verified. Try signing in again.")}
 })();
})();
