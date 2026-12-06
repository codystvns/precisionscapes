# Precision Scapes CRM prototype

Serve `dist/` with any static HTTP server. For example, run `python3 -m http.server 8080 --directory dist` from the project root and open `http://localhost:8080`. No packages or credentials are required.

The dashboard uses fictional records and browser storage. Start in the dashboard and select **Test quote form**. Pick a sample request, submit, then open the new lead. It is stored as a website inquiry in the same browser. Convert it to a client and create a job from the client record. Draft a sample agreement from the job, simulate a text or email, and record a typed test signature. Complete the job to open the invoice builder and simulate paying it. Riley's existing mowing visit is available to test recurring scheduling. Reload to verify edits persist in the same browser. Use a fresh browser profile to start over. Use sample data only. The quote preview asks for services and preferences, provides an on-screen confirmation and saves photo filenames only. It does not send messages or book jobs.

## First staging milestone

- Apply `migrations/0001_leads_clients.sql` to a separate staging D1 database. It contains the phase-one tables only and is independent of the static demo.
- Put the admin API and interface behind an authenticated owner account. Keep administrator endpoints private and reserve separate token-scoped routes for customer documents.
- Test a staging copy of the existing quote Worker against the actual form field names and multipart request. Keep validation, Turnstile, honeypot, photo handling, and the current production email path. Store a sanitized allowlisted payload after validation. Exclude CAPTCHA tokens and attachment bytes. Use an intake identifier reused on retry, without collapsing submissions merely because their contents match.
- Preserve successful email delivery if lead storage fails and alert on the missing D1 write so it can be reconciled. Test duplicate submission, D1 failure, and email failure before touching the live Worker. Convert a lead and create or attach its client and property in one transaction.
- Defer persistent photo storage to private R2. Keep the existing photo email workflow available for the first lead-capture pilot.

## Follow-on milestones

- Associate each job and cadence with a property. Keep its recurrence date separate from the scheduled visit date. Enforce uniqueness on cadence plus recurrence date, and generate the next occurrence transactionally. Decide with Jake how to handle skipped visits and seasonal pauses.
- Keep sent contracts versioned and locked. Protect each recipient link with an expiring, revocable token. Store consent and signing events alongside the signed copy. Store generated PDFs privately.
- Store invoice money in integer cents and link line items to their invoice. Choose whether to group several jobs on one invoice before building the billing schema. Keep invoice status separate from job completion.
- Choose a processor after confirming bookkeeping and on-site payment needs. Use the processor's hosted checkout and reconcile payment through verified, retry-safe events. The prototype uses one invoice per completed job and simulates a full payment.

## From Jake’s questionnaire

- Lawn care and Christmas lights are the main services. Offer sod installation, landscaping, and gutter cleaning as distinct intake options, including combinations.
- Accept requests and preferred Christmas light install windows. Jake confirms pricing and books the work. Preserve weekly and biweekly mowing, with one-time and as-needed requests supported.
- Plan for text alerts to Jake, a customer receipt, and appointment reminders. Keep notification delivery separate from capturing the lead.
- Support holiday-light deposits, balance invoices and annual renewals in later milestones. Jake currently accepts cash, checks, Venmo, Cash App, and PayPal. The prototype leaves the new payment and bookkeeping providers open.
