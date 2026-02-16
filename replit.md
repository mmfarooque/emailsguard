# EmailsGuard - Email Threat Analysis Service

## Overview
EmailsGuard is an email threat analysis service. Users register on the website, then forward suspicious emails as attachments to scan@emailsguard.com. The service analyses the email for threats and responds with a colour-coded result (Green/Amber/Red) with detailed reasoning. Emails are never stored.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui components
- **Backend**: Express.js with session-based auth
- **Database**: PostgreSQL (Drizzle ORM)
- **Email**: SendGrid (via Replit connector integration) for sending analysis results
- **Inbound**: SendGrid Inbound Parse webhook at POST /api/inbound

## Key Files
- `shared/schema.ts` - Database schema (users table)
- `server/routes.ts` - API routes (auth + inbound webhook)
- `server/emailAnalyzer.ts` - Threat analysis engine
- `server/sendgrid.ts` - SendGrid client (Replit connector)
- `server/storage.ts` - Database storage layer
- `server/db.ts` - Database connection
- `client/src/pages/` - All frontend pages (home, register, login, dashboard, instructions)

## API Routes
- POST /api/auth/register - User registration
- POST /api/auth/login - User login
- POST /api/auth/logout - User logout
- GET /api/auth/me - Get current user
- POST /api/inbound - SendGrid Inbound Parse webhook (receives forwarded emails)

## Features
- User registration and login with session-based auth
- Email threat analysis (SPF, DKIM, DMARC, phishing, URL analysis, attachment checking)
- SendGrid integration for sending response emails
- Instructions for forwarding emails as attachments in Outlook and Gmail
- Disclaimer on website and in response emails
- Zero email storage policy
- TLS encryption in transit

## Domain
emailsguard.com - Analysis address: scan@emailsguard.com
