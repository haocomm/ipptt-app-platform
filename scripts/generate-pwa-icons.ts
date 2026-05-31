#!/usr/bin/env node
/**
 * Generate PWA PNG icons from SVG sources.
 * Usage: npx tsx scripts/generate-pwa-icons.ts
 */
import sharp from "sharp";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ICONS_DIR = path.join(__dirname, "..", "src", "frontend", "public", "icons");

// Use largest available SVG as source
const svgSource = path.join(ICONS_DIR, "icon-512.svg");
const svgMaskableSource = path.join(ICONS_DIR, "icon-512-maskable.svg");

const DARK_THEME = { r: 10, g: 25, b: 41, alpha: 1 }; // #0A1929

async function generateIcon(
  svgPath: string,
  size: number,
  outputName: string,
  maskable = false
) {
  const outputPath = path.join(ICONS_DIR, outputName);
  const svgBuffer = fs.readFileSync(svgPath);

  if (maskable) {
    // 15% safe zone padding
    const padding = 0.15;
    const innerSize = Math.round(size * (1 - padding * 2));
    const offset = Math.round(size * padding);

    await sharp(svgBuffer)
      .resize(innerSize, innerSize)
      .extend({
        top: offset,
        bottom: offset,
        left: offset,
        right: offset,
        background: DARK_THEME,
      })
      .png()
      .toFile(outputPath);
  } else {
    await sharp(svgBuffer).resize(size, size).png().toFile(outputPath);
  }

  console.log(`  ✅ ${outputName}`);
}

async function main() {
  console.log("🎨 Generating PWA icons...\n");

  // Standard icons from icon-512.svg
  await generateIcon(svgSource, 192, "icon-192x192.png");
  await generateIcon(svgSource, 512, "icon-512x512.png");

  // Maskable icons from icon-512-maskable.svg
  if (fs.existsSync(svgMaskableSource)) {
    await generateIcon(svgMaskableSource, 192, "icon-192x192-maskable.png", true);
    await generateIcon(svgMaskableSource, 512, "icon-512x512-maskable.png", true);
  } else {
    // Fallback: generate maskable from standard with padding
    await generateIcon(svgSource, 192, "icon-192x192-maskable.png", true);
    await generateIcon(svgSource, 512, "icon-512x512-maskable.png", true);
  }

  console.log("\n✅ All PWA icons generated.");
}

main().catch((err) => {
  console.error("❌ Icon generation failed:", err);
  process.exit(1);
});
