// WOFF2 글꼴을 PDF에 넣을 수 있는 원래 글꼴 바이트로 푼다. 기본은 woff2-encoder(WebAssembly)다.
// 확장판은 이 모듈이 실행 중에 코드를 만들어(new Function) MV3 정책에 막히므로, 샌드박스 페이지에서
// 푸는 함수를 setWoff2Decompressor로 넣는다. 기본 경로는 필요할 때만 불러온다.
type Decompress = (bytes: Uint8Array) => Promise<Uint8Array>;
let custom: Decompress | undefined;
export function setWoff2Decompressor(decompress: Decompress) { custom = decompress; }
export async function decompressWoff2(bytes: Uint8Array): Promise<Uint8Array> {
  if (custom) return custom(bytes);
  const { default: decompress } = await import("woff2-encoder/decompress");
  return decompress(bytes);
}
