// Lapisan perbaikan di atas scraper AM Finder.
const base = require("./amfinder-preset-scraper.cjs");

// 1. TikWM gratis dibatasi +-1 request/detik: antrekan semua panggilan ke sana.
const rawFetch = globalThis.fetch;
let queue = Promise.resolve();
let last = 0;
globalThis.fetch = (input, init = {}) => {
  if (!String(input?.url || input).startsWith("https://www.tikwm.com/")) return rawFetch(input, init);
  const run = queue.then(async () => {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    // timeout dihitung sejak request dikirim, bukan sejak antre
    return rawFetch(input, { ...init, signal: AbortSignal.timeout(8000) });
  });
  queue = run.catch(() => {});
  return run;
};

const FILE_HOSTS = ["alight.link", "alightcreative.com", "alightmotion.com", "drive.google.com", "drive.usercontent.google.com", "mediafire.com", "sfile.mobi", "mega.nz", "dropbox.com", "1drv.ms", "onedrive.live.com", "pixeldrain.com", "gofile.io", "catbox.moe", "files.catbox.moe", "we.tl"];
const hostOf = (u) => new URL(u).hostname.toLowerCase().replace(/^www\./, "");
const isFileHost = (h) => FILE_HOSTS.some((d) => h === d || h.endsWith("." + d));

// 2. Buang positif palsu: beranda penyedia file, sitemap/opensearch XML.
function isRealPreset(value) {
  try {
    const u = new URL(value);
    if (/(opensearch|sitemap|manifest|rss|feed|osd)[^/]*\.xml$/i.test(u.pathname)) return false;
    return !(u.pathname === "/" && !u.search && !u.hash);
  } catch { return false; }
}

// 3. YouTube: endpoint ANDROID lama ditolak dan format komentar sudah berubah.
const YT = "https://www.youtube.com/youtubei/v1/next?prettyPrint=false";
const context = { client: { clientName: "WEB", clientVersion: "2.20250101.00.00", hl: "id", gl: "ID" } };

async function ytNext(body) {
  const res = await fetch(YT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36", Origin: "https://www.youtube.com" },
    body: JSON.stringify({ context, ...body }),
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error("YouTube HTTP " + res.status);
  return res.json();
}

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  for (const child of Object.values(node)) walk(child, visit);
}

function unwrapRedirect(url) {
  try {
    const u = new URL(url, "https://www.youtube.com");
    return u.pathname === "/redirect" ? u.searchParams.get("q") || "" : url;
  } catch { return ""; }
}

function parseYouTube(payload) {
  const out = { texts: [], comments: [], commentToken: "", replyTokens: [], nextToken: "", title: "", author: "" };
  walk(payload, (n) => {
    if (n.videoPrimaryInfoRenderer) out.title = (n.videoPrimaryInfoRenderer.title?.runs || []).map((r) => r.text).join("");
    if (n.videoOwnerRenderer) out.author = (n.videoOwnerRenderer.title?.runs || []).map((r) => r.text).join("");
    if (n.attributedDescription?.content) out.texts.push(n.attributedDescription.content);
    const link = n.urlEndpoint?.url;
    if (link) out.texts.push(unwrapRedirect(link));
    const entity = n.commentEntityPayload?.properties?.content?.content;
    if (entity) out.comments.push(entity);
    const old = n.commentRenderer?.contentText?.runs;
    if (old) out.comments.push(old.map((r) => r.text).join(""));
    const section = n.itemSectionRenderer;
    if (section?.sectionIdentifier === "comment-item-section") {
      walk(section, (c) => { out.commentToken ||= c.continuationCommand?.token || ""; });
    }
    if (n.commentRepliesRenderer) walk(n.commentRepliesRenderer, (c) => { if (c.continuationCommand?.token) out.replyTokens.push(c.continuationCommand.token); });
    const items = n.reloadContinuationItemsCommand?.continuationItems || n.appendContinuationItemsAction?.continuationItems;
    const tail = items?.at(-1)?.continuationItemRenderer;
    if (tail) walk(tail, (c) => { out.nextToken ||= c.continuationCommand?.token || ""; });
  });
  return out;
}

