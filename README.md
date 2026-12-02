# VEZLO — Complete Frontend Starter

This is the consolidated mobile-first frontend starter for VEZLO, built from the approved prototype and current product requirements.

## Included
- Responsive homepage and mobile navigation
- Task discovery, search, category/type filters and sorting
- Task details preview
- Task posting form with local/remote fields and 6-digit PIN validation
- Customer fee calculation (4%) and worker commission disclosure (3%)
- Customer/worker dashboard preview and task status concepts
- Login, signup and profile interface placeholders
- Clear preview-only notices; no fake payment or authentication success

## Run locally
Open `index.html` in a modern browser. For the most reliable preview, use a static local server or deploy the files to a temporary static host. The CSS and JavaScript are separate files, so do not upload only `index.html`.

## Important — not production-ready yet
This package is the complete frontend starter, not a live marketplace. It currently uses sample tasks and does not store user data or task submissions. No authentication, database, real-time assignment, admin approval, secure proof upload, messaging, reviews, dispute resolution, payment collection, payout or refund is connected.

## Planned secure integration
1. Supabase Auth for registration, login and password reset.
2. PostgreSQL tables with Row Level Security for profiles, tasks, applications, assignments, submissions, reviews, reports and a transaction ledger.
3. Server-side/Edge Function validation for task creation, worker assignment, task state transitions and role checks.
4. Razorpay order creation and payment verification on the server, webhook signature verification, idempotency and audited ledger entries.
5. Admin approval and moderation workflow.
6. Razorpay Route/approved payout capability only after provider approval, KYC and legal/accounting review. Do not describe the service as escrow unless specifically authorised.

## Business rules preserved
- One account can act as both customer and worker.
- Categories: Delivery, Cleaning, Loading & Unloading, Farm Work, Event Help, Shop Help, Research, Others. Data entry is classified under Others, not a separate category.
- Customer platform fee: 4% of task price.
- Worker commission: 3% of task price, deducted from payout after approved completion.
- Local tasks require city and 6-digit PIN. Remote tasks do not require local address fields.
- Customer-facing total preview is task price + 4% fee before applicable taxes. Tax treatment and invoicing require professional review.
- A task must not be visible until payment is verified and admin approval is complete. Single-worker tasks must have atomic assignment in the backend.
- Contact details must not be exposed publicly; reveal only according to the approved acceptance and privacy policy.

## Deploy
Upload the contents of this folder (not just the ZIP) to a static hosting provider. GitHub stores the source; GitHub Pages or another static host can serve this frontend. Backend secrets must never be placed in these frontend files.
