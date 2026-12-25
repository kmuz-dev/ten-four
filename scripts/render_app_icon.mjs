#!/usr/bin/env node
/* Photograph the 3D logo in scripts/app-icon into the PNG masters beside it.
 *
 * Run this only when the shape, the finish or the light changes:
 *
 *     node scripts/render_app_icon.mjs
 *
 * Then run scripts/gen_brand_assets.py, which builds every icon file from the
 * masters. The render needs a GPU and a network connection for three.js. Two
 * machines can differ by a shade, so the masters are committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const THREE_URL =
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
const THREE_HASH =
  "sha384-qOkzR5Ke/XkQxuGVJ9hpFEpDlcoLtWwVYhnJf06cLIZa2vaIptSqaubivErzmD5O";
const SAMPLES = 256;

// [file name, drawing, tray state, pixels]
const MASTERS = [
  ["full", "full", "idle", 1024],
  ["small", "small", "idle", 512],
  ["small-recording", "small", "recording", 512],
  ["small-transcribing", "small", "transcribing", 512],
];

const source = (name) => new URL(`./app-icon/${name}`, import.meta.url);
const script = (name) =>
  `<script>${readFileSync(source(name), "utf8")}</script>`;

const browser = await chromium.launch({ args: ["--use-angle=metal"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.setContent(
    `<!doctype html><script src="${THREE_URL}" integrity="${THREE_HASH}" crossorigin="anonymous"></script>` +
      script("model.js") +
      script("studio.js"),
  );
  for (const [name, drawing, state, px] of MASTERS) {
    const url = await page.evaluate(
      (args) => self.renderIcon(...args),
      [drawing, state, px, SAMPLES],
    );
    const file = source(`${name}.png`);
    writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    console.log("wrote", fileURLToPath(file));
  }
} finally {
  await browser.close();
}
