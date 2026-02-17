# EmailsGuard - Email Threat Analysis Service

## Overview
EmailsGuard is an email threat analysis service. Users register on the website, then forward suspicious emails as attachments to scan@emailsguard.com. The service analyses the email for threats and responds with a colour-coded result (Green/Amber/Red) with detailed reasoning. Emails are never stored.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui components
- **Backend**: Express.js
- **Database**: PostgreSQL (Drizzle ORM)
- **Email**: SendGrid (via Replit connector integration) for sending analysis results
- **AI**: OpenAI (via Replit AI Integrations) for enhanced threat analysis
- **Inbound**: SendGrid Inbound Parse webhook at POST /api/inbound

## Key Files
- `shared/schema.ts` - Database schema (users table)
- `server/routes.ts` - API routes (registration, check status, inbound webhook)
- `server/emailAnalyzer.ts` - Threat analysis engine (rule-based + AI-powered)
- `server/sendgrid.ts` - SendGrid client (Replit connector)
- `server/storage.ts` - Database storage layer
- `server/db.ts` - Database connection
- `client/src/pages/` - Frontend pages (home, register, check-status, instructions)

## API Routes
- POST /api/auth/register - User registration
- POST /api/auth/check - Check if email is registered (returns registered status + name)
- POST /api/inbound - SendGrid Inbound Parse webhook (receives forwarded emails)

## Features
- User registration (no login required - service works via email forwarding)
- Check registration status by email
- AI-enhanced email threat analysis (rule-based + OpenAI GPT)
- Analysis of SPF, DKIM, DMARC, phishing, URLs, attachments, social engineering
- Response emails include original email metadata (from, to, subject, date)
- SendGrid integration for sending response emails
- Instructions for forwarding emails as attachments in Outlook and Gmail
- Disclaimer on website and in response emails
- Zero email storage policy
- TLS encryption in transit

## Domain
emailsguard.com - Analysis address: scan@emailsguard.com
