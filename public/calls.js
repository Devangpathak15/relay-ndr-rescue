// Calls are delivered through the private chat capability, never a phone number.
let currentCall
function hideCall(){
 if(!currentCall)return
 const {modal,player,timeout}=currentCall
 currentCall=null
 clearTimeout(timeout)
 player.pause()
 modal.close()
 modal.remove()
}
function renderCall(call,cid,access,refreshChat){
 const key=cid+':'+call?.state
 if(!call){hideCall();return}
 if(currentCall?.key===key)return
 hideCall()
 const modal=document.createElement('dialog'), player=new Audio(call.clip)
 const incoming=call.state==='ringing'
 modal.id='browserCall'
 modal.innerHTML='<div class="eyebrow">RELAY · BROWSER CALL</div><div class="receiver">☎</div><h2>Dellivery</h2><div class="phase"></div><p></p><div class="row"></div><small>Local audio only · No microphone or phone number used</small>'
 modal.querySelector('.phase').textContent=incoming?'Incoming delivery call':'Connected · Delivery assistance'
 modal.querySelector('p').textContent=incoming?'Your delivery team is following up on the missed delivery.':call.text
 document.body.append(modal)
 const state=currentCall={modal,player,key,timeout:setTimeout(()=>{if(currentCall===state)hideCall()},Math.max(0,call.until-Date.now()))}
 const buttons=modal.querySelector('.row')
 async function act(action){
  if(currentCall!==state||state.busy)return
  state.busy=true
  if(action!=='answer')player.pause()
  try{
   let data
   if(guest)data=await api("conversations/"+cid+"/call",{call:action})
   else {
   const r=await fetch('/api/chat/'+encodeURIComponent(cid),{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({call:action})})
   if(!r.ok)throw Error()
   data=await r.json()
   }
   if(currentCall!==state)return
   renderCall(data.call,cid,access,refreshChat)
   if(action==='answer'&&data.call?.state==='answered'){
    const next=currentCall
    next.player.play().catch(()=>{if(currentCall===next)next.modal.querySelector('.phase').textContent='Press play to hear the message'})
   }
   await refreshChat()
   if(action==='chat')document.getElementById('text').focus()
  }catch{if(currentCall===state)hideCall();await refreshChat()}
 }
 if(!incoming){
   player.controls=true
   player.onended=()=>{modal.querySelector('.phase').textContent='Message finished · Choose a next step'}
   modal.insertBefore(player,buttons)
 }
 for(const [text,action] of incoming?[['Decline','decline'],['Answer','answer']]:[['End call','end'],['Continue in chat','chat']]){
  const b=document.createElement('button')
  b.textContent=text;b.className=action
  b.onclick=()=>act(action);buttons.append(b)
 }
 modal.oncancel=e=>{e.preventDefault();act(incoming?'decline':'end')}
 modal.showModal()
}
