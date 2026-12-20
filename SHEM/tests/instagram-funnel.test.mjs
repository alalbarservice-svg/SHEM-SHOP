// Instagram funnel (client side): utm capture and attribution on consented events only.
import test from "node:test";
import assert from "node:assert/strict";
const store = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const sent = [];
globalThis.sessionStorage = store();
globalThis.location = { search: "" };
globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true }; };
const { captureAttribution, currentAttribution, experienceEvent, recordCampaignLanding } = await import("../src/experience.js");

test("no utm_source: nothing captured, events carry no attribution", () => {
  assert.equal(captureAttribution("?utm_medium=bio"), null);
  assert.deepEqual(currentAttribution(), {});
});
test("utm values are lower-cased and anything outside [a-z0-9_-]{1,40} is dropped", () => {
  assert.deepEqual(captureAttribution("?utm_source=Instagram&utm_medium=bio&utm_campaign=<b>x</b>"), { source: "instagram", medium: "bio", campaign: "" });
  assert.equal(captureAttribution("?utm_source=" + "a".repeat(41)), null);
});
test("without consent nothing is sent, even the landing", () => {
  sent.length = 0;
  captureAttribution("?utm_source=instagram&utm_medium=story&utm_campaign=drop1");
  recordCampaignLanding();
  experienceEvent("cart_add", { route: "product", productId: "p1" });
  assert.equal(sent.length, 0);
});
test("after consent: one landing, then every event carries source/medium/campaign", () => {
  sent.length = 0;
  sessionStorage.setItem("shem-analytics-consent", "yes");
  recordCampaignLanding();
  recordCampaignLanding();
  experienceEvent("cart_add", { route: "product", productId: "p1" });
  assert.deepEqual(sent.map((s) => s.body.event), ["campaign_landing", "cart_add"]);
  for (const s of sent) {
    assert.equal(s.url, "/api/experience/events");
    assert.deepEqual([s.body.source, s.body.medium, s.body.campaign, s.body.consent], ["instagram", "story", "drop1", true]);
  }
});
test("landing pending at the time of another consented event is sent first, once", () => {
  sent.length = 0;
  captureAttribution("?utm_source=instagram&utm_medium=bio");
  experienceEvent("product_view", { route: "product", productId: "p2" });
  experienceEvent("instagram_click", { route: "home" });
  assert.deepEqual(sent.map((s) => s.body.event), ["campaign_landing", "product_view", "instagram_click"]);
});
test("reloading the same campaign URL in the tab does not send a second landing; a new campaign does", () => {
  sent.length = 0;
  captureAttribution("?utm_source=instagram&utm_medium=bio");
  recordCampaignLanding();
  assert.equal(captureAttribution("?utm_source=instagram&utm_medium=bio"), null);
  recordCampaignLanding();
  captureAttribution("?utm_source=instagram&utm_medium=story&utm_campaign=drop2");
  recordCampaignLanding();
  assert.deepEqual(sent.map((s) => [s.body.event, s.body.medium]), [["campaign_landing", "story"]]);
});
test("bare digits (e.g. a phone number) are never kept as a utm value", () => {
  assert.equal(captureAttribution("?utm_source=0501234567"), null);
  assert.deepEqual(captureAttribution("?utm_source=ig&utm_campaign=0501234567").campaign, "");
});
test("choosing no measurement clears the stored campaign", async () => {
  const { clearAttribution } = await import("../src/experience.js");
  clearAttribution();
  assert.deepEqual(currentAttribution(), {});
});
