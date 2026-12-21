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
  const card=make("div","card mp-panel"),status=make("p","hint","Checking linked account…"),results=make("div","mp-list"),actions=make("div");
  const heading=make("h2","","Your verified account"),description=make("p","hint","Link your Roblox account using its official authorisation page. Your verified account ID and username are stored with your portal account to show your ranks. No passwords or Roblox tokens are saved. This does not grant website staff access. You can unlink at any time.");
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  card.append(heading,description,actions,status);container.replaceChildren(card,results);
  const api=data=>request("/functions/v1/roblox-group-ranks",token,data);
  let linked=null,busy=false,channel=null,popup=null,timeout=null;
  const connect=button("Link my Roblox account","primary"),refresh=button("Check my ranks","primary"),unlink=button("Unlink account"),retry=button("Reload account");
  function controls(){
   actions.replaceChildren();if(linked===null)actions.append(retry);else if(linked.linked)actions.append(refresh,unlink);else actions.append(connect);
   for(const b of [connect,refresh,unlink,retry])b.disabled=busy;
  }
  function clearFlow(){if(channel){channel.close();channel=null}clearTimeout(timeout);timeout=null;try{popup?.close()}catch{}popup=null}
  async function load(){
   if(busy||!active())return;busy=true;controls();
   try{const r=await api({action:"status"});if(!active())return;if(typeof r?.linked!=="boolean")throw Error("Invalid account response.");
    linked=r;heading.textContent=r.linked?"Linked account: "+r.username:"Link your Roblox account";status.textContent=r.linked?"Ownership verified when linked. Click Check my ranks.":"No account linked. Use the button to verify your own account.";
   }catch(e){if(active())status.textContent=e.message}finally{busy=false;if(active())controls()}
  }
  async function ranks(){
   if(busy||!active()||!linked?.linked)return;busy=true;controls();results.replaceChildren();status.textContent="Checking your verified ranks…";
   try{const data=await api({action:"ranks"});if(!active())return;if(data?.linked!==true||!Array.isArray(data.groups))throw Error("Invalid rank response.");
    status.textContent="Ranks for "+data.username+" · checked "+new Date(data.checkedAt).toLocaleString("en-GB");
    if(!data.groups.length){status.textContent="No groups are configured yet.";return}
    for(const group of data.groups){if(!idOk(group.id)||typeof group.label!=="string"||!(group.role===null||typeof group.role==="string"))throw Error("Unexpected rank information.");
     const row=make("article","card mp-request"),head=make("div","item-head"),title=make("div");title.append(make("div","mp-kicker","Roblox community"),make("h2","",group.label));head.append(title,make("span","mp-state",group.role??"No visible membership"));const link=make("a","mp-preview-button","View community ↗");link.href="https://www.roblox.com/communities/"+group.id;link.target="_blank";link.rel="noopener noreferrer";row.append(head,link);results.append(row)}
   }catch(e){if(active()){results.replaceChildren();status.textContent=e.message}}finally{busy=false;if(active())controls()}
  }
  retry.onclick=()=>void load();
  refresh.onclick=()=>void ranks();
  unlink.onclick=async()=>{if(busy||!active()||!confirm("Unlink your verified Roblox account from this portal?"))return;busy=true;controls();
   try{await api({action:"unlink"});if(!active())return;linked={linked:false};results.replaceChildren();heading.textContent="Link your Roblox account";status.textContent="Account unlinked."}
   catch(e){if(active())status.textContent=e.message}finally{busy=false;if(active())controls()}
  };
  connect.onclick=async()=>{
   if(busy||!active())return;if(!("BroadcastChannel" in window)){status.textContent="Use a current desktop browser for account linking.";return}
   popup=window.open("about:blank","_blank","popup,width=640,height=750");if(!popup){status.textContent="Allow pop-ups for this website and try again.";return}
   try{popup.opener=null}catch{}
   busy=true;controls();status.textContent="Preparing a secure connection…";
   try{
    const r=await api({action:"start"});if(!active()){clearFlow();return}
    if(typeof r?.state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(r.state))throw Error("Invalid verification state.");
    const url=new URL(r.url);if(url.origin!=="https://apis.roblox.com"||url.pathname!=="/oauth/v1/authorize"||url.searchParams.get("state")!==r.state)throw Error("Invalid verification link.");
    const state=r.state;channel=new BroadcastChannel("ss-rank-link-"+state);let processing=false;
    channel.onmessage=async e=>{
     if(processing||!active()||e.data?.state!==state||e.data?.type!=="callback")return;processing=true;
     clearTimeout(timeout);status.textContent="Confirming your Roblox account…";
     try{
      if(e.data.error||typeof e.data.code!=="string")throw Error("Verification was cancelled. Try again.");
      const linkedData=await api({action:"finish",state,code:e.data.code});if(!active())return;
      if(linkedData?.linked!==true)throw Error("Account linking failed.");linked=linkedData;heading.textContent="Linked account: "+linked.username;status.textContent="Account verified. You can now check your own ranks.";
      channel?.postMessage({type:"done",state,ok:true});
     }catch(e){if(active())status.textContent=e.message;channel?.postMessage({type:"done",state,ok:false})}
     finally{busy=false;setTimeout(clearFlow,500);if(active())controls()}
    };
    timeout=setTimeout(()=>{clearFlow();busy=false;if(active()){status.textContent="Verification expired. Try again.";controls()}},10*60*1000);
    popup.location.href=url.href;status.textContent="Complete the Roblox authorisation in the new window. Keep this tab open.";
   }catch(e){clearFlow();busy=false;if(active()){status.textContent=e.message;controls()}}
  };
  window.addEventListener("pagehide",clearFlow,{once:true});
  controls();void load();
  return ()=>{if(active())void(linked?.linked?ranks():load())};
 }
 window.SilverGroupRanks={founderView,showMember,parseGroupId};
})();
