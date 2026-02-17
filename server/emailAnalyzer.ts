import OpenAI from "openai";

export type ThreatLevel = "GREEN" | "AMBER" | "RED";

export interface EmailMetadata {
  from: string;
  to: string;
  subject: string;
  date: string;
}

export interface AnalysisResult {
  level: ThreatLevel;
  summary: string;
  reasons: string[];
  aiInsight?: string;
  metadata: EmailMetadata;
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const SUSPICIOUS_TLDS = [
  ".xyz", ".top", ".club", ".work", ".click", ".link", ".info", ".gq", ".ml", ".cf",
  ".ga", ".tk", ".buzz", ".icu", ".cam", ".rest", ".monster",
];

const PHISHING_KEYWORDS = [
  "verify your account", "confirm your identity", "suspend", "suspended",
  "unusual activity", "unauthorized", "click here immediately",
  "act now", "urgent action required", "your account will be closed",
  "validate your information", "confirm your password", "update your payment",
  "reset your password immediately", "security alert", "account locked",
  "won a prize", "you have won", "lottery winner", "claim your reward",
  "congratulations you", "inheritance", "million dollars",
  "bitcoin investment", "guaranteed return", "double your money",
  "nigerian prince", "dear beneficiary", "dear friend",
  "wire transfer", "western union", "moneygram",
];

const SPOOFING_INDICATORS = [
  "reply-to differs from from",
  "display name mismatch",
  "recently registered domain",
];

function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"']+/gi;
  return text.match(urlRegex) || [];
}

function checkUrlThreats(urls: string[]): string[] {
  const threats: string[] = [];

  for (const url of urls) {
    try {
      const parsed = new URL(url);

      for (const tld of SUSPICIOUS_TLDS) {
        if (parsed.hostname.endsWith(tld)) {
          threats.push(`Suspicious URL with high-risk TLD: ${url}`);
          break;
        }
      }

      if (parsed.hostname.match(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/)) {
        threats.push(`URL uses an IP address instead of a domain name: ${url}`);
      }

      if (parsed.hostname.length > 50) {
        threats.push(`URL has an unusually long hostname: ${url}`);
      }

      if (parsed.hostname.includes("login") || parsed.hostname.includes("signin") || parsed.hostname.includes("secure")) {
        const knownDomains = ["google.com", "microsoft.com", "apple.com", "amazon.com", "paypal.com"];
        const isKnown = knownDomains.some(d => parsed.hostname.endsWith(d));
        if (!isKnown) {
          threats.push(`URL mimics a login page from an unknown domain: ${url}`);
        }
      }

      if (url.includes("%") && url.match(/%[0-9a-f]{2}/gi)) {
        const encodedCount = (url.match(/%[0-9a-f]{2}/gi) || []).length;
        if (encodedCount > 3) {
          threats.push(`URL contains excessive encoded characters (possible obfuscation): ${url}`);
        }
      }
    } catch {
    }
  }

  return threats;
}

function checkPhishingContent(body: string): string[] {
  const threats: string[] = [];
  const lowerBody = body.toLowerCase();

  for (const keyword of PHISHING_KEYWORDS) {
    if (lowerBody.includes(keyword.toLowerCase())) {
      threats.push(`Suspicious phishing phrase detected: "${keyword}"`);
    }
  }

  const urgencyWords = ["immediately", "urgent", "asap", "right now", "within 24 hours", "expires today"];
  let urgencyCount = 0;
  for (const word of urgencyWords) {
    if (lowerBody.includes(word)) urgencyCount++;
  }
  if (urgencyCount >= 2) {
    threats.push("Email creates a strong sense of urgency (common phishing tactic)");
  }

  return threats;
}

