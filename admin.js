"use strict";
const q=s=>document.querySelector(s),copy=o=>JSON.parse(JSON.stringify(o)),api=window.SilverAPI;
const STATUS=["Open","Closed","Closing soon","Opening soon","To be confirmed"];
const SERVER_STATES=["Not announced","Open","Closed","Maintenance","In development","Opening soon"];
const ROADMAP_STATES=["Planned","In development","Testing","Coming soon","Completed","On hold"];
const ISSUE_STATES=["Investigating","Confirmed","Fix in progress","Monitoring","Resolved"];
const ISSUE_IMPACTS=["Low","Medium","High","Critical"];
const sections={
 serverStatus:{label:"Server status"},
 links:{label:"Website links",fields:[["roblox","Roblox game"],["discord","Discord invite"],["appeals","Appeals Discord invite"]]},
 careers:{label:"Public careers links",fields:[["name","Team"],["symbol","Icon / short label"],["description","Description","textarea"],["status","Status","select"],["url","Application link"]],defaults:{name:"New team",symbol:"S",description:"",status:"Closed",url:""}},
 leadership:{label:"Leadership",fields:[["role","Rank"],["name","Public username"],["description","Responsibilities","textarea"]],defaults:{role:"New role",name:"To be announced",description:""}},
 rules:{label:"Community rules",fields:[["title","Rule title"],["detail","Rule details","textarea"]],defaults:{title:"New rule",detail:""}},
 updates:{label:"Announcements & updates",fields:[["tag","Category"],["title","Title"],["description","Message","textarea"],["date","Publication date"],["url","Optional link"]],defaults:{tag:"Announcements",title:"New update",description:"",date:"",url:""}},
 roadmap:{label:"Development roadmap",fields:[["title","Feature name"],["description","Public description","textarea"],["status","Development status","roadmap-select"],["progress","Progress (0–100%)","number"],["date","Estimated release date (optional)","date"]],defaults:{title:"New feature",description:"",status:"Planned",progress:0,date:""}},
 knownIssues:{label:"Published issue notices",fields:[["title","Issue title"],["description","Public issue description","textarea"],["status","Status","issue-select"],["severity","Impact","impact-select"],["workaround","Safe temporary workaround (optional)","textarea"],["date","Last updated (optional)","date"]],defaults:{title:"New issue",description:"",status:"Investigating",severity:"Medium",workaround:"",date:""}}
};
const STAFF_SESSION_KEY="ss-v2-staff-tab";
let session=null,revision=0,draft=null,current="overview",dirty=false,busy=false,rank=null;
const roleSections={Management:["serverStatus","careers","updates","roadmap","knownIssues"],Ownership:Object.keys(sections),Foundership:Object.keys(sections)};
const specialTabs={overview:"Dashboard",fleetShowcase:"Fleets & uniforms",staffHubManage:"Staff Hub management",staffHubSettings:"Staff Hub role settings",homepageBuilder:"Homepage builder",seasonal:"Seasonal themes",maintenance:"Maintenance mode",suggestions:"Website suggestions",robloxGroups:"Roblox groups",applicationForms:"Application builder",applicationReview:"Application reviews",tracking:"Legacy application records",bugs:"Bug reports",activity:"Activity log",staff:"Staff permissions"};
const editable=()=>roleSections[rank]||[];
const visibleTabs=()=>[...(editable().length?["overview"]:[]),...editable(),...(editable().length?["tracking","bugs","applicationReview","suggestions","staffHubManage"]:[]),...(["Ownership","Foundership"].includes(rank)?["activity","seasonal"]:[]),...(rank==="Foundership"?["staff","applicationForms","robloxGroups","maintenance","homepageBuilder","staffHubSettings","fleetShowcase"]:[])];
const canPublish=()=>editable().includes(current);

const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function message(text,good=false){const e=q("#message");e.textContent=text;e.classList.toggle("success",good)}
function setBusy(value){busy=value;q("#publish").disabled=value||!canPublish();q("#reload").disabled=value;q("#signout").disabled=value;q("#change-password").disabled=value;q("#editor").inert=value;q("#tabs").inert=value;q("#admin-search").disabled=value}
function change(){dirty=true;q("#revision").textContent="Unpublished changes • current revision "+revision}
function field(item,[key,label,type],id){const wrap=make("div",type==="textarea"?"wide":""),lab=make("label","",label),inp=make(type==="textarea"?"textarea":(["select","roadmap-select","issue-select","impact-select"].includes(type))?"select":"input");lab.htmlFor=id;inp.id=id;
 if(["select","roadmap-select","issue-select","impact-select"].includes(type))({select:STATUS,"roadmap-select":ROADMAP_STATES,"issue-select":ISSUE_STATES,"impact-select":ISSUE_IMPACTS}[type]).forEach(s=>{const option=make("option","",s);option.value=s;inp.append(option)});
 if(!type&&(key==="url"||current==="links")){inp.type="url";inp.placeholder="https://..."}
 if(type==="number"){inp.type="number";inp.min="0";inp.max="100";inp.step="1";inp.required=true}
 if(type==="date"){inp.type="date";inp.min="0001-01-01";inp.max="9999-12-31"}
 if(["roadmap","knownIssues"].includes(current)){if(key==="title")inp.maxLength=120;if(key==="description"||key==="workaround")inp.maxLength=800}
 inp.value=item[key]??"";inp.addEventListener("input",()=>{item[key]=type==="number"?(inp.value===""?null:Number(inp.value)):inp.value;change()});wrap.append(lab,inp);return wrap}
