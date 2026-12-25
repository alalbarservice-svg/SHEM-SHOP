export const productImage = (p) =>
  p?.images?.[0]?.url ||
  p?.imageUrl ||
  `/assets/${p?.image || p?.id || "knit"}.png`;
// WebP variants. imageSet is only the list of widths that exist, e.g. [480, 800, 1086]; the URLs are derived from the
// original (/media/products/<uuid>.<ext> -> /media/products/<uuid>-<w>.webp). Without imageSet the image renders as before.
const ORIGINAL_IMAGE = /^\/media\/products\/([a-f0-9-]{36})\.(png|jpg|webp)$/;
export const variantUrl = (url, width) =>
  String(url).replace(ORIGINAL_IMAGE, `/media/products/$1-${width}.webp`);
export const imageSetFor = (p, url) => {
  const set =
    (p?.imageSet && p.imageUrl === url ? p.imageSet : null) ||
    p?.images?.find((i) => i.url === url)?.imageSet;
  return Array.isArray(set) ? set : null;
};
export const imgSrcSet = (url, widths) => {
  if (!ORIGINAL_IMAGE.test(url || "") || !Array.isArray(widths)) return undefined;
  const list = widths
    .filter((w) => Number.isInteger(w) && w > 0)
    .sort((a, b) => a - b);
  return list.length
    ? list.map((w) => `${variantUrl(url, w)} ${w}w`).join(", ")
    : undefined;
};
// srcSet + sizes for <img>, or {} when the image has no variants.
export const imgVariants = (p, url, sizes) => {
  const srcSet = imgSrcSet(url, imageSetFor(p, url));
  return srcSet ? { srcSet, sizes } : {};
};
// Displayed widths measured per breakpoint (390/768/1024/1440).
export const SIZES = {
  card: "(max-width: 760px) calc((100vw - 44px) / 2), min(316px, calc((100vw - 108px) / 4))",
  carousel:
    "(max-width: 760px) calc((100vw - 60px) / 2), (max-width: 1100px) 29vw, 391px",
  gallery: "(max-width: 760px) calc(100vw - 32px), (max-width: 1100px) 50vw, 700px",
  thumb: "80px",
  zoom: "100vw",
  cart: "105px",
  orderLine: "65px",
  search: "75px",
};
export const normalizeSearch = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0591-\u05c7]/g, "")
    .replace(/[׳״'"._-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const aliases = [
  ["חולצה", "חולצות", "shirt", "shirts"],
  ["מכנס", "מכנסיים", "מכנסי", "trousers", "pants", "chino"],
  ["נעל", "נעליים", "shoes", "loafer", "מוקסין"],
  ["סריג", "סריגים", "סוודר", "knit", "knitwear"],
  ["דיור", "dior"],
  ["לורו", "לואו", "loro"],
  ["פיאנה", "piana"],
  ["ראלף", "רלף", "ralph", "ralgh"],
  ["לורן", "lauren"],
  ["אמירי", "amiri"],
  ["גיבנשי", "ג׳יבנשי", "givenchy"],
  ["אסנשיאל", "אסנשיאלס", "essentials", "essential"],
];
const editDistance = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = next;
  }
  return prev[b.length];
};
export function matchesSearch(p, query) {
  const tokens = normalizeSearch(query).split(" ").filter(Boolean);
  const hay = normalizeSearch(
      `${p.he} ${p.en} ${p.brand} ${p.productType} ${p.cat} ${p.sku || ""}`,
    ),
    words = hay.split(" ");
  return tokens.every((token) => {
    const group = aliases.find((g) =>
      g.map(normalizeSearch).includes(token),
    ) || [token];
    return (
      group.some((v) => hay.includes(normalizeSearch(v))) ||
      (token.length >= 4 &&
        words.some((w) => {
          if (w.length < 4) return false;
          if (editDistance(token, w) <= 1) return true;
          const different = [...token]
            .map((c, i) => (c !== w[i] ? i : -1))
            .filter((i) => i >= 0);
          return (
            token.length === w.length &&
            different.length === 2 &&
            different[1] === different[0] + 1 &&
            token[different[0]] === w[different[1]] &&
            token[different[1]] === w[different[0]]
          );
        }))
    );
  });
}
export function matchesAvailability(
  p,
  size = "",
  color = "",
  onlyStock = false,
) {
  if (p.variants?.length)
    return p.variants.some(
      (v) =>
        (!size || v.size === size) &&
        (!color || v.color === color) &&
        (!onlyStock || v.stock > 0),
    );
  return (
    (!size || p.sizes?.includes(size)) &&
    (!color || p.color === color) &&
    (!onlyStock || (size ? (p.sizeStock?.[size] ?? p.stock) : p.stock) > 0)
  );
}
export function complementaryProducts(products, product, limit = 4) {
  return products
    .filter(
      (p) =>
        p.id !== product.id && p.active !== false && !p.archived && p.stock > 0,
    )
    .sort((a, b) => {
      const score = (p) =>
        (p.cat !== product.cat ? 3 : 0) +
        (p.brand === product.brand ? 2 : 0) +
        (p.productType !== product.productType ? 1 : 0) -
        Math.abs(p.price - product.price) / Math.max(product.price, 1);
      return score(b) - score(a);
    })
    .slice(0, limit);
}
// Campaign attribution (Instagram funnel). Only utm_source / utm_medium / utm_campaign from the landing URL's query string,
// e.g. https://<shem>/?utm_source=instagram&utm_medium=bio&utm_campaign=winter#/shop. Kept for this browser tab only
// (sessionStorage), sent only together with a consented measurement event. No personal data.
const ATTR_KEY = "shem-attribution";
const ATTR_PENDING = "shem-attribution-landing";
const attrValue = (v) => {
  const s = String(v || "")
    .trim()
    .toLowerCase();
  // must contain a letter, so a phone number or other bare digits is never kept
  return /^(?=.*[a-z])[a-z0-9_-]{1,40}$/.test(s) ? s : "";
};
export function captureAttribution(search = location.search) {
  try {
    const q = new URLSearchParams(search);
    const source = attrValue(q.get("utm_source"));
    if (!source) return null;
    const attr = {
      source,
      medium: attrValue(q.get("utm_medium")),
      campaign: attrValue(q.get("utm_campaign")),
    };
    // A reload of the same campaign URL in this tab is not a new landing.
    if (sessionStorage.getItem(ATTR_KEY) === JSON.stringify(attr)) return null;
    sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr));
    sessionStorage.setItem(ATTR_PENDING, "1");
    return attr;
  } catch {
    return null;
  }
}
export function clearAttribution() {
  sessionStorage.removeItem(ATTR_KEY);
  sessionStorage.removeItem(ATTR_PENDING);
}
export function currentAttribution() {
  try {
    const a = JSON.parse(sessionStorage.getItem(ATTR_KEY) || "null");
    return a && attrValue(a.source)
      ? {
          source: attrValue(a.source),
          medium: attrValue(a.medium),
          campaign: attrValue(a.campaign),
        }
      : {};
  } catch {
    return {};
  }
}
const sendEvent = (event, sessionId, detail) =>
  fetch("/api/experience/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      event,
      sessionId,
      consent: true,
      ...detail,
      ...currentAttribution(),
    }),
    keepalive: true,
  }).catch(() => {});