const youtubeId = (url) => String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#]*&)?v=))([\w-]{11})/i)?.[1] || "";

async function scanYouTube(url) {
  const videoId = youtubeId(url);
  if (!videoId) throw new Error("Link YouTube tidak dikenali.");
  const start = Date.now();
  const first = parseYouTube(await ytNext({ videoId }));
  const texts = [...first.texts];
  let comments = 0, replies = 0, error = "";
  try {
    let token = first.commentToken;
    const replyTokens = [];
    for (let page = 0; token && page < 5 && Date.now() - start < 18000; page++) {
      const data = parseYouTube(await ytNext({ continuation: token }));
      texts.push(...data.comments, ...data.texts);
      comments += data.comments.length;
      replyTokens.push(...data.replyTokens);
      token = data.nextToken;
    }
    for (const reply of replyTokens.slice(0, 8)) {
      if (Date.now() - start > 25000) break;
      const data = parseYouTube(await ytNext({ continuation: reply }));
      texts.push(...data.comments, ...data.texts);
      replies += data.comments.length;
    }
  } catch (e) { error = e.message; }

  const presets = new Map(), others = new Map();
  // Tiap link diekstrak oleh scraper lama (mode "direct") agar aturannya sama.
  const links = [...new Set(texts.flatMap((t) => String(t).match(/https?:\/\/[^\s<>"'()]+/g) || []))];
  const wanted = links.filter((l) => {
    try { const h = hostOf(l); return isFileHost(h) || /^(s\.id|bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|linktr\.ee|heylink\.me|beacons\.ai|taplink\.cc|snipfeed\.co)$/.test(h); } catch { return false; }
  }).slice(0, 20);
  for (const link of wanted) {
    const { result } = await base.findAmPresets(link);
    for (const p of result?.presetLinks || []) presets.set(p.url, p);
    for (const o of result?.otherLinks || []) others.set(o.url, o);
  }
  const presetLinks = [...presets.values()].filter((p) => isRealPreset(p.url));
  const canonical = "https://www.youtube.com/watch?v=" + videoId;
  return {
    status: true, code: 200,
    result: {
      found: presetLinks.length > 0, totalPresets: presetLinks.length, platform: "youtube",
      author: first.author, videoUrl: canonical,
      video: { id: videoId, url: canonical, title: first.title, cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` },
      presetLinks, otherLinks: [...others.values()],
      scan: { comments, replies, incomplete: Boolean(error), error: error || undefined },
      message: presetLinks.length ? `Ditemukan ${presetLinks.length} preset.` : `Deskripsi, ${comments} komentar, dan ${replies} balasan diperiksa; tidak ada link preset.`,
    },
  };
}

async function findAmPresets(url) {
  let host = "";
  try { host = hostOf(url); } catch {}
  if (host.endsWith("youtube.com") || host === "youtu.be") return scanYouTube(url);
  // 4. Scraper lama mengira dropbox.com adalah x.com.
  if (isFileHost(host)) {
    return { status: true, code: 200, result: { found: true, totalPresets: 1, platform: "direct", videoUrl: url,
      presetLinks: [{ url, type: /alight/.test(host) ? "5mb" : "xml", title: "Preset Alight Motion" }], message: "Link preset valid." } };
  }
  const out = await base.findAmPresets(url);
  if (out?.result?.presetLinks) {
    out.result.presetLinks = out.result.presetLinks.filter((p) => isRealPreset(p.url));
    out.result.totalPresets = out.result.presetLinks.length;
    out.result.found = out.result.totalPresets > 0;
  }
  return out;
}

module.exports = { findAmPresets, parseYouTube, isRealPreset, youtubeId };