function render(){
 const nav=q("#tabs");nav.replaceChildren();
 const tabs=visibleTabs();if(!tabs.includes(current))current=tabs[0]||"careers";
 const groups=[
  ["Overview",["overview"]],
  ["Website",["serverStatus","links","homepageBuilder","seasonal","maintenance"]],
  ["Community",["careers","leadership","rules","updates","tracking","suggestions"]],
  ["Development",["roadmap","knownIssues","bugs","fleetShowcase","robloxGroups"]],
  ["Staff & applications",["applicationForms","applicationReview","staffHubManage","staffHubSettings","staff","activity"]]
 ];
 const search=q("#admin-search");
 const buildNav=()=>{
  nav.replaceChildren();const query=search.value.trim().toLowerCase();
  for(const [name,keys] of groups){
   const matches=keys.filter(key=>tabs.includes(key)&&(!query||(sections[key]?.label||specialTabs[key]).toLowerCase().includes(query)||name.toLowerCase().includes(query)));
   if(!matches.length)continue;
   const group=make("details","work-nav-group");group.open=!!query||matches.includes(current)||!nav.querySelector("details");
   group.append(make("summary","",name));const links=make("div","work-nav-items");
   for(const key of matches){const b=make("button","",sections[key]?.label||specialTabs[key]);b.type="button";b.setAttribute("aria-current",String(current===key));b.onclick=()=>{if(busy)return;current=key;render()};links.append(b);}
   group.append(links);nav.append(group);
  }
  if(!nav.children.length)nav.append(make("p","hint","No matching settings."));
 };
 search.oninput=buildNav;buildNav();
 const heading=q("#work-editor-heading");heading.replaceChildren(make("div","work-breadcrumb","Workspace / "+(groups.find(g=>g[1].includes(current))?.[0]||"Settings")),make("h2","",sections[current]?.label||specialTabs[current]));
 heading.append(make("p","work-editor-note",canPublish()?"Edit your draft; changes go live only after Save & publish.":"Changes in this section use its own controls."));
 q("#publish").hidden=!canPublish();q("#publish").disabled=busy||!canPublish();
 const view=q("#editor");view.replaceChildren();view.dataset.section=current;
 if(current==="overview"){
  const summary=make("div","work-admin-overview");const counts=[
   ["Published revision",String(revision),null],["Your access",rank,null],
   ["Leadership entries",String(draft.leadership.length),"leadership"],["Roadmap features",String(draft.roadmap.length),"roadmap"]
  ];
  for(const [label,value,key] of counts){const box=make(key&&tabs.includes(key)?"button":"div","work-admin-stat");if(box.tagName==="BUTTON"){box.type="button";box.onclick=()=>{current=key;render()}}box.append(make("span","",label),make("strong","",value));summary.append(box)}
  view.append(summary,make("h2","work-dashboard-title","Manage your website"));
  const quick=make("div","work-admin-links");
  for(const [name,keys] of groups.slice(1)){
   const allowed=keys.filter(k=>tabs.includes(k));if(!allowed.length)continue;
   const card=make("section","card work-admin-group");card.append(make("h3","",name));
   for(const k of allowed){const b=make("button","",sections[k]?.label||specialTabs[k]);b.type="button";b.onclick=()=>{if(!busy){current=k;render()}};card.append(b);}
   quick.append(card);
  }view.append(quick);return;
 }

 if(["staffHubManage","staffHubSettings"].includes(current)){const tab=current,token=session?.access_token;const marker=make("div");view.append(marker);if(window.SilverStaffHub)window.SilverStaffHub.adminView(marker,token,tab==="staffHubSettings"?"settings":"manage",()=>marker.isConnected&&session?.access_token===token&&current===tab&& (tab==="staffHubSettings"?rank==="Foundership":["Management","Ownership","Foundership"].includes(rank)),setBusy);else marker.textContent="Staff Hub could not load. Refresh the page.";return}
 if(current==="fleetShowcase"){const token=session?.access_token,marker=make("div");view.append(marker);if(window.SilverFleetShowcase)window.SilverFleetShowcase.staffView(marker,token,()=>marker.isConnected&&session?.access_token===token&&rank==="Foundership"&&current==="fleetShowcase",setBusy);else marker.textContent="Fleet showcase could not load. Refresh the page.";return}
 if(current==="homepageBuilder"){const token=session?.access_token;const marker=make("div");view.append(marker);if(window.SilverHomepageBuilder)window.SilverHomepageBuilder.staffView(marker,token,()=>marker.isConnected&&session?.access_token===token&&rank==="Foundership"&&current==="homepageBuilder",setBusy);else marker.textContent="Homepage builder could not load. Refresh the page.";return}
 if(current==="seasonal"){const token=session?.access_token;const marker=make("div");view.append(marker);if(window.SilverSeasonal)window.SilverSeasonal.staffView(marker,token,()=>marker.isConnected&&session?.access_token===token&&["Ownership","Foundership"].includes(rank)&&current==="seasonal",setBusy);else marker.textContent="Seasonal theme manager could not load. Refresh the page.";return}
 if(current==="maintenance"){const token=session?.access_token;const marker=make("div");view.append(marker);if(window.SilverMaintenance)window.SilverMaintenance.founderView(marker,token,()=>marker.isConnected&&session?.access_token===token&&rank==="Foundership"&&current==="maintenance",setBusy);else marker.textContent="Maintenance controls could not load. Refresh the page.";return}
 if(current==="suggestions"){const token=session?.access_token;const marker=make("div");view.append(marker);window.SilverSuggestions.staffView(marker,token,rank,()=>marker.isConnected&&session?.access_token===token&&current==="suggestions"&&!!rank);return}
 if(current==="robloxGroups"){const token=session?.access_token;const marker=make("div");view.append(marker);window.SilverGroupRanks.founderView(marker,token,()=>marker.isConnected&&session?.access_token===token&&rank==="Foundership"&&current==="robloxGroups");return}
 if(current==="applicationForms"){renderApplicationForms(view);return}
 if(current==="applicationReview"){renderApplicationReview(view);return}
 if(current==="bugs"){renderBugReports(view);return}
 if(current==="tracking"){renderTracking(view);return}
 if(current==="staff"){renderStaff(view);return}
 if(current==="activity"){renderActivity(view);return}
 const sec=sections[current];view.append(make("h2","",sec.label));
 if(current==="serverStatus"){
  const card=make("div","card fields"), statusWrap=make("div","wide"), lab=make("label","","Project London status"), select=make("select");
  lab.htmlFor="server-state";select.id="server-state";
  SERVER_STATES.forEach(state=>{const opt=make("option","",state);opt.value=state;select.append(opt)});
  select.value=draft.serverStatus.state;
  select.onchange=()=>{draft.serverStatus.state=select.value;change()};
  statusWrap.append(lab,select);card.append(statusWrap);
  const noteWrap=field(draft.serverStatus,["message","Public status message (optional)","textarea"],"server-status-note");
  noteWrap.querySelector("textarea").maxLength=300;card.append(noteWrap);
  card.append(make("p","hint wide","Choose an availability status and optionally explain it. Save & publish to show it on the public homepage. This is a manually managed status, not an automatic Roblox uptime check."));
  view.append(card);return
 }
 if(current==="links"){const card=make("div","card fields");sec.fields.forEach(f=>card.append(field(draft.links,f,"link-"+f[0])));view.append(card);return}
 const list=draft[current];
 if(current==="roadmap")view.append(make("p","hint","Publish public development milestones only. Add up to 60 features; estimated dates are not guarantees. Progress is managed manually."));
 if(current==="knownIssues")view.append(make("p","hint","Publish confirmed or suspected issues and safe workarounds for players. Do not include private reports, player details, credentials or instructions for exploiting bugs. Up to 60 entries."));
 list.forEach((item,i)=>{
  const card=make("details","card entry v2-edit-entry"),head=make("summary","v2-entry-summary"),title=make("span","v2-entry-title",item.name||item.title||item.role||"Item "+(i+1));
  head.append(title);if(current==="leadership")head.append(make("span","work-entry-meta",item.role));if(item.status)head.append(make("span","rank-pill",item.status));card.append(head);card.open=list.length===1||i===0;
  const fields=make("div","fields");sec.fields.forEach(f=>fields.append(field(item,f,current+"-"+i+"-"+f[0])));card.append(fields);
  const remove=make("button","remove","Remove entry");remove.type="button";remove.onclick=()=>{if(!confirm("Remove this entry from the draft? It will remain on the public website until you publish."))return;list.splice(i,1);change();render()};
  const actions=make("div","v2-entry-actions");actions.append(remove);card.append(actions);
  fields.addEventListener("input",()=>{title.textContent=item.name||item.title||item.role||"Item "+(i+1);const pill=head.querySelector(".rank-pill");if(pill)pill.textContent=item.status||"";const meta=head.querySelector(".work-entry-meta");if(meta)meta.textContent=item.role;});view.append(card);
 });
 const add=make("button","add","Add another entry");add.type="button";add.disabled=["roadmap","knownIssues"].includes(current)&&list.length>=60;add.onclick=()=>{if(["roadmap","knownIssues"].includes(current)&&list.length>=60)return;list.push(copy(sec.defaults));change();render()};view.append(add)}
