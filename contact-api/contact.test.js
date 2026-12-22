import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/contact.js";

const ORIGIN = "https://mohammad-abushehada.github.io";
const good = { name: "Sara", email: "sara@example.com", message: "Hi <b>there</b>" };

async function call(body, { method = "POST", origin = ORIGIN, ip = Math.random().toString() } = {}) {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; } };
  await handler({ method, headers: { origin, "x-real-ip": ip }, body }, res);
  return res;
}
function mock(...statuses) {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push(init); const s = statuses[Math.min(calls.length - 1, statuses.length - 1)]; return { ok: s < 300, status: s }; };
  return calls;
}
test.beforeEach(() => { process.env.RESEND_API_KEY = "test"; process.env.CONTACT_TO = "me@example.com"; console.error = () => {}; });

test("sends an escaped email with reply-to", async () => {
  const calls = mock(200); const res = await call(good); const sent = JSON.parse(calls[0].body);
  assert.equal(res.code, 200); assert.equal(sent.reply_to, good.email);
  assert.ok(sent.html.includes("&lt;b&gt;") && !sent.html.includes("<b>there"));
});
test("retries once with the same idempotency key", async () => {
  const calls = mock(500, 200); assert.equal((await call(good)).code, 200); assert.equal(calls.length, 2);
  assert.equal(calls[0].headers["Idempotency-Key"], calls[1].headers["Idempotency-Key"]);
});
test("does not retry a rejected request", async () => { const calls = mock(422); assert.equal((await call(good)).code, 502); assert.equal(calls.length, 1); });
test("rejects bad input and other sites", async () => {
  const calls = mock(200);
  assert.equal((await call({ ...good, email: "nope" })).code, 400);
  assert.equal((await call({ ...good, message: "x".repeat(5001) })).code, 400);
  assert.equal((await call(null)).code, 400);
  assert.equal((await call(good, { origin: "https://evil.example" })).code, 403);
  assert.equal((await call(good, { method: "GET" })).code, 405);
  assert.equal((await call(undefined, { method: "OPTIONS" })).code, 204);
  assert.equal((await call({ ...good, _honey: "bot" })).code, 200);
  assert.equal(calls.length, 0);
});
test("limits repeated messages", async () => { mock(200); const codes = []; for (let i = 0; i < 6; i++) codes.push((await call(good, { ip: "same" })).code); assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]); });
test("reports missing configuration", async () => { delete process.env.RESEND_API_KEY; assert.equal((await call(good)).code, 503); });
