# WEZE MVP

WEZE is a pilot escrow trust layer for Android phone transactions in Addis Ababa. This repository contains a minimal Node.js/Express MVP built to match the PRD requirements for a controlled pilot environment.

## Features

- Buyer and merchant signup with OTP simulation
- Listing approval flow for vetted merchants
- Escrow lifecycle transitions for pending payment, hub pass/fail, release, dispute, and refund
- Hub inspection and photo evidence capture
- One-time OTP verification before release
- Dispute holdback enforcement within 48 hours
- Reconciliation summary for held and hub-passed transactions
- Telegram-style support logging stub

## Run locally

```bash
npm install
npm start
```

Then visit http://localhost:3000

## Test

```bash
npm test
```

## Notes

This is a pilot MVP, not a licensed financial product. All money movement remains a manual business process under a two-person authorization model, while the app tracks the transaction state machine and audit log.
