import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const out = "/tmp/xj-shots";
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: "/usr/local/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
});

async function shoot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
}

async function run(width, height, tag) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle0" });
  await shoot(page, `${tag}-title`);
  await page.click("[data-act=begin]");
  await page.waitForSelector(".canvas");
  await new Promise((r) => setTimeout(r, 200));
  await shoot(page, `${tag}-city`);
  await page.click("[data-act=build][data-arg=main]");
  await page.waitForSelector(".sheet");
  await shoot(page, `${tag}-keep`);
  await page.click("[data-act=close]");
  await page.click("[data-act=build][data-arg=drill]");
  await page.waitForSelector(".sheet");
  await shoot(page, `${tag}-drill`);
  await page.click("[data-act=tab][data-arg=form]");
  await shoot(page, `${tag}-form`);
  await page.click("[data-act=close]");
  await page.evaluate(() => document.querySelector("[data-act=open][data-arg=tech]")?.click());
  await shoot(page, `${tag}-tech`);
  await page.click("[data-act=close]");
  await page.evaluate(() => document.querySelector("[data-act=open][data-arg=office]")?.click());
  await shoot(page, `${tag}-office`);
  await page.click("[data-act=close]");
  await page.evaluate(() => document.querySelector("[data-act=screen][data-arg=world]")?.click());
  await page.waitForSelector("[data-act=world-tab]");
  await shoot(page, `${tag}-world`);
  await page.click("[data-act=world-tab][data-arg=war]");
  await shoot(page, `${tag}-war`);
  await page.click("[data-act=world-tab][data-arg=chat]");
  await shoot(page, `${tag}-chat`);
  await page.evaluate(() => document.querySelector("[data-act=screen][data-arg=campaign]")?.click());
  await page.waitForSelector(".ftabs");
  await shoot(page, `${tag}-map`);
  await page.click("[data-act=node][data-arg=hj1]");
  await page.click("[data-act=fight]");
  await page.waitForSelector(".vs");
  await new Promise((r) => setTimeout(r, 900));
  await shoot(page, `${tag}-battle`);
  await page.click("[data-act=skip]");
  await new Promise((r) => setTimeout(r, 200));
  await shoot(page, `${tag}-result`);
  await page.click("[data-act=leave-battle]");
  await page.click("[data-act=open][data-arg=shop]");
  await shoot(page, `${tag}-shop`);
  await page.click("[data-act=close]");
  await page.click("[data-act=open][data-arg=tech]");
  await shoot(page, `${tag}-tech`);
  console.log(tag, "errors", errors);
  await page.close();
}

await run(1440, 900, "desk");
await run(844, 390, "phone");
await browser.close();
