import {script} from './voice.js'
import {event} from './agent.js'

export function callInfo(c,now=Date.now()){
 const call=c.browserCall
 if(!call || c.blocked || c.replied || c.state!=='Ops'||!['ringing','answered'].includes(call.state)||now>=call.until)return null
 return {...call,...script(c),clip:'/'+script(c).lang.slice(0,2)+'.mp3'}
}

export function ring(c,now=Date.now()){
 if(c.source!=='Demo'||c.blocked||c.replied||c.voice||!c.reminded||c.result!=='no_reply'||c.state!=='Ops')return false
 c.voice='browser'
 c.browserCall={state:'ringing',until:now+45000}
 event(c,'system','Browser call · ringing')
 return true
}

export function transition(c,action,now=Date.now()){
 const call=c.browserCall
 if(!call||!['ringing','answered'].includes(call.state))return false
 const ringing=call.state==='ringing'
 if(action==='cancel'||c.blocked||c.replied||c.state!=='Ops')call.state='cancelled'
 else if(now>=call.until)call.state=ringing?'missed':'ended'
 else if(ringing&&action==='answer'){call.state='answered';call.until=now+90000}
 else if(ringing&&action==='decline')call.state='declined'
 else if(!ringing&&action==='end')call.state='ended'
 else if(!ringing&&action==='chat'){
   call.state='continued in chat'
   c.state='Active';delete c.result;c.replied=true
 }else return false
 event(c,'system','Browser call · '+call.state)
 return true
}