export function experienceEvent(event, detail = {}) {
  if (sessionStorage.getItem("shem-analytics-consent") !== "yes") return;
  let sessionId = sessionStorage.getItem("shem-analytics-session");
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem("shem-analytics-session", sessionId);
  }
  // The campaign landing is recorded once per tab, at the first consented event (the consent choice usually comes after landing).
  if (
    sessionStorage.getItem(ATTR_PENDING) === "1" &&
    currentAttribution().source
  ) {
    sessionStorage.removeItem(ATTR_PENDING);
    if (event !== "campaign_landing")
      sendEvent("campaign_landing", sessionId, { route: "other" });
  }
  sendEvent(event, sessionId, detail);
}
export function recordCampaignLanding() {
  if (
    sessionStorage.getItem(ATTR_PENDING) === "1" &&
    currentAttribution().source
  )
    experienceEvent("campaign_landing", { route: "other" });
}
export function rememberOrder(session) {
  sessionStorage.setItem(
    "shem-recent-order",
    JSON.stringify({ orderId: session.orderId, viewToken: session.viewToken }),
  );
}

export const colourName = (value, he = true) => {
  const label = String(value || "");
  return he
    ? {
        black: "שחור",
        ivory: "שנהב",
        white: "לבן",
        blue: "כחול",
        navy: "כחול כהה",
        grey: "אפור",
        gray: "אפור",
        beige: "בז׳",
        brown: "חום",
      }[label.toLowerCase()] || label
    : label;
};
export const lineColour = (product, line, he = true) =>
  colourName(
    product?.variants?.find((v) => v.id === line.variantId)?.color ||
      product?.color,
    he,
  );