// Private staff administration. Permissions are checked again by Supabase for every request.
function formatDate(value){const d=new Date(value);return Number.isNaN(d.valueOf())?"Unknown time":d.toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})}
function renderActivity(view){
 view.append(make("h2","","Activity log"),make("p","hint","Private to Foundership and Ownership. Latest 100 successful website and access changes; timestamps use your device’s time zone."));
 const list=make("div","activity-list"), token=session.access_token;
 list.append(make("p","","Loading activity…"));view.append(list);
 api.activity(token).then(rows=>{
  if(!list.isConnected||session?.access_token!==token)return;
  list.replaceChildren();
  if(!rows.length)list.append(make("p","","No activity recorded."));
  for(const row of rows){
   const card=make("article","card activity-item");
   card.append(make("h2","",row.action),make("p","activity-time",formatDate(row.created_at)),
    make("p","hint",row.actor_id?(row.actor_rank||"Administrator")+" · "+row.actor_id:"Database setup / owner"));
   if(row.sections?.length)card.append(make("p","","Sections: "+row.sections.map(k=>sections[k]?.label||specialTabs[k]||k).join(", ")));
   if(row.target_id)card.append(make("p","uid","Account: "+row.target_id),
    make("p","", (row.old_rank||"No access")+" → "+(row.new_rank||"No access")));
   if(row.revision!=null)card.append(make("p","hint","Revision "+row.revision));
   list.append(card);
  }
 }).catch(e=>{if(list.isConnected)list.replaceChildren(make("p","notice",e.message))});
}
function renderStaff(view){
 view.append(make("h2","","Staff permissions"),make("p","hint","Foundership only. Create accounts in Supabase Authentication first, then assign access here using their User UID. You cannot change your own or another Foundership account here."));
 const token=session.access_token,form=make("form","card fields"), wrap=make("div","wide"), lab=make("label","","User UID"), uid=make("input"), roleWrap=make("div","wide"),roleLab=make("label","","Website access"),select=make("select"),submit=make("button","primary","Save access");
 lab.htmlFor="staff-uid";uid.id="staff-uid";uid.required=true;uid.placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx";uid.autocomplete="off";wrap.append(lab,uid);
 roleLab.htmlFor="staff-role";select.id="staff-role";for(const val of ["Management","Ownership","Revoke"]){const opt=make("option","",val==="Revoke"?"Revoke access":val);opt.value=val;select.append(opt)}
 roleWrap.append(roleLab,select);submit.type="submit";form.append(wrap,roleWrap,submit);view.append(form);
 const list=make("div","staff-list");list.append(make("p","","Loading accounts…"));view.append(list);
 function showRows(){
  api.staffList(token).then(rows=>{
   if(!list.isConnected||session?.access_token!==token)return;
   list.replaceChildren(make("h2","","Authorised accounts"));
   for(const row of rows){
    const card=make("article","card staff-item"),box=make("div"),pill=make("span","rank-pill",row.rank);
    box.append(pill,make("p","uid",row.user_id+(row.user_id===session.user.id?" (you)":"")));
    card.append(box);
    if(row.rank!=="Foundership"){
     const b=make("button","","Edit access");b.type="button";b.onclick=()=>{uid.value=row.user_id;select.value=row.rank;uid.focus()};card.append(b);
    }else card.append(make("span","hint","Protected account"));
    list.append(card);
   }
  }).catch(e=>{if(list.isConnected)list.replaceChildren(make("p","notice",e.message))});
 }
 showRows();
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||session?.access_token!==token)return;
  const id=uid.value.trim().toLowerCase(),next=select.value;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)){message("Enter a valid Supabase User UID.");return}
  if(id===session.user.id){message("You cannot change your own access.");return}
  if(!confirm(next==="Revoke"?"Revoke website editing access for this account?":"Set this account’s website access to "+next+"?"))return;
  setBusy(true);
  try{await api.staffSet(token,id,next);form.reset();message("Administrator access updated.",true);showRows()}
  catch(e){message(e.message)}
  finally{setBusy(false)}
 };
}
function safeLink(s){if(!s)return true;try{return new URL(s).protocol==="https:"}catch{return false}}
function validRoadmapDate(date){if(typeof date!=="string")return false;if(!date)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith("0000"))return false;const d=new Date(date+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date}
function validateRoadmap(){if(!Array.isArray(draft.roadmap)||draft.roadmap.length>60||draft.roadmap.some(item=>!item||typeof item.title!=="string"||!item.title.trim()||item.title.length>120||typeof item.description!=="string"||!item.description.trim()||item.description.length>800||!ROADMAP_STATES.includes(item.status)||!Number.isInteger(item.progress)||item.progress<0||item.progress>100||!validRoadmapDate(item.date)))throw Error("Each roadmap feature needs a title, description, valid status, whole-number progress from 0 to 100, and a valid date or blank date. Maximum 60 features.")}
function validateIssues(){
 if(!Array.isArray(draft.knownIssues)||draft.knownIssues.length>60||draft.knownIssues.some(item=>!item||typeof item.title!=="string"||!item.title.trim()||item.title.length>120||typeof item.description!=="string"||!item.description.trim()||item.description.length>800||!ISSUE_STATES.includes(item.status)||!ISSUE_IMPACTS.includes(item.severity)||typeof item.workaround!=="string"||item.workaround.length>800||!validRoadmapDate(item.date)))throw Error("Each known issue needs a title, description, valid status and impact, optional workaround and valid date or blank date. Maximum 60 issues.");
}
function validate(){validateRoadmap();validateIssues();if(!SERVER_STATES.includes(draft.serverStatus?.state)||typeof draft.serverStatus?.message!=="string"||draft.serverStatus.message.length>300)throw Error("Choose a valid server status and keep the status message within 300 characters.");if(!window.SilverContentValid(draft))throw Error("Content structure invalid.");for(const v of Object.values(draft.links))if(!safeLink(v))throw Error("Website links must be blank or valid HTTPS URLs.");for(const k of ["careers","updates"])for(const item of draft[k])if(!safeLink(item.url))throw Error("All application and update links must be blank or valid HTTPS URLs.");if(draft.careers.some(c=>!c.name.trim()||!STATUS.includes(c.status)||c.status==="Open"&&!c.url))throw Error("Every open application needs a name and a valid form link.");if(draft.leadership.some(l=>!l.role.trim()||!l.name.trim())||draft.rules.some(r=>!r.title.trim()||!r.detail.trim())||draft.updates.some(u=>!u.title.trim()||!u.description.trim()))throw Error("Fill in all leadership names, rules and announcement titles and messages.");}
async function load(){rank=await api.rank(session.access_token,session.user.id);q("#staff-rank").textContent=rank+" access";q("#founder-preview").hidden=rank!=="Foundership";const row=await api.get();revision=row.revision;const data=row.content===null?window.SILVER_CONFIG:row.content;if(!window.SilverContentValid(data))throw Error("Current website config could not be loaded safely.");draft=copy(data);if(!Object.hasOwn(draft,"knownIssues"))draft.knownIssues=[];if(!Array.isArray(draft.knownIssues))throw Error("Known issues content could not be loaded safely.");if(!Object.hasOwn(draft,"roadmap"))draft.roadmap=[];if(!Array.isArray(draft.roadmap))throw Error("Roadmap content could not be loaded safely.");if(!SERVER_STATES.includes(draft.serverStatus?.state)||typeof draft.serverStatus?.message!=="string")draft.serverStatus={state:"Not announced",message:""};dirty=false;q("#revision").textContent="Published revision "+revision+(row.content===null?" • initial content from config.js":"");render()}
function leave(){try{sessionStorage.removeItem(STAFF_SESSION_KEY)}catch{}session=null;draft=null;rank=null;dirty=false;q("#dashboard").hidden=true;q("#login").hidden=false;q("#login-form").reset();q("#editor").replaceChildren();q("#tabs").replaceChildren()}
q("#login-form").addEventListener("submit",async e=>{e.preventDefault();q("#login-button").disabled=true;q("#login-message").textContent="Signing in…";try{const s=await api.signIn(q("#email").value,q("#password").value);q("#password").value="";if(!s.access_token||!s.user?.id||!await api.authorized(s.access_token,s.user.id))throw Error("This account is not authorised to manage Silver Studios.");session=s;await load();if(q("#remember-staff").checked)try{sessionStorage.setItem(STAFF_SESSION_KEY,s.access_token)}catch{}q("#login").hidden=true;q("#dashboard").hidden=false;message("Ready to edit.");}catch(err){leave();q("#login-message").textContent=err.message}finally{q("#login-button").disabled=!api.configured}});
q("#publish").onclick=async()=>{if(busy||!session||!canPublish())return;setBusy(true);try{validate();const data=copy(draft);const r=await api.publish(session.access_token,revision,data);revision=r.revision;dirty=false;q("#revision").textContent="Published revision "+revision;message("Saved and published. Visitors see the new content when they reload.",true)}catch(e){message(e.message)}finally{setBusy(false)}};
q("#reload").onclick=async()=>{if(dirty&&!confirm("Discard unpublished edits and reload the current version?"))return;setBusy(true);try{await load();message("Current content loaded.",true)}catch(e){message(e.message)}finally{setBusy(false)}};
q("#signout").onclick=async()=>{if(dirty&&!confirm("Discard unpublished edits and sign out?"))return;setBusy(true);try{if(session)await api.signOut(session.access_token)}catch{}finally{leave();setBusy(false);q("#login-message").textContent="Signed out."}};
q("#founder-preview").onclick=()=>{
 if(!session||rank!=="Foundership"||busy)return;
 if(dirty&&!confirm("Leave this editor and discard unsaved changes?"))return;
 try{sessionStorage.setItem(STAFF_SESSION_KEY,session.access_token);sessionStorage.setItem("ss-v2-preview","yes");dirty=false;location.assign("./");}catch{message("Browser storage is not available. Preview could not start.")}
};
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
if(!api.configured){q("#login-message").textContent="Admin panel not connected yet. Follow the installation instructions.";q("#login-button").disabled=true}

