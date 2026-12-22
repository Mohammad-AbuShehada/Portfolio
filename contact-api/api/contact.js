// Sends portfolio contact messages by email through Resend.
// Environment variables: RESEND_API_KEY, CONTACT_TO, CONTACT_FROM (optional).
import { randomUUID } from "node:crypto";

const ALLOWED_ORIGINS = ["https://mohammad-abushehada.github.io"];
const LIMITS = { name: 100, email: 200, message: 5000 };
const RATE = { max: 5, windowMs: 10 * 60 * 1000 };

// Best effort: each server instance keeps its own counters.
const hits = new Map();

function isRateLimited(ip, now = Date.now()) {
  for (const [key, times] of hits) {
    if (now - times[times.length - 1] > RATE.windowMs) hits.delete(key);
  }
  const recent = (hits.get(ip) || []).filter((time) => now - time < RATE.windowMs);
  if (recent.length >= RATE.max) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const clean = (value) => (typeof value === "string" ? value.trim() : "");

function buildEmail({ name, email, message }) {
  const [n, e, m] = [name, email, message].map(escapeHtml);
  return `<!doctype html>
<html lang="en"><body style="margin:0;background:#f3f1ec;font-family:Segoe UI,Arial,sans-serif;color:#131920">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0e1822;padding:22px 28px;color:#f5f0e8;font-size:18px;font-weight:600">New message from your portfolio</td></tr>
<tr><td style="padding:26px 28px 6px">
<div dir="auto" style="font-size:20px;font-weight:600">${n}</div>
<a href="mailto:${e}" style="color:#8a5527;font-size:15px;text-decoration:none">${e}</a></td></tr>
<tr><td style="padding:16px 28px 24px"><div dir="auto" style="font-size:16px;line-height:1.65;white-space:pre-wrap;word-break:break-word">${m}</div></td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #ebe6dc;color:#5e6b7a;font-size:14px">Reply to this email to answer ${n} directly.</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendWithRetry(payload, apiKey) {
  // The same key on every attempt stops a retry from sending the email twice.
  const idempotencyKey = randomUUID();
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) return true;
      status = response.status;
    } catch {
      // Network error or timeout: retry below.
    }
    console.error("Resend request failed", { attempt, status });
    const canRetry = status === 0 || status === 429 || status >= 500;
    if (!canRetry || attempt >= 1) return false;
    await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 300));
  }
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  const allowed = ALLOWED_ORIGINS.includes(origin);
  res.setHeader("Vary", "Origin");
  if (allowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "86400");
  }

  if (req.method === "OPTIONS") return res.status(allowed ? 204 : 403).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!allowed) return res.status(403).json({ error: "Origin not allowed." });

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "Invalid request." });

  // Hidden field: people leave it empty, bots fill it in.
  if (clean(body._honey)) return res.status(200).json({ ok: true });

  const name = clean(body.name).replace(/\s+/g, " ");
  const email = clean(body.email);
  const message = clean(body.message);
  if (!name || !email || !message) return res.status(400).json({ error: "Please fill in all fields." });
  if (name.length > LIMITS.name || email.length > LIMITS.email || message.length > LIMITS.message) {
    return res.status(400).json({ error: "The message is too long." });
  }
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = process.env;
  if (!RESEND_API_KEY || !CONTACT_TO) return res.status(503).json({ error: "Email is not configured." });

  const ip = clean(req.headers["x-real-ip"]) || "unknown";
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: "Too many messages. Please try again in a few minutes." });
  }

  const sent = await sendWithRetry(
    {
      from: CONTACT_FROM || "Portfolio <onboarding@resend.dev>",
      to: [CONTACT_TO],
      reply_to: email,
      subject: `Portfolio message from ${name}`,
      html: buildEmail({ name, email, message }),
      text: `${name} <${email}>\n\n${message}`,
    },
    RESEND_API_KEY,
  );
  return sent ? res.status(200).json({ ok: true }) : res.status(502).json({ error: "The message could not be sent." });
}
