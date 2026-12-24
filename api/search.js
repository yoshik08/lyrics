// GET /api/search?top=1 | ?id=<track id> | ?q=<words>
// Songs come from Apple's public iTunes catalogue. The page asks it directly for searches and uses this as a
// fallback; the chart always comes through here, because Apple does not let browsers read it.
const pick = (t) => ({
  id: t.trackId, title: t.trackName, artist: t.artistName, album: t.collectionName || "",
  art: (t.artworkUrl100 || "").replace("100x100bb", "600x600bb"), duration: Math.round((t.trackTimeMillis || 0) / 1000),
});

export default async function handler(req, res) {
  const { q, id, top } = req.query || {};
  const get = async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  try {
    let songs;
    if (top) {
      const d = await get("https://itunes.apple.com/us/rss/topsongs/limit=24/json");
      songs = ((d.feed && d.feed.entry) || []).map((e) => ({
        id: Number(e.id.attributes["im:id"]), title: e["im:name"].label, artist: e["im:artist"].label,
        art: e["im:image"][e["im:image"].length - 1].label.replace(/\d+x\d+bb/, "300x300bb"),
      }));
    } else if (/^\d{1,15}$/.test(String(id || ""))) {
      songs = ((await get("https://itunes.apple.com/lookup?id=" + id)).results || []).filter((t) => t.kind === "song").map(pick);
    } else if (typeof q === "string" && q.trim()) {
      songs = ((await get("https://itunes.apple.com/search?entity=song&limit=25&term=" + encodeURIComponent(q.trim().slice(0, 120)))).results || []).map(pick);
    } else return res.status(400).json({ error: "q, id or top required" });
    res.setHeader("Cache-Control", top ? "s-maxage=21600, stale-while-revalidate=86400" : "s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({ songs });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "search_failed" });
  }
}
