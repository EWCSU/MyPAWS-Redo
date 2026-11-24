const crypto=require('node:crypto');
const jwt=require('jsonwebtoken');
function getPresentationConfig(env=process.env) {
  if(env.DEMO_PRESENTATION_ENABLED!=='true')return null;
  const email=env.DEMO_PRESENTATION_EMAIL||(env.DEMO_PRESENTATION_USE_SENDER==='true'?env.EMAIL_USER:null);
  const key=env.DEMO_PRESENTATION_ACCESS_KEY;
  if(typeof key!=='string'||key.length<32||key.length>512||
    ['DEMO_STUDENT_PASSWORD','DEMO_STUDENT2_PASSWORD','DEMO_ADMIN_PASSWORD','JWT_SECRET','DEMO_JWT_SECRET'].some(name=>env[name]===key)||
    !email||!/^\S+@\S+\.\S+$/.test(email)||!env.EMAIL_USER||!env.EMAIL_PASS)throw Error('Presentation verification configuration is incomplete.');
  return {email,key};
}
function matchesKey(input,expected) {
  if(typeof input!=='string'||input.length>512)return false;
  const hash=s=>crypto.createHash('sha256').update(s).digest();
  return crypto.timingSafeEqual(hash(input),hash(expected));
}
function grant(secret){return jwt.sign({purpose:'private-presentation'},secret,{algorithm:'HS256',issuer:'mypaws-demo',audience:'mypaws-private-presentation',expiresIn:600});}
function authorized(token,secret) {
  try{return jwt.verify(token,secret,{algorithms:['HS256'],issuer:'mypaws-demo',audience:'mypaws-private-presentation'}).purpose==='private-presentation';}catch{return false;}
}
module.exports={getPresentationConfig,matchesKey,grant,authorized};
