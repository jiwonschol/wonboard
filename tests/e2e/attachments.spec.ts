import { test, expect } from "./fixtures";

test("deleted images remain undoable but do not exhaust the limit after reopening", async ({ page }) => {
  await page.goto("/");
  const input = page.locator('input[type=file][accept="image/png,image/jpeg"]');
  const buffer = await page.screenshot({
    clip: { x: 0, y: 0, width: 40, height: 40 },
    scale: "css",
  });
  await input.setInputFiles(Array.from({ length: 100 }, (_, i) => ({
    name: `undo-${i}.png`, mimeType: "image/png", buffer,
  })));
  const images = page.locator(".tiptap .wb-media img");
  await expect(images).toHaveCount(100);
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  // Separate the insertion and removal history groups (Tiptap's default is 500ms).
  await page.waitForTimeout(600);
  const body = page.getByRole("textbox", { name: "Document body" });
  await body.press("ControlOrMeta+a");
  await body.press("Backspace");
  await expect(images).toHaveCount(0);
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(images).toHaveCount(100);
  await expect.poll(() => images.first().evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(40);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(images).toHaveCount(0);
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await input.setInputFiles({ name: "new.png", mimeType: "image/png", buffer });
  await expect(page.getByText("Deleted images are still kept for undo.", { exact: false })).toBeVisible();
  await page.reload();
  await input.setInputFiles({ name: "new.png", mimeType: "image/png", buffer });
  await expect(images).toHaveCount(1);
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
});

test("948px laptop keeps the document between two non-overlapping sidebars", async ({
  page,
}) => {
  await page.setViewportSize({ width: 948, height: 815 });
  await page.goto("/");
  await page.getByRole("tab", { name: "Attachments 0", exact: true }).click();
  const left = await page.locator(".writing-library").boundingBox();
  const canvas = await page.locator(".wb-canvas").boundingBox();
  const right = await page.locator(".wb-inspector").boundingBox();
  expect(left!.x + left!.width).toBeLessThanOrEqual(canvas!.x);
  expect(canvas!.x + canvas!.width).toBeLessThanOrEqual(right!.x);
  expect(canvas!.width).toBeGreaterThan(400);
});

test("attachment counts and title-derived filenames track edits, toggle, reload and ZIP restore", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Add title" }).fill("제주 여행");
  await page.getByRole("tab", { name: "Attachments 0", exact: true }).click();
  await expect(
    page.getByLabel("Rename files using the document title"),
  ).toBeChecked();
  const buffer = await page.screenshot({
    clip: { x: 0, y: 0, width: 120, height: 80 },
  });
  await page.locator(".attachments-panel input[type=file]").setInputFiles([
    { name: "한글.png", mimeType: "image/png", buffer },
    { name: "second.png", mimeType: "image/png", buffer },
  ]);
  await expect(
    page.getByRole("tab", { name: "Attachments 2", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".attachment-filename")).toHaveText([
    "제주 여행_001.png",
    "제주 여행_002.png",
  ]);
  await page.getByRole("textbox", { name: "Add title" }).fill("서울 여행");
  await expect(page.locator(".attachment-filename")).toHaveText([
    "서울 여행_001.png",
    "서울 여행_002.png",
  ]);
  await page.getByLabel("Rename files using the document title").uncheck();
  await expect(page.locator(".attachment-filename")).toHaveText([
    "한글.png",
    "second.png",
  ]);
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await page.reload();
  await page.getByRole("tab", { name: "Attachments 2", exact: true }).click();
  await expect(
    page.getByLabel("Rename files using the document title"),
  ).not.toBeChecked();
  await expect(page.locator(".attachment-filename")).toHaveText([
    "한글.png",
    "second.png",
  ]);
  await page.getByRole("button", { name: "Save to PC", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download backup (.zip)", exact: true })
    .click();
  await page
    .locator('input[accept=".zip,application/zip"]')
    .setInputFiles((await (await downloaded).path())!);
  await expect(
    page.getByText("Backup restored as a new document."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Attachments 2", exact: true }).click();
  await expect(
    page.getByLabel("Rename files using the document title"),
  ).not.toBeChecked();
});

test("video detection, playback settings, backup and safe iframe preview", async ({
  page,
}) => {
  const external: string[] = [];
  await page.route(
    /https:\/\/(www\.youtube-nocookie\.com|player\.vimeo\.com)\//,
    (route) => {
      external.push(route.request().url());
      return route.fulfill({
        contentType: "text/html",
        body: "<p>Player test double</p>",
      });
    },
  );
  await page.goto("/");
  await page.getByRole("tab", { name: "Attachments 0", exact: true }).click();
  await page
    .getByLabel("YouTube or Vimeo URL")
    .fill("https://youtu.be/M7lc1UVf-VE?t=1m23s&autoplay=1");
  await expect(page.getByLabel("Autoplay", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Minutes", { exact: true })).toHaveValue("1");
  await expect(page.getByLabel("Seconds", { exact: true })).toHaveValue("23");
  await page.getByLabel("Minutes", { exact: true }).fill("2");
  await page.getByLabel("Seconds", { exact: true }).fill("5");
  await page.getByLabel("Autoplay", { exact: true }).check();
  await page.getByRole("button", { name: "Insert video", exact: true }).click();
  await expect(page.locator(".wb-video-card")).toHaveCount(1);
  expect(external).toHaveLength(0);
  await page
    .getByLabel("YouTube or Vimeo URL")
    .fill("https://vimeo.com/76979871#t=42s");
  await page.getByRole("button", { name: "Insert video", exact: true }).click();
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await page.reload();
  await expect(page.locator(".wb-video-card")).toHaveCount(2);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const yt = page.locator('iframe[title="YouTube M7lc1UVf-VE"]');
  await expect(yt).toHaveAttribute("src", /autoplay=1&start=125/);
  await expect(page.locator('iframe[title="Vimeo 76979871"]')).toHaveAttribute(
    "src",
    /autoplay=0.*#t=42s/,
  );
  await yt.scrollIntoViewIfNeeded();
  await expect.poll(() => external.length).toBeGreaterThan(0);
});

test("left document list switches saved drafts without losing titles or content; mobile stays within viewport", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Add title" }).fill("첫 글");
  await page
    .getByRole("textbox", { name: "Document body" })
    .fill("처음 쓴 문장");
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await page
    .getByRole("button", { name: "New document", exact: true })
    .first()
    .click();
  await page.getByRole("textbox", { name: "Add title" }).fill("둘째 글");
  await expect(page.getByRole("status").last()).toHaveText("Saved locally");
  await page
    .getByRole("button", { name: "Documents", exact: true })
    .first()
    .click();
  await expect(page.locator(".writing-library")).toBeVisible();
  await expect(page.locator(".document-list>button")).toHaveCount(2);
  await page
    .locator(".document-list>button")
    .filter({ hasText: "첫 글" })
    .click();
  await expect(page.getByRole("textbox", { name: "Document body" })).toHaveText(
    "처음 쓴 문장",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Close document list", exact: true })
    .click();
  await page.getByRole("tab", { name: "Attachments 0", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const sidebar = await page.locator(".wb-inspector").boundingBox();
  expect(sidebar!.x).toBeGreaterThanOrEqual(0);
  expect(sidebar!.x + sidebar!.width).toBeLessThanOrEqual(390);
});

test("files dropped outside the body stay in Wonboard: the photo goes into the post and another file into the file library", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Add title" }).fill("끌어 놓은 사진");
  const body = page.getByRole("textbox", { name: "Document body" });
  await body.fill("본문");
  // 제목칸 위에 사진 파일을 놓는다. 본문이 받지 않는 자리라 예전에는 브라우저가 파일을 열었다.
  const prevented = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 40, height: 30 });
    canvas.getContext("2d")!.fillRect(0, 0, 40, 30);
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), "image/png"));
    const data = new DataTransfer();
    data.items.add(new File([blob], "dropped.png", { type: "image/png" }));
    data.items.add(new File(["메모 내용"], "memo.txt", { type: "text/plain" }));
    const title = document.querySelector<HTMLElement>("[aria-label='Add title']")!;
    const over = new DragEvent("dragover", { dataTransfer: data, bubbles: true, cancelable: true });
    title.dispatchEvent(over);
    const drop = new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true });
    title.dispatchEvent(drop);
    return { over: over.defaultPrevented, drop: drop.defaultPrevented };
  });
  expect(prevented).toEqual({ over: true, drop: true });
  await expect(body.locator("img")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "Files added to the file library: 1." })).toBeVisible();
  await page.getByRole("button", { name: "Open file library", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("memo.txt")).toBeVisible();
});

test("a photo without a file type still goes into the post, and a failed library upload stays visible after it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Add title" }).fill("형식 없는 사진과 큰 파일");
  const body = page.getByRole("textbox", { name: "Document body" });
  await body.fill("본문");
  await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 40, height: 30 });
    canvas.getContext("2d")!.fillRect(0, 0, 40, 30);
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), "image/png"));
    const data = new DataTransfer();
    // 형식 표시가 빈 PNG와, 파일 보관함 한도(20 MiB)를 넘는 파일을 함께 놓는다.
    data.items.add(new File([blob], "photo", { type: "" }));
    data.items.add(new File([new Uint8Array(21 * 1024 * 1024)], "big.pdf", { type: "application/pdf" }));
    const title = document.querySelector<HTMLElement>("[aria-label='Add title']")!;
    title.dispatchEvent(new DragEvent("dragover", { dataTransfer: data, bubbles: true, cancelable: true }));
    title.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  await expect(body.locator("img")).toHaveCount(1);
  await expect(page.getByText("Each file must be 20 MiB or smaller.")).toBeVisible();
  await expect(page.getByText("Files added to the file library:")).toHaveCount(0);
});