// Password management: tokens stay in memory, never in website content or storage.
let recoveryToken=null,passwordMode="request",passwordBusy=false;
const passwordNotice=(t,good=false)=>{const el=q("#recovery-message");el.textContent=t;el.classList.toggle("success",good)};
function clearPasswordForms(){q("#recovery-email-form").reset();q("#new-password-form").reset()}
function showPassword(mode){
 passwordMode=mode;clearPasswordForms();passwordNotice("");
 q("#login").hidden=true;q("#dashboard").hidden=true;q("#recovery").hidden=false;
 q("#recovery-title").textContent=mode==="change"?"Change password":"Reset your password";
 q("#recovery-description").textContent=mode==="request"?"Enter the email address of your authorised account.":mode==="change"?"Confirm your current password, then choose a new one.":"Choose a new password for your authorised account.";
 q("#recovery-email-form").hidden=mode!=="request";
 q("#new-password-form").hidden=mode==="request";
 q("#current-password-wrap").hidden=mode!=="change";
 q("#current-password").disabled=mode!=="change";q("#current-password").required=mode==="change";
 q("#cancel-recovery").textContent=mode==="change"?"Back to editor":"Back to sign-in";
}
function passwordWorking(active){passwordBusy=active;for(const id of ["#send-recovery","#save-password","#cancel-recovery"])q(id).disabled=active}
q("#forgot-password").disabled=!api.configured;
q("#forgot-password").onclick=()=>{const email=q("#email").value;showPassword("request");q("#recovery-email").value=email;q("#recovery-email").focus()};
q("#change-password").onclick=()=>{if(!session||busy||dirty&&!confirm("Changing your password will sign you out and discard unpublished edits. Continue?"))return;showPassword("change");q("#current-password").focus()};
q("#cancel-recovery").onclick=async()=>{
 if(passwordBusy)return;
 const back=passwordMode==="change"&&session;
 if(recoveryToken){const token=recoveryToken;recoveryToken=null;passwordWorking(true);try{await api.signOut(token,"local")}catch{}finally{passwordWorking(false)}}
 clearPasswordForms();q("#recovery").hidden=true;
 if(back){q("#dashboard").hidden=false}else{leave();q("#login-message").textContent=""}
};
q("#recovery-email-form").onsubmit=async e=>{
 e.preventDefault();if(passwordBusy||!api.configured)return;passwordWorking(true);
 try{await api.recover(q("#recovery-email").value.trim(),location.origin+location.pathname);
 passwordNotice("If this email is eligible, a reset message will arrive shortly. Check your spam folder. If it does not arrive, contact the project owner.",true)}
 catch{passwordNotice("Unable to send the reset email. Try again later or contact the project owner to check email delivery settings.")}
 finally{passwordWorking(false)}
};
q("#new-password-form").onsubmit=async e=>{
 e.preventDefault();if(passwordBusy)return;
 const next=q("#new-password").value;
 if(next.length<12||next!==q("#confirm-password").value){passwordNotice("Use at least 12 characters and make sure the two new passwords match.");return}
 passwordWorking(true);let token=recoveryToken,reauthToken=null;
 try{
  if(passwordMode==="change"){
   if(!session?.user?.email)throw Error("Sign in again first.");
   const fresh=await api.signIn(session.user.email,q("#current-password").value);
   reauthToken=fresh.access_token;
   if(!reauthToken||fresh.user?.id!==session.user.id||!await api.authorized(reauthToken,fresh.user.id))throw Error("Unable to verify your account.");
   token=reauthToken;
  }
  if(!token)throw Error("Request a new recovery email.");
  const user=await api.user(token);
  if(!user?.id||!await api.authorized(token,user.id))throw Error("This account is not authorised.");
  await api.updatePassword(token,next);
  try{await api.signOut(token)}catch{}
  recoveryToken=null;clearPasswordForms();q("#recovery").hidden=true;leave();
  q("#login-message").textContent="Password updated. Sign in with your new password.";
 }catch(e){
  if(reauthToken){try{await api.signOut(reauthToken,"local")}catch{}}
  clearPasswordForms();passwordNotice(e.message||"Unable to update password. Please try again.");
 }finally{passwordWorking(false)}
};
(async function handleRecoveryRedirect(){
 const fragment=new URLSearchParams(location.hash.slice(1));
 const token=fragment.get("access_token"),type=fragment.get("type");
 if(!token&&!fragment.has("error")&&!fragment.has("error_code")&&!fragment.has("refresh_token")){
  try{
   const saved=sessionStorage.getItem(STAFF_SESSION_KEY);sessionStorage.removeItem("ss-v2-preview");
   if(!saved||!api.configured)return;
   q("#login-button").disabled=true;q("#login-message").textContent="Checking saved staff session…";
   const user=await api.user(saved);if(!user?.id||!await api.authorized(saved,user.id))throw Error("Access expired");
   session={access_token:saved,user};await load();q("#login").hidden=true;q("#dashboard").hidden=false;message("Staff session restored.",true);
  }catch{leave();q("#login-message").textContent="Saved session expired. Sign in again."}
  finally{q("#login-button").disabled=!api.configured;}
  return;
 }
 // Do not leave bearer credentials in browser history or pass them to another page.
 history.replaceState(null,"",location.pathname);
 if(!api.configured||type!=="recovery"||!token){q("#login-message").textContent="This password reset link is invalid or expired. Request a new one.";return}
 q("#login-button").disabled=true;q("#forgot-password").disabled=true;
 try{
  const user=await api.user(token);
  if(!user?.id||!await api.authorized(token,user.id))throw Error("Not authorised");
  recoveryToken=token;showPassword("reset");q("#new-password").focus();
 }catch{q("#login-message").textContent="This password reset link is invalid, expired or not authorised. Request a new one."}
 finally{q("#login-button").disabled=!api.configured;q("#forgot-password").disabled=!api.configured}
})();

