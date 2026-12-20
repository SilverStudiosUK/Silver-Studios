// Load published content before the existing app.js starts.
// The public server indicator is manually maintained by the Staff Portal.
(()=>{
 const states={
   "Open":{color:"#75e2aa",bg:"#132d23",description:"Project London is open."},
   "Closed":{color:"#ff929e",bg:"#351d22",description:"Project London is currently closed."},
   "Maintenance":{color:"#f6c66b",bg:"#302719",description:"Project London is undergoing maintenance."},
   "In development":{color:"#adc5ff",bg:"#202840",description:"Project London is in development."},
   "Opening soon":{color:"#f6c66b",bg:"#302719",description:"Check back for an opening announcement."},
   "Not announced":{color:"#c0c3cd",bg:"#24262d",description:"The studio has not announced a server status yet."},
   "Status unavailable":{color:"#c0c3cd",bg:"#24262d",description:"Could not retrieve the latest status. Please try again later."}
 };
 function make(tag, cls, value){const el=document.createElement(tag);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el}
 function renderStatus(value,unavailable){
  const main=document.querySelector("main");if(!main)return;
  const valid=value&&typeof value.state==="string"&&Object.hasOwn(states,value.state)&&value.state!=="Status unavailable";
  const state=unavailable?"Status unavailable":valid?value.state:"Not announced";
  const info=states[state];
  const detail=!unavailable&&valid&&typeof value.message==="string"&&value.message.trim()?value.message.trim().slice(0,300):info.description;
  const style=make("style");style.textContent=`
  .ss-status{display:flex;align-items:center;justify-content:space-between;gap:18px;border:1px solid #34363e;border-radius:8px;margin-top:24px;padding:16px 20px;background:#15171c;color:#f0f1f5}
  .ss-status-title{display:block;font-size:.8rem;font-weight:750;letter-spacing:.10em;text-transform:uppercase;color:#acafb9;margin:0 0 4px}
  .ss-status-message{margin:0;font-size:.93rem;color:#d2d4dc;white-space:pre-wrap;overflow-wrap:anywhere}
  .ss-status-pill{display:inline-flex;align-items:center;gap:9px;padding:7px 12px;border-radius:6px;border:1px solid currentColor;font-size:.85rem;font-weight:750;flex-shrink:0}
  .ss-status-dot{width:9px;height:9px;border-radius:100%;background:currentColor;display:inline-block}
  @media(max-width:520px){.ss-status{align-items:flex-start;flex-direction:column;gap:12px;padding:14px;margin-top:16px}}
  `;document.head.append(style);
  const card=make("section","ss-status");card.setAttribute("aria-label","Project London server status");
  const body=make("div");body.append(make("span","ss-status-title","Project London • Server status"),make("p","ss-status-message",detail));
  const badge=make("span","ss-status-pill");badge.style.color=info.color;badge.style.backgroundColor=info.bg;
  const dot=make("span","ss-status-dot");dot.setAttribute("aria-hidden","true");badge.append(dot,make("span","",state));
  card.append(body,badge);main.prepend(card);
 }
 (async()=>{
  let timer,unavailable=true,value;
  try{
   if(window.SilverAPI?.configured){
    const controller=new AbortController();
    timer=setTimeout(()=>controller.abort(),5000);
    const row=await window.SilverAPI.get(controller.signal);
    if(window.SilverContentValid(row.content)){
     window.SILVER_CONFIG=row.content;value=row.content.serverStatus;unavailable=false;
    }else if(row.content===null){unavailable=false;value=window.SILVER_CONFIG?.serverStatus}
   }
  }catch(e){console.warn("Live content unavailable; original content is being shown.")}
  finally{
   clearTimeout(timer);
   try{renderStatus(value,unavailable)}catch(e){console.warn("Server status indicator unavailable.")}
   const s=document.createElement("script");s.src="app.js";document.body.append(s);
  }
 })();
})();
