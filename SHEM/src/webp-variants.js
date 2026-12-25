// WebP variants of an uploaded product image, produced in the admin browser (wasm encoder, lazy-loaded).
// Works the same in every browser: decoding and resizing use the canvas, encoding uses @jsquash/webp (Apache-2.0),
// so it does not depend on the browser's own canvas WebP encoder (missing in some Safari versions).
export const TARGET_WIDTHS = [480, 800, 1086];
export const WEBP_QUALITY = 80;

// Never upscale: widths are capped at the source width, duplicates removed.
export const variantWidths = (sourceWidth) => [
  ...new Set(TARGET_WIDTHS.map((w) => Math.min(w, sourceWidth))),
];

export async function makeVariants(file) {
  const [{ default: encode }, bitmap] = await Promise.all([
    import("@jsquash/webp/encode.js"),
    createImageBitmap(file),
  ]);
  try {
    const out = [];
    for (const width of variantWidths(bitmap.width)) {
      const height = Math.max(
        1,
        Math.round((bitmap.height * width) / bitmap.width),
      );
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, width, height);
      const buffer = await encode(ctx.getImageData(0, 0, width, height), {
        quality: WEBP_QUALITY,
      });
      if (!buffer?.byteLength) throw new Error("קידוד WebP החזיר קובץ ריק");
      out.push({ width, blob: new Blob([buffer], { type: "image/webp" }) });
    }
    return out;
  } finally {
    bitmap.close?.();
  }
}

// Never throws: the original upload has already succeeded. Returns { imageSet } or { error } (Hebrew, for the admin UI).
export async function uploadVariants(file, originalUrl, api) {
  try {
    const src = String(originalUrl).replace(/^\/media\//, "");
    const imageSet = [];
    for (const { width, blob } of await makeVariants(file)) {
      const r = await api(
        `media/variant?src=${encodeURIComponent(src)}&w=${width}`,
        {
          method: "POST",
          body: blob,
          headers: { "content-type": "image/webp" },
        },
      );
      if (!r?.url) throw new Error("השרת לא אישר את הגרסה");
      imageSet.push(width);
    }
    return { imageSet };
  } catch (e) {
    return { error: e?.message || "שגיאה לא ידועה" };
  }
}

// One call for every upload point: stores the original as before, then adds the WebP variants. Never throws after the
// original is stored: { url, imageSet } on success, { url, error } when only the variants failed.
export async function uploadImage(file, api) {
  const saved = await api("media", {
    method: "POST",
    body: file,
    headers: { "content-type": file.type },
  });
  const url = saved.url || saved.imageUrl;
  const { imageSet, error } = await uploadVariants(file, url, api);
  return {
    url,
    ...(imageSet ? { imageSet } : {}),
    ...(error ? { error } : {}),
  };
}

const ORIGINAL = /^\/media\/products\/[a-f0-9-]{36}\.(png|jpg|webp)$/;
const hasSet = (s) => Array.isArray(s) && s.length > 0;

// What still needs variants: every distinct original of a product that has no width list yet.
export function imageJobs(products) {
  const jobs = [];
  for (const p of products || []) {
    if (p.archived) continue;
    const byUrl = new Map();
    const add = (url, target) => {
      if (!ORIGINAL.test(url || "")) return;
      if (!byUrl.has(url)) byUrl.set(url, []);
      byUrl.get(url).push(target);
    };
    if (!hasSet(p.imageSet)) add(p.imageUrl, "primary");
    (p.images || []).forEach((im, i) => {
      if (!hasSet(im.imageSet)) add(im.url, i);
    });
    for (const [url, targets] of byUrl)
      jobs.push({ productId: p.id, name: p.he || p.id, url, targets });
  }
  return jobs;
}

// Converts the existing images one by one (heavy work, so no parallelism). Each product is saved through
// /image-sets/<id>, which touches only the width lists. Safe to stop and run again: finished images are skipped.
export async function optimizeExisting({
  api,
  products,
  onProgress,
  shouldStop,
}) {
  const jobs = imageJobs(products);
  const done = [];
  const failed = [];
  for (let n = 0; n < jobs.length; n++) {
    if (shouldStop?.()) break;
    const job = jobs[n];
    onProgress?.({ done: n, total: jobs.length, current: job.name });
    try {
      const blob = await (await fetch(job.url)).blob();
      if (!blob.size) throw new Error("התמונה המקורית ריקה");
      const { imageSet, error } = await uploadVariants(blob, job.url, api);
      if (error) throw new Error(error);
      const body = { images: {} };
      for (const t of job.targets) {
        if (t === "primary") body.primary = imageSet;
        else body.images[t] = imageSet;
      }
      await api(`image-sets/${job.productId}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      done.push({
        productId: job.productId,
        url: job.url,
        targets: job.targets,
        imageSet,
      });
    } catch (e) {
      failed.push({
        productId: job.productId,
        name: job.name,
        url: job.url,
        error: e?.message || "שגיאה",
      });
    }
  }
  onProgress?.({ done: jobs.length, total: jobs.length, current: "" });
  return { total: jobs.length, done, failed, stopped: !!shouldStop?.() };
}

// Removes the width lists again (the variant files stay in storage, unused). Returns how many products were changed.
export async function undoOptimization({ api, products }) {
  let changed = 0;
  for (const p of products || []) {
    if (p.archived) continue;
    const body = { images: {} };
    if (hasSet(p.imageSet)) body.primary = null;
    (p.images || []).forEach((im, i) => {
      if (hasSet(im.imageSet)) body.images[i] = null;
    });
    if (body.primary === undefined && !Object.keys(body.images).length)
      continue;
    await api(`image-sets/${p.id}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    changed++;
  }
  return changed;
}
