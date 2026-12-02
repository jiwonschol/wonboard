// 스토어 스크린샷(1280×800)을 실제 확장 화면에서 찍어 apps/extension/store/screenshots에 저장한다.
// 먼저 `pnpm build:extension`으로 dist-extension/chrome을 만든다. 글 속 사진은 바닷가를 단순한 도형으로
// 그린 캔버스 그림이다(실제 사진·생성 이미지가 아니다). 실행: node scripts/capture-store-screenshots.mjs
import { chromium } from "@playwright/test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const extension = resolve("dist-extension/chrome");
const out = resolve("apps/extension/store/screenshots");
if (!existsSync(join(extension, "manifest.json"))) throw new Error("Run `pnpm build:extension` first.");

const content = {
  ko: {
    locale: "ko-KR",
    labels: { title: "제목 추가", body: "문서 본문", newDocument: "새 문서", saved: "브라우저에 저장됨", spelling: "맞춤법 검사", closeSettings: "설정 닫기" },
    earlier: [["오사카 맛집 정리", "줄 서서 먹은 곳과 그냥 지나친 곳을 나눠 적었습니다."], ["새 키보드 한 달 사용기", "타건감, 소음, 배터리를 한 달 동안 써 보고 정리했습니다."]],
    title: "제주 한 바퀴, 3박 4일 여행기",
    heading: "첫째 날: 서쪽 바닷가",
    paragraphs: [
      "공항에서 버스를 타고 한 시간쯤 달려 서쪽 바닷가 마을에 닿았습니다. 물이 맑아서 바닥의 모래까지 보였고, 바람이 세지 않아 해변을 오래 걸을수 있었습니다.",
      "점심은 바다가 보이는 식당에서 먹었습니다. 사진은 오후 세 시쯤 바닷가에서 찍었습니다.",
    ],
  },
  en: {
    locale: "en-US",
    labels: { title: "Add title", body: "Document body", newDocument: "New document", saved: "Saved locally", spelling: "Check spelling", closeSettings: "Close Settings" },
    earlier: [["Osaka food notes", "Where the queue was worth it, and where it was not."], ["One month with a new keyboard", "Typing feel, noise and battery after a month of daily use."]],
    title: "Four days by the sea",
    heading: "Day one: the west coast",
    paragraphs: [
      "We took the airport bus and reached a small village on the west coast in about an hour. The water was so clear that we could see the sand, and the wind was calm enough to walk the beach for a long time.",
      "Lunch was at a small place facing the sea. The view was beatiful, and we took the photo below at about three in the afternoon.",
    ],
  },
};

// 바닷가 그림: 하늘, 바다, 모래, 해. 캔버스로 그려 JPEG 바이트로 돌려준다.
async function seaside(page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 720;
    const c = canvas.getContext("2d");
    const sky = c.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, "#7cc4e8"); sky.addColorStop(1, "#d6eef7");
    c.fillStyle = sky; c.fillRect(0, 0, 1200, 380);
    c.fillStyle = "#fff6d8"; c.beginPath(); c.arc(930, 130, 56, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#5f8f86"; c.beginPath(); c.moveTo(0, 380); c.lineTo(160, 300); c.lineTo(330, 350); c.lineTo(420, 380); c.fill();
    const sea = c.createLinearGradient(0, 380, 0, 560);
    sea.addColorStop(0, "#2b9fb3"); sea.addColorStop(1, "#7fd3d1");
    c.fillStyle = sea; c.fillRect(0, 380, 1200, 180);
    c.fillStyle = "rgba(255,255,255,.55)";
    for (const [x, y, w] of [[120, 430, 180], [520, 470, 240], [860, 420, 160], [300, 520, 220], [800, 530, 260]]) c.fillRect(x, y, w, 4);
    const sand = c.createLinearGradient(0, 560, 0, 720);
    sand.addColorStop(0, "#efe0bd"); sand.addColorStop(1, "#dcc59a");
    c.fillStyle = sand; c.beginPath(); c.moveTo(0, 590); c.quadraticCurveTo(600, 540, 1200, 575); c.lineTo(1200, 720); c.lineTo(0, 720); c.fill();
    return canvas.toDataURL("image/jpeg", 0.9);
  });
  return Buffer.from(data.split(",")[1], "base64");
}

async function capture(language) {
  const text = content[language];
  const profile = mkdtempSync(join(tmpdir(), "wonboard-shots-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", locale: text.locale, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    const page = context.pages()[0] ?? await context.newPage();
    await page.goto(`chrome-extension://${new URL(worker.url()).host}/index.html`);
    const title = page.getByRole("textbox", { name: text.labels.title });
    const body = page.getByRole("textbox", { name: text.labels.body, exact: true });
    const saved = () => page.getByRole("status").filter({ hasText: text.labels.saved }).last().waitFor();
    await title.waitFor({ timeout: 20000 });

    for (const [earlierTitle, earlierBody] of text.earlier) {
      await title.fill(earlierTitle);
      await body.fill(earlierBody);
      await saved();
      await page.getByRole("button", { name: text.labels.newDocument, exact: true }).first().click();
    }
    await title.fill(text.title);
    await body.click();
    await body.pressSequentially(`## ${text.heading}`);
    await page.keyboard.press("Enter");
    await body.pressSequentially(text.paragraphs[0]);
    await page.keyboard.press("Enter");
    await body.pressSequentially(text.paragraphs[1]);
    await page.keyboard.press("Enter");
    await page.locator('input[type=file][accept="image/png,image/jpeg"]').setInputFiles({ name: "beach.jpg", mimeType: "image/jpeg", buffer: await seaside(page) });
    await page.locator(".tiptap .wb-media img").waitFor();
    await saved();
    // 오른쪽 설정 패널을 닫아 본문과 사진이 넓게 보이게 한다.
    const closeSettings = page.getByRole("button", { name: text.labels.closeSettings, exact: true });
    if (await closeSettings.isVisible()) await closeSettings.click();
    await title.click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${language}-1-editor.png`) });

    await page.getByRole("button", { name: text.labels.spelling, exact: true }).first().click();
    const dialog = page.locator(".spelling-dialog");
    await dialog.waitFor();
    await page.waitForFunction(() => !/Checking…|검사 중/.test(document.querySelector(".spelling-dialog")?.textContent ?? ""), null, { timeout: 30000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${language}-2-spelling.png`) });
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
}

for (const language of ["ko", "en"]) {
  await capture(language);
  console.log(`${out}/${language}-{1-editor,2-spelling}.png`);
}
