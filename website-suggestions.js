"use strict";
(()=>{
 const config=window.SILVER_BACKEND||{},base=String(config.url||"").replace(/\/$/,""),key=String(config.publishableKey||"");
 const categories=["Website design","Members Portal","Staff Portal","Accessibility","New feature","Other"];
 const states=["Pending","Under review","Accepted","In development","Implemented","Declined"];
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const button=(text,cls="")=>{const e=make("button",cls,text);e.type="button";return e};
 const status=()=>{const e=make("p","ws-notice");e.setAttribute("role","status");return e};
 const select=values=>{const e=make("select");values.forEach(v=>{const o=make("option","",v);o.value=v;e.append(o)});return e};
 const field=(label,input)=>{const e=make("label","ws-field");e.append(make("span","",label),input);return e};
 const check=(label,checked)=>{const i=make("input");i.type="checkbox";i.checked=checked;const l=make("label","ws-check");l.append(i,make("span","",label));return [l,i]};
 const date=v=>new Date(v).toLocaleDateString("en-GB",{dateStyle:"medium"});
 const message=e=>e?.message||"Request failed. Try again.";
 async function rpc(name,token,body={}){
  let u;try{u=new URL(base)}catch{throw Error("Suggestions service is not configured.")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_")||!token)throw Error("Suggestions service is not configured or you are signed out.");
  const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),cache:"no-store"});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(data?.message||"Suggestions service unavailable. Try again.");
  return data;
 }
 function cardFor(r){
  const card=make("article","card ws-card"),head=make("div","ws-head"),title=make("div");
  title.append(make("p","ws-category",r.category),make("h3","",r.title));
  const badge=make("span","ws-badge",r.removed?"Removed":r.status);badge.dataset.state=r.status;
  head.append(title,badge);card.append(head,make("p","ws-description",r.description),make("p","hint","Submitted "+date(r.created_at)));
  return card;
 }
 function listUI(root,token,active,initial,draw){
  const notice=status(),list=make("div","ws-list"),more=button("Load more suggestions");
  root.append(notice,list,more);more.hidden=true;
  let view=initial,offset=0,busy=false,serial=0;
  async function load(reset=true,next=view){
   if(!active()||(!reset&&busy))return;
   if(reset){view=next;offset=0;list.replaceChildren();more.hidden=true}
   const run=++serial,current=view;busy=true;more.disabled=true;notice.textContent="Loading suggestions…";
   try{
    const rows=await rpc("ss_website_suggestions_list",token,{p_view:current,p_offset:offset});
    if(!active()||run!==serial)return;
    if(!Array.isArray(rows))throw Error("Unexpected suggestion response.");
    if(!rows.length&&offset===0)list.append(make("p","hint",current==="mine"?"You have not submitted any suggestions yet.":["staff","pending"].includes(current)?"No suggestions to review.":current==="implemented"?"No implemented suggestions yet.":"No approved suggestions yet."));
    for(const r of rows)list.append(draw(r,current,()=>load(true)));
    offset+=rows.length;more.hidden=rows.length!==25;notice.textContent="";
   }catch(e){if(active()&&run===serial)notice.textContent=message(e)}
   finally{if(active()&&run===serial){busy=false;more.disabled=false}}
  }
  more.onclick=()=>load(false);
  return load;
 }
 function memberView(root,token,active){
  const formCard=make("section","card ws-card"),form=make("form"),cat=select(categories),title=make("input"),desc=make("textarea"),submit=button("Submit suggestion","primary"),formStatus=status();
  title.required=true;title.minLength=3;title.maxLength=100;title.placeholder="e.g. Improve mobile navigation";
  desc.required=true;desc.minLength=10;desc.maxLength=1500;desc.rows=5;desc.placeholder="What should change on the website, and why?";
  submit.type="submit";submit.disabled=true;
  form.append(field("Category",cat),field("Suggestion title",title),field("Your suggestion",desc),submit);
  formCard.append(make("h2","","Suggest a website improvement"),make("p","hint","Website suggestions only. Staff review ideas before they appear on the board. Approved titles and descriptions are visible to signed-in members, without your account ID. Do not include personal details, private messages, passwords or links."),form,formStatus,make("p","hint","Maximum 3 suggestions per 24 hours and 10 awaiting review."));
  const nav=make("div","ws-actions"),board=button("Community suggestions"),mine=button("My suggestions"),implemented=button("Implemented"),area=make("section","ws-board");
  nav.append(board,mine,implemented);root.replaceChildren(formCard,nav,area);
  let selected="approved",open=false,submitting=false,settingSerial=0;
  function draw(r,view){
   const card=cardFor(r),details=make("div","ws-actions"),votes=make("span","hint",r.votes+" vote"+(r.votes===1?"":"s"));
   details.append(votes);
   if(["approved","implemented"].includes(view)){
    const vote=button(r.voted?"Remove vote":"▲ Upvote",r.voted?"primary":"");vote.setAttribute("aria-pressed",String(r.voted));const note=status();
    vote.onclick=async()=>{if(!active()||vote.disabled)return;vote.disabled=true;note.textContent="";
     try{const v=await rpc("ss_website_suggestion_vote",token,{p_id:r.id,p_vote:!r.voted});if(!active()||!card.isConnected)return;r.voted=v.voted;r.votes=v.votes;votes.textContent=r.votes+" vote"+(r.votes===1?"":"s");vote.textContent=r.voted?"Remove vote":"▲ Upvote";vote.className=r.voted?"primary":"";vote.setAttribute("aria-pressed",String(r.voted))}
     catch(e){if(active()&&card.isConnected)note.textContent=message(e)}
     finally{if(active()&&card.isConnected)vote.disabled=false}
    };details.append(vote);card.append(details,note);
   }else{
    details.append(make("span","hint",r.removed?"Removed from board":r.approved?"Visible on community board":"Not published"));
    card.append(details);
    if(r.feedback)card.append(make("h4","","Staff response (private)"),make("p","ws-description",r.feedback));
   }
   return card;
  }
  const load=listUI(area,token,active,"approved",draw);
  function change(view){selected=view;board.setAttribute("aria-pressed",String(view==="approved"));mine.setAttribute("aria-pressed",String(view==="mine"));implemented.setAttribute("aria-pressed",String(view==="implemented"));return load(true,view)}
  board.onclick=()=>change("approved");mine.onclick=()=>change("mine");implemented.onclick=()=>change("implemented");
  function controls(){submit.disabled=!open||submitting;cat.disabled=title.disabled=desc.disabled=!open||submitting}
  async function settings(){const run=++settingSerial;try{const s=await rpc("ss_website_suggestion_settings",token);if(!active()||run!==settingSerial)return;open=s?.open===true;formStatus.textContent=open?"Suggestions are open.":"Suggestions are currently closed.";controls()}catch(e){if(active()&&run===settingSerial){open=false;controls();formStatus.textContent=message(e)}}}
  form.onsubmit=async e=>{e.preventDefault();if(!active()||!open||submitting)return;
   if(title.value.trim().length<3||desc.value.trim().length<10){formStatus.textContent="Enter a title and at least 10 characters of description.";return}
   submitting=true;controls();formStatus.textContent="Submitting…";
   try{await rpc("ss_website_suggestion_submit",token,{p_category:cat.value,p_title:title.value.trim(),p_description:desc.value.trim()});if(!active())return;form.reset();formStatus.textContent="Suggestion submitted! It is private until reviewed by staff.";await change("mine")}
   catch(e){if(active())formStatus.textContent=message(e)}
   finally{if(active()){submitting=false;controls()}}
  };
  controls();settings();change("approved");
  return ()=>Promise.all([settings(),load(true,selected)]);
 }
 function staffView(root,token,rank,active){
  const section=make("section","card ws-card"),settingsStatus=status(),toggle=button("Loading…","primary"),area=make("section","ws-board"),refresh=button("Reload suggestions"),filters=make("div","ws-actions"),pending=button("Pending review"),all=button("All suggestions");
  section.append(make("h2","","Website suggestion settings"),make("p","hint","Review before publishing. Remove personal information and inappropriate content by leaving the suggestion unpublished or removing it. Feedback is only visible to the submitter and authorised staff."),settingsStatus);
  if(rank==="Foundership"){toggle.disabled=true;section.append(toggle)}
  filters.append(pending,all,refresh);root.replaceChildren(section,filters,area);
  let isOpen=null;
  async function readSettings(){try{const s=await rpc("ss_website_suggestion_settings",token);if(!active())return;isOpen=s?.open===true;settingsStatus.textContent=isOpen?"Submissions are open.":"Submissions are closed.";toggle.textContent=isOpen?"Close submissions":"Open submissions";toggle.disabled=false}catch(e){if(active())settingsStatus.textContent=message(e)}}
  toggle.onclick=async()=>{if(!active()||toggle.disabled||isOpen===null)return;toggle.disabled=true;
   try{const s=await rpc("ss_website_suggestion_set_open",token,{p_open:!isOpen});if(!active())return;isOpen=s.open;settingsStatus.textContent=isOpen?"Submissions are open.":"Submissions are closed.";toggle.textContent=isOpen?"Close submissions":"Open submissions"}
   catch(e){if(active())settingsStatus.textContent=message(e)}
   finally{if(active())toggle.disabled=false}
  };
  function draw(r,view,reload){
   const card=cardFor(r),form=make("form"),stage=select(states),[approval,approved]=check("Publish on community suggestions board",r.approved),feedback=make("textarea"),save=button("Save review","primary"),remove=button("Remove suggestion","remove"),note=status(),actions=make("div","ws-actions");
   stage.value=r.status;feedback.value=r.feedback||"";feedback.maxLength=1000;feedback.rows=3;feedback.placeholder="Private response to the submitter";save.type="submit";
   const pub=make("p","hint",r.votes+" votes · "+(r.approved?"Published":"Not published"));card.append(pub);
   form.append(field("Review status",stage),approval,field("Private staff response",feedback));actions.append(save);
   if(["Ownership","Foundership"].includes(rank))actions.append(remove);
   form.append(actions,note);card.append(form);
   async function saveReview(removing){
    if(!active()||save.disabled)return;
    if(!removing&&approved.checked&&stage.value==="Pending"){note.textContent="Select a reviewed status before publishing.";return}
    if(removing&&!confirm("Remove this suggestion from the community board and staff review list? The submitter can still see their own removed record."))return;
    save.disabled=remove.disabled=stage.disabled=approved.disabled=feedback.disabled=true;note.textContent="Saving…";
    try{const reply=await rpc("ss_website_suggestion_review",token,{p_id:r.id,p_revision:r.revision,p_status:stage.value,p_approved:approved.checked,p_feedback:feedback.value,p_remove:removing});if(!active()||!card.isConnected)return;
     if(removing){card.replaceChildren(make("p","hint","Suggestion removed."));return}
     r.revision=reply.revision;r.status=stage.value;r.approved=approved.checked;r.feedback=feedback.value;
     const badge=card.querySelector(".ws-badge");badge.textContent=r.status;badge.dataset.state=r.status;pub.textContent=r.votes+" votes · "+(r.approved?"Published":"Not published");
     note.textContent="Review saved. "+(r.approved?"Visible to signed-in members.":"Not published.");
    }catch(e){if(active()&&card.isConnected)note.textContent=message(e)}
    finally{if(active()&&card.isConnected)save.disabled=remove.disabled=stage.disabled=approved.disabled=feedback.disabled=false}
   }
   form.onsubmit=e=>{e.preventDefault();saveReview(false)};remove.onclick=()=>saveReview(true);
   return card;
  }
  const load=listUI(area,token,active,"pending",draw);
  let selected="pending";function filter(view){selected=view;pending.setAttribute("aria-pressed",String(view==="pending"));all.setAttribute("aria-pressed",String(view==="staff"));return load(true,view)}
  pending.onclick=()=>{if(selected!=="pending"&&confirm("Switch view? Unsaved reviews will be lost."))filter("pending")};all.onclick=()=>{if(selected!=="staff"&&confirm("Switch view? Unsaved reviews will be lost."))filter("staff")};
  refresh.onclick=()=>{if(confirm("Reload the suggestion list? Unsaved reviews will be lost."))Promise.all([readSettings(),load(true,selected)])};
  readSettings();filter("pending");
 }
 window.SilverSuggestions={memberView,staffView};
})();
