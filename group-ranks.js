"use strict";
(()=>{
 const config=window.SILVER_BACKEND||{},base=String(config.url||"").replace(/\/$/,""),key=String(config.publishableKey||"");
 const valid=()=>{try{const u=new URL(base);return u.protocol==="https:"&&u.hostname.endsWith(".supabase.co")&&u.pathname==="/"&&!u.search&&!u.hash&&!u.username&&!u.password&&key.startsWith("sb_publishable_")}catch{return false}};
 async function request(path,token,body){
  if(!valid()||!token)throw Error("Rank service is not configured or you are signed out.");
  const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,Authorization:"Bearer "+token,Accept:"application/json",...(body!==undefined?{"Content-Type":"application/json"}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const data=await response.json().catch(()=>null);
  if(!response.ok){const error=Error(data?.message||"Rank service unavailable. Please try again.");error.status=response.status;throw error}
  return data;
 }
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const button=(text,cls="")=>{const e=make("button",cls,text);e.type="button";return e};
 const idOk=id=>/^[1-9][0-9]{0,15}$/.test(id)&&Number.isSafeInteger(Number(id));
 function parseGroupId(value){const text=value.trim();if(idOk(text))return text;try{const u=new URL(text);if(u.protocol==="https:"&&["www.roblox.com","roblox.com"].includes(u.hostname)&&!u.username&&!u.password&&!u.port){const m=u.pathname.match(/^\/(?:communities|groups)\/([1-9][0-9]{0,15})(?:\/|$)/);if(m&&idOk(m[1]))return m[1]}}catch{}return null}
 function founderView(view,token,active){
  const status=make("p","hint","Loading group catalogue…"), list=make("div"), add=button("Add Roblox group","add"),save=button("Save group list","primary");
  view.append(make("h2","","Roblox groups"),make("p","hint","Foundership only. Add the public Roblox groups available in the Members Portal. These settings do not change Roblox roles or website access."),status,list,add,save);
  let revision=null,records=[],busy=true;
  const updateControls=()=>{save.disabled=busy||revision===null;add.disabled=busy||revision===null||records.length>=40;list.inert=busy};
  function render(){
   list.replaceChildren();records.forEach((r,i)=>{
    const card=make("article","card entry"),header=make("div","item-head"),remove=button("Remove","remove"),fields=make("div","fields");
    header.append(make("h2","",r.label||"New Roblox group"),remove);remove.onclick=()=>{records.splice(i,1);render()};
    for(const [prop,label,placeholder] of [["label","Group / department name","e.g. Metropolitan Police"],["id","Roblox group ID or URL","e.g. 12345678"]]){
     const box=make("div"),lab=make("label","",label),input=make("input");input.id="group-"+i+"-"+prop;lab.htmlFor=input.id;input.value=r[prop];input.placeholder=placeholder;input.maxLength=prop==="label"?80:300;input.oninput=()=>{r[prop]=input.value;status.textContent="Unsaved group list changes."};box.append(lab,input);fields.append(box);
    }
    card.append(header,fields);list.append(card);
   });if(!records.length)list.append(make("p","hint","No groups added yet."));updateControls();
  }
  add.onclick=()=>{if(busy||records.length>=40)return;records.push({label:"",id:""});status.textContent="Unsaved group list changes.";render()};
  save.onclick=async()=>{
   if(busy||!active())return;const data=records.map(r=>({id:parseGroupId(r.id),label:r.label.trim()}));
   if(data.some(r=>!r.id||!r.label||r.label.length>80)){status.textContent="Enter a valid group ID or Roblox group URL and department name for every entry.";return}
   if(new Set(data.map(r=>r.id)).size!==data.length){status.textContent="Each group ID must be unique.";return}
   busy=true;updateControls();status.textContent="Saving…";
   try{const r=await request("/rest/v1/rpc/ss_save_roblox_groups",token,{p_groups:data,p_revision:revision});if(!active())return;const row=Array.isArray(r)?r[0]:r;if(!row||!Array.isArray(row.groups)||!Number.isInteger(row.revision))throw Error("Save result unavailable. Reload before retrying.");revision=row.revision;records=row.groups;status.textContent="Group list saved. Members can refresh their ranks.";render()}
   catch(e){if(active())status.textContent=e.message}
   finally{busy=false;if(active())updateControls()}
  };
  updateControls();
  request("/rest/v1/ss_roblox_groups?id=eq.1&select=groups,revision",token).then(rows=>{if(!active())return;const row=rows?.[0];if(!row||!Array.isArray(row.groups)||!Number.isInteger(row.revision))throw Error("Group catalogue is not installed.");records=row.groups;revision=row.revision;status.textContent="Up to 40 groups. Use Save group list to apply changes.";busy=false;render()}).catch(e=>{if(active())status.textContent=e.message});
 }
 function showMember(container,token,active){
  const card=make("div","card mp-panel"),form=make("form"),label=make("label","","Your Roblox username"),input=make("input"),submit=make("button","primary","Check my ranks"),status=make("p","hint"),results=make("div","mp-list");
  input.id="rank-username";label.htmlFor=input.id;input.required=true;input.maxLength=20;input.minLength=3;input.autocomplete="off";input.spellcheck=false;input.pattern="[A-Za-z0-9_]{3,20}";input.placeholder="Roblox username, not display name";submit.type="submit";status.setAttribute("role","status");
  form.append(label,input,submit);card.append(make("h2","","Check your Roblox ranks"),make("p","hint","Enter your own Roblox username. Rank results are from public Roblox membership information; account ownership is not verified. No password is needed. Your username is not saved by this feature."),form,status);
  container.replaceChildren(card,results);
  input.oninput=()=>{results.replaceChildren();status.textContent="";};
  form.onsubmit=async e=>{e.preventDefault();if(!active()||submit.disabled)return;submit.disabled=true;input.disabled=true;results.replaceChildren();status.textContent="Checking ranks…";
   try{const data=await request("/functions/v1/roblox-group-ranks",token,{username:input.value.trim()});if(!active())return;if(!Array.isArray(data?.groups))throw Error("Invalid rank response.");
    if(!data.groups.length){status.textContent="No Roblox groups are configured yet.";return}
    status.textContent="Public ranks for "+data.username+" · checked "+new Date(data.checkedAt).toLocaleString("en-GB")+". Not verified ownership.";
    for(const group of data.groups){if(!idOk(group.id)||typeof group.label!=="string"||!(group.role===null||typeof group.role==="string"))throw Error("Unexpected rank information.");const row=make("article","card mp-request"),head=make("div","item-head"),title=make("div");title.append(make("div","mp-kicker","Roblox community"),make("h2","",group.label));const badge=make("span","mp-state",group.role??"No visible membership");head.append(title,badge);const link=make("a","mp-preview-button","View community ↗");link.href="https://www.roblox.com/communities/"+group.id;link.target="_blank";link.rel="noopener noreferrer";row.append(head,link);results.append(row)}
   }catch(e){if(active()){results.replaceChildren();status.textContent=e.message}}
   finally{if(active()){submit.disabled=false;input.disabled=false}}
  };
  return ()=>{if(active())form.requestSubmit()};
 }
 window.SilverGroupRanks={founderView,showMember,parseGroupId};
})();
