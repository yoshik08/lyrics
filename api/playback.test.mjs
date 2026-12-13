import test from "node:test";
import assert from "node:assert";

process.env.SESSION_SECRET = "test-secret-not-the-real-one";
process.env.SPOTIFY_CLIENT_ID = "test-client";
const { encryptSession, parseCookies, SESSION_COOKIE } = await import("./_session.js");
const { default: playback } = await import("./playback.js");
const { default: player } = await import("./player.js");
const { default: status } = await import("./auth/status.js");

const cookieFor = (sess) => SESSION_COOKIE + "=" + encodeURIComponent(encryptSession(sess));
const fresh = cookieFor({ access_token: "t", refresh_token: "r", expires_at: Date.now() + 3600e3, premium: true, premium_at: Date.now() });
const expired = cookieFor({ access_token: "old", refresh_token: "r", expires_at: 0, premium: true, premium_at: Date.now() });
const freeAcct = cookieFor({ access_token: "t", refresh_token: "r", expires_at: Date.now() + 3600e3, premium: false, premium_at: Date.now() });

async function run(handler, { method = "POST", query = {}, cookie = fresh, fetchImpl }) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl || (async () => { throw new Error("no network in tests"); });
  const out = { status: 200, body: null, headers: {} };
  const res = {
    setHeader(k, v) { out.headers[k] = v; }, getHeader(k) { return out.headers[k]; },
    status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; },
  };
  try { await handler({ method, query, headers: cookie ? { cookie } : {} }, res); }
  finally { globalThis.fetch = realFetch; }
  return out;
}
const reply = (status, body) => async () => ({ status, ok: status < 400, json: async () => body, headers: new Map() });

test("playback: GET is refused (a link must not control playback)", async () => {
  const r = await run(playback, { method: "GET", query: { action: "next" } });
  assert.strictEqual(r.status, 405);
});

test("playback: unknown action -> 400", async () => {
  const r = await run(playback, { query: { action: "nope" } });
  assert.strictEqual(r.status, 400);
});

test("playback: free account -> 403 premium_required, no spotify call", async () => {
  const r = await run(playback, { query: { action: "play" }, cookie: freeAcct });
  assert.strictEqual(r.status, 403);
  assert.strictEqual(r.body.error, "premium_required");
});

test("playback: spotify 403 'restriction violated' keeps the session (409, no cookie cleared)", async () => {
  const r = await run(playback, {
    query: { action: "pause" },
    fetchImpl: reply(403, { error: { status: 403, message: "Player command failed: Restriction violated", reason: "UNKNOWN" } }),
  });
  assert.strictEqual(r.status, 409);
  assert.strictEqual(r.body.error, "restricted");
  assert.strictEqual(r.headers["Set-Cookie"], undefined);
});

test("playback: spotify 403 PREMIUM_REQUIRED -> 403 premium_required", async () => {
  const r = await run(playback, {
    query: { action: "play" },
    fetchImpl: reply(403, { error: { status: 403, reason: "PREMIUM_REQUIRED" } }),
  });
  assert.strictEqual(r.status, 403);
  assert.strictEqual(r.body.error, "premium_required");
});

test("playback: spotify 401 clears the session", async () => {
  const r = await run(playback, { query: { action: "next" }, fetchImpl: reply(401, {}) });
  assert.strictEqual(r.status, 401);
  assert.match(String(r.headers["Set-Cookie"]), /lyrics_session=;/);
});

test("playback: success -> 200 ok", async () => {
  const r = await run(playback, { query: { action: "next" }, fetchImpl: reply(204, null) });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.ok, true);
});

test("token refresh: network failure is transient, not a logout", async () => {
  const p = await run(player, { method: "GET", cookie: expired });
  assert.strictEqual(p.status, 200);
  assert.strictEqual(p.body.transient, true);
  const s = await run(status, { method: "GET", cookie: expired });
  assert.strictEqual(s.status, 503);
  const b = await run(playback, { query: { action: "next" }, cookie: expired });
  assert.strictEqual(b.status, 502);
});

test("token refresh: spotify 5xx is transient", async () => {
  const p = await run(player, { method: "GET", cookie: expired, fetchImpl: reply(503, null) });
  assert.strictEqual(p.body.transient, true);
});

test("token refresh: invalid_grant (400) logs out", async () => {
  const p = await run(player, { method: "GET", cookie: expired, fetchImpl: reply(400, { error: "invalid_grant" }) });
  assert.strictEqual(p.status, 401);
  const s = await run(status, { method: "GET", cookie: expired, fetchImpl: reply(400, { error: "invalid_grant" }) });
  assert.strictEqual(s.body.loggedIn, false);
});

test("token refresh: success rotates tokens and re-sets the cookie", async () => {
  const s = await run(status, {
    method: "GET", cookie: expired,
    fetchImpl: reply(200, { access_token: "new", refresh_token: "r2", expires_in: 3600 }),
  });
  assert.strictEqual(s.body.loggedIn, true);
  assert.match(String(s.headers["Set-Cookie"]), /lyrics_session=/);
});

test("parseCookies: a malformed cookie does not throw or hide the others", () => {
  const c = parseCookies({ headers: { cookie: "bad=%E0%A4%A; good=a%20b" } });
  assert.strictEqual(c.good, "a b");
  assert.strictEqual(c.bad, "%E0%A4%A");
});
