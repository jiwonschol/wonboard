import { createRoot } from "react-dom/client";
import App from "../../client/src/App";
import "@wonboard/editor/style.css";
import "../../client/src/style.css";
import { setWoff2Decompressor } from "../../client/src/woff2";
import { sandboxWoff2Decompressor } from "./fontSandboxClient";

// The extension has no server and no account, so it opens the shared editor
// directly like the desktop edition. Writing stays in this browser's IndexedDB.
declare const chrome: { tabs?: { create(options: { url: string }): unknown };
  runtime: { getURL(path: string): string; getManifest(): { sandbox?: { pages?: string[] } } } } | undefined;

// PDF 글꼴을 푸는 woff2-encoder는 MV3 확장 페이지에서 막히므로, 매니페스트에 font-sandbox.html이
// sandbox 페이지로 있으면(크롬·웨일) 그 안에서 푼다. 없으면(Safari) PDF 직접 저장 대신 인쇄를 안내한다.
const fontSandbox = typeof chrome !== "undefined" && Boolean(chrome.runtime.getManifest().sandbox?.pages?.includes("font-sandbox.html"));
if (fontSandbox) setWoff2Decompressor(sandboxWoff2Decompressor());

// The Chrome side panel and the Whale sidebar load index.html?view=panel. There the
// app bar offers to reopen the current document in a full tab (index.html?document=<id>).
const params = new URLSearchParams(location.search);
const inPanel = params.get("view") === "panel";
const tabs = typeof chrome === "undefined" ? undefined : chrome.tabs;
const openWide = inPanel && tabs ? (documentId: string) => {
  tabs.create({ url: chrome!.runtime.getURL(`index.html?document=${encodeURIComponent(documentId)}`) });
} : undefined;

createRoot(document.getElementById("root")!).render(
  <App storageMode="extension" onLogout={async () => false} onOpenWide={openWide}
    initialDocumentId={params.get("document") ?? undefined} pdfUnavailable={!fontSandbox} />,
);
