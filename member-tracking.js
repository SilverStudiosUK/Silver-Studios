"use strict";
(() => {
 const config=window.SILVER_BACKEND||{};
 const base=String(config.url||"").replace(/\/$/,""),key=String(config.publishableKey||"");
 const configured=Boolean(window.SilverAPI?.configured);
 const stages={
  Application:["Received","Under review","Interview required","Awaiting decision","Accepted","Rejected","Withdrawn"],
  Appeal:["Received","Under review","Awaiting information","Awaiting decision","Granted","Denied","Closed"]
 };
 const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 const terminal=s=>["Accepted","Rejected","Withdrawn","Granted","Denied","Closed"].includes(s);
 const columns="id,member_id,kind,title,status,message,created_at,updated_at,revision";
 async function request(path,opts={}){
  if(!configured)throw Error("Portal not configured.");
  const headers={apikey:key,Accept:"application/json"};
  if(opts.token)headers.Authorization="Bearer "+opts.token;
  if(opts.body!==undefined)headers["Content-Type"]="application/json";
  if(opts.prefer)headers.Prefer=opts.prefer;
  const res=await fetch(base+path,{method:opts.method||"GET",headers,body:opts.body===undefined?undefined:JSON.stringify(opts.body),cache:"no-store",referrerPolicy:"no-referrer"});
  if(!res.ok){const e=Error(res.status===401?"Your session expired. Sign in again.":res.status===403?"Access denied.":"Request failed. Check your connection and portal setup.");e.status=res.status;throw e}
  const raw=await res.text();return raw?JSON.parse(raw):null;
 }
 const table="/rest/v1/ss_member_requests";
 function lookup(token,uid,offset=0){if(!uuid(uid))throw Error("Enter a valid member portal ID.");return request(table+"?select="+columns+"&member_id=eq."+encodeURIComponent(uid)+"&order=updated_at.desc,id.asc&limit=25&offset="+offset,{token})}
 async function save(token,row,existing){
  const {member_id,kind,title,status,message}=row;
  if(!uuid(member_id)||!stages[kind]?.includes(status)||typeof title!=="string"||!title.trim()||title.length>100||typeof message!=="string"||message.length>500)throw Error("Check the required tracking fields.");
  const result=existing?await request(table+"?id=eq."+encodeURIComponent(existing.id)+"&revision=eq."+encodeURIComponent(existing.revision),{token,method:"PATCH",body:{status,message},prefer:"return=representation"}):await request(table,{token,method:"POST",body:{member_id,kind,title,status,message},prefer:"return=representation"});
  if(!Array.isArray(result)||result.length!==1)throw Error("Not saved. Access may have changed or another staff member updated this record. Search again.");
  return result[0];
 }
 // PKCE: only a temporary verifier is held in session storage; access tokens remain in memory.
 const verifierKey="silver-member-pkce-v1";
 async function login(){
  if(!configured)throw Error("Portal not configured.");
  const random=crypto.getRandomValues(new Uint8Array(32));
  const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const verifier=b64(random),challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
  sessionStorage.setItem(verifierKey,verifier);
  const url=new URL(base+"/auth/v1/authorize");
  url.search=new URLSearchParams({provider:"discord",redirect_to:location.origin+location.pathname,code_challenge:challenge,code_challenge_method:"s256",scopes:"identify email"}).toString();
  location.assign(url.href);
 }
 async function exchange(code){
  const verifier=sessionStorage.getItem(verifierKey);sessionStorage.removeItem(verifierKey);
  if(!verifier)throw Error("Sign-in expired. Start again in this tab.");
  return request("/auth/v1/token?grant_type=pkce",{method:"POST",body:{auth_code:code,code_verifier:verifier}});
 }
 window.SilverTracking={configured,stages,uuid,terminal,lookup,save,login,exchange,clearVerifier:()=>sessionStorage.removeItem(verifierKey)};
})();
