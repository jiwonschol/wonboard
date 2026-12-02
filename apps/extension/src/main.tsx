import { createRoot } from "react-dom/client";
import App from "../../client/src/App";
import "@wonboard/editor/style.css";
import "../../client/src/style.css";

// The extension has no server and no account, so it opens the shared editor
// directly like the desktop edition. Writing stays in this browser's IndexedDB.
declare const chrome: { tabs?: { create(options: { url: string }): unknown }; runtime: { getURL(path: string): string } } | undefined;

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
    initialDocumentId={params.get("document") ?? undefined} />,
);
