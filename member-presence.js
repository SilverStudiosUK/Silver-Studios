"use strict";
(()=>{
 const config=window.SILVER_BACKEND||{},base=String(config.url||"").replace(/\/$/,""),key=String(config.publishableKey||"");
 const colors=["crimson","blue","silver","green","purple","gold"],statuses=["Online","Away"];
 const namePattern=/^[A-Za-z0-9][A-Za-z0-9 _-]{0,30}[A-Za-z0-9]$/;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const button=(t,cls="")=>{const e=make("button",cls,t);e.type="button";return e};
 const select=(items)=>{const el=make("select");items.forEach(v=>{const o=make("option","",v[0].toUpperCase()+v.slice(1));o.value=v;el.append(o)});return el};
 const field=(t,input)=>{const l=make("label","presence-field");l.append(make("span","",t),input);return l};
 async function rpc(token,method,body={},keepalive=false){
  let u;try{u=new URL(base)}catch{throw Error("Service unavailable")}
  if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash||u.username||u.password||!key.startsWith("sb_publishable_")||!token)throw Error("Service unavailable");
  const r=await fetch(base+"/rest/v1/rpc/ss_presence_"+method,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),cache:"no-store",keepalive,signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("Service unavailable");
  return await r.json();
 }
 function create(token,onState=()=>{}){
  let closed=false,sharing=false,nonce=null,alias="",avatar="crimson",status="Online",message="",busy=false,pinging=false;
  let heartbeat=null,view=null,listTimer=null,queue=Promise.resolve();
  const enqueue=fn=>{const task=queue.then(fn);queue=task.catch(()=>{});return task};
  const stopTimer=()=>{clearInterval(heartbeat);heartbeat=null};
  const state=()=>{onState(sharing?status:"Private");if(view)view.update()};
  const refresh=()=>view?.refresh();
  async function start(){
   if(closed||sharing||busy)return;
   if(!namePattern.test(alias)){message="Choose a community nickname of 2–32 letters, numbers, spaces, underscores or hyphens.";state();return}
   busy=true;message="Enabling sharing…";const id=crypto.randomUUID();nonce=id;state();
   try{
    const result=await enqueue(()=>closed?null:rpc(token,"start",{p_nonce:id,p_display_name:alias,p_avatar:avatar,p_status:status}));
    if(closed)return;
    if(result?.active!==true)throw Error("Sharing unavailable");
    sharing=true;message="Your chosen nickname is visible in Members Online for this session.";
    heartbeat=setInterval(ping,60000);
   }catch{
    if(!closed){message="Could not confirm sharing. Your status is private locally; any temporary entry expires automatically.";nonce=null;void enqueue(()=>rpc(token,"stop",{p_nonce:id},true)).catch(()=>{});}
   }finally{busy=false;if(!closed){state();refresh()}}
  }
  async function ping(){
   if(closed||!sharing||!nonce||pinging||busy)return;
   pinging=true;const id=nonce,requested=status;
   try{
    const data=await enqueue(()=>closed||!sharing||nonce!==id?null:rpc(token,"ping",{p_nonce:id,p_status:requested}));
    if(closed||!sharing||nonce!==id)return;
    if(data?.active!==true){sharing=false;nonce=null;stopTimer();message="Sharing expired or was replaced by another session. Choose Show my status again to rejoin."}
    else message="Your chosen nickname is visible for this session.";
   }catch{if(!closed&&sharing&&nonce===id)message="Connection interrupted; your status may expire. Retrying automatically."}
   finally{pinging=false;if(!closed){state();refresh();if(sharing&&nonce===id&&status!==requested)void ping()}}
  }
  async function hide(){
   if(closed||busy||!nonce)return;
   const id=nonce;sharing=false;nonce=null;busy=true;stopTimer();message="Hiding your status…";state();
   try{await enqueue(()=>rpc(token,"stop",{p_nonce:id},true));if(!closed)message="Your status is private."}
   catch{if(!closed)message="Hidden locally. If the server could not be reached, the entry will expire automatically within about 2½ minutes."}
   finally{busy=false;if(!closed){state();refresh()}}
  }
  function unmount(){
   clearInterval(listTimer);listTimer=null;
   if(view){const old=view;view=null;old.root.replaceChildren()}
  }
  function close(){
   if(closed)return queue;
   closed=true;stopTimer();unmount();const id=nonce;nonce=null;sharing=false;onState("Private");
   return id?enqueue(()=>rpc(token,"stop",{p_nonce:id},true)).catch(()=>{}):queue;
  }
  function mount(root,active=()=>true){
   unmount();if(closed)return;
   root.replaceChildren();
   const shareCard=make("section","card presence-card"),head=make("div","presence-head");
   const intro=make("div");intro.append(make("h2","","Your visibility"),make("p","hint","Private by default. Choose whether to show your community nickname to other signed-in portal users."));
   const chip=make("span","presence-badge","Private");head.append(intro,chip);shareCard.append(head);
   const aliasInput=make("input");aliasInput.type="text";aliasInput.maxLength=32;aliasInput.minLength=2;aliasInput.placeholder="e.g. LondonPlayer";aliasInput.autocomplete="off";aliasInput.value=alias;
   const avatarInput=select(colors);avatarInput.value=avatar;
   const statusInput=select(statuses);statusInput.value=status;
   const inputs=make("div","presence-fields");inputs.append(field("Community nickname",aliasInput),field("Avatar colour",avatarInput),field("Status",statusInput));
   const preview=make("div","presence-avatar","?");preview.setAttribute("aria-hidden","true");
   const form=make("form","presence-form");const settings=make("div","presence-settings");settings.append(preview,inputs);
   const hint=make("p","hint","Use a game nickname, not your real name or contact details. Nicknames are not verified identities. Anyone who can sign in with Discord can view the list; Discord server membership is not checked.");
   const submit=button("Show my status","primary");submit.type="submit";const hideButton=button("Hide my status");
   const actions=make("div","presence-actions");actions.append(submit,hideButton);
   const feedback=make("p","presence-feedback");feedback.setAttribute("role","status");
   form.append(settings,hint,actions,feedback);shareCard.append(form);
   const counts=make("div","presence-counts");const totalValues={};
   for(const [label,key] of [["Visible members","total"],["Online","online"],["Away","away"]]){const card=make("div","card presence-count");const n=make("strong","","—");totalValues[key]=n;card.append(make("span","",label),n);counts.append(card)}
   const directory=make("section","card presence-card"),dirHead=make("div","presence-head"),dirTitle=make("div");
   dirTitle.append(make("h2","","Members online"),make("p","hint","Only people who choose to appear are listed. Status reflects this portal, not Discord."));
   const refreshButton=button("Refresh");dirHead.append(dirTitle,refreshButton);
   const searchForm=make("form","presence-search");const search=make("input");search.type="search";search.maxLength=32;search.placeholder="Search community nicknames";search.setAttribute("aria-label","Search community nicknames");
   const searchButton=button("Search");searchButton.type="submit";const clear=button("Clear");searchForm.append(search,searchButton,clear);
   const list=make("div","presence-list"),listNotice=make("p","hint");listNotice.setAttribute("role","status");
   directory.append(dirHead,searchForm,listNotice,list,make("p","hint presence-foot","Refreshes every 30 seconds while this tab is open. Sharing ends when you hide, sign out, or your session expires; closing the page may take up to about 2½ minutes to disappear."));
   root.append(shareCard,counts,directory);
   let fetching=false,term="",serial=0;
   const initials=n=>n.trim().slice(0,2).toUpperCase()||"?";
   const update=()=>{
    chip.textContent=sharing?status:"Private";chip.dataset.status=sharing?status:"Private";
    aliasInput.disabled=sharing||busy;avatarInput.disabled=sharing||busy;statusInput.disabled=busy;
    submit.hidden=sharing;submit.disabled=busy;hideButton.hidden=!sharing;hideButton.disabled=busy;
    feedback.textContent=message;preview.textContent=initials(alias);preview.dataset.color=avatar;
   };
   aliasInput.oninput=()=>{alias=aliasInput.value.trim();update()};avatarInput.onchange=()=>{avatar=avatarInput.value;update()};
   statusInput.onchange=()=>{status=statusInput.value;state();if(sharing)void ping()};
   form.onsubmit=e=>{e.preventDefault();void start()};hideButton.onclick=()=>void hide();
   const live=()=>!closed&&view?.update===update&&active()&&root.isConnected;
   async function load(){
    if(!live())return;
    const run=++serial;fetching=true;refreshButton.disabled=true;listNotice.textContent="Refreshing visible members…";
    try{
     const data=await rpc(token,"list",{p_search:term});
     if(!live()||run!==serial)return;
     if(!data||![data.online,data.away,data.matches].every(n=>Number.isSafeInteger(n)&&n>=0)||!Array.isArray(data.rows)||data.rows.length>60||data.rows.some(r=>!r||!namePattern.test(r.display_name)||!colors.includes(r.avatar)||!statuses.includes(r.status)))throw Error("Invalid data");
     totalValues.online.textContent=String(data.online);totalValues.away.textContent=String(data.away);totalValues.total.textContent=String(data.online+data.away);
     list.replaceChildren();
     for(const r of data.rows){
      const item=make("article","presence-person"),icon=make("div","presence-avatar",initials(r.display_name));icon.dataset.color=r.avatar;icon.setAttribute("aria-hidden","true");
      const name=make("strong","presence-name",r.display_name),badge=make("span","presence-badge",r.status);badge.dataset.status=r.status;item.append(icon,name,badge);list.append(item);
     }
     listNotice.textContent=data.rows.length?(data.matches>data.rows.length?"Showing "+data.rows.length+" of "+data.matches+" matches. Narrow your search.":"Showing "+data.rows.length+" visible "+(data.rows.length===1?"member":"members")+"."):(term?"No matching nicknames.":"No members are sharing their status right now.");
    }catch{
     if(live()&&run===serial){list.replaceChildren();Object.values(totalValues).forEach(e=>e.textContent="—");listNotice.textContent="Could not load the directory. Use Refresh to try again."}
    }finally{if(live()&&run===serial){fetching=false;refreshButton.disabled=false}}
   }
   searchForm.onsubmit=e=>{e.preventDefault();term=search.value.trim();list.replaceChildren();void load()};
   clear.onclick=()=>{search.value="";term="";list.replaceChildren();void load()};
   refreshButton.onclick=()=>void load();
   view={root,update,refresh:()=>{if(!fetching)void load()}};
   update();void load();listTimer=setInterval(()=>{if(document.visibilityState!=="hidden"&&!fetching)void load()},30000);
  }
  return {mount,unmount,refresh,close};
 }
 window.SilverPresence={create};
})();