function checkHeaders(headers: string): string[] {
  const threats: string[] = [];
  const lowerHeaders = headers.toLowerCase();

  if (lowerHeaders.includes("spf=fail") || lowerHeaders.includes("spf=softfail")) {
    threats.push("SPF check failed - the sender's domain may not authorize this email server");
  }

  if (lowerHeaders.includes("dkim=fail")) {
    threats.push("DKIM verification failed - the email may have been tampered with in transit");
  }

  if (lowerHeaders.includes("dmarc=fail")) {
    threats.push("DMARC check failed - the sender's domain policy was not met");
  }

  const fromMatch = headers.match(/^From:.*?<(.+?)>/mi);
  const replyToMatch = headers.match(/^Reply-To:.*?<(.+?)>/mi);
  if (fromMatch && replyToMatch) {
    const fromDomain = fromMatch[1].split("@")[1];
    const replyDomain = replyToMatch[1].split("@")[1];
    if (fromDomain && replyDomain && fromDomain.toLowerCase() !== replyDomain.toLowerCase()) {
      threats.push(`Reply-To domain (${replyDomain}) differs from From domain (${fromDomain}) - possible spoofing`);
    }
  }

  if (lowerHeaders.includes("x-mailer: phpmailer") || lowerHeaders.includes("x-mailer: swiftmailer")) {
    threats.push("Email sent using a bulk-mailing library (PHPMailer/SwiftMailer)");
  }

  return threats;
}

function checkAttachmentNames(body: string): string[] {
  const threats: string[] = [];
  const dangerousExtensions = [".exe", ".scr", ".bat", ".cmd", ".vbs", ".js", ".ps1", ".msi", ".pif", ".hta", ".wsf"];

  const attachmentMatches = body.match(/filename="?([^";\r\n]+)"?/gi) || [];
  for (const match of attachmentMatches) {
    const filename = match.replace(/filename="?/i, "").replace(/"$/, "").trim();
    for (const ext of dangerousExtensions) {
      if (filename.toLowerCase().endsWith(ext)) {
        threats.push(`Dangerous attachment detected: ${filename} (executable file type)`);
      }
    }
    if (filename.match(/\.\w+\.\w+$/)) {
      threats.push(`Suspicious double extension in attachment: ${filename}`);
    }
  }

  return threats;
}

interface AIAnalysisResult {
  threatLevel: "GREEN" | "AMBER" | "RED";
  findings: string[];
  insight: string;
}

async function getAIAnalysis(emailContent: string): Promise<AIAnalysisResult | null> {
  try {
    const truncated = emailContent.substring(0, 8000);

    const response = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: `You are an expert email security analyst working for EmailsGuard, an email threat analysis service.

IMPORTANT CONTEXT: Users of our service forward suspicious emails to us for analysis. The email you receive will be a FORWARDED email. You MUST focus your analysis on the ORIGINAL email content inside the forwarding wrapper, NOT on the forwarding user or the act of forwarding itself.

Specifically:
- IGNORE the outermost forwarding headers (the user forwarding to scan@emailsguard.com). These belong to our trusted registered user.
- FOCUS on the original sender, content, links, and attachments of the email that was forwarded.
- The forwarding user is a legitimate registered user of our service - do NOT flag them as suspicious.
- SPF/DKIM/DMARC failures on the outermost layer may simply be because the email was forwarded and should be weighted lower. Focus on the original email's authentication results if available.
- Forwarding artifacts like "---------- Forwarded message ----------" or "From: ... Sent: ... To: ... Subject: ..." headers are normal and should NOT be treated as suspicious.

Respond ONLY with valid JSON in this exact format:
{
  "threatLevel": "GREEN" | "AMBER" | "RED",
  "findings": ["finding 1", "finding 2"],
  "insight": "A concise 1-2 sentence expert summary of the overall threat assessment"
}

Rules:
- GREEN: The original email appears legitimate with no threats detected
- AMBER: Some suspicious indicators in the original email but not definitively malicious
- RED: Clear signs of phishing, malware, scam, or other malicious intent in the original email
- findings: List specific threats found IN THE ORIGINAL EMAIL. Each finding should be a clear, actionable statement. Empty array if GREEN.
- insight: Expert-level summary explaining the overall assessment of the original email. Always provide this.
- Focus on threats NOT easily caught by simple keyword matching: social engineering tactics, brand impersonation, context manipulation, hidden redirects, lookalike domains, etc.
- Do NOT include generic advice. Only report specific observations about the ORIGINAL email being analysed.
- Do NOT flag the forwarding user or forwarding process as a threat.`
        },
        {
          role: "user",
          content: `Analyse this email for security threats:\n\n${truncated}`
        }
      ],
      max_tokens: 1024,
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) return null;

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);

    if (!parsed.threatLevel || !["GREEN", "AMBER", "RED"].includes(parsed.threatLevel)) {
      return null;
    }

    return {
      threatLevel: parsed.threatLevel,
      findings: Array.isArray(parsed.findings) ? parsed.findings.map((f: any) => String(f)) : [],
      insight: typeof parsed.insight === "string" ? parsed.insight : "",
    };
  } catch (error: any) {
    console.error(`AI analysis error: ${error.message}`);
    return null;
  }
}

