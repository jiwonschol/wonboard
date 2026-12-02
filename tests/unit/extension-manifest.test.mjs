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
  for (const manifest of [chrome, whale, safari]) {
    assert.equal(manifest.manifest_version, 3);
    assert.equal("host_permissions" in manifest, false);
    assert.equal("content_scripts" in manifest, false);
    assert.equal("content_security_policy" in manifest, false);
    assert.equal(manifest.permissions.includes("sidePanel"), manifest === chrome);
  }
});

test("store versions are dot-separated integers", () => {
  assert.equal(storeVersion("0.1.0-beta.3"), "0.1.0.3");
  assert.equal(storeVersion("0.2.0"), "0.2.0");
  assert.throws(() => storeVersion("0.2.0-rc"));
});
