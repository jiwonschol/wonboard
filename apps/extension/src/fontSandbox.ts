// font-sandbox.html 안에서 돈다. 이 페이지는 매니페스트의 sandbox 페이지라 확장 API에 접근할 수 없는
// 별도 출처이고, woff2-encoder가 실행 중에 만드는 코드(new Function)를 이 페이지 안에서만 허용한다.
// 편집기 페이지가 보낸 WOFF2 글꼴 바이트를 풀어 돌려준다. 글꼴 말고는 아무것도 받지 않는다.
import decompress from "woff2-encoder/decompress";

window.addEventListener("message", async event => {
  if (event.source !== window.parent) return;
  const { id, bytes } = (event.data ?? {}) as { id?: unknown; bytes?: unknown };
  if (typeof id !== "number" || !(bytes instanceof Uint8Array)) return;
  try {
    const result = await decompress(bytes);
    // 샌드박스의 출처는 "null"이라 대상 출처를 지정할 수 없다. 돌려주는 것은 확장에 든 글꼴의 풀린 바이트다.
    window.parent.postMessage({ id, bytes: result }, "*", [result.buffer]);
  } catch (error) {
    window.parent.postMessage({ id, error: error instanceof Error ? error.message : String(error) }, "*");
  }
});