function extractMetadata(rawEmail: string): EmailMetadata {
  const getHeader = (name: string): string => {
    const regex = new RegExp(`^${name}:\\s*(.+)$`, "mi");
    const match = rawEmail.match(regex);
    return match ? match[1].trim() : "";
  };

  return {
    from: getHeader("From"),
    to: getHeader("To"),
    subject: getHeader("Subject"),
    date: getHeader("Date"),
  };
}

function ruleBasedAnalysis(rawEmail: string): { reasons: string[]; headers: string; body: string } {
  const reasons: string[] = [];

  const headerBodySplit = rawEmail.indexOf("\r\n\r\n") !== -1
    ? rawEmail.indexOf("\r\n\r\n")
    : rawEmail.indexOf("\n\n");

  const headers = headerBodySplit !== -1 ? rawEmail.substring(0, headerBodySplit) : "";
  const body = headerBodySplit !== -1 ? rawEmail.substring(headerBodySplit) : rawEmail;

  reasons.push(...checkHeaders(headers));

  const urls = extractUrls(body);
  reasons.push(...checkUrlThreats(urls));

  reasons.push(...checkPhishingContent(body));

  reasons.push(...checkAttachmentNames(rawEmail));

  return { reasons, headers, body };
}

export async function analyzeEmail(rawEmail: string): Promise<AnalysisResult> {
  const ruleResult = ruleBasedAnalysis(rawEmail);
  const metadata = extractMetadata(rawEmail);

  const aiResult = await getAIAnalysis(rawEmail);

  const allReasons = [...ruleResult.reasons];

  if (aiResult && aiResult.findings.length > 0) {
    const existingLower = new Set(allReasons.map(r => r.toLowerCase()));
    for (const finding of aiResult.findings) {
      const isDuplicate = Array.from(existingLower).some(existing =>
        existing.includes(finding.toLowerCase().substring(0, 30)) ||
        finding.toLowerCase().includes(existing.substring(0, 30))
      );
      if (!isDuplicate) {
        allReasons.push(`[AI] ${finding}`);
      }
    }
  }

  const threatLevels: ThreatLevel[] = [];

  if (allReasons.length === 0) {
    threatLevels.push("GREEN");
  } else if (allReasons.length <= 2) {
    threatLevels.push("AMBER");
  } else {
    threatLevels.push("RED");
  }

  if (aiResult) {
    threatLevels.push(aiResult.threatLevel);
  }

  const levelPriority: Record<ThreatLevel, number> = { GREEN: 0, AMBER: 1, RED: 2 };
  const level = threatLevels.reduce((highest, current) =>
    levelPriority[current] > levelPriority[highest] ? current : highest
  );

  let summary: string;
  if (level === "GREEN") {
    summary = "No threats detected. This email appears safe based on our rule-based and AI-powered analysis of headers, links, content, and attachments.";
  } else if (level === "AMBER") {
    summary = "Potential threat detected. This email shows some warning signs. Exercise caution - verify the sender independently before taking any action.";
  } else {
    summary = "Threat detected! This email shows multiple indicators of malicious intent. Do not click any links, download attachments, or respond to this email. Delete it immediately.";
  }

  return {
    level,
    summary,
    reasons: allReasons,
    aiInsight: aiResult?.insight || undefined,
    metadata,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildResponseHtml(result: AnalysisResult): string {
  const colorMap = {
    GREEN: { bg: "#dcfce7", text: "#166534", border: "#86efac", label: "GREEN - No Threat Detected" },
    AMBER: { bg: "#fef3c7", text: "#92400e", border: "#fcd34d", label: "AMBER - Potential Threat" },
    RED: { bg: "#fecaca", text: "#991b1b", border: "#f87171", label: "RED - Threat Detected" },
  };

  const color = colorMap[result.level];
  const meta = result.metadata;

  const reasonsList = result.reasons.length > 0
    ? result.reasons.map(r => `<li style="margin-bottom:8px;color:#374151;">${escapeHtml(r)}</li>`).join("")
    : `<li style="color:#374151;">No specific threats were identified.</li>`;

  const aiInsightSection = result.aiInsight
    ? `<div style="background-color:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:16px;margin-bottom:20px;">
        <h3 style="color:#3730a3;font-size:14px;margin:0 0 8px;">AI Expert Assessment</h3>
        <p style="color:#4338ca;font-size:14px;margin:0;line-height:1.5;">${escapeHtml(result.aiInsight)}</p>
      </div>`
    : "";

  const metaRow = (label: string, value: string) =>
    `<tr>
      <td style="padding:4px 12px 4px 0;color:#6b7280;font-size:13px;font-weight:600;white-space:nowrap;vertical-align:top;">${label}</td>
      <td style="padding:4px 0;color:#374151;font-size:13px;word-break:break-word;">${escapeHtml(value || "(not available)")}</td>
    </tr>`;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,Helvetica,sans-serif;margin:0;padding:0;background-color:#f9fafb;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="text-align:center;padding:20px 0;">
      <h1 style="color:#1f2937;font-size:24px;margin:0;">EmailsGuard</h1>
      <p style="color:#6b7280;font-size:14px;margin:4px 0 0;">Email Threat Analysis Report</p>
    </div>

    <div style="background-color:${color.bg};border:2px solid ${color.border};border-radius:8px;padding:20px;margin-bottom:20px;">
      <h2 style="color:${color.text};font-size:20px;margin:0 0 8px;">
        ${color.label}
      </h2>
      <p style="color:${color.text};font-size:14px;margin:0;">${result.summary}</p>
    </div>

    <div style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:20px;margin-bottom:20px;">
      <h3 style="color:#1f2937;font-size:16px;margin:0 0 12px;">Original Email Details</h3>
      <table style="width:100%;border-collapse:collapse;">
        ${metaRow("From:", meta.from)}
        ${metaRow("To:", meta.to)}
        ${metaRow("Subject:", meta.subject)}
        ${metaRow("Date:", meta.date)}
      </table>
    </div>

    ${aiInsightSection}

    <div style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:20px;margin-bottom:20px;">
      <h3 style="color:#1f2937;font-size:16px;margin:0 0 12px;">Analysis Details</h3>
      <ul style="padding-left:20px;margin:0;">
        ${reasonsList}
      </ul>
    </div>

    <div style="background-color:#f3f4f6;border-radius:8px;padding:16px;margin-bottom:20px;">
      <p style="color:#6b7280;font-size:12px;margin:0;line-height:1.5;">
        <strong>Disclaimer:</strong> This analysis is provided by EmailsGuard as a supplementary security tool only.
        It is not a substitute for professional cybersecurity advice or comprehensive email security solutions.
        While we strive for accuracy, no automated system can guarantee 100% threat detection.
        EmailsGuard accepts no liability for any damages, losses, or security breaches arising from
        reliance on our analysis results. Users are responsible for exercising their own judgement
        when handling suspicious emails.
      </p>
    </div>

    <div style="text-align:center;padding:10px 0;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">
        This email was sent by EmailsGuard. Your forwarded email was not stored and has been permanently discarded.
      </p>
      <p style="color:#9ca3af;font-size:12px;margin:4px 0 0;">
        Emails are encrypted in transit using TLS.
      </p>
    </div>
  </div>
</body>
</html>`;
}
