"use strict";
(()=>{
 const c=window.SILVER_BACKEND||{},base=String(c.url||"").replace(/\/$/,""),key=String(c.publishableKey||"");
 const states=["Draft","Open","Closed","Archived"],types={short:"Short answer",long:"Paragraph",choice:"Multiple choice",dropdown:"Dropdown"};
 const statuses=["Received","Under review","Interview required","Awaiting decision","Accepted","Rejected","Withdrawn"];
 const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
 const formCols="id,title,description,state,questions,version,updated_at",subCols="id,form_id,form_version,member_id,answers,form_snapshot,status,staff_message,revision,created_at,updated_at";
 const forms="/rest/v1/ss_application_forms",subs="/rest/v1/ss_application_submissions";
 async function req(path,token,method="GET",body){
  if(!window.SilverAPI?.configured||!token)throw Error("Sign in first.");
  const headers={apikey:key,Authorization:"Bearer "+token,Accept:"application/json"};
  if(body!==undefined){headers["Content-Type"]="application/json";headers.Prefer="return=representation"}
  const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",referrerPolicy:"no-referrer"});
  if(!response.ok){
   let msg=response.status===401?"Session expired. Sign in again.":response.status===403?"Access denied.":"Request failed. Check your connection and application setup.";
   try{const e=await response.json();if(e.code==="23505")msg="An active application already exists for this form.";if(e.code==="P0001"&&["Daily application limit reached (5 per 24 hours)","Active application limit reached (10)","Form changed or closed. Reload before applying.","Complete every required question","Open forms require at least one question"].includes(e.message))msg=e.message}catch{}
   const err=Error(msg);err.status=response.status;throw err;
  }
  const raw=await response.text();return raw?JSON.parse(raw):null;
 }
 const params=(cols,offset)=>{if(!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid page");return new URLSearchParams({select:cols,order:"updated_at.desc,id.asc",limit:"25",offset:String(offset)})};
 function listForms(token,{published=false,offset=0}={}){const p=params(formCols,offset);if(published)p.set("state","in.(Open,Closed)");return req(forms+"?"+p,token)}
 function list(token,{uid,status="All",offset=0}={}){const p=params(subCols,offset);if(uid!==undefined){if(!uuid(uid))throw Error("Invalid portal ID");p.set("member_id","eq."+uid)}if(status==="Active")p.set("status","in.(Received,Under review,Interview required,Awaiting decision)");else if(statuses.includes(status))p.set("status","eq."+status);else if(status!=="All")throw Error("Invalid filter");return req(subs+"?"+p,token)}
 const one=rows=>{if(!Array.isArray(rows)||rows.length!==1)throw Error("Not confirmed. Refresh before retrying; another staff member may have made a change.");return rows[0]};
 const versionFilter=(id,v,field)=>{if(!uuid(id)||!Number.isSafeInteger(v)||v<1)throw Error("Invalid record");return "?id=eq."+id+"&"+field+"=eq."+v};
 function cleanForm(f){
  const title=f.title.trim(),description=f.description.trim(),state=f.state;
  if(title.length<3||title.length>100||description.length>1500||!states.includes(state)||!Array.isArray(f.questions)||f.questions.length>100||state==="Open"&&!f.questions.length)throw Error("Check title, description, state and question count. Open forms need at least one question.");
  const ids=new Set(),questions=f.questions.map((q,i)=>{
   const label=q.label.trim(),options=["choice","dropdown"].includes(q.type)?q.options.map(v=>v.trim()).filter(Boolean):[];
   if(!uuid(q.id)||ids.has(q.id)||!label||label.length>250||!Object.hasOwn(types,q.type)||typeof q.required!=="boolean"||(["choice","dropdown"].includes(q.type)&&(options.length<2||options.length>20||new Set(options).size!==options.length||options.some(v=>v.length>150))))throw Error("Check question "+(i+1)+". Choice questions need 2–20 unique options.");
   ids.add(q.id);return {id:q.id,label,type:q.type,required:q.required,options};
  });return {title,description,state,questions};
 }
 async function saveForm(token,f){const data=cleanForm(f);return one(await req(forms+(f.id?versionFilter(f.id,f.version,"version"):""),token,f.id?"PATCH":"POST",data))}
 async function submit(token,f,answers){if(!uuid(f.id)||!Number.isSafeInteger(f.version)||f.state!=="Open")throw Error("Form is not open.");return one(await req(subs,token,"POST",{form_id:f.id,form_version:f.version,answers}))}
 async function review(token,r,status,message){if(!statuses.includes(status)||typeof message!=="string"||message.length>500)throw Error("Check status and feedback.");return one(await req(subs+versionFilter(r.id,r.revision,"revision"),token,"PATCH",{status,staff_message:message.trim()}))}
 function element(tag,cls,t){const e=document.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=t;return e}
 function field(question,prefix){
  const wrap=element("div","application-question"),label=element("label","",question.label+(question.required?" *":"")),id=prefix+"-"+question.id;
  let input;
  if(question.type==="choice"){const group=element("fieldset");group.append(element("legend","",label.textContent));question.options.forEach((v,i)=>{const lab=element("label","application-radio"),radio=element("input");radio.type="radio";radio.name=id;radio.value=v;radio.required=question.required;lab.append(radio,element("span","",v));group.append(lab)});wrap.append(group);return {wrap,value:()=>group.querySelector("input:checked")?.value||""}}
  if(question.type==="dropdown"){input=element("select");const blank=element("option","","Select an option");blank.value="";input.append(blank);for(const v of question.options){const o=element("option","",v);o.value=v;input.append(o)}}else{input=element(question.type==="long"?"textarea":"input");input.maxLength=question.type==="long"?2000:250}
  label.htmlFor=id;input.id=id;input.required=question.required;wrap.append(label,input);return {wrap,value:()=>input.value.trim()};
 }
 function answersView(r){const d=element("details","application-answers");d.append(element("summary","","Submitted answers"));for(const q of r.form_snapshot.questions){d.append(element("strong","",q.label),element("p","",r.answers[q.id]||"Not answered"))}return d}
 window.SilverApplications={states,types,statuses,listForms,list,saveForm,submit,review,cleanForm,field,answersView};
})();
