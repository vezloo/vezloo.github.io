# VEZLOO — Complete frontend prototype

## Included
- `index.html` — full page structure and navigation
- `styles.css` — responsive premium sage / deep-green theme
- `app.js` — sample task cards, filters, task detail preview, fee calculator, post-task preview, demo login/signup/profile modals
- `assets/vezloo-mark.svg` — original simple V/infinity symbol used in the website

## Brand
The visible wordmark is VEZLOO, with the two O letters represented by an infinity glyph. The logo symbol is an inline SVG asset in `assets/vezloo-mark.svg`.

## Current functionality
This is a frontend-only prototype. It does not save or publish tasks, authenticate users, assign workers, process payments, store personal information, or release payouts. All sample tasks and auth/payment interactions are clearly labelled as previews.

## Before production
A production release still needs Supabase Auth, database tables, row-level security, server-side validation, task moderation, race-safe task assignment, evidence upload, customer approval, dispute handling, Razorpay integration with server-side payment verification, approved marketplace payout/settlement setup, privacy/terms/refund review, and end-to-end security testing.

## Deploy
Upload the complete contents of this folder to the root of the GitHub Pages repository. Keep the `assets` folder and all three root files together. Do not upload only `index.html`.
