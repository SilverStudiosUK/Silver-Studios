"use strict";
(()=>{
 const key="silver-studios.appearance.v1", profilePrefix="silver-studios.profile.v1.", root=document.documentElement;
 const defaults={theme:"london",size:"normal",motion:false,background:true,contrast:false};
 const themes={london:"London After Dark",midnight:"Midnight Black",silver:"Silver Edition",crimson:"Crimson Red"};
 const sizes={normal:"Standard",large:"Large",xl:"Extra large"};
 const accents={crimson:"#ef7085",blue:"#80aaf7",purple:"#bd9af8",green:"#75d8ae",gold:"#edc46e",silver:"#c5cbd6"};
 const banners={london:"London skyline",charcoal:"Charcoal",crimson:"Crimson",silver:"Silver"};
 const profileDefaults={nickname:"",bio:"",accent:"crimson",banner:"london"};
 const memory=new Map();
 const get=(k)=>{try{return memory.has(k)?memory.get(k):JSON.parse(localStorage.getItem(k)||"null")}catch{return memory.get(k)||null}};
 const put=(k,value)=>{memory.set(k,value);try{localStorage.setItem(k,JSON.stringify(value));return true}catch{return false}};
 const remove=(k)=>{memory.set(k,null);try{localStorage.removeItem(k);return true}catch{return false}};
 const valid=(o,k,fallback)=>typeof o==="string"&&Object.hasOwn(k,o)?o:fallback;
 const string=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
 const readSettings=()=>{const s=get(key)||{};return {theme:valid(s.theme,themes,"london"),size:valid(s.size,sizes,"normal"),motion:s.motion===true,background:s.background!==false,contrast:s.contrast===true}};
 const userKey=u=>typeof u?.id==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(u.id)?profilePrefix+u.id:null;
 const readProfile=u=>{const k=userKey(u),p=(k&&get(k))||{};return {nickname:string(p.nickname,24),bio:string(p.bio,200),accent:valid(p.accent,accents,"crimson"),banner:valid(p.banner,banners,"london")}};
 const apply=()=>{const p=readSettings();root.dataset.ssTheme=p.theme;root.dataset.ssSize=p.size;root.dataset.ssMotion=String(p.motion);root.dataset.ssBackground=String(p.background);root.dataset.ssContrast=String(p.contrast)};
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const button=(txt,cls="ss-btn")=>{const b=el("button",cls,txt);b.type="button";return b};
 const status=(node,saved,action="Saved")=>{node.textContent=saved?action+" on this browser.":action+" for this visit only; browser storage is unavailable."};
 const select=(name,options,value)=>{const wrap=el("label","ss-field"),title=el("span","ss-label",name),input=el("select");for(const [k,v] of Object.entries(options)){const o=el("option","",v);o.value=k;input.append(o)}input.value=value;wrap.append(title,input);return [wrap,input]};
 const toggle=(name,desc,value)=>{const wrap=el("label","ss-toggle"),copy=el("span"),input=el("input");input.type="checkbox";input.checked=value;copy.append(el("strong","",name),el("small","",desc));wrap.append(copy,input);return [wrap,input]};
 function settingsView(container){
   const p=readSettings(),card=el("div","ss-card"),intro=el("p","ss-note","Your appearance preferences are saved on this browser for the public website and Members Portal. No account is required.");
   const [theme,themeInput]=select("Website theme",themes,p.theme),[size,sizeInput]=select("Text size",sizes,p.size);
   const [motion,motionInput]=toggle("Reduce motion","Minimise animations and smooth scrolling.",p.motion),[background,bgInput]=toggle("Show background images","Keep the London scenery behind your pages.",p.background),[contrast,contrastInput]=toggle("High contrast","Use solid surfaces and stronger text contrast.",p.contrast);
   const controls=el("div","ss-fields");controls.append(theme,size,motion,background,contrast);
   const msg=el("p","ss-status");msg.setAttribute("role","status");
   const reset=button("Reset to defaults");const save=()=>{const ok=put(key,{theme:themeInput.value,size:sizeInput.value,motion:motionInput.checked,background:bgInput.checked,contrast:contrastInput.checked});apply();status(msg,ok)};
   for(const n of [themeInput,sizeInput,motionInput,bgInput,contrastInput])n.addEventListener("change",save);
   reset.onclick=()=>{const ok=remove(key);apply();settingsView(container);const next=container.querySelector(".ss-status");status(next,ok,"Defaults restored");container.querySelector(".ss-reset").focus()};
   reset.classList.add("ss-reset");card.append(intro,controls,reset,msg);container.replaceChildren(card);
 }
 function applyProfile(user){const dash=document.querySelector("#member-dashboard");if(dash)dash.style.setProperty("--ss-profile-accent",accents[readProfile(user).accent])}
 function clearProfile(){document.querySelector("#member-dashboard")?.style.removeProperty("--ss-profile-accent")}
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
 window.addEventListener("storage",e=>{if(e.key===key||e.key===null){memory.delete(key);apply();const panel=document.querySelector("#settings-panel:not([hidden])");if(panel)settingsView(panel);const dialog=document.querySelector("#ss-settings-dialog[open] .ss-dialog-body");if(dialog)settingsView(dialog)}});
 function install(){
   const nav=document.querySelector("#navigation"),memberHeader=document.querySelector(".mp-header");if(!nav&&!memberHeader)return;
   const opener=button("⚙ Settings","ss-settings-trigger ss-btn");opener.setAttribute("aria-haspopup","dialog");
   const dialog=el("dialog","ss-dialog");dialog.id="ss-settings-dialog";dialog.setAttribute("aria-labelledby","ss-settings-title");
   const top=el("div","ss-dialog-head"),title=el("h2","","Website settings");title.id="ss-settings-title";const close=button("Close");const body=el("div","ss-dialog-body");
   top.append(title,close);dialog.append(top,body);document.body.append(dialog);
   close.onclick=()=>dialog.close();dialog.addEventListener("close",()=>opener.focus());
   opener.onclick=()=>{settingsView(body);dialog.showModal()};
   if(nav)nav.append(opener);else{const group=el("div","ss-header-actions");const back=memberHeader.querySelector(".site-link");if(back)group.append(back);group.append(opener);memberHeader.append(group)}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();
 window.SilverPersonalisation={settingsView,profileView,applyProfile,clearProfile,nickname:u=>readProfile(u).nickname};
})();
