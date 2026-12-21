"use strict";
(()=>{
 const status=document.getElementById("link-status"),params=new URLSearchParams(location.search);
 const state=params.get("state"),code=params.get("code"),error=params.has("error");
 history.replaceState(null,"",location.pathname);
 document.getElementById("close-link").onclick=()=>window.close();
 if(!state||!/^[A-Za-z0-9_-]{43}$/.test(state)||(!error&&(!code||code.length>2048))||!("BroadcastChannel" in window)){status.textContent="This verification is invalid or expired. Return to the Members Portal and start again.";return}
 const ch=new BroadcastChannel("ss-rank-link-"+state);
 let count=0,timer;
 const stop=()=>{clearInterval(timer);ch.close()};
 ch.onmessage=e=>{if(e.data?.type==="done"&&e.data.state===state){status.textContent=e.data.ok?"Account verified. Return to your Members Portal.":"Verification failed. Return to the Members Portal and try again.";stop();if(e.data.ok)setTimeout(()=>window.close(),200)}};
 const send=()=>{if(++count>20){stop();status.textContent="The original portal tab did not respond. Return to it and try again.";return}ch.postMessage({type:"callback",state,code,error})};
 timer=setInterval(send,500);send();
 window.addEventListener("pagehide",stop,{once:true});
})();
