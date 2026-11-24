const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');

const requireAuth = require('../middleware/requireAuth');
const { isDemoIdentity } = require('../demo/runtime');
const { identities } = require('../demo/fixture');

const crypto = require('crypto'); // built into node tht gives us a random # generator
const {CODE_EXPIRY_MS,RESEND_COOLDOWN_MS,generateCode,now:verificationNow}=require('../utils/verificationPolicy');
const {
    sendVerificationCode,
    sendPasswordResetLink
} = require('../utils/mailer'); // imports the email function

const router = express.Router();
const prisma = new PrismaClient();

const SALT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts, please try again later.' },
});

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many attempts, please try again later.' },
});

// Opaque pending grants authorize resending only, never an authenticated session.
const pendingRegular=new Map();
const regularCookie={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/api/auth'};
const pendingKey=value=>crypto.createHash('sha256').update(String(value)).digest('hex');
function pruneRegular(){for(const [key,row]of pendingRegular)if(row.expires<=verificationNow())pendingRegular.delete(key);}
const resendLimiter=rateLimit({windowMs:15*60*1000,max:5,message:{error:'Too many code requests. Please try again later.'}});
const resetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        error: "Too many password reset requests. Please try again later."
    }
});

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password || !isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email and password are required.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters and include a letter and a number.' });
    }

    if (isDemoIdentity({ email })) return res.status(409).json({ error: 'Unable to create account with those details.' });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Unable to create account with those details.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true, createdAt: true },
    });

    return res.status(201).json({ user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Invalid credentials.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const genericFail = () => res.status(401).json({ error: 'Invalid credentials.' });

    if (!user || isDemoIdentity(user)) return genericFail();

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(423).json({ error: 'Account temporarily locked. Try again later.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCK_TIME_MS) : null,
        },
      });

      return genericFail();
    }

    // Password is correct: generate a 6-digit code instead of logging in right away
    pruneRegular();
    if(pendingRegular.size>=2000)return res.status(503).json({error:'Please try again later.'});
    const code = generateCode();
    const codeHash = await bcrypt.hash(code, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        twoFactorCode: codeHash,
        twoFactorExpires: new Date(Date.now() + CODE_EXPIRY_MS),
      },
    });

    try {
      await sendVerificationCode(user.email, code);
    } catch (mailErr) {
      console.error('Email send failed.');
      await prisma.user.update({
        where: { id: user.id },
        data: { twoFactorCode: null, twoFactorExpires: null },
      });
      return res.status(500).json({ error: 'Could not send verification code.' });
    }

    const pending=crypto.randomBytes(32).toString('hex');
    pendingRegular.delete(pendingKey(req.cookies?.regular_verification));
    pendingRegular.set(pendingKey(pending),{userId:user.id,version:user.sessionVersion,expires:verificationNow()+CODE_EXPIRY_MS,resendAt:verificationNow()+RESEND_COOLDOWN_MS});
    res.cookie('regular_verification',pending,{...regularCookie,maxAge:CODE_EXPIRY_MS});
    return res.json({ requiresVerification: true, email: user.email, resendAfter:60 });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

