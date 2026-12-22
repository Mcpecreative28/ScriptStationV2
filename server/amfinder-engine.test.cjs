const test = require("node:test");
const assert = require("node:assert");
const json = (b) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json" } });

globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  if (body.videoId) return json({ a: { attributedDescription: { content: "preset https://alight.link/abc123" } },
    b: { itemSectionRenderer: { sectionIdentifier: "comment-item-section", c: { continuationCommand: { token: "T" } } } } });
  return json({ m: [{ commentEntityPayload: { properties: { content: { content: "xml https://www.mediafire.com/file/x/a.xml/file" } } } }] });
};
const { findAmPresets, isRealPreset } = require("./amfinder-engine.cjs");

test("YouTube: deskripsi dan komentar format baru terbaca", async () => {
  const { result } = await findAmPresets("https://youtu.be/dQw4w9WgXcQ");
  assert.equal(result.totalPresets, 2);
  assert.equal(result.scan.comments, 1);
});
test("dropbox tidak dianggap x.com", async () => {
  const { result } = await findAmPresets("https://www.dropbox.com/s/a/b.xml");
  assert.equal(result.platform, "direct");
});
test("positif palsu dibuang", () => {
  assert.equal(isRealPreset("https://site.com/opensearch.xml"), false);
  assert.equal(isRealPreset("https://www.dropbox.com/"), false);
});