// Tracking is private and entirely separate from the public draft.
function renderTracking(view){
 const t=window.SilverTracking,token=session.access_token;
 view.append(make("h2","","Legacy application records"),make("p","hint","Management and above. Use this only for older or manually tracked applications. New applications should be handled in Application reviews. Confirm the portal ID privately. Do not include personal information or confidential notes. Appeals are handled on Discord."));
 const find=make("form","card fields"),wrap=make("div","wide"),label=make("label","","Member portal ID"),uid=make("input"),search=make("button","primary","Find requests"),create=make("button","","New legacy application");
 label.htmlFor="track-uid";uid.id="track-uid";uid.required=true;uid.autocomplete="off";uid.placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx";wrap.append(label,uid);search.type="submit";create.type="button";find.append(wrap,search,create);view.append(find);
 const editor=make("div"),list=make("div","staff-list"),more=make("button","","Load more");more.type="button";more.hidden=true;view.append(editor,list,more);
 let selectedUid="",offset=0,run=0;
 const active=()=>view.isConnected&&editor.isConnected&&session?.access_token===token&&current==="tracking";
 function inputUid(){const id=uid.value.trim().toLowerCase();if(!t?.uuid(id)){message("Enter the exact member portal ID.");return null}return id}
 function clear(){run++;selectedUid="";offset=0;list.replaceChildren();editor.replaceChildren();more.hidden=true}
 async function show(id,reset=true){
  if(reset){selectedUid=id;offset=0;list.replaceChildren();more.hidden=true;}
  const seq=++run;setBusy(true);message("Loading member requests…");
  try{
   const rows=await t.lookup(token,id,offset);
   if(!active()||run!==seq)return;
   if(reset)list.append(make("h2","","Requests for "+id));
   for(const r of rows.filter(r=>r.kind==="Application")){
    const card=make("article","card staff-item"),body=make("div"),edit=make("button","","Update status");
    body.append(make("span","rank-pill",r.kind+" · "+r.status),make("h2","",r.title),make("p","hint","Updated "+formatDate(r.updated_at)),make("p","uid","Reference: "+r.id));
    if(r.message)body.append(make("p","hint",r.message));
    edit.type="button";edit.onclick=()=>{uid.value=id;form(id,r)};card.append(body,edit);list.append(card);
   }
   if(reset&&!rows.length)list.append(make("p","","No tracking records found for this ID."));
   offset+=rows.length;more.hidden=rows.length<25;message("Member requests loaded.",true);
  }catch(e){if(active()){message(e.message);if(reset)list.replaceChildren();more.hidden=true}}
  finally{setBusy(false)}
 }
 find.onsubmit=e=>{e.preventDefault();if(busy)return;const id=inputUid();if(!id)return;if(editor.children.length&&!confirm("Discard the unsaved tracking form?"))return;editor.replaceChildren();show(id)};
 uid.oninput=()=>{if(editor.children.length)return;clear()};
 create.onclick=()=>{if(busy)return;const id=inputUid();if(!id)return;if(editor.children.length&&!confirm("Discard the unsaved tracking form?"))return;clear();form(id,null)};
 more.onclick=()=>{if(!busy&&selectedUid)show(selectedUid,false)};
 function form(id,existing){
  editor.replaceChildren();const f=make("form","card fields"),heading=make("h2","wide",existing?"Update tracking record":"Create tracking record");
  const idText=make("p","uid wide","Member portal ID: "+id);f.append(heading,idText);
  const field=(labelText,tag,fieldId)=>{const w=make("div","wide"),l=make("label","",labelText),el=make(tag);l.htmlFor=fieldId;el.id=fieldId;w.append(l,el);f.append(w);return el};
  const kind=field("Request type","select","track-kind"),title=field("Generic title (e.g. Staff Team application)","input","track-title"),state=field("Current status","select","track-status"),note=field("Update for the member (optional, 500 characters)","textarea","track-note");
  for(const k of Object.keys(t.stages)){const o=make("option","",k);o.value=k;kind.append(o)}
  kind.value=existing?.kind||"Application";title.value=existing?.title||"";title.required=true;title.maxLength=100;title.autocomplete="off";note.value=existing?.message||"";note.maxLength=500;
  const states=()=>{state.replaceChildren();for(const s of t.stages[kind.value]){const o=make("option","",s);o.value=s;state.append(o)}};
  states();if(existing){state.value=existing.status;kind.disabled=true;title.disabled=true}kind.onchange=states;
  const saveButton=make("button","primary",existing?"Save tracking update":"Create record"),cancel=make("button","","Cancel");
  saveButton.type="submit";cancel.type="button";cancel.onclick=()=>{editor.replaceChildren()};f.append(saveButton,cancel);editor.append(f);
  f.onsubmit=async e=>{
   e.preventDefault();if(busy||!active())return;
   if(!confirm("Save this record for member "+id+"? The member can see its title, status and update."))return;
   setBusy(true);message("Saving tracking record…");
   try{await t.save(token,{member_id:id,kind:kind.value,title:title.value.trim(),status:state.value,message:note.value.trim()},existing);
    if(!active())return;editor.replaceChildren();uid.value=id;await show(id);message("Tracking record saved. The member can refresh their portal to see it.",true);
   }catch(e){message(e.message+" Your unsaved edits are still here.")}
   finally{setBusy(false)}
  };
 }
}

