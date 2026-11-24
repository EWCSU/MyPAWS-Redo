const crypto=require('node:crypto');
const bcrypt=require('bcrypt');
const {CODE_EXPIRY_MS,MAX_CODE_ATTEMPTS,RESEND_COOLDOWN_MS,generateCode}=require('../utils/verificationPolicy');
const fingerprint=value=>crypto.createHash('sha256').update(String(value)).digest('hex');
class ChallengeStore {
  constructor({now=()=>Date.now(),capacity=2000}={}) {this.now=now;this.capacity=capacity;this.entries=new Map();this.pending=0;}
  prune(){for(const [id,row]of this.entries)if(row.expiresAt<=this.now())this.entries.delete(id);}
  get(token){this.prune();return typeof token==='string'?this.entries.get(fingerprint(token)):undefined;}
  remove(token){if(typeof token==='string')this.entries.delete(fingerprint(token));}
  async issue(user,mode,previous) {
    this.prune();if(this.entries.size+this.pending>=this.capacity)throw Error('Challenge capacity exceeded');
    this.pending++;
    try {
    let code=generateCode();while(previous&&await bcrypt.compare(code,previous.hash))code=generateCode();
    const hash=await bcrypt.hash(code,10),token=crypto.randomBytes(32).toString('hex');
    const row={userId:user.id,sessionVersion:user.sessionVersion,mode,hash,
      attempts:previous?.attempts||0,expiresAt:this.now()+CODE_EXPIRY_MS,resendAt:this.now()+RESEND_COOLDOWN_MS};
    this.entries.set(fingerprint(token),row);return {token,code,row};
    }finally{this.pending--;}
  }
  async verify(token,code,findUser,allowed) {
    const row=this.get(token);
    if(!row||row.attempts>=MAX_CODE_ATTEMPTS||!allowed(row))return null;
    row.attempts++;
    const matches=typeof code==='string'&&/^\d{6}$/.test(code)&&await bcrypt.compare(code,row.hash);
    if(!matches){if(row.attempts>=MAX_CODE_ATTEMPTS)this.remove(token);return null;}
    const user=await findUser(row.userId);
    if(this.get(token)!==row||!allowed(row)||!user||user.sessionVersion!==row.sessionVersion)return null;
    this.remove(token);return user;
  }
}
module.exports={ChallengeStore};
