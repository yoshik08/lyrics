// api/playback.js — playback controls (Premium only).
// POST /api/playback?action=play|pause|next|previous, or action=seek&ms=<position>
// All Spotify calls stay server-side; tokens never reach the browser.
// 401: no session. 403 {error:'premium_required'}: not a Premium account.
// 404 {error:'no_active_device'}: Spotify has no active device to control.
// 409 {error:'restricted'}: Spotify refused this command right now (e.g. pausing
//     something already paused); the session is fine.
// 405: anything but POST (a GET link must not be able to control playback).
import { getSession, clearSessionCookie } from "./_session.js";

const ACTIONS = {
  play: ["PUT", "/v1/me/player/play"],
  pause: ["PUT", "/v1/me/player/pause"],
  next: ["POST", "/v1/me/player/next"],
  previous: ["POST", "/v1/me/player/previous"],
  seek: ["PUT", "/v1/me/player/seek"],
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method && req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const action = (req.query || {}).action;
  if (!ACTIONS[action]) {
    return res.status(400).json({ error: "bad_action" });
  }
  const ms = Number((req.query || {}).ms);
  if (action === "seek" && !(Number.isInteger(ms) && ms >= 0 && ms < 36e6)) {
    return res.status(400).json({ error: "bad_position" });
  }

  let sess = null;
  try {
    sess = await getSession(req, res);
  } catch (e) {
    if (e && e.transient) return res.status(502).json({ error: "spotify_unreachable" });
    sess = null;
  }
  if (!sess) return res.status(401).json({ error: "not_logged_in" });
  if (!sess.premium) {
    return res.status(403).json({ error: "premium_required" });
  }

  const [method, path] = ACTIONS[action];
  try {
    const r = await fetch("https://api.spotify.com" + path + (action === "seek" ? "?position_ms=" + ms : ""), {
      method,
      headers: { Authorization: `Bearer ${sess.access_token}` },
    });
    if (r.status === 401) {
      clearSessionCookie(res);
      return res.status(401).json({ error: "not_logged_in" });
    }
    if (r.status === 403) {
      // 403 is a refused command, not a dead token: never log the user out for it
      const body = await r.json().catch(() => null);
      const reason = body && body.error && body.error.reason;
      if (reason === "PREMIUM_REQUIRED") {
        return res.status(403).json({ error: "premium_required" });
      }
      return res.status(409).json({ error: "restricted" });
    }
    if (r.status === 404) {
      return res.status(404).json({ error: "no_active_device" });
    }
    if (r.status === 429) {
      return res
        .status(429)
        .json({ error: "rate_limited", retryAfter: +r.headers.get("retry-after") || 10 });
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "spotify_unreachable" });
  }
}