router.post('/verify-code', verifyLimiter, async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ error: 'Email and code are required.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const failure = () => res.status(401).json({ error: 'Invalid or expired code.' });

    if (!user || isDemoIdentity(user) || !user.twoFactorCode || !user.twoFactorExpires) return failure();
    if (user.twoFactorExpires < new Date()) return failure();

    const codeMatches = await bcrypt.compare(String(code), user.twoFactorCode);
    if (!codeMatches) return failure();

    // Code is valid: clear it so it can't be reused, then log the user in
    const claimed=await prisma.user.updateMany({
      where: { id: user.id,twoFactorCode:user.twoFactorCode,twoFactorExpires:{gt:new Date()} },
      data: { twoFactorCode: null, twoFactorExpires: null },
    });
    if(claimed.count!==1)return failure();
    pendingRegular.delete(pendingKey(req.cookies?.regular_verification));res.clearCookie('regular_verification',regularCookie);

    
const token = jwt.sign(
    {
        userId: user.id,
        sessionVersion: user.sessionVersion
    },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
);


    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 2 * 60 * 60 * 1000,
    });

    return res.json({
  user: {
    id: user.id,
    email: user.email,
    role: user.role
  }
});

  } catch (err) {
    console.error('Verify error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

router.post('/resend-code',resendLimiter,async(req,res)=>{
  pruneRegular();const key=pendingKey(req.cookies?.regular_verification),pending=pendingRegular.get(key);
  if(!pending)return res.status(401).json({error:'Please sign in again to request a code.'});
  if(pending.resendAt>verificationNow())return res.status(429).json({error:'Please wait before requesting another code.',retryAfter:Math.ceil((pending.resendAt-verificationNow())/1000)});
  // Reserve before any await so concurrent requests cannot send multiple emails.
  pending.resendAt=verificationNow()+RESEND_COOLDOWN_MS;
  try {
    const user=await prisma.user.findUnique({where:{id:pending.userId}});
    if(!user||isDemoIdentity(user)||user.sessionVersion!==pending.version||!user.twoFactorCode||!user.twoFactorExpires||user.twoFactorExpires<Date.now())return res.status(401).json({error:'Please sign in again.'});
    let code=generateCode();while(await bcrypt.compare(code,user.twoFactorCode))code=generateCode();
    const hash=await bcrypt.hash(code,10);
    if(pendingRegular.get(key)!==pending)return res.status(401).json({error:'Please sign in again.'});
    const replaced=await prisma.user.updateMany({where:{id:user.id,sessionVersion:pending.version,twoFactorCode:user.twoFactorCode,twoFactorExpires:{gt:new Date()}},data:{twoFactorCode:hash,twoFactorExpires:new Date(Date.now()+CODE_EXPIRY_MS)}});
    if(replaced.count!==1)return res.status(401).json({error:'Please sign in again.'});
    try{await sendVerificationCode(user.email,code);}catch{await prisma.user.updateMany({where:{id:user.id,twoFactorCode:hash},data:{twoFactorCode:null,twoFactorExpires:null}});return res.status(503).json({error:'Unable to send the verification code.'});}
    pending.expires=verificationNow()+CODE_EXPIRY_MS;
    res.cookie('regular_verification',req.cookies.regular_verification,{...regularCookie,maxAge:CODE_EXPIRY_MS});
    return res.json({requiresVerification:true,resendAfter:60});
  }catch{return res.status(503).json({error:'Unable to request a code.'});}
});

router.post('/logout', (req, res) => {
  pendingRegular.delete(pendingKey(req.cookies?.regular_verification));res.clearCookie('regular_verification',regularCookie);
  res.clearCookie('demo_pending',{path:'/api/demo'});res.clearCookie('demo_presentation',{path:'/api/demo'});
  res.clearCookie('token');
  return res.json({ message: 'Logged out.' });
});

router.get('/me', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
  id: true,
  email: true,
  role: true,
  createdAt: true
},
  });
  return res.json({ user, demo: !!req.demoSession });
});

router.post("/forgot-password", resetLimiter, async (req, res) => {
    const message =
        "If an account exists with this email, a password reset link will be sent.";

    const email = typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    res.set("Cache-Control", "no-store");

    if (!isValidEmail(email)) {
        return res.json({ message });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { email },
            select: { id: true, email: true }
        });

        if (user && !isDemoIdentity(user)) {
            const token = crypto.randomBytes(32).toString("hex");

            const tokenHash = crypto
                .createHash("sha256")
                .update(token)
                .digest("hex");

            await prisma.user.update({
                where: { id: user.id },
                data: {
                    passwordResetTokenHash: tokenHash,
                    passwordResetExpires: new Date(
                        Date.now() + 10 * 60 * 1000
                    )
                }
            });

            try {
                await sendPasswordResetLink(email, token);
            } catch (emailError) {
                console.error("Password reset email failed.");

                await prisma.user.updateMany({
                    where: {
                        id: user.id,
                        passwordResetTokenHash: tokenHash
                    },
                    data: {
                        passwordResetTokenHash: null,
                        passwordResetExpires: null
                    }
                });
            }
        }

        return res.json({ message });

    } catch (error) {
        console.error("Forgot password error:", error);

        return res.status(500).json({
            error: "Unable to process the request right now."
        });
    }
});

router.post("/reset-password", resetLimiter, async (req, res) => {
    const token = typeof req.body?.token === "string"
        ? req.body.token.trim()
        : "";

    const password = req.body?.password;

    res.set("Cache-Control", "no-store");

    // Validate the token format and new password.
    if (!/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({
            error: "Invalid or expired reset link."
        });
    }

    if (!isValidPassword(password)) {
        return res.status(400).json({
            error: "Password must contain at least 8 characters, one letter, and one number."
        });
    }

    try {
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const passwordHash = await bcrypt.hash(
            password,
            SALT_ROUNDS
        );

        // Update only if the reset token is valid and unexpired.
        const result = await prisma.user.updateMany({
            where: {
                id: { notIn: Object.values(identities).map(user => user.id) },
                email: { notIn: Object.values(identities).map(user => user.email) },
                passwordResetTokenHash: tokenHash,
                passwordResetExpires: {
                    gt: new Date()
                }
            },
            
		data: {
    			passwordHash,
    			passwordResetTokenHash: null,
    			passwordResetExpires: null,
    			failedLoginAttempts: 0,
    			lockedUntil: null,
    			twoFactorCode: null,
    			twoFactorExpires: null,
    			sessionVersion: {
        		  increment: 1
    		       }
		}

        });

        if (result.count !== 1) {
            return res.status(400).json({
                error: "Invalid or expired reset link."
            });
        }

        // Clear the current browser's login cookie.
        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        return res.json({
            message: "Password reset successful. Please log in again."
        });

    } catch (error) {
        console.error("Reset password error:", error);

        return res.status(500).json({
            error: "Unable to reset password."
        });
    }
});

module.exports = router;
