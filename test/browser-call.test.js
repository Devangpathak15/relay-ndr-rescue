import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,tick} from '../agent.js'
import {callInfo,ring,transition} from '../browser-call.js'
function waiting(lang='en'){
 const c=start({reason_code:'CUSTOMER_NOT_REACHABLE',brand:'QA'},lang)
 c.source='Demo'
 tick(c,10,c.created+10)
 assert.equal(ring(c),false)
 tick(c,10,c.created+20)
 return c
}
test('browser call requires a silent demo after handoff',()=>{
 for(const changes of [{source:'Eval'},{source:'Live'},{state:'Human'},{blocked:true},{replied:true}]){
  assert.equal(ring({...waiting(),...changes}),false)
 }
})
test('one attempt survives refresh and expires after 45 seconds',()=>{
 const c=waiting()
 assert.ok(ring(c,100))
 const restored=structuredClone(c)
 assert.equal(callInfo(restored,45100),null)
 transition(restored,'expire',45100)
 assert.equal(restored.browserCall.state,'missed')
 assert.equal(ring(restored),false)
})
test('decline and takeover stop the call and leave the desk in charge',()=>{
 for(const op of ['decline','cancel']){
  const c=waiting();ring(c);transition(c,op)
  assert.equal(callInfo(c),null);assert.equal(c.state,'Ops')
  assert.equal(transition(c,'answer'),false)
 }
})
test('STOP cancels answered audio and never redials',()=>{
 const c=waiting()
 ring(c);transition(c,'answer');c.blocked=true
 assert.equal(callInfo(c),null);transition(c,'expire')
 assert.equal(c.browserCall.state,'cancelled');assert.equal(ring(c),false)
})
test('all language choices have a localized offline track',()=>{
 for(const lang of ['hi','ta','en','hinglish']){
  const c=waiting(lang);ring(c)
  assert.equal(callInfo(c).clip,'/'+(lang==='hinglish'?'hi':lang)+'.mp3')
 }
})
