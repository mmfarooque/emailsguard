# EmailsGuard - Email Threat Analysis Service

## Overview
EmailsGuard is an email threat analysis service currently in beta. Users register on the website, then forward suspicious emails as attachments to scan@emailsguard.com. The service analyses the email for threats and responds with a colour-coded result (Green/Amber/Red) with detailed reasoning. Emails are never stored. Users are limited to 1 analysis per day during the beta period.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui components
- **Backend**: Express.js
- **Database**: PostgreSQL (Drizzle ORM)
- **Email**: SendGrid (via Replit connector integration) for sending analysis results
- **AI**: OpenAI (via Replit AI Integrations) for enhanced threat analysis
- **Inbound**: SendGrid Inbound Parse webhook at POST /api/inbound

## Key Files
- `shared/schema.ts` - Database schema (users table, comments table)
- `server/routes.ts` - API routes (registration, check status, comments, captcha, inbound webhook)
- `server/emailAnalyzer.ts` - Threat analysis engine (rule-based + AI-powered)
- `server/sendgrid.ts` - SendGrid client (Replit connector)
- `server/storage.ts` - Database storage layer
- `server/db.ts` - Database connection
- `server/captcha.ts` - Server-side math captcha generation and verification
- `server/profanityFilter.ts` - Profanity filter for comment moderation
- `client/src/pages/` - Frontend pages (home, register, check-status, instructions)

## API Routes
- GET /api/captcha - Generate a math captcha challenge (returns id + question)
- POST /api/auth/register - User registration (requires captcha)
- POST /api/auth/check - Check if email is registered (returns registered status + name)
- GET /api/comments - Get all comments (newest first)
- POST /api/comments - Post a comment (requires captcha, profanity filtered)
- POST /api/inbound - SendGrid Inbound Parse webhook (receives forwarded emails)

## Features
- User registration with math captcha bot protection (no login required)
- Check registration status by email
- AI-enhanced email threat analysis (rule-based + OpenAI GPT)
- Rate limiting: 1 email analysis per user per day (beta)
- Public comments section with profanity filtering
- Analysis of SPF, DKIM, DMARC, phishing, URLs, attachments, social engineering
- Response emails include original email metadata (from, to, subject, date)
- SendGrid integration for sending response emails
- Instructions for forwarding emails as attachments in Outlook and Gmail
- Beta badge and notice on website
- Disclaimer on website and in response emails
- Zero email storage policy
- TLS encryption in transit

## Domain
emailsguard.com - Analysis address: scan@emailsguard.com
