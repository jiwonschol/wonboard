// 편집기 페이지 쪽. 숨은 iframe으로 font-sandbox.html을 한 번 띄우고, WOFF2 바이트를 보내 풀린 바이트를 받는다.
export function sandboxWoff2Decompressor(): (bytes: Uint8Array) => Promise<Uint8Array> {
  let frame: Promise<HTMLIFrameElement> | undefined;
  let nextId = 0;
  const pending = new Map<number, { resolve(bytes: Uint8Array): void; reject(error: Error): void }>();
  let target: Window | null = null;
  window.addEventListener("message", event => {
    if (!target || event.source !== target) return;
    const { id, bytes, error } = (event.data ?? {}) as { id?: number; bytes?: Uint8Array; error?: string };
    const request = typeof id === "number" ? pending.get(id) : undefined;
    if (!request) return;
    pending.delete(id!);
    if (bytes instanceof Uint8Array) request.resolve(bytes);
    else request.reject(new Error(`PDF font: ${error ?? "sandbox failed"}`));
  });
  const open = () => frame ??= new Promise((resolve, reject) => {
    const element = document.createElement("iframe");
    element.src = "/font-sandbox.html";
    element.hidden = true;
    element.setAttribute("aria-hidden", "true");
    element.onload = () => { target = element.contentWindow; resolve(element); };
    element.onerror = () => { frame = undefined; reject(new Error("PDF font: sandbox did not load")); };
    document.body.append(element);
  });
  return async bytes => {
    await open();
    const id = nextId++;
    const copy = bytes.slice();
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      target!.postMessage({ id, bytes: copy }, "*", [copy.buffer]);
    });
  };
}
