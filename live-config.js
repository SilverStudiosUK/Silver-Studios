// Load the newest published content before the EXISTING app.js starts.
// If unavailable, preserve the website's current config.js as a fallback.
(async()=>{
 let timer;
 try{
  if(window.SilverAPI?.configured){
   const controller=new AbortController();
   timer=setTimeout(()=>controller.abort(),5000);
   const row=await window.SilverAPI.get(controller.signal);
   if(window.SilverContentValid(row.content))window.SILVER_CONFIG=row.content;
  }
 }catch(e){console.warn("Live content unavailable; original website content is being shown.",e)}
 finally{clearTimeout(timer);const s=document.createElement("script");s.src="app.js";document.body.append(s)}
})();
