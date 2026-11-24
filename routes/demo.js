const express = require('express');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { identities, buildFixtures, passwordKey } = require('../demo/fixture');
const { getDemoRuntime, matchesDemoUser } = require('../demo/runtime');
const { signDemoSession, SESSION_SECONDS } = require('../demo/session');
const { ChallengeStore }=require('../demo/verification');
const presentation=require('../demo/presentation');
const {sendVerificationCode}=require('../utils/mailer');
const {CODE_EXPIRY_MS,MAX_CODE_ATTEMPTS}=require('../utils/verificationPolicy');
const challenges=new ChallengeStore();
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/api/demo'};
const pendingName='demo_pending',grantName='demo_presentation';

const router = express.Router();
const prisma = new PrismaClient();
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!getDemoRuntime()) return res.status(404).json({ error: 'Not found.' });
  const origin=req.get('origin'),expected=process.env.APP_BASE_URL||`${req.protocol}://${req.get('host')}`;
  if(req.method!=='GET'&&req.path!=='/login'&&origin&&origin!==new URL(expected).origin)return res.status(403).json({error:'Origin not allowed.'});
  next();
});
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60,
  message: { error: 'Too many demo login attempts. Please try again later.' } });
const verifyLimiter=rateLimit({windowMs:15*60*1000,max:10,message:{error:'Too many verification attempts. Please try again later.'}});
const resendLimiter=rateLimit({windowMs:15*60*1000,max:5,message:{error:'Too many code requests. Please try again later.'}});
const privateLimiter=rateLimit({windowMs:15*60*1000,max:5,message:{error:'Too many access attempts. Please try again later.'}});
const privateConfig=()=>presentation.getPresentationConfig();
const privateAllowed=req=>!!privateConfig()&&presentation.authorized(req.cookies?.[grantName],getDemoRuntime().secret);
function responseFor(row,code){return {requiresVerification:true,demo:true,delivery:row.mode==='public'?'screen':'email',expiresIn:CODE_EXPIRY_MS/1000,resendAfter:60,...(row.mode==='public'?{demoCode:code}:{})};}
async function deliver(res,user,mode,previous) {
  const issued=await challenges.issue(user,mode,previous);
  try {if(mode==='presentation')await sendVerificationCode(privateConfig().email,issued.code);}
  catch {challenges.remove(issued.token);return res.status(503).json({error:'Unable to send the verification code. Please try again.'});}
  res.cookie(pendingName,issued.token,{...cookieOptions,maxAge:CODE_EXPIRY_MS});
  return res.json(responseFor(issued.row,issued.code));
}
router.post('/presentation-authorize',privateLimiter,(req,res)=>{
  try {
    const config=privateConfig();
    if(!config||!presentation.matchesKey(req.get('X-Presentation-Key'),config.key))return res.status(403).json({error:'Presentation access unavailable.'});
    challenges.remove(req.cookies?.[pendingName]);res.clearCookie(pendingName,cookieOptions);
    res.cookie(grantName,presentation.grant(getDemoRuntime().secret),{...cookieOptions,maxAge:600000});
    return res.json({authorized:true});
  }catch{return res.status(503).json({error:'Presentation access unavailable.'});}
});
router.post('/presentation-disable',(req,res)=>{res.clearCookie(grantName,cookieOptions);challenges.remove(req.cookies?.[pendingName]);res.clearCookie(pendingName,cookieOptions);return res.json({disabled:true});});

