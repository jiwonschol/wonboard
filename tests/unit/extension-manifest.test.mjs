import { test } from "node:test";
import assert from "node:assert/strict";
import { extensionManifest, storeVersion, targets } from "../../apps/extension/manifests.mjs";

test("each browser manifest keeps its surface and asks for no page access", () => {
  const [chrome, whale, safari] = targets.map(target => extensionManifest(target, "0.1.0-beta.3"));
  assert.ok(chrome.side_panel.default_path);
  assert.deepEqual(chrome.permissions, ["unlimitedStorage", "sidePanel"]);
  // Whale cannot combine sidebar_action with action.
  assert.ok(whale.sidebar_action.default_page);
  assert.equal("action" in whale, false);
  assert.ok(safari.action);
  assert.deepEqual(safari.background, { service_worker: "background.js" });
  for (const manifest of [chrome, whale, safari]) {
    assert.equal(manifest.manifest_version, 3);
    assert.equal("host_permissions" in manifest, false);
    assert.equal("content_scripts" in manifest, false);
    // eval is allowed only on the PDF font sandbox page; the extension page policy stays default.
    assert.deepEqual(Object.keys(manifest.content_security_policy ?? {}), manifest === safari ? [] : ["sandbox"]);
    assert.deepEqual(manifest.sandbox?.pages ?? [], manifest === safari ? [] : ["font-sandbox.html"]);
    assert.equal(manifest.permissions.includes("sidePanel"), manifest === chrome);
  }
});

test("store versions are dot-separated integers", () => {
  assert.equal(storeVersion("0.1.0-beta.3"), "0.1.0.3");
  assert.equal(storeVersion("0.2.0"), "0.2.0");
  assert.throws(() => storeVersion("0.2.0-rc"));
});

// 스토어 제출 꾸러미 원본(apps/extension/store): 크롬·웨일 스크린샷은 1280×800 PNG이고,
// 크롬 요약 칸에 자동으로 들어가는 매니페스트 설명은 132자 이하다.
test("store kit sources have 1280×800 screenshots and short manifest summaries", async () => {
  const { readFileSync } = await import("node:fs");
  const store = new URL("../../apps/extension/store/", import.meta.url);
  for (const name of ["ko-1-editor", "ko-2-spelling", "en-1-editor", "en-2-spelling"]) {
    const png = readFileSync(new URL(`screenshots/${name}.png`, store));
    assert.equal(png.toString("ascii", 12, 16), "IHDR", name);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 800], name);
  }
  for (const file of ["chrome/listing.ko.md", "chrome/listing.en.md", "chrome/privacy-practices.md", "whale/listing.md", "safari/app-store.md"])
    assert.ok(readFileSync(new URL(file, store), "utf8").length > 0, file);
  for (const locale of ["ko", "en"]) {
    const { appDescription } = JSON.parse(readFileSync(new URL(`../../apps/extension/static/_locales/${locale}/messages.json`, import.meta.url), "utf8"));
    assert.ok(appDescription.message.length <= 132, locale);
  }
});
