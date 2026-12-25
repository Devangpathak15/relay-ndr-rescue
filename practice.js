import {start,message,tick,event,unsafe,dateIST} from "./agent.js";
import {ring,transition,callInfo} from "./browser-call.js";
const reasons=["CUSTOMER_NOT_REACHABLE","ADDRESS_ISSUE","COD_NOT_READY","CUSTOMER_REFUSED","FUTURE_DELIVERY_REQUESTED"];
const examples=["","Flat 44, Rose Road, near Library, 560038","मुझे ऑनलाइन भुगतान करना है","எனக்கு வேண்டாம், திருப்பி அனுப்புங்கள்",""];
const chats=[];
function sample(i){
  const id=crypto.randomUUID(),awb="DEMO"+id.slice(0,6).toUpperCase();
  const e={awb,ndr_id:id,brand:["Wakefit","Plum","boAt","Mamaearth","Bewakoof"][i],reason_code:reasons[i],
    address:{city:"Bengaluru"},customer:{preferred_language:["en","en","hi","ta","hinglish"][i]},attempted_at:new Date().toISOString()};
  const c={...start(e),id,source:"Demo",index:i};
  chats.unshift(c);
  return c;
}
for(let i=4;i>=0;i--)sample(i);
function view(c){
  const {id,source,created,finished,result,state,lang,history,e}=c;
  const day=new Date(dateIST(1)).getUTCDay()===0;
  const example=examples[c.index]||(c.index===4?(day?"Parso shaam":"Kal shaam"):(day?"Day after tomorrow evening":"Tomorrow evening"));
  return {id,source,created,finished,result,state,lang,history,awb:e.awb,brand:e.brand,reason:e.reason_code,
    attempted:e.attempted_at,contacted:true,sent:history.filter(h=>["agent","ops"].includes(h.who)).length,
    preview:!c.replied&&!c.voice,call:callInfo(c),model:true,proposal:c.proposal?.action,
    example:c.proposal?({ta:"ஆம்",hi:"हाँ",hinglish:"haan"}[lang]||"Yes"):c.replied?null:example};
}
export async function practice(path,body={}){
  if(path==="list"){
    for(const c of chats){tick(c,1800000);transition(c,"expire")}
    return chats.map(view);
  }
  if(path==="demo")return view(sample(body.index));
  const [,id,action]=path.split("/");
  const c=chats.find(x=>x.id===id);
  if(!c)throw Error("Choose a sample shipment");
  if(!action||c.blocked)return view(c);
  if(action==="messages"){
    transition(c,"cancel");
    await message(c,body.text,{
      check:async pin=>/^[1-9]\d{5}$/.test(pin)&&pin!=="999999",
      write:async (_,kind)=>event(c,"system","Demo write · "+kind+" · no external change")
    });
  }else if(action==="takeover"){
    transition(c,"cancel");c.state="Human";delete c.proposal;event(c,"system","Desk took over");
  }else if(action==="release"){
    c.state="Active";c.fields={};c.misses=0;event(c,"system","Automation resumed");
  }else if(action==="reply"&&c.state==="Human"){
    if(unsafe.test(body.text)||/https?:\/\/|\b(OTP|CVV|password|PIN number)\b/i.test(body.text))throw Error("This reply violates the messaging policy.");
    event(c,"ops",body.text);
  }else if(action==="silence"){
    if(!c.reminded)tick(c,1,c.created+1);
    tick(c,1,c.reminded+1);
    if(!ring(c))throw Error("Already contacted");
  }else if(action==="call")transition(c,body.call);
  return view(c);
}