router.get('/config', async (req, res) => {
  try {
    const accounts = [];
    for (const identity of Object.values(identities)) {
      const fixture = buildFixtures().find(f => f.student.userId === identity.id);
      const account = { email: identity.email, role: identity.role, label: fixture ? fixture.student.name.replace(/ Demo$/, '') : 'Demo Admin' };
      // These optional passwords are intentionally PUBLIC demo access codes.
      // Never return database credentials or signing secrets.
      if (process.env.DEMO_PUBLISH_CREDENTIALS === 'true') {
        const password = process.env[`DEMO_${passwordKey(identity)}_PASSWORD`];
        const user = await prisma.user.findUnique({ where: { id: identity.id }, include: { studentRecord: true } });
        if (typeof password !== 'string' || !matchesDemoUser(user) || !await bcrypt.compare(password, user.passwordHash)) {
          return res.status(503).json({ error: 'Demo credentials are not configured correctly.' });
        }
        account.password = password;
      }
      accounts.push(account);
    }
    return res.json({ accounts, fictional: true });
  } catch { return res.status(503).json({ error: 'Demo access is temporarily unavailable.' }); }
});

router.post('/login', loginLimiter, async (req, res) => {
  const fail = () => res.status(401).json({ error: 'Invalid demo credentials.' });
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !password ||
      Buffer.byteLength(password) > 72) return fail();
  const normalized = email.trim().toLowerCase();
  const identity = Object.values(identities).find(account => account.email === normalized);
  if (!identity) return fail();
  // Cross-origin browsers must not be able to log a visitor into a shared
  // account. Requests without Origin remain usable by CLI/API clients.
  const origin = req.get('origin');
  const expected = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== new URL(expected).origin) return res.status(403).json({ error: 'Origin not allowed.' });
  try {
    const user = await prisma.user.findUnique({ where: { id: identity.id }, include: { studentRecord: true } });
    if (!matchesDemoUser(user) || !await bcrypt.compare(password, user.passwordHash)) return fail();
    let mode='public';
    if(req.cookies?.[grantName]) {
      if(!privateAllowed(req)||user.id!==identities.student.id)return res.status(403).json({error:'Presentation access expired or unavailable for this account.'});
      mode='presentation';
    }
    challenges.remove(req.cookies?.[pendingName]);res.clearCookie('token',{path:'/'});
    return await deliver(res,user,mode);
  } catch {
    console.error('Demo login failed.');
    return res.status(500).json({ error: 'Unable to sign in to the demo.' });
  }
});

router.post('/verify-code',verifyLimiter,async(req,res)=>{
  const fail=()=>res.status(401).json({error:'Invalid or expired code. Request a new code or sign in again.'});
  try {
    const user=await challenges.verify(req.cookies?.[pendingName],req.body?.code,async id=>{
      const found=await prisma.user.findUnique({where:{id},include:{studentRecord:true}});return matchesDemoUser(found)?found:null;
    },row=>row.mode==='public'||(row.userId===identities.student.id&&!!privateConfig()));
    if(!user)return fail();
    res.clearCookie(pendingName,cookieOptions);
    res.cookie('token',signDemoSession(user,getDemoRuntime().secret),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:SESSION_SECONDS*1000});
    return res.json({user:{id:user.id,email:user.email,role:user.role},demo:true,expiresIn:SESSION_SECONDS});
  }catch{return fail();}
});
router.post('/resend-code',resendLimiter,async(req,res)=>{
  try {
    const token=req.cookies?.[pendingName],row=challenges.get(token);
    if(!row||row.attempts>=MAX_CODE_ATTEMPTS)return res.status(401).json({error:'Verification expired. Please sign in again.'});
    if(row.mode==='presentation'&&!privateAllowed(req))return res.status(403).json({error:'Presentation access expired. Please authorize this browser again.'});
    if(challenges.now()<row.resendAt)return res.status(429).json({error:'Please wait before requesting another code.',retryAfter:Math.ceil((row.resendAt-challenges.now())/1000)});
    const user=await prisma.user.findUnique({where:{id:row.userId},include:{studentRecord:true}});
    if(!matchesDemoUser(user)||user.sessionVersion!==row.sessionVersion)return res.status(401).json({error:'Please sign in again.'});
    if(challenges.get(token)!==row)return res.status(401).json({error:'Verification expired. Please sign in again.'});
    challenges.remove(token);return await deliver(res,user,row.mode,row);
  }catch{return res.status(503).json({error:'Unable to request a code. Please sign in again.'});}
});

module.exports = router;
