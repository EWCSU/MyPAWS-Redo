const crypto=require('node:crypto');
module.exports={CODE_EXPIRY_MS:10*60*1000,MAX_CODE_ATTEMPTS:5,RESEND_COOLDOWN_MS:60000,
  now:()=>Date.now(),generateCode:()=>crypto.randomInt(100000,1000000).toString()};
