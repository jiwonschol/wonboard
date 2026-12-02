// Manifest V3 for each browser. The editor page is the same; only this file differs.
// Store review and install warnings grow with every permission, so the extension asks
// only for unlimitedStorage (photos in IndexedDB must not be evicted) and, in Chrome,
// sidePanel. No host_permissions and no content_scripts: the extension never reads or
// changes web pages.
export const targets = ["chrome", "whale", "safari"];

// Store versions are 1-4 dot-separated integers. 0.1.0-beta.3 becomes 0.1.0.3 and the
// readable name stays in version_name (Chrome and Whale show it; Safari ignores it).
export function storeVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z]+\.(\d+))?$/.exec(version);
  if (!match) throw new Error(`Unsupported version for an extension manifest: ${version}`);
  return match.slice(1).filter(part => part !== undefined).join(".");
}

const icons = { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" };
const toolbarIcons = { 16: icons[16], 32: icons[32] };
// PDF 글꼴 해제(woff2-encoder)는 실행 중에 코드를 만들어 확장 페이지 정책에 막힌다. 그 일만
// font-sandbox.html(확장 API가 없는 별도 출처)에서 하고, eval 허용은 그 페이지의 정책에만 둔다.
// 확장 페이지 정책(extension_pages)은 기본값 그대로다. Safari는 sandbox 지원이 확인되지 않아 넣지 않는다.
const fontSandbox = {
  sandbox: { pages: ["font-sandbox.html"] },
  content_security_policy: { sandbox: "sandbox allow-scripts; script-src 'self' 'unsafe-eval'; object-src 'none'" },
};

export function extensionManifest(target, version) {
  const base = {
    manifest_version: 3,
    name: "__MSG_appName__",
    description: "__MSG_appDescription__",
    default_locale: "en",
    version: storeVersion(version),
    icons,
    permissions: ["unlimitedStorage"],
  };
  if (target === "chrome") return {
    ...base,
    version_name: version,
    minimum_chrome_version: "116",
    permissions: [...base.permissions, "sidePanel"],
    action: { default_title: "__MSG_openTitle__", default_icon: toolbarIcons },
    side_panel: { default_path: "index.html?view=panel" },
    background: { service_worker: "background.js" },
    ...fontSandbox,
  };
  // Whale cannot combine sidebar_action with action, so it gets neither action nor background.
  if (target === "whale") return {
    ...base,
    version_name: version,
    sidebar_action: { default_page: "index.html?view=panel", default_title: "__MSG_openTitle__", default_icon: toolbarIcons },
    ...fontSandbox,
  };
  if (target === "safari") return {
    ...base,
    action: { default_title: "__MSG_openTitle__", default_icon: toolbarIcons },
    // iOS·iPadOS Safari는 항상 떠 있는 배경 페이지를 지원하지 않는다(포장 도구 경고). 크롬처럼 서비스 워커로 둔다.
    background: { service_worker: "background.js" },
  };
  throw new Error(`Unknown extension target: ${target}`);
}