// Private bug queue. Separate from the public Known Issues editor.
function renderBugReports(view){
 const bugs=window.SilverBugs,token=session.access_token;
 view.append(make("h2","","Bug reports"),make("p","hint","Private member submissions. Management+ can review and update status. Only anonymous category, date and status appear in the public tracker. Linked account identifiers below are current, not historical. Do not share reporter details."));
 const tools=make("div","card fields"),wrap=make("div"),lab=make("label","","Filter by status"),filter=make("select"),reload=make("button","","Reload reports");
 lab.htmlFor="staff-bug-filter";filter.id="staff-bug-filter";for(const state of ["All","Active",...bugs.statuses]){const opt=make("option","",state);opt.value=state;filter.append(opt)}filter.value="Active";wrap.append(lab,filter);reload.type="button";tools.append(wrap,reload);view.append(tools);
 const list=make("div","staff-list"),more=make("button","","Load older reports");more.hidden=true;more.type="button";view.append(list,more);
 let offset=0,seq=0,reviewEdited=false;
 const active=()=>list.isConnected&&current==="bugs"&&session?.access_token===token;
 async function load(reset=true){
  if(!active())return;const id=++seq;if(reset){offset=0;reviewEdited=false;list.replaceChildren();more.hidden=true}setBusy(true);message("Loading bug reports…");
  try{
   const rows=await bugs.list(token,{status:filter.value,offset});if(!active()||id!==seq)return;
   let identities=new Map();
   try{const linked=await bugs.reporters(token,rows.map(r=>r.id));if(Array.isArray(linked))identities=new Map(linked.map(r=>[r.report_id,r]));}catch{}
   if(!active()||id!==seq)return;
   for(const row of rows)list.append(card(row,identities.get(row.id)));
   if(reset&&!rows.length)list.append(make("p","","No bug reports match this filter."));
   offset+=rows.length;more.hidden=rows.length<25;message("Bug reports loaded.",true);
  }catch(e){if(active())message(e.message)}finally{setBusy(false)}
 }
 function card(row,identity){
  const box=make("article","card activity-item"),head=make("div","item-head"),title=make("div");
  title.append(make("span","rank-pill",row.category+" · "+row.impact),make("h2","",row.title));head.append(title,make("span","rank-pill",row.status));box.append(head);
  box.append(make("p","hint","Submitted "+formatDate(row.created_at)+" · Updated "+formatDate(row.updated_at)),make("p","uid","Reference: "+row.id),make("p","uid","Member portal ID: "+row.member_id));
  box.append(make("p","hint","Discord account ID: "+(identity?.discord_id||"Unavailable / not linked")),make("p","hint","Verified linked Roblox username: "+(identity?.roblox_username||"Unavailable / not linked")));
  const detail=make("details"),summary=make("summary","","Report details"),desc=make("p","",row.description);desc.style.whiteSpace="pre-wrap";detail.append(summary,desc);
  if(row.steps){const steps=make("p","",row.steps);steps.style.whiteSpace="pre-wrap";detail.append(make("strong","","Normal gameplay steps"),steps)}box.append(detail);
  const form=make("form","fields"),sWrap=make("div","wide"),sLabel=make("label","","Status"),status=make("select"),mWrap=make("div","wide"),mLabel=make("label","","Update visible to member (optional)"),note=make("textarea"),save=make("button","primary","Save bug update");
  sLabel.htmlFor="bug-state-"+row.id;status.id=sLabel.htmlFor;for(const val of bugs.statuses){const opt=make("option","",val);opt.value=val;status.append(opt)}status.value=row.status;sWrap.append(sLabel,status);
  mLabel.htmlFor="bug-note-"+row.id;note.id=mLabel.htmlFor;note.maxLength=500;note.value=row.staff_message||"";mWrap.append(mLabel,note);save.type="submit";form.append(sWrap,mWrap,save);box.append(form);
  form.oninput=()=>{reviewEdited=true};
  form.onsubmit=async e=>{
   e.preventDefault();if(busy||!active())return;if(!confirm("Save this status and member-visible update?"))return;
   setBusy(true);message("Saving bug update…");
   try{
    const updated=await bugs.review(token,row,status.value,note.value);if(!active())return;
    box.replaceWith(card(updated,identity));message("Bug report updated. The member can refresh to see it.",true);
   }catch(err){message(err.message+" Your unsaved update is still here.")}finally{setBusy(false)}
  };return box;
 }
 filter.onchange=()=>{if(!busy&&(!reviewEdited||confirm("Discard unsaved bug updates?")))load(true)};reload.onclick=()=>{if(!busy&&(!reviewEdited||confirm("Discard unsaved bug updates?")))load(true)};more.onclick=()=>{if(!busy)load(false)};
 const queueTimer=setInterval(()=>{if(!active()){clearInterval(queueTimer);return;}if(!busy&&!reviewEdited&&offset<=25&&!document.hidden&&!list.contains(document.activeElement))void load(true)},45000);
 load(true);
}

