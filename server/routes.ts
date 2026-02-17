import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { registerSchema, commentFormSchema } from "@shared/schema";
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
import { generateCaptcha, verifyCaptcha } from "./captcha";
import { containsProfanity } from "./profanityFilter";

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

  app.get("/api/captcha", (_req: Request, res: Response) => {
    const captcha = generateCaptcha();
    return res.json(captcha);
  });

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { captchaId, captchaAnswer, ...formData } = req.body;

      if (!captchaId || captchaAnswer === undefined) {
        return res.status(400).json({ message: "Please complete the security check." });
      }
      if (!verifyCaptcha(captchaId, Number(captchaAnswer))) {
        return res.status(400).json({ message: "Incorrect security answer. Please try again." });
      }

      const parsed = registerSchema.safeParse(formData);
      if (!parsed.success) {
        return res.status(400).json({ message: fromError(parsed.error).toString() });
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();

      const existing = await storage.getUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }

      const hashedPassword = await hashPassword(parsed.data.password);
      const user = await storage.createUser({
        email: normalizedEmail,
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

  app.post("/api/auth/check", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ message: "Email is required." });
      }

      const user = await storage.getUserByEmail(email.trim().toLowerCase());
      if (!user) {
        return res.json({ registered: false });
      }

      return res.json({
        registered: true,
        name: user.name,
        email: user.email,
      });
    } catch (error: any) {
      log(`Check registration error: ${error.message}`);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/comments", async (_req: Request, res: Response) => {
    try {
      const allComments = await storage.getComments();
      return res.json(allComments);
    } catch (error: any) {
      log(`Get comments error: ${error.message}`);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/comments", async (req: Request, res: Response) => {
    try {
      const { captchaId, captchaAnswer, ...formData } = req.body;

      if (!captchaId || captchaAnswer === undefined) {
        return res.status(400).json({ message: "Please complete the security check." });
      }
      if (!verifyCaptcha(captchaId, Number(captchaAnswer))) {
        return res.status(400).json({ message: "Incorrect security answer. Please try again." });
      }

      const parsed = commentFormSchema.safeParse(formData);
      if (!parsed.success) {
        return res.status(400).json({ message: fromError(parsed.error).toString() });
      }

      if (containsProfanity(parsed.data.name) || containsProfanity(parsed.data.message)) {
        return res.status(400).json({ message: "Your comment contains inappropriate language. Please keep it respectful." });
      }

      const comment = await storage.createComment(parsed.data);
      return res.status(201).json(comment);
    } catch (error: any) {
      log(`Create comment error: ${error.message}`);
      return res.status(500).json({ message: "Internal server error" });
    }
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

      if (registeredUser.lastAnalysisAt) {
        const lastDate = new Date(registeredUser.lastAnalysisAt);
        const now = new Date();
        const isSameDay = lastDate.getUTCFullYear() === now.getUTCFullYear() &&
          lastDate.getUTCMonth() === now.getUTCMonth() &&
          lastDate.getUTCDate() === now.getUTCDate();

        if (isSameDay) {
          log(`Inbound: Daily limit reached for ${fromAddress}`);

          try {
            const { client, fromEmail } = await getUncachableSendGridClient();
            await client.send({
              to: fromAddress,
              from: fromEmail,
              subject: "[EmailsGuard] Daily Limit Reached",
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                  <h2 style="color: #1a56db;">EmailsGuard</h2>
                  <p>Hi ${registeredUser.name},</p>
                  <p>You have already used your daily email analysis. During our <strong>beta period</strong>, each user is limited to <strong>1 analysis per day</strong>.</p>
                  <p>We are working to increase this capacity soon. Please try again tomorrow.</p>
                  <p style="color: #666; font-size: 12px; margin-top: 30px;">
                    <strong>Disclaimer:</strong> EmailsGuard provides automated email threat analysis as a supplementary security tool only.
                    It is not a substitute for professional cybersecurity advice.
                  </p>
                </div>
              `,
            });
            log(`Inbound: Rate limit notification sent to ${fromAddress}`);
          } catch (sendErr: any) {
            log(`Inbound: Failed to send rate limit email: ${sendErr.message}`);
          }

          return res.status(200).json({ message: "Daily limit reached" });
        }
      }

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

      await storage.updateLastAnalysisAt(registeredUser.id, new Date());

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
