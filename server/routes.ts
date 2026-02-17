import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { registerSchema, loginSchema } from "@shared/schema";
import { fromError } from "zod-validation-error";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { getUncachableSendGridClient } from "./sendgrid";
import { analyzeEmail, buildResponseHtml } from "./emailAnalyzer";
import { log } from "./index";
import multer from "multer";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgStore = connectPgSimple(session);

  app.use(
    session({
      store: new PgStore({
        pool,
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET!,
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    })
  );

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromError(parsed.error).toString() });
      }

      const existing = await storage.getUserByEmail(parsed.data.email);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }

      const hashedPassword = await hashPassword(parsed.data.password);
      const user = await storage.createUser({
        email: parsed.data.email,
        name: parsed.data.name,
        password: hashedPassword,
      });

      return res.status(201).json({
        id: user.id,
        email: user.email,
        name: user.name,
      });
    } catch (error: any) {
      log(`Registration error: ${error.message}`);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromError(parsed.error).toString() });
      }

      const user = await storage.getUserByEmail(parsed.data.email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password." });
      }

      const valid = await comparePasswords(parsed.data.password, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid email or password." });
      }

      req.session.userId = user.id;

      return res.json({
        id: user.id,
        email: user.email,
        name: user.name,
      });
    } catch (error: any) {
      log(`Login error: ${error.message}`);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    return res.json({
      id: user.id,
      email: user.email,
      name: user.name,
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to log out" });
      }
      res.clearCookie("connect.sid");
      return res.json({ message: "Logged out" });
    });
  });

  app.post("/api/inbound", upload.any(), async (req: Request, res: Response) => {
    try {
      log("Inbound email received via SendGrid webhook");
      log(`Inbound fields: ${Object.keys(req.body || {}).join(", ")}`);

      let fromAddress = "";

      if (req.body.envelope) {
        try {
          const envelope = typeof req.body.envelope === "string"
            ? JSON.parse(req.body.envelope)
            : req.body.envelope;
          fromAddress = (envelope.from || "").trim().toLowerCase();
          log(`Inbound: envelope from = ${fromAddress}`);
        } catch (e) {
          log(`Inbound: Failed to parse envelope`);
        }
      }

      if (!fromAddress && req.body.from) {
        const senderEmail = req.body.from;
        const emailMatch = senderEmail.match(/<(.+?)>/) || [null, senderEmail];
        fromAddress = (emailMatch[1] || senderEmail).trim().toLowerCase();
        log(`Inbound: header from = ${fromAddress}`);
      }

      if (!fromAddress) {
        log("Inbound: No sender email found in request");
        return res.status(200).json({ message: "No sender" });
      }

      const registeredUser = await storage.getUserByEmail(fromAddress);
      if (!registeredUser) {
        log(`Inbound: Unregistered sender ${fromAddress}`);
        return res.status(200).json({ message: "Unregistered sender" });
      }

      log(`Inbound: Registered user found - ${registeredUser.name} (${registeredUser.email})`);

      const files = req.files as Express.Multer.File[] | undefined;
      const attachments = files || [];
      log(`Inbound: ${attachments.length} file attachment(s) received`);
      attachments.forEach((a, i) => {
        log(`Inbound: attachment[${i}] name=${a.originalname} type=${a.mimetype} size=${a.size}`);
      });

      let emailContent = "";
      let originalSubject = req.body.subject || "(forwarded email)";

      if (req.body.email) {
        emailContent = req.body.email;
        log("Inbound: Using raw MIME email field");
        const subjectMatch = emailContent.match(/^Subject:\s*(.+)$/mi);
        if (subjectMatch) {
          originalSubject = subjectMatch[1].trim();
        }
      } else {
        const emlAttachment = attachments.find(
          (a) =>
            a.originalname?.endsWith(".eml") ||
            a.originalname?.endsWith(".msg") ||
            a.mimetype === "message/rfc822"
        );

        if (emlAttachment) {
          emailContent = emlAttachment.buffer.toString("utf-8");
          log(`Inbound: Using .eml attachment: ${emlAttachment.originalname}`);
          const subjectMatch = emailContent.match(/^Subject:\s*(.+)$/mi);
          if (subjectMatch) {
            originalSubject = subjectMatch[1].trim();
          }
        } else {
          emailContent = [
            req.body.headers || "",
            "",
            req.body.text || req.body.html || "",
          ].join("\n");
          log("Inbound: Using parsed fields (headers + text/html)");
        }
      }

      const result = await analyzeEmail(emailContent);

      if (!result.metadata.subject && originalSubject) {
        result.metadata.subject = originalSubject;
      }
      if (!result.metadata.subject) {
        result.metadata.subject = "(no subject)";
      }

      log(`Inbound: Analysis result = ${result.level} (${result.reasons.length} reasons)${result.aiInsight ? ' [AI-enhanced]' : ' [rule-based only]'}`);
      log(`Inbound: Original email from=${result.metadata.from} to=${result.metadata.to} subject=${result.metadata.subject} date=${result.metadata.date}`);

      const responseHtml = buildResponseHtml(result);

      try {
        const { client, fromEmail } = await getUncachableSendGridClient();

        await client.send({
          to: fromAddress,
          from: fromEmail,
          subject: `[EmailsGuard] ${result.level} - Threat Analysis: ${result.metadata.subject}`,
          html: responseHtml,
        });

        log(`Inbound: Analysis email sent to ${fromAddress}: ${result.level}`);
      } catch (sendErr: any) {
        log(`Inbound SendGrid send error: ${sendErr.message}`);
        if ((sendErr as any).response) {
          log(`Inbound SendGrid response body: ${JSON.stringify((sendErr as any).response.body)}`);
        }
      }

      return res.status(200).json({ message: "Processed" });
    } catch (error: any) {
      log(`Inbound processing error: ${error.message}`);
      log(`Inbound error stack: ${error.stack}`);
      return res.status(200).json({ message: "Error" });
    }
  });

  return httpServer;
}
