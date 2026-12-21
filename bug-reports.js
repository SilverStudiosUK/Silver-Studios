"use strict";
(()=>{
 const c=window.SILVER_BACKEND||{},base=String(c.url||"").replace(/\/$/,""),key=String(c.publishableKey||"");
 const categories=["Vehicles","Map / environment","UI / menus","Game mechanics","Performance","Other"];
 const impacts=["Minor","Disruptive","Unable to play"];
 const statuses=["Submitted","Investigating","Confirmed","Fix in progress","Resolved","Duplicate","Closed"];
 const terminal=s=>["Resolved","Duplicate","Closed"].includes(s);
 const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 const table="/rest/v1/ss_bug_reports",columns="id,member_id,category,title,description,steps,impact,status,staff_message,created_at,updated_at,revision";
 async function req(path,token,method="GET",body){
  if(!window.SilverAPI?.configured||!token)throw Error("Sign in first.");
  const headers={apikey:key,Authorization:"Bearer "+token,Accept:"application/json"};
  if(body!==undefined){headers["Content-Type"]="application/json";headers.Prefer="return=representation"}
  const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",referrerPolicy:"no-referrer"});
  if(!response.ok){
   let msg=response.status===401?"Your session expired. Sign in again.":response.status===403?"Access denied.":"Could not complete the request. Check the connection and setup.";
   try{const e=await response.json();if(e.code==="P0001"&&["Daily report limit reached (5 per 24 hours)","Open report limit reached (20)"].includes(e.message))msg=e.message}catch{}
   const err=Error(msg);err.status=response.status;throw err;
  }
  const raw=await response.text();return raw?JSON.parse(raw):null;
 }
 function list(token,{uid,status="All",offset=0}={}){
  if(uid!==undefined&&!uuid(uid))throw Error("Invalid member ID.");
  if(!["All","Active",...statuses].includes(status)||!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid report filter.");
  const p=new URLSearchParams({select:columns,order:"updated_at.desc,id.asc",limit:"25",offset:String(offset)});
  if(uid!==undefined)p.set("member_id","eq."+uid);
  if(status==="Active")p.set("status","not.in.(Resolved,Duplicate,Closed)");else if(status!=="All")p.set("status","eq."+status);
  return req(table+"?"+p,token);
 }
 async function create(token,input){
  const {category,impact}=input,title=String(input.title||"").trim(),description=String(input.description||"").trim(),steps=String(input.steps||"").trim();
  if(!categories.includes(category)||!impacts.includes(impact)||title.length<3||title.length>100||description.length<10||description.length>1500||steps.length>1000)throw Error("Check the title, description and selected fields.");
  const result=await req(table,token,"POST",{category,title,description,steps,impact});
  if(!Array.isArray(result)||result.length!==1)throw Error("Could not confirm the report was saved. Refresh before retrying.");
  return result[0];
 }
 async function review(token,row,status,message){
  if(!uuid(row.id)||!Number.isSafeInteger(row.revision)||row.revision<1||!statuses.includes(status)||typeof message!=="string"||message.length>500)throw Error("Invalid status or update.");
  const result=await req(table+"?id=eq."+encodeURIComponent(row.id)+"&revision=eq."+row.revision,token,"PATCH",{status,staff_message:message.trim()});
  if(!Array.isArray(result)||result.length!==1)throw Error("Not saved. Access may have changed or the report was updated. Reload and try again.");
  return result[0];
 }
 async function reporters(token,ids){if(!Array.isArray(ids)||ids.length>25||ids.some(id=>!uuid(id)))throw Error("Invalid report selection");return req("/rest/v1/rpc/ss_v2_bug_reporters",token,"POST",{p_ids:ids});}
 window.SilverBugs={categories,impacts,statuses,terminal,list,create,review,reporters};
})();