function renderApplicationForms(view){
 const A=window.SilverApplications,token=session.access_token;
 view.append(make("h2","","Application builder"),make("p","hint","Foundership only. Create forms for community roles. Ask only role-relevant questions; never request real names, contact details, passwords or private information. Up to 100 questions per form. Existing submissions retain their original questions."));
 const menu=make("div","card"),list=make("div"),editor=make("div"),newBtn=make("button","primary","Create application form"),more=make("button","","Load more forms");more.hidden=true;menu.append(newBtn,list,more);view.append(menu,editor);
 let records=[],offset=0,f=null,changed=false,loading=false;
 const active=()=>view.isConnected&&session?.access_token===token&&current==="applicationForms"&&rank==="Foundership";
 const btn=(label,fn,cls="")=>{const b=make("button",cls,label);b.type="button";b.onclick=fn;return b};
 const select=(values,value)=>{const s=make("select");for(const [v,l] of values){const o=make("option","",l);o.value=v;s.append(o)}s.value=value;return s};
 function choose(record){if(changed&&!confirm("Discard unsaved form changes?"))return;f=copy(record);changed=false;draw()}
 function drawList(){list.replaceChildren();if(!records.length)list.append(make("p","hint","No forms yet."));for(const r of records){const row=make("div","item-head");row.append(make("p","",r.title+" · "+r.state+" · v"+r.version),btn("Edit",()=>choose(r)));list.append(row)}}
 async function load(reset){if(loading)return;loading=true;more.disabled=true;try{const data=await A.listForms(token,{offset:reset?0:offset});if(!active())return;records=reset?data:[...records,...data];offset=(reset?0:offset)+data.length;more.hidden=data.length<25;drawList()}catch(e){if(active())message(e.message)}finally{loading=false;more.disabled=false}}
 newBtn.onclick=()=>choose({title:"",description:"",state:"Draft",questions:[]});more.onclick=()=>load(false);
 function draw(){
  editor.replaceChildren();if(!f)return;
  const form=make("form","card"),title=make("input"),desc=make("textarea"),state=select(A.states.map(v=>[v,v]),f.state);
  const put=(parent,label,input,handler)=>{const lab=make("label","",label);lab.append(input);parent.append(lab);input.addEventListener("input",()=>{handler(input.value);changed=true})};
  title.required=true;title.minLength=3;title.maxLength=100;title.value=f.title;desc.maxLength=1500;desc.value=f.description;
  form.append(make("h2","",f.id?"Edit form":"New application form"),make("p","hint","Save this form separately. Draft and archived forms are hidden from members. Closed forms are visible but cannot accept applications. Switching tabs discards unsaved edits."));
  put(form,"Application title",title,v=>f.title=v);put(form,"Description / requirements",desc,v=>f.description=v);put(form,"Availability",state,v=>f.state=v);
  for(const [i,question] of f.questions.entries()){
   const card=make("div","card"),head=make("div","item-head"),actions=make("div","actions"),label=make("textarea"),type=select(Object.entries(A.types),question.type),req=make("input");
   const move=(delta)=>{const j=i+delta;if(j<0||j>=f.questions.length)return;[f.questions[i],f.questions[j]]=[f.questions[j],f.questions[i]];changed=true;draw()};
   const up=btn("↑",()=>move(-1)),down=btn("↓",()=>move(1));up.disabled=i===0;down.disabled=i===f.questions.length-1;up.setAttribute("aria-label","Move question up");down.setAttribute("aria-label","Move question down");
   actions.append(up,down,btn("Remove",()=>{f.questions.splice(i,1);changed=true;draw()}));head.append(make("h3","","Question "+(i+1)),actions);card.append(head);
   label.value=question.label;label.required=true;label.maxLength=250;put(card,"Question",label,v=>question.label=v);
   const typelab=make("label","","Answer type");typelab.append(type);card.append(typelab);type.onchange=()=>{question.type=type.value;changed=true;draw()};
   req.type="checkbox";req.checked=question.required;req.style.width="auto";const reqLab=make("label","","Required ");reqLab.append(req);req.onchange=()=>{question.required=req.checked;changed=true};card.append(reqLab);
   if(["choice","dropdown"].includes(question.type)){const opts=make("textarea");opts.value=question.options.join("\n");opts.maxLength=3020;put(card,"Options (one per line)",opts,v=>question.options=v.split("\n"))}
   form.append(card);
  }
  const add=btn("Add question",()=>{if(f.questions.length>=100)return;f.questions.push({id:crypto.randomUUID(),label:"",type:"short",required:true,options:[]});changed=true;draw()});add.disabled=f.questions.length>=100;
  const preview=make("div"),previewBtn=btn("Preview",()=>{try{const cleaned=A.cleanForm(f);preview.replaceChildren(make("h3","","Member preview"));for(const question of cleaned.questions)preview.append(A.field(question,"preview").wrap);preview.querySelectorAll("input,textarea,select").forEach(e=>e.disabled=true)}catch(e){message(e.message)}});
  const save=make("button","primary","Save application form");save.type="submit";form.append(add,previewBtn,preview,save);editor.append(form);
  form.onsubmit=async e=>{e.preventDefault();if(!active()||busy)return;try{A.cleanForm(f)}catch(e){message(e.message);return}if(!confirm("Save this form as "+f.state+"?"))return;setBusy(true);try{f=await A.saveForm(token,f);if(!active())return;changed=false;message("Application form saved.",true);draw();await load(true)}catch(e){message(e.message)}finally{setBusy(false)}};
 }
 load(true);
}

