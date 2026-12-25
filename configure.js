import {randomBytes} from "node:crypto"
import {mkdirSync,writeFileSync,existsSync} from "node:fs"
const dir='data/private'
mkdirSync(dir,{recursive:true,mode:0o700})
const file=dir+'/relay.env'
if(!existsSync(file)){
 const secret=()=>randomBytes(32).toString('hex')
 writeFileSync(file,['OPS_TOKEN='+secret(),'DATA_SECRET='+secret(),'ENABLE_EVAL=1','VOICE_MODE=off',''].join('\n'),{mode:0o600,flag:'wx'})
 console.log('Created private Relay settings. Back up securely. Never share the file.')
}else console.log('Kept existing secrets.')
