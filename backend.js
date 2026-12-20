"use strict";
(() => {
 const c=window.SILVER_BACKEND||{};
 const base=String(c.url||"").replace(/\/$/,"");
 const key=String(c.publishableKey||"");
 let valid=false;
 try {const u=new URL(base);valid=u.protocol==="https:"&&u.hostname.endsWith(".supabase.co")&&u.pathname==="/"&&!u.search&&!u.hash&&!u.username&&!u.password&&key.startsWith("sb_publishable_")} catch{}
 async function request(path,{method="GET",token,body,prefer,signal}={}){
  if(!valid)throw Error("Backend not configured. Complete the setup guide.");
  const headers={apikey:key,Accept:"application/json"};
  if(token)headers.Authorization="Bearer "+token;
  if(body!==undefined)headers["Content-Type"]="application/json";
  if(prefer)headers.Prefer=prefer;
  const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal});
  if(!response.ok) {
   let message="Request failed ("+response.status+").";
   try{const e=await response.json();message=e.message||e.msg||e.error_description||message}catch{}
   const error=new Error(message);error.status=response.status;throw error;
  }
  if(response.status===204)return null;
  const raw=await response.text();return raw?JSON.parse(raw):null;
 }
 const rowPath="/rest/v1/ss_site_content?id=eq.1&select=content,revision,updated_at";
 window.SilverAPI={
  configured:valid,
  get:async(signal)=>{const rows=await request(rowPath,{signal});if(!Array.isArray(rows)||rows.length!==1)throw Error("Website content row not found. Check setup.");return rows[0]},
  signIn:(email,password)=>request("/auth/v1/token?grant_type=password",{method:"POST",body:{email,password}}),
  recover:(email,redirect)=>request("/auth/v1/recover?redirect_to="+encodeURIComponent(redirect),{method:"POST",body:{email}}),
  user:token=>request("/auth/v1/user",{token}),
  updatePassword:(token,password)=>request("/auth/v1/user",{method:"PUT",token,body:{password}}),
  signOut:(token,scope="global")=>request("/auth/v1/logout?scope="+encodeURIComponent(scope),{method:"POST",token}),
  authorized:async(token,uid)=>{const rows=await request("/rest/v1/ss_admins?select=user_id&user_id=eq."+encodeURIComponent(uid),{token});return Array.isArray(rows)&&rows.some(r=>r.user_id===uid)},
  rank:async(token,uid)=>{const rows=await request("/rest/v1/ss_admins?select=rank&user_id=eq."+encodeURIComponent(uid),{token});const rank=rows?.[0]?.rank;if(!["Foundership","Ownership","Management"].includes(rank))throw Error("Access denied or permission upgrade not installed.");return rank},
  staffList:token=>request("/rest/v1/rpc/ss_staff_list",{method:"POST",token,body:{}}),
  staffSet:(token,uid,rank)=>request("/rest/v1/rpc/ss_staff_set",{method:"POST",token,body:{p_user_id:uid,p_rank:rank}}),
  activity:token=>request("/rest/v1/ss_activity?select=id,created_at,actor_id,actor_rank,action,sections,target_id,old_rank,new_rank,revision&order=id.desc&limit=100",{token}),
  publish:async(token,revision,content)=>{const rows=await request(rowPath+"&revision=eq."+encodeURIComponent(revision),{method:"PATCH",token,body:{content},prefer:"return=representation"});if(!Array.isArray(rows)||rows.length!==1)throw Error("Not saved. Access may have been removed or another admin published changes. Reload before trying again.");return rows[0]}
 };
 window.SilverContentValid=d=>!!(d&&typeof d==="object"&&d.links&&typeof d.links==="object"&&["roblox","discord","rules","support","appeals"].every(k=>typeof d.links[k]==="string")&&[["careers",["name","symbol","description","status","url"]],["leadership",["role","name","description"]],["rules",["title","detail"]],["updates",["tag","title","description","date","url"]]].every(([k,fields])=>Array.isArray(d[k])&&d[k].every(x=>x&&fields.every(f=>typeof x[f]==="string"))));
})();