function renderApplicationReview(view){
 const A=window.SilverApplications,token=session.access_token,filter=make("select"),list=make("div"),more=make("button","","Load more submissions");
 const active=()=>view.isConnected&&session?.access_token===token&&current==="applicationReview"&&["Management","Ownership","Foundership"].includes(rank);
 view.append(make("h2","","Application reviews"),make("p","hint","Private applications submitted through the Members Portal. Update the applicant-visible status and feedback. Older manual application records remain in Legacy application records. Appeals are handled on Discord."));
 for(const v of ["Active","All",...A.statuses]){const o=make("option","",v);o.value=v;filter.append(o)}filter.setAttribute("aria-label","Filter applications");view.append(filter,list,more);
 let offset=0,running=0;more.hidden=true;
 function card(r){
  const el=make("article","card"),head=make("div","item-head");head.append(make("h3","",r.form_snapshot.title),make("span","rank-pill",r.status));el.append(head,make("p","uid","Member portal ID: "+r.member_id),make("p","hint","Submitted: "+formatDate(r.created_at)+" · Form version "+r.form_version),make("p","uid","Reference: "+r.id),A.answersView(r));
  const form=make("form"),status=make("select"),feedback=make("textarea"),sl=make("label","","Status"),fl=make("label","","Feedback visible to applicant"),save=make("button","primary","Save application update");
  for(const v of A.statuses){const o=make("option","",v);o.value=v;status.append(o)}status.value=r.status;feedback.maxLength=500;feedback.value=r.staff_message;sl.append(status);fl.append(feedback);save.type="submit";form.append(sl,fl,save);el.append(form);
  form.onsubmit=async e=>{e.preventDefault();if(busy||!active())return;setBusy(true);try{const updated=await A.review(token,r,status.value,feedback.value);if(active()){el.replaceWith(card(updated));message("Application updated.",true)}}catch(e){message(e.message)}finally{setBusy(false)}};
  return el;
 }
 async function load(reset){const run=++running;more.disabled=true;if(reset){offset=0;list.replaceChildren(make("p","hint","Loading applications…"))}try{const data=await A.list(token,{status:filter.value,offset});if(!active()||run!==running)return;if(reset)list.replaceChildren();data.forEach(r=>list.append(card(r)));if(!list.children.length)list.append(make("p","hint","No matching applications."));offset+=data.length;more.hidden=data.length<25}catch(e){if(active()&&run===running){if(reset)list.replaceChildren();message(e.message)}}finally{if(run===running)more.disabled=false}}
 filter.onchange=()=>load(true);more.onclick=()=>load(false);load(true);
}
