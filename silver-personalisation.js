"use strict";
(()=>{
 const key="silver-studios.appearance.v1", profilePrefix="silver-studios.profile.v1.", root=document.documentElement;
 const themes={london:"London After Dark",midnight:"Midnight Black",silver:"Silver Edition (light)",crimson:"Crimson Red",blue:"Midnight Blue",black:"Pure Black",festive:"Festive Green",auto:"Match device"};
 const sizes={small:"Small",normal:"Standard",large:"Large",xl:"Extra large"};
 const accents={crimson:"#ef7085",blue:"#80aaf7",purple:"#bd9af8",green:"#75d8ae",gold:"#edc46e",silver:"#c5cbd6"};
 const palette={...accents,orange:"#ffad74"};
 const options={theme:themes,size:sizes,accent:{default:"Theme default",crimson:"Crimson",blue:"Blue",purple:"Purple",green:"Green",gold:"Gold",silver:"Silver",orange:"Orange"},font:{system:"System",readable:"Readable sans serif",serif:"Serif"},density:{normal:"Standard",compact:"Compact",spacious:"Spacious"},width:{normal:"Standard",wide:"Wide",focused:"Focused"},brightness:{normal:"Standard",dim:"Dim",bright:"Brighter"},blur:{none:"None",soft:"Soft",strong:"Strong"},surface:{normal:"Theme default",solid:"Solid"},clock:{auto:"Local default",h12:"12-hour",h24:"24-hour"},navigation:{normal:"Standard",compact:"Compact"},landing:{overview:"Overview",applications:"My applications",bugs:"Bug reports",updates:"Recent updates",apply:"Apply for a role"},widgetOrder:{activity:"Recent activity first",requests:"Latest requests first"},shortcutOrder:{applications:"Applications first",bugs:"Bug reports first"},staffNav:{normal:"Standard",compact:"Compact",collapsible:"Collapsible groups"},staffLanding:{overview:"Overview",announcement:"Announcements",handbook:"Staff handbook",meeting:"Meetings",task:"My tasks",training:"Training",requests:"Staff requests",disciplinary:"Disciplinary history"},caseOrder:{newest:"Newest first",oldest:"Oldest on current page"},historyRefresh:{"60":"Every minute","120":"Every 2 minutes","300":"Every 5 minutes"},adminNav:{normal:"Standard",compact:"Compact"},editorWidth:{normal:"Standard",wide:"Wide"}};
 const defaults={theme:"london",size:"normal",accent:"default",font:"system",density:"normal",width:"normal",brightness:"normal",blur:"none",surface:"normal",clock:"auto",motion:false,background:true,contrast:false,focus:false,seasonal:true,effects:true,performance:false,adminNav:"normal",editorWidth:"normal"};
 const portalDefaults={navigation:"normal",landing:"overview",widgetOrder:"activity",shortcutOrder:"applications",showStats:true,showActivity:true,showRequests:true,showShortcuts:true,applicationSummary:true,bugSummary:true,staffLanding:"overview",staffNav:"normal",caseOrder:"newest",historyRefresh:"60",announcementSummary:true,taskSummary:true,trainingSummary:true,meetingSummary:true,disciplineSummary:true};
 let currentUser=null, currentStaff=false;
 const profilePrefixSettings="silver-studios.portal-preferences.v2.";
 const banners={london:"London skyline",charcoal:"Charcoal",crimson:"Crimson",silver:"Silver"};
 const profileDefaults={nickname:"",bio:"",accent:"crimson",banner:"london"};
 const memory=new Map();
 const get=(k)=>{try{return memory.has(k)?memory.get(k):JSON.parse(localStorage.getItem(k)||"null")}catch{return memory.get(k)||null}};
 const put=(k,value)=>{memory.set(k,value);try{localStorage.setItem(k,JSON.stringify(value));return true}catch{return false}};
 const remove=(k)=>{memory.set(k,null);try{localStorage.removeItem(k);return true}catch{return false}};
 const valid=(o,k,fallback)=>typeof o==="string"&&Object.hasOwn(k,o)?o:fallback;
 const string=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
 const userKey=u=>typeof u?.id==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(u.id)?profilePrefix+u.id:null;
 const accountKey=()=>userKey(currentUser)?profilePrefixSettings+currentUser.id:null;
 function clean(raw,defs){const out={};for(const [k,f] of Object.entries(defs)){const v=raw?.[k];out[k]=typeof f==="boolean"?(typeof v==="boolean"?v:f):valid(v,options[k]||{},f)}return out}
 const readSettings=()=>clean(get(key),defaults);
 const portalPrefs=()=>clean(accountKey()?get(accountKey()):null,portalDefaults);
 const effectiveTheme=p=>p.theme==="auto"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"midnight":"silver"):p.theme;
 const formatDate=(value,zone)=>{const date=new Date(value);if(!Number.isFinite(date.getTime()))return "Unknown date";const clock=readSettings().clock;return date.toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",...(zone?{timeZone:zone}:{}),...(clock==="auto"?{}:{hour12:clock==="h12"})})};
 const readProfile=u=>{const k=userKey(u),p=(k&&get(k))||{};return {nickname:string(p.nickname,24),bio:string(p.bio,200),accent:valid(p.accent,accents,"crimson"),banner:valid(p.banner,banners,"london")}};
 const apply=()=>{const p=readSettings(),m=portalPrefs();
 const attrs={Theme:effectiveTheme(p),Size:p.size,Motion:p.motion||p.performance,Background:p.background&&!p.performance,Contrast:p.contrast,Accent:p.accent,Font:p.font,Density:p.density,Width:p.width,Brightness:p.brightness,Blur:p.blur,Surface:p.surface,Focus:p.focus,Seasonal:p.seasonal,Effects:p.effects&&!p.performance,AdminNav:p.adminNav,EditorWidth:p.editorWidth,MemberNav:m.navigation,StaffNav:m.staffNav,WidgetOrder:m.widgetOrder,ShortcutOrder:m.shortcutOrder,Stats:m.showStats,Activity:m.showActivity,Requests:m.showRequests,Shortcuts:m.showShortcuts,ApplicationSummary:m.applicationSummary,BugSummary:m.bugSummary,AnnouncementSummary:m.announcementSummary,TaskSummary:m.taskSummary,TrainingSummary:m.trainingSummary,MeetingSummary:m.meetingSummary,DisciplineSummary:m.disciplineSummary};
 for(const [k,v] of Object.entries(attrs)){const name="ss"+k;if(root.dataset[name]!==String(v))root.dataset[name]=String(v)}
 if(p.accent!=="default")root.style.setProperty("--ss-chosen-accent",palette[p.accent]);else root.style.removeProperty("--ss-chosen-accent");
 };
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const button=(txt,cls="ss-btn")=>{const b=el("button",cls,txt);b.type="button";return b};
 const status=(node,saved,action="Saved")=>{node.textContent=saved?action+" on this browser.":action+" for this visit only; browser storage is unavailable."};
 const select=(name,options,value)=>{const wrap=el("label","ss-field"),title=el("span","ss-label",name),input=el("select");for(const [k,v] of Object.entries(options)){const o=el("option","",v);o.value=k;input.append(o)}input.value=value;wrap.append(title,input);return [wrap,input]};
 const toggle=(name,desc,value)=>{const wrap=el("label","ss-toggle"),copy=el("span"),input=el("input");input.type="checkbox";input.checked=value;copy.append(el("strong","",name),el("small","",desc));wrap.append(copy,input);return [wrap,input]};
 function settingsView(container,initial="Appearance"){
   const admin=!!document.querySelector("#dashboard:not([hidden])")&&!!document.querySelector("body.ss-v2-admin");
   const member=!!accountKey(),staff=member&&currentStaff;
   const groups=["Appearance","Layout","Accessibility","Performance",...(member?["Dashboard","Update summaries","Privacy"]:[]),...(staff?["Staff Hub"]:[]),...(admin?["Staff Portal"]:[])];
   let active=groups.includes(initial)?initial:groups[0];
   const frame=el("div","ss-centre"),nav=el("div","ss-centre-nav"),main=el("div","ss-centre-main"),msg=el("p","ss-status");msg.setAttribute("role","status");nav.setAttribute("role","group");nav.setAttribute("aria-label","Settings categories");
   const footer=el("div","ss-centre-footer"),reset=button("Reset this category","ss-btn");
   footer.append(reset,msg);frame.append(nav,main,footer);container.replaceChildren(frame);
   const tabButtons=new Map();for(const name of groups){const b=button(name,"ss-category");b.onclick=()=>{active=name;render();};nav.append(b);tabButtons.set(name,b)}
   const set=(k,v,isPortal=false)=>{const kstore=isPortal?accountKey():key;if(!kstore)return;const prev=isPortal?portalPrefs():readSettings();const ok=put(kstore,{...prev,[k]:v});apply();status(msg,ok);window.dispatchEvent(new Event("ss-preferences-changed"));};
   function render(){
    const p=readSettings(),m=portalPrefs(),fields=el("div","ss-fields");main.replaceChildren(el("h2","",active),fields);
    for(const [name,b] of tabButtons)b.setAttribute("aria-pressed",String(name===active));
    const addSelect=(k,label,isPortal=false)=>{const [row,i]=select(label,options[k],(isPortal?m:p)[k]);i.onchange=()=>set(k,i.value,isPortal);fields.append(row)};
    const addToggle=(k,label,description,isPortal=false)=>{const [row,i]=toggle(label,description,(isPortal?m:p)[k]);i.onchange=()=>set(k,i.checked,isPortal);fields.append(row)};
    const explain=t=>fields.append(el("p","ss-note",t));
    const keys=[];
    const sel=(k,l,portal=false)=>{keys.push([k,portal]);addSelect(k,l,portal)};
    const tog=(k,l,desc,portal=false)=>{keys.push([k,portal]);addToggle(k,l,desc,portal)};
    if(active==="Appearance"){
     explain("Changes apply instantly on this browser.");
     const grid=el("div","ss-theme-grid");const previews={london:["#171921","#ff667d"],midnight:["#11141b","#a3b1ca"],silver:["#e9edf5","#a01b35"],crimson:["#321522","#ff8094"],blue:["#101e35","#86b9ff"],black:["#080808","#d5d5d5"],festive:["#142d24","#f3c77a"],auto:["#596579","#dce5ef"]};
     for(const [k,l] of Object.entries(themes)){const [bg,accent]=previews[k],b=button("","ss-theme-choice"),preview=el("span","ss-theme-preview");preview.style.setProperty("--preview-bg",bg);preview.style.setProperty("--preview-accent",accent);preview.setAttribute("aria-hidden","true");preview.append(el("i"),el("i"),el("i"));b.append(preview,el("span","",l));b.setAttribute("aria-pressed",String(p.theme===k));b.onclick=()=>{set("theme",k);render();grid.querySelector('[aria-pressed="true"]')?.focus()};grid.append(b)}
     fields.append(grid);keys.push(["theme",false]);sel("accent","Accent colour");sel("brightness","Background brightness");sel("blur","Background blur");sel("surface","Panel style");
    }else if(active==="Layout"){
     sel("density","Content spacing");sel("width","Page width");sel("clock","Date and time format");explain("Time format applies to dates in the Members Portal and Staff Hub. Existing records and release times are not changed.");
    }else if(active==="Accessibility"){
     sel("size","Text size");sel("font","Font");tog("motion","Reduce motion","Minimise animation and smooth scrolling.");tog("contrast","High contrast","Solid high-contrast surfaces; overrides other theme colours.");tog("focus","Enhanced keyboard focus","Highlight keyboard navigation more clearly.");
    }else if(active==="Performance"){
     tog("performance","Lightweight mode","Hide scenery and seasonal effects, and reduce motion. Does not change API polling.");tog("background","Show background scenery","Keep the existing London imagery behind pages.");tog("seasonal","Allow published seasonal themes","Applies when London After Dark is selected.");tog("effects","Allow seasonal effects","Snow, fog and confetti when enabled by the published theme.");explain("Your device's reduced-motion setting and existing seasonal controls still take priority.");
    }else if(active==="Dashboard"){
     sel("landing","Open Members Portal on",true);sel("navigation","Navigation density",true);sel("widgetOrder","Dashboard section order",true);sel("shortcutOrder","Quick action order",true);
     tog("showStats","Dashboard statistics","Show request counters on the overview.",true);tog("showShortcuts","Quick actions","Show common actions on the overview.",true);tog("showActivity","Recent activity","Show the recent activity preview.",true);tog("showRequests","Latest requests","Show the request preview.",true);
    }else if(active==="Update summaries"){
     explain("These preferences only control summaries within your dashboard. No push notifications, emails or additional background requests are sent.");
     tog("applicationSummary","Application summary","Show the active applications count.",true);tog("bugSummary","Bug report summary","Show the open bugs count.",true);
     if(staff){tog("announcementSummary","Staff announcement preview","Show latest staff announcements on the Staff Hub overview.",true);tog("taskSummary","Task summary","Show open tasks on the Staff Hub overview.",true);tog("trainingSummary","Training summary","Show training on the Staff Hub overview.",true);tog("meetingSummary","Meeting summary","Show meetings on the Staff Hub overview.",true);tog("disciplineSummary","Disciplinary summary","Show the case totals when you open your own disciplinary history.",true)}
    }else if(active==="Privacy"){
     explain("Profile details and dashboard preferences remain local. Presence visibility is managed by the existing Members Online feature.");
     for(const [label,page] of [["Edit local profile","profile"],["Manage online visibility","membersOnline"],["My account","account"]]){const b=button(label);b.onclick=()=>{container.closest("dialog")?.close();document.querySelector('.mp-nav button[data-page="'+page+'"]')?.click()};fields.append(b)}
    }else if(active==="Staff Hub"){
     sel("staffLanding","Open Staff Hub on",true);sel("staffNav","Navigation style",true);sel("caseOrder","Disciplinary record order",true);sel("historyRefresh","Open history refresh frequency",true);explain("Starting page and refresh choices apply the next time you open Staff Hub. Staff-role verification is still checked every minute. Sorting applies only to the currently loaded page.");
    }else if(active==="Staff Portal"){
     sel("adminNav","Editor navigation density");sel("editorWidth","Editing workspace width");explain("These are local display preferences. Publication, staff permissions and security settings are unchanged.");
    }
    reset.hidden=!keys.length;reset.onclick=()=>{const a=readSettings(),b=portalPrefs(),ak=accountKey();let ok=true,device=false,account=false;for(const [k,isPortal] of keys){if(isPortal){b[k]=portalDefaults[k];account=true}else{a[k]=defaults[k];device=true}}if(device)ok=put(key,a)&&ok;if(account&&ak)ok=put(ak,b)&&ok;apply();render();status(msg,ok,"Defaults restored");reset.focus();window.dispatchEvent(new Event("ss-preferences-changed"))};
   }
   render();
 }
 function setStaff(ok){const changed=currentStaff!==!!ok;currentStaff=!!ok;if(changed){const panel=document.querySelector("#settings-panel:not([hidden])");if(panel)settingsView(panel);const dialog=document.querySelector("#ss-settings-dialog[open] .ss-dialog-body");if(dialog)settingsView(dialog)}}
 function applyProfile(user){currentUser=user;apply();const dash=document.querySelector("#member-dashboard");if(dash)dash.style.setProperty("--ss-profile-accent",accents[readProfile(user).accent])}
 function clearProfile(){currentUser=null;currentStaff=false;apply();const dialog=document.querySelector("#ss-settings-dialog[open]");if(dialog)dialog.close();document.querySelector("#member-dashboard")?.style.removeProperty("--ss-profile-accent")}
 function profileView(container,user){
   const k=userKey(user);if(!k){container.textContent="Sign in to personalise your profile.";return}
   const p=readProfile(user),grid=el("div","ss-profile-grid"),preview=el("div","ss-card ss-preview"),cover=el("div","ss-profile-banner"),info=el("div","ss-profile-info"),avatar=el("div","ss-avatar","SS"),heading=el("h2"),bio=el("p","ss-bio");
   const raw=user.user_metadata?.avatar_url;try{const url=new URL(raw);if(url.protocol==="https:"&&url.hostname==="cdn.discordapp.com"&&/^\/avatars\/\d+\/[A-Za-z0-9_.-]+$/.test(url.pathname)){const img=el("img");img.alt="";img.referrerPolicy="no-referrer";img.src=url.href;img.onerror=()=>img.remove();avatar.append(img)}}catch{}
   const card=el("div","ss-card"),form=el("form","ss-profile-form"),note=el("p","ss-note","Only visible on your own dashboard. Keep real names, contact details and other personal information out of these fields. Local profile changes do not affect Discord, Roblox, staff ranks or application records.");
   const nick=el("input"),nickLabel=el("label","ss-field","Dashboard nickname (optional)");nick.maxLength=24;nick.value=p.nickname;nick.placeholder="Choose a nickname";nickLabel.append(nick);
   const description=el("textarea"),bioLabel=el("label","ss-field","About my roleplay (optional)");description.maxLength=200;description.value=p.bio;description.placeholder="Your favourite in-game activities…";bioLabel.append(description);
   const [colour,colourInput]=select("Profile accent",{crimson:"Crimson",blue:"Blue",purple:"Purple",green:"Green",gold:"Gold",silver:"Silver"},p.accent),[banner,bannerInput]=select("Profile banner",banners,p.banner);
   const actions=el("div","ss-actions"),save=button("Save profile","ss-btn ss-primary");save.type="submit";const reset=button("Reset profile");const msg=el("p","ss-status");msg.setAttribute("role","status");
   const draft=()=>({nickname:string(nick.value,24),bio:string(description.value,200),accent:valid(colourInput.value,accents,"crimson"),banner:valid(bannerInput.value,banners,"london")});
   const update=()=>{const v=draft();heading.textContent=v.nickname||"Your local profile";bio.textContent=v.bio||"Your roleplay bio will appear here.";cover.dataset.banner=v.banner;preview.style.setProperty("--ss-profile-accent",accents[v.accent]);avatar.firstChild.textContent=v.nickname?Array.from(v.nickname).slice(0,2).join("").toUpperCase():"SS"};
   for(const n of [nick,description,colourInput,bannerInput]){n.addEventListener("input",update);n.addEventListener("change",update)}
   form.onsubmit=e=>{e.preventDefault();const ok=put(k,draft());applyProfile(user);status(msg,ok);update()};
   reset.onclick=()=>{const ok=remove(k);nick.value="";description.value="";colourInput.value=profileDefaults.accent;bannerInput.value=profileDefaults.banner;update();applyProfile(user);status(msg,ok,"Profile reset")};
   info.append(avatar,heading,bio);preview.append(cover,info);actions.append(save,reset);form.append(nickLabel,bioLabel,colour,banner,actions,msg);card.append(el("h2","","Edit profile"),note,form);grid.append(preview,card);container.replaceChildren(grid);update();
 }
 apply();
 window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",apply);
 window.addEventListener("storage",e=>{if(e.key===key||e.key===accountKey()||e.key===null){if(e.key===null)memory.clear();else memory.delete(e.key);apply();const panel=document.querySelector("#settings-panel:not([hidden])");if(panel)settingsView(panel);const dialog=document.querySelector("#ss-settings-dialog[open] .ss-dialog-body");if(dialog)settingsView(dialog)}});
 function install(){
   const nav=document.querySelector("#navigation"),memberHeader=document.querySelector(".mp-header"),adminHeader=document.querySelector("body.ss-v2-admin>header");if(!nav&&!memberHeader&&!adminHeader)return;
   const opener=button("⚙ Settings","ss-settings-trigger ss-btn");opener.setAttribute("aria-haspopup","dialog");
   const dialog=el("dialog","ss-dialog");dialog.id="ss-settings-dialog";dialog.setAttribute("aria-labelledby","ss-settings-title");
   const top=el("div","ss-dialog-head"),title=el("h2","","Personalisation Centre");title.id="ss-settings-title";const close=button("Close");const body=el("div","ss-dialog-body");
   top.append(title,close);dialog.append(top,body);document.body.append(dialog);
   close.onclick=()=>dialog.close();dialog.addEventListener("close",()=>opener.focus());
   opener.onclick=()=>{settingsView(body);dialog.showModal()};
   if(nav)nav.append(opener);else{const header=memberHeader||adminHeader,group=el("div","ss-header-actions");const back=header.querySelector(".site-link");if(back)group.append(back);group.append(opener);header.append(group)}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();
 window.SilverPersonalisation={settingsView,profileView,applyProfile,clearProfile,setStaff,portalPrefs,formatDate,nickname:u=>readProfile(u).nickname};
})();
