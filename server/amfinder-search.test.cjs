const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  buildPlatformQuery,
  parseBingRss,
  extractDirectPresetUrls,
} = require("../api/amfinder-search.cjs");

test("builds a platform-scoped query without accepting unknown platforms", () => {
  const query = buildPlatformQuery('velocity shake', "tiktok");
  assert.match(query, /site:tiktok\.com/);
  assert.match(query, /velocity shake/);
  assert.throws(() => buildPlatformQuery("velocity", "unknown"), /Platform tidak didukung/);
});

test("rejects empty or undersized search terms", () => {
  assert.throws(() => buildPlatformQuery(" ", "youtube"), /minimal 2 karakter/);
});

test("parses public search RSS results and rejects off-platform URLs", () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title>Preset velocity</title><link>https://www.tiktok.com/@creator/video/123</link><description>Alight Motion XML preset</description></item>
    <item><title>Redirect</title><link>https://www.bing.com/ck/a?x=1</link><description>Ignore</description></item>
  </channel></rss>`;
  const results = parseBingRss(xml, "tiktok");
  assert.equal(results.length, 1);
  assert.equal(results[0].platform, "TikTok");
  assert.match(results[0].description, /Alight Motion/);
});

test("extracts only known public preset hosts from indexed snippets", () => {
  const urls = extractDirectPresetUrls("Get it https://alight.link/abc and https://drive.google.com/file/d/1/view plus https://evil.test/file");
  assert.equal(urls.length, 2);
  assert.ok(urls.some((url) => url.includes("alight.link")));
});
