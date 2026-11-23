
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const { getDemoRuntime, isDemoIdentity, matchesDemoUser } = require('../demo/runtime');
const { verifyDemoSession } = require('../demo/session');

const prisma = new PrismaClient();

async function requireAuth(req, res, next) {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(401).json({
            error: "Not authenticated."
        });
    }

    let payload;

    try {
        const markedDemo = jwt.decode(token)?.demo === true;
        if (markedDemo) {
            const config = getDemoRuntime();
            if (!config) throw new Error('Demo is disabled.');
            payload = verifyDemoSession(token, config.secret);
        } else {
            payload = jwt.verify(token, process.env.JWT_SECRET);
        }
    } catch (error) {
        return res.status(401).json({
            error: "Invalid or expired session."
        });
    }

    if (
        typeof payload.userId !== "string" ||
        !Number.isInteger(payload.sessionVersion)
    ) {
        return res.status(401).json({
            error: "Invalid session."
        });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: payload.userId },
            select: { id: true, email: true, role: true, sessionVersion: true,
                ...(payload.demo === true ? { studentRecord: { select: { id: true, studentNumber: true } } } : {}) }
        });

        if (
            !user ||
            user.sessionVersion !== payload.sessionVersion
        ) {
            return res.status(401).json({
                error: "Session expired. Please log in again."
            });
        }

        // A reserved account never gains unrestricted permissions through the
        // regular token format, even with a valid regular signing key.
        if (payload.demo === true) {
            if (!matchesDemoUser(user)) return res.status(401).json({ error: "Invalid demo session." });
            req.demoSession = { role: user.role };
        } else if (isDemoIdentity(user)) {
            return res.status(401).json({ error: "Demo login required." });
        }

        req.userId = payload.userId;
        return next();

    } catch (error) {
        console.error("Session verification error:", error);

        return res.status(500).json({
            error: "Unable to verify session."
        });
    }
}

module.exports = requireAuth;
