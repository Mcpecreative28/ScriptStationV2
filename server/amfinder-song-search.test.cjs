const assert = require("node:assert/strict");
const { test } = require("node:test");
const { buildSongHashtags, buildPlatformQuery, buildPlatformQueries, parseBingRss, classifyLink } = require("../api/amfinder-song-search.cjs");

test("builds song-specific hashtag variants and stable general tags", () => {
  const result = buildSongHashtags("Those Eyes");
  assert.ok(result.tags.includes("#thoseeyes"));
  assert.ok(result.tags.includes("#thoseeyesalightmotion"));
  assert.ok(result.tags.includes("#alightmotionpreset"));
});

test("query combines song name, hashtags, and platform scope", () => {
  const query = buildPlatformQuery("Memory Reboot", "tiktok");
  assert.match(query, /site:tiktok\.com/);
  assert.match(query, /#memoryreboot/);
  assert.match(query, /Memory Reboot/);
  assert.throws(() => buildPlatformQuery("x", "unknown"), /Platform tidak didukung/);
});

test("RSS parser only accepts the requested platform", () => {
  const xml = `<rss><channel><item><title>Preset song</title><link>https://www.tiktok.com/@edit/video/123</link><description>#memoryreboot #alightmotion</description></item><item><title>Wrong</title><link>https://evil.test/x</link></item></channel></rss>`;
  assert.equal(parseBingRss(xml, "tiktok").length, 1);
});

test("classifies WhatsApp channels and file hosts", () => {
  assert.equal(classifyLink("https://whatsapp.com/channel/123"), "WhatsApp");
  assert.equal(classifyLink("https://chat.whatsapp.com/abc"), "WhatsApp");
  assert.equal(classifyLink("https://drive.google.com/file/d/123/view"), "File / XML");
});

test("searches partial words independently of complete song title and hashtags", () => {
  const queries = buildPlatformQueries("Those Eyes", "tiktok");
  assert.equal(queries.length, 3);
  assert.match(queries[0], /"Those Eyes"/);
  assert.match(queries[1], /"those" OR "eyes"/);
  assert.match(queries[1], /site:tiktok\\.com/);
  assert.match(queries[2], /#thoseeyes/);
  assert.equal(buildPlatformQueries("those", "youtube").length, 3);
});
