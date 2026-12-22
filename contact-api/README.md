# Portfolio contact service

A small serverless function that receives messages from the portfolio contact form and emails them through [Resend](https://resend.com).

It checks the sender's site and input, limits repeated messages, and retries once without sending duplicates. If it is unavailable, the form uses FormSubmit instead.

## Setup

Set these in the Vercel project, then redeploy:

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend API key with sending access |
| `CONTACT_TO` | Address that receives the messages |
| `CONTACT_FROM` | Optional sender, once a domain is verified in Resend |

Without a verified domain, Resend only delivers to the email address of the Resend account.

```bash
npm test
vercel deploy --prod
```
