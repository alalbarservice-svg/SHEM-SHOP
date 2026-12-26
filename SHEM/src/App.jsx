import {
  designers,
  designerFor,
  designerProducts,
  visibleDesigners,
  normalizeItemTypes,
  productType,
  hasStock,
} from "./designers";
import { shemMonogram } from "./brand-logo-assets";
import {
  DesignerLogo,
  DesignerChoices,
  DesignerRails,
  DesignerPage,
} from "./components/DesignerCollections";
import { HomeCheckout, deliveryChoices } from "./components/HomeCheckout";
import { CustomerArea } from "./components/CustomerArea";
import { HelpCenter } from "./components/HelpCenter";
import {
  ProductGallery,
  SizeGuide,
  StockWatch,
} from "./components/ProductExperience";
import { MeasurementChoice } from "./components/InventoryFilters";
import { FilterBar } from "./components/FilterBar";
import { Sheet } from "./components/Sheet";
import {
  matchesSearch,
  complementaryProducts,
  colourName,
  lineColour,
  matchesAvailability,
  productImage,
  imgVariants,
  SIZES,
  experienceEvent,
  captureAttribution,
  recordCampaignLanding,
} from "./experience";
import "./components/experience.css";
import { useState, useEffect, useRef } from "react";
import {
  InstagramLogo,
  MagnifyingGlass,
  User,
  Handbag,
  Heart,
  X,
  ArrowRight,
  ArrowLeft,
  List,
  Minus,
  Plus,
  Truck,
  ArrowCounterClockwise,
  Check,
} from "@phosphor-icons/react";
import "@fontsource/playfair-display/latin-400.css";
import "@fontsource/montserrat/latin-400.css";
import "@fontsource/arimo/hebrew-400.css";
import "@fontsource/arimo/latin-400.css";
import "@fontsource/arimo/hebrew-700.css";
import "@fontsource/heebo/hebrew-300.css";
import "@fontsource/heebo/latin-300.css";
import "@fontsource/heebo/hebrew-500.css";
import "@fontsource/heebo/latin-500.css";
import "@fontsource/frank-ruhl-libre/hebrew-400.css";
import "@fontsource/frank-ruhl-libre/latin-400.css";
import "./styles.css";
import "./shem-upgrade.css";
import { brands as defaultBrands, products as demoProducts } from "./catalogue";
import { Admin } from "./components/Admin";
import { money, addLine, subtotal, safeCart } from "./commerce";
import { Club } from "./components/Club";
import { ProductRail } from "./components/ProductRail";
import { ProductCard } from "./components/ProductCard";
import { HeroCarousel } from "./components/HeroCarousel";
import { PolicyPages, SUPPORT_EMAIL } from "./components/PolicyPages";
import { CouponQuote } from "./components/CouponQuote";
import { PdpNav, installListMemory } from "./pdp-nav";
installListMemory();
const stored = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
// Missing stock data means "unknown" (the built-in demo catalogue), not "sold out".
const hasShownStock = (p) =>
  (!p.variants?.length && !p.sizeStock && typeof p.stock !== "number") ||
  hasStock(p);
export function App() {
  const [checkoutLocked, setCheckoutLocked] = useState(false);
  const originalCart = useRef(stored("shem-cart", [])),
    hydratedCart = useRef(false),
    catalogueLoaded = useRef(false);
  const [route, setRoute] = useState(
      location.hash.slice(1) ||
        (location.pathname === "/admin.html" ? "/admin" : "/"),
    ),
    [panel, setPanel] = useState(null);

  const [products, setProducts] = useState(demoProducts),
    [brands, setBrands] = useState(defaultBrands),
    [storeContent, setStoreContent] = useState({}),
    [collections, setCollections] = useState([]),
    [catalogueConnected, setCatalogueConnected] = useState(false),
    [catalogueStatus, setCatalogueStatus] = useState("loading"),
    [catalogueAttempt, setCatalogueAttempt] = useState(0),
    [couponCode, setCouponCode] = useState(""),
    [quote, setQuote] = useState(null);
  useEffect(() => {
    fetch("/api/catalogue")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        catalogueLoaded.current = true;
        setCatalogueStatus("ready");
        if (data?.configured) {
          setProducts(data.products);
          setCatalogueConnected(true);
          if (!hydratedCart.current) {
            setCart(safeCart(originalCart.current, data.products));
            hydratedCart.current = true;
          }
        }
      })
      .catch(() => {
        // A failed refresh keeps the catalogue that was already loaded.
        if (!catalogueLoaded.current) setCatalogueStatus("error");
      });
    fetch("/api/collections")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCollections)
      .catch(() => {});
    fetch("/api/store")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setStoreContent(data);
          if (data.brands?.length) setBrands(data.brands);
        }
      })
      .catch(() => {});
  }, [route, catalogueAttempt]);
  useEffect(() => {
    setCheckoutLocked(false);
  }, [route]);
  const [lang, setLang] = useState(() => stored("shem-lang", "he")),
    he = lang === "he",
    t = (h, e) => (he ? h : e);
  const [cart, setCart] = useState(() =>
      safeCart(stored("shem-cart", []), products),
    ),
    [wish, setWish] = useState(() => stored("shem-wish", []));
  const [query, setQuery] = useState(""),
    [brand, setBrand] = useState(""),
    [cat, setCat] = useState(""),
    [type, setType] = useState(""),
    [sort, setSort] = useState("featured"),
    [max, setMax] = useState(null),
    [size, setSize] = useState(""),
    [variantId, setVariantId] = useState(""),
    [colorChoice, setColorChoice] = useState(""),
    [filterSize, setFilterSize] = useState(""),
    [filterColor, setFilterColor] = useState(""),
    [onlyStock, setOnlyStock] = useState(false),
    [error, setError] = useState(""),
    [shipping, setShipping] = useState("standard"),
    [pickSize, setPickSize] = useState(false),
    [justAdded, setJustAdded] = useState(false),
    [summaryOpen, setSummaryOpen] = useState(false),
    [quoteProblem, setQuoteProblem] = useState(""),
    [wide, setWide] = useState(() => matchMedia("(min-width: 900px)").matches),
    [review, setReview] = useState(false),
    [subscribed, setSubscribed] = useState(false),
    [customer, setCustomer] = useState(() => {
      try {
        return (
          JSON.parse(sessionStorage.getItem("shem-checkout-customer")) || {}
        );
      } catch {
        return {};
      }
    });
  const closeRef = useRef(null),
    triggerRef = useRef(null);
  useEffect(() => {
    const onRoute = () => {
      setRoute(
        location.hash.slice(1) ||
          (location.pathname === "/admin.html" ? "/admin" : "/"),
      );
      setSize("");
      setVariantId("");
      setColorChoice("");
      setError("");
      setPickSize(false);
      setReview(false);
      setPanel(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onRoute);
    return () => window.removeEventListener("hashchange", onRoute);
  }, []);
  useEffect(() => {
    const media = matchMedia("(min-width: 900px)");
    const change = () => setWide(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (panel !== "cart") setJustAdded(false);
  }, [panel]);
  // A price or stock problem must never stay hidden inside the closed order summary.
  useEffect(() => {
    if (quoteProblem) setSummaryOpen(true);
  }, [quoteProblem]);
  // Instagram funnel: remember utm_* from the landing URL for this tab; recorded only with measurement consent.
  useEffect(() => {
    if (captureAttribution()) recordCampaignLanding();
  }, []);
  useEffect(() => {
    document.documentElement.dir = he ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    localStorage.setItem("shem-lang", JSON.stringify(lang));
  }, [lang]);
  useEffect(() => {
    if (catalogueStatus === "ready")
      localStorage.setItem("shem-cart", JSON.stringify(cart));
  }, [cart, catalogueStatus]);
  useEffect(
    () => localStorage.setItem("shem-wish", JSON.stringify(wish)),
    [wish],
  );
  useEffect(() => {
    if (!panel) return;
    triggerRef.current =
      document.activeElement === document.body
        ? document.querySelector(".pdp-mobile-buy .button")
        : document.activeElement;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const listener = (e) => {
      if (e.key === "Escape") setPanel(null);
      if (e.key === "Tab") {
        const els = [
          ...document.querySelectorAll(
            ".drawer a,.drawer button,.drawer input,.drawer select",
          ),
        ].filter((e) => !e.disabled);
        const first = els[0],
          last = els.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", listener);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", listener);
      triggerRef.current?.focus();
    };
  }, [panel]);
  const go = (r) => {
    location.hash = r;
    setPanel(null);
  };
  const shop = (c = "", b = "", ty = "") => {
    setCat(c);
    setType(ty);
    setBrand(b);
    setQuery("");
    setMax(null);
    setFilterSize("");
    setFilterColor("");
    setOnlyStock(false);
    go("/shop");
  };
  const toggle = (id) =>
    setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const count = cart.reduce((n, c) => n + c.qty, 0),
    catalogueTotal = subtotal(cart, products),
    catalogueDelivery =
      shipping === "standard"
        ? (storeContent.operations?.standardPrice ?? 49)
        : (storeContent.operations?.expressPrice ?? 199);
  const standardDays = storeContent.operations?.standardDays ?? 7,
    expressDays = storeContent.operations?.expressDays ?? 1,
    standardPrice = storeContent.operations?.standardPrice ?? 49,
    expressPrice = storeContent.operations?.expressPrice ?? 199;
  const shippingCopy = t(
    deliveryChoices(storeContent.operations || {})
      .map(
        ([, , price, title, days, note]) =>
          `${title}: ${days}, ${money(price)}${note ? ` (${note})` : ""}.`,
      )
      .join("\n"),
    `Home delivery: up to ${standardDays} business days, ${money(standardPrice)}.\nExpress: up to ${expressDays} business days, ${money(expressPrice)} (depends on area).`,
  );
  const quoteSignature = JSON.stringify({
    items: cart,
    shipping,
    code: couponCode,
  });
  const currentQuote = quote?.signature === quoteSignature ? quote : null;
  const total = currentQuote?.subtotal ?? catalogueTotal;
  const discount = currentQuote?.discount ?? 0;
  // "All" pill plus the brand count of the previous visit (default 3 brands).
  const placeholderPills = () => {
    let n = 3;
    try {
      const v = parseInt(localStorage.getItem("shem-brand-count") ?? "", 10);
      if (Number.isFinite(v) && v >= 0) n = v;
    } catch {
      /* storage unavailable */
    }
    return n + 1;
  };
  const delivery = currentQuote?.shipping ?? catalogueDelivery;
  const collection = collections.find((c) => route === `/collection/${c.id}`);
  useEffect(() => {
    document.title = route.startsWith("/admin")
      ? "SHEM | ניהול החנות"
      : "SHEM | אופנה לגברים";
    if (!route.startsWith("/admin"))
      document.getElementById("main")?.focus({ preventScroll: true });
  }, [route]);
  const qty = (i, d) =>
    setCart((cs) =>
      cs
        .map((c, j) =>
          j === i
            ? {
                ...c,
                qty: Math.min(
                  5,
                  products
                    .find((p) => p.id === c.id)
                    ?.variants?.find((v) => v.id === c.variantId)?.stock ??
                    products.find((p) => p.id === c.id)?.sizeStock?.[c.size] ??
                    products.find((p) => p.id === c.id)?.stock ??
                    5,
                  c.qty + d,
                ),
              }
            : c,
        )
        .filter((c) => c.qty > 0),
    );
  const add = (p, size, variantId = "") => {
    if (p.stock === 0) {
      setError(t("הפריט אזל מהמלאי.", "This piece is out of stock."));
      return;
    }
    if (!size) {
      setError(
        t(
          "יש לבחור מידה לפני ההוספה לסל",
          "Select a size before adding to bag",
        ),
      );
      return;
    }
    const selectedVariant = p.variants?.find((v) => v.id === variantId);
    if (p.variants?.length && !selectedVariant) {
      setError("יש לבחור מידה וצבע.");
      return;
    }
    const available =
      selectedVariant?.stock ?? p.sizeStock?.[size] ?? p.stock ?? 5;
    const existing = cart
      .filter((c) => c.id === p.id)
      .reduce((n, c) => n + c.qty, 0);
    if (
      (cart.find(
        (c) =>
          c.id === p.id && c.size === size && (c.variantId || "") === variantId,
      )?.qty || 0) >= Math.min(5, available) ||
      existing >= (p.stock ?? 100)
    ) {
      setError(
        t("אין מספיק מלאי במידה שנבחרה.", "Insufficient stock for this size."),
      );
      return;
    }
    setCart((cs) => addLine(cs, p, size, variantId));
    experienceEvent("cart_add", { route: "product", productId: p.id });
    setError("");
    setPickSize(false);
    setJustAdded(true);
    setPanel("cart");
  };
  const brandRoute = /^\/brand\/([^/]+)(?:\/([^/]+))?$/.exec(route);
  const currentDesigner = brandRoute
    ? designers.find((d) => d.slug === brandRoute[1])
    : undefined;
  const brandRouteType = brandRoute?.[2] || "";
  const itemTypes = normalizeItemTypes(storeContent.itemTypes);
  // Stock rule: connected catalogue = isListed, built-in (fallback) catalogue = isShownItem.
  const designerGate = catalogueStatus === "ready" && catalogueConnected;
  // The "brand shown only with a piece in stock" rule applies in every mode except while loading.
  const catalogueLoading = catalogueStatus === "loading";
  // The catalogue could not be loaded: no built-in demo piece is shown or sold, only a message.
  const catalogueFailed = catalogueStatus === "error";
  const brandsReady = !catalogueLoading && !catalogueFailed;
  const shownDesigners = !brandsReady
    ? []
    : visibleDesigners(products, designerGate);
  const shownSlugs = new Set(shownDesigners.map((d) => d.slug));
  // While loading no brand is known to be in stock, so no product card is shown anywhere.
  const listedProducts = !brandsReady
    ? []
    : products.filter((p) => {
        const d = designerFor(p.brand);
        return !d || shownSlugs.has(d.slug);
      });
  // Remember how many brands were shown, so the loading placeholder can reserve the same pill rows next time.
  useEffect(() => {
    if (!brandsReady) return;
    try {
      localStorage.setItem("shem-brand-count", String(shownDesigners.length));
    } catch {
      /* storage unavailable: the placeholder falls back to a default */
    }
  }, [brandsReady, shownDesigners.length]);
  const currentDesignerHidden =
    brandsReady &&
    !!currentDesigner &&
    !shownDesigners.some((d) => d.slug === currentDesigner.slug);
  useEffect(() => {
    if (currentDesignerHidden) shop();
  }, [currentDesignerHidden]);
  // A direct link to an unknown brand or an empty category goes to the shop.
  useEffect(() => {
    if (!brandRoute || !brandsReady) return;
    if (!currentDesigner) {
      location.hash = "/shop";
      return;
    }
    const items = designerProducts(products, currentDesigner, designerGate);
    const emptyType =
      brandRouteType &&
      !items.some((p) => productType(p, itemTypes) === brandRouteType);
    if (!items.length || emptyType) location.hash = "/shop";
  }, [
    route,
    currentDesigner,
    brandRouteType,
    catalogueStatus,
    catalogueConnected,
    products,
    storeContent.itemTypes,
  ]);
  const current = !brandsReady
    ? undefined
    : products.find((p) => route === `/product/${p.id}`);
  useEffect(() => {
    document.documentElement.classList.toggle(
      "shem-luxe",
      !route.startsWith("/admin"),
    );
    if (route.startsWith("/admin")) return;
    const id = setTimeout(() => {
      const heading =
        route === "/"
          ? ""
          : currentDesigner && !current
            ? currentDesigner.name
            : document.querySelector("#main h1")?.textContent?.trim();
      document.title = heading ? `${heading} | SHEM` : "SHEM | אופנה לגברים";
    }, 200);
    return () => clearTimeout(id);
  }, [route, current?.id, currentDesigner?.slug, he]);
  const selectedColor =
    colorChoice || current?.variants?.[0]?.color || current?.color || "";
  const pieceColors = current
    ? [
        ...new Set(
          current.variants?.length
            ? current.variants.map((v) => v.color)
            : [current.color],
        ),
      ].filter(Boolean)
    : [];
  const availableSelected = current
    ? current.variants?.length
      ? current.variants.find((v) => v.id === variantId)?.stock
      : (current.sizeStock?.[size] ?? current.stock)
    : 0;
  useEffect(() => {
    if (current)
      experienceEvent("product_view", {
        route: "product",
        productId: current.id,
      });
    if (route === "/checkout")
      experienceEvent("checkout_start", { route: "checkout" });
  }, [route]);
  useEffect(() => {
    sessionStorage.setItem("shem-checkout-customer", JSON.stringify(customer));
  }, [customer]);
  const filtered = listedProducts
    .filter(
      (p) =>
        (!collection || collection.productIds.includes(p.id)) &&
        (!brand ||
          (designerFor(brand) &&
            designerFor(p.brand)?.slug === designerFor(brand).slug) ||
          p.brand === brand) &&
        (!cat || p.cat === cat) &&
        (!type || productType(p, itemTypes) === type) &&
        (max === null || p.price <= max) &&
        matchesSearch(p, query) &&
        matchesAvailability(p, filterSize, filterColor, onlyStock) &&
        (route !== "/wishlist" || wish.includes(p.id)),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : 0,
    );
  useEffect(() => {
    if (route !== "/shop" || !query || filtered.length) return;
    const timer = setTimeout(
      () =>
        experienceEvent("search_empty", {
          route: "shop",
          reason: "no-results",
        }),
      800,
    );
    return () => clearTimeout(timer);
  }, [query, route, filtered.length]);
  const pieces = (n) =>
    n === 1 ? t("פריט אחד", "1 item") : `${n} ${t("פריטים", "items")}`;
  const clearFilters = () => {
    setBrand("");
    setCat("");
    setType("");
    setQuery("");
    setMax(null);
    setFilterSize("");
    setFilterColor("");
    setOnlyStock(false);
  };
  // Only categories that have a shown piece get a button, on the home page and in the filter.
  const shownTypes = itemTypes.filter(([key]) =>
    listedProducts.some((p) => productType(p, itemTypes) === key),
  );
  const brandOptions = [
    {
      key: "",
      label: t("כל המותגים", "All brands"),
      pressed: !brand,
      onPick: () => setBrand(""),
    },
    ...shownDesigners.map((d) => ({
      key: d.slug,
      label: d.name,
      pressed: designerFor(brand)?.slug === d.slug,
      onPick: () => setBrand(d.name),
    })),
  ];
  const categoryOptions = [
    {
      key: "",
      label: t("הכול", "All"),
      pressed: !cat && !type,
      onPick: () => {
        setCat("");
        setType("");
      },
    },
    ...[
      ["clothing", "כל הבגדים", "All clothing"],
      ["shoes", "נעליים", "Shoes"],
      ["accessories", "אקססוריז", "Accessories"],
    ]
      .filter(
        ([key]) =>
          (key === "clothing" || !shownTypes.some(([k]) => k === key)) &&
          (cat === key || listedProducts.some((p) => p.cat === key)),
      )
      .map(([key, h, e]) => ({
        key: `cat-${key}`,
        label: t(h, e),
        pressed: cat === key,
        onPick: () => {
          setCat(cat === key ? "" : key);
          setType("");
        },
      })),
    ...shownTypes.map(([key, h, e]) => {
      const on = type === key || (key !== "clothing" && cat === key);
      return {
        key,
        label: t(h, e),
        pressed: on,
        onPick: () => {
          setCat("");
          setType(on ? "" : key);
        },
      };
    }),
  ];
  const featured = [
    ...listedProducts.filter((p) => hasShownStock(p) && !p.previousPrice),
    ...listedProducts.filter((p) => hasShownStock(p) && p.previousPrice),
  ].slice(0, 4);
  const payable = total + delivery - discount;
  const deliveryLine = t(
    deliveryChoices(storeContent.operations || {}).find(
      ([key]) => key === shipping,
    )?.[1],
    shipping === "express" ? "Express home delivery" : "Home delivery",
  );
  const soldOutChoice = (p) =>
    p.stock === 0 || (!!size && availableSelected === 0);
  const buyLabel = (p) =>
    soldOutChoice(p)
      ? t("אזל מהמלאי", "Out of stock")
      : size
        ? `${t("הוספה לסל", "Add to bag")} · ${money(p.price)}`
        : t("בחרו מידה", "Choose a size");
  const sizeChoices = (p) =>
    (p.sizes || []).map((s) => {
      const variant = p.variants?.find(
        (v) => v.size === s && v.color === selectedColor,
      );
      return {
        s,
        variant,
        missing: p.variants?.length > 0 && !variant,
        available: p.variants?.length
          ? (variant?.stock ?? 0)
          : (p.sizeStock?.[s] ?? p.stock),
      };
    });
  const icon = (label, fn, child) => (
    <button className="icon-button" aria-label={label} onClick={fn}>
      {child}
    </button>
  );
  const cardFor = (p, compact) => (
    <ProductCard
      key={p.id}
      product={p}
      he={he}
      saved={wish.includes(p.id)}
      onSave={toggle}
      compact={compact}
    />
  );
  const card = (p) => cardFor(p, false);
  const compactCard = (p) => cardFor(p, true);
  const retryCatalogue = () => {
    setCatalogueStatus("loading");
    setCatalogueAttempt((n) => n + 1);
  };
  const catalogueNotice = (
    <div className="catalogue-error" role="alert">
      <h2>{t("לא הצלחנו לטעון את הפריטים", "We could not load the pieces")}</h2>
      <p>
        {t(
          "בדקו את החיבור לאינטרנט ונסו שוב. הסל שלך נשמר.",
          "Check your connection and try again. Your bag is saved.",
        )}
      </p>
      <button className="button dark" onClick={retryCatalogue}>
        {t("ניסיון חוזר", "Try again")}
      </button>
    </div>
  );
  const catalogueSkeleton = (
    <div
      className="product-grid catalogue-skeleton"
      role="group"
      aria-busy="true"
      aria-label={t("טוענים את הקולקציה", "Loading the collection")}
    >
      {[0, 1, 2, 3].map((i) => (
        <div className="skeleton-card" aria-hidden="true" key={i}>
          <div className="skeleton-picture" />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
  const cartContent = (inDrawer = false) =>
    catalogueFailed ? (
      catalogueNotice
    ) : catalogueLoading && originalCart.current.length > 0 ? (
      <p className="empty" role="status">
        {t("טוענים את הסל", "Loading your bag")}
      </p>
    ) : cart.length ? (
      <>
        <div className="cart-items">
          {cart.map((c, i) => {
            const p = products.find((p) => p.id === c.id);
            const remove = (
              <button
                className="text-button remove"
                disabled={checkoutLocked}
                aria-label={
                  p
                    ? t(`הסרה: ${p.he}`, `Remove: ${p.en}`)
                    : t("הסרה", "Remove")
                }
                onClick={() => setCart((cs) => cs.filter((_, j) => j !== i))}
              >
                {t("הסרה", "Remove")}
              </button>
            );
            if (!p)
              return (
                <article className="cart-item is-missing" key={c.id + c.size}>
                  <p>
                    {t(
                      "הפריט אינו זמין בקטלוג. יש להסיר אותו כדי להמשיך.",
                      "This item is unavailable. Remove it to continue.",
                    )}
                  </p>
                  {remove}
                </article>
              );
            return (
              <article
                className="cart-item"
                key={c.id + c.size + (c.variantId || "")}
              >
                <img
                  src={
                    p?.imageUrl || `/assets/${p?.image || p?.id || "knit"}.png`
                  }
                  {...imgVariants(p, p?.imageUrl, SIZES.cart)}
                  alt=""
                />
                <div className="cart-item-info">
                  <a href={`#/product/${p.id}`} onClick={() => setPanel(null)}>
                    {t(p.he, p.en)}
                  </a>
                  <small>
                    {p.brand && (
                      <>
                        <bdi>{p.brand}</bdi> ·{" "}
                      </>
                    )}
                    {t("מידה", "Size")} <bdi>{c.size}</bdi> ·{" "}
                    {lineColour(p, c, he)}
                  </small>
                  <div className="quantity">
                    <button
                      aria-label={t("הגדלת כמות", "Increase quantity")}
                      disabled={
                        c.qty >=
                        Math.min(
                          5,
                          p.variants?.find((v) => v.id === c.variantId)
                            ?.stock ??
                            p.sizeStock?.[c.size] ??
                            p.stock ??
                            5,
                        )
                      }
                      onClick={() => qty(i, 1)}
                    >
                      <Plus />
                    </button>
                    <span>{c.qty}</span>
                    <button
                      aria-label={t("הפחתת כמות", "Decrease quantity")}
                      onClick={() => qty(i, -1)}
                    >
                      <Minus />
                    </button>
                  </div>
                </div>
                <div className="cart-item-side">
                  <b>{money(p.price * c.qty)}</b>
                  {remove}
                </div>
              </article>
            );
          })}
        </div>
        <div className="cart-summary">
          <div className="cart-subtotal">
            <span>{t("סכום ביניים", "Subtotal")}</span>
            <b>{money(total)}</b>
          </div>
          {discount > 0 && (
            <div className="cart-line">
              <span>{t("הנחת קופון", "Promotion discount")}</span>
              <span>{money(discount)}</span>
            </div>
          )}
          <div className="cart-line">
            <span>{deliveryLine}</span>
            <span>{money(delivery)}</span>
          </div>
          <button className="button dark full" onClick={() => go("/checkout")}>
            {t("לקופה", "Checkout")}
            {he ? <ArrowLeft /> : <ArrowRight />}
          </button>
          <button
            className="text-button"
            onClick={() => (inDrawer ? setPanel(null) : shop())}
          >
            {t("המשך בקניות", "Continue shopping")}
          </button>
        </div>
      </>
    ) : (
      <div className="empty">
        <Handbag size={48} />
        <h2>{t("הסל שלך עדיין ריק", "Your bag is empty")}</h2>
        <button className="button dark" onClick={() => shop()}>
          {t("לכל הפריטים", "Explore the collection")}
        </button>
      </div>
    );
  if (route.startsWith("/admin")) return <Admin route={route} />;
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        {t("דלג לתוכן", "Skip to content")}
      </a>
      <header className="header" inert={panel ? true : undefined}>
        <div className="header-tools">
          <button
            className="language"
            aria-label="HE / EN, Switch language"
            onClick={() => setLang(he ? "en" : "he")}
          >
            HE / EN
          </button>
          <span className="header-separator" />
          <button
            className="icon-button desktop-menu"
            aria-label={t("פתיחת תפריט צד", "Open side menu")}
            onClick={() => setPanel("menu")}
          >
            <List />
          </button>
          {icon(
            t("חיפוש", "Search"),
            () => setPanel("search"),
            <MagnifyingGlass />,
          )}
          {icon(
            t("החשבון שלי", "My account"),
            () => setPanel("account"),
            <User />,
          )}
          {icon(
            t(`סל קניות, ${count} פריטים`, `Bag, ${count} items`),
            () => setPanel("cart"),
            <>
              <Handbag />
              {count > 0 && <span className="bag-count">{count}</span>}
            </>,
          )}
        </div>
        <a className="logo" href="#/">
          <img className="brand-monogram" src={shemMonogram} alt="" />
          <span className="brand-name">SHEM</span>
          <span className="brand-tagline">THEIR LABEL. YOUR SHEM.</span>
          <span className="sr-only"> - home</span>
        </a>
        <nav
          className="desktop-nav"
          aria-label={t("ניווט ראשי", "Main navigation")}
        >
          <button onClick={() => shop("clothing")}>
            {t("בגדים", "Clothing")}
          </button>
          <button onClick={() => shop("shoes")}>{t("נעליים", "Shoes")}</button>
          <button onClick={() => shop("accessories")}>
            {t("אקססוריז", "Accessories")}
          </button>
          {shownDesigners.length > 0 && (
            <button onClick={() => setPanel("brands")}>
              {t("מותגי SHEM", "SHEM designers")}
            </button>
          )}
          <button onClick={() => shop()}>{t("חדש באתר", "New in")}</button>
          <button onClick={() => go("/club")}>
            {t("מועדון חברים", "Members club")}
          </button>
        </nav>
        <button
          className="mobile-menu icon-button"
          aria-label={t("פתיחת תפריט", "Open menu")}
          onClick={() => setPanel("menu")}
        >
          <List />
        </button>
      </header>
      <main id="main" tabIndex={-1} inert={panel ? true : undefined}>
        {storeContent.announcement && (
          <p className="site-announcement">{storeContent.announcement}</p>
        )}
        {route === "/" ? (
          <>
            <section
              className="hero"
              onPointerMove={(e) => {
                if (
                  e.pointerType !== "mouse" ||
                  matchMedia("(prefers-reduced-motion: reduce)").matches
                )
                  return;
                const r = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty(
                  "--hero-x",
                  `${((e.clientX - r.left - r.width / 2) / r.width) * 8}px`,
                );
                e.currentTarget.style.setProperty(
                  "--hero-y",
                  `${((e.clientY - r.top - r.height / 2) / r.height) * 6}px`,
                );
              }}
              onPointerLeave={(e) => {
                e.currentTarget.style.setProperty("--hero-x", "0px");
                e.currentTarget.style.setProperty("--hero-y", "0px");
              }}
            >
              <HeroCarousel
                t={t}
                images={storeContent.heroImages}
                sets={storeContent.heroImageSets}
              />
              <span className="hero-eyebrow">THE SHEM EDIT</span>
              <div className="hero-copy">
                <h1 dir="ltr">
                  {(storeContent.heroTitle || "DRESS\nWITH INTENT.")
                    .split("\n")
                    .map((line, i) => (
                      <span key={i} style={{ display: "block" }}>
                        {line}
                      </span>
                    ))}
                </h1>
                <p>
                  {t(
                    storeContent.heroSubtitle || "הסטייל שלך. בלי פשרות.",
                    "Your style. Without compromise.",
                  )}
                </p>
                <button className="button luxe" onClick={() => shop()}>
                  {t("לקולקציה", "Shop the collection")}
                  {he ? <ArrowLeft size={19} /> : <ArrowRight size={19} />}
                </button>
              </div>
            </section>
            {shownTypes.length > 0 && (
              <nav
                className="home-categories"
                aria-label={t("קטגוריות", "Categories")}
              >
                {shownTypes.map(([key, h, e]) => (
                  <button key={key} onClick={() => shop("", "", key)}>
                    {t(h, e)}
                  </button>
                ))}
              </nav>
            )}
            {(!brandsReady || featured.length > 0) && (
              <section className="home-featured">
                <div className="home-featured-heading">
                  <h2>{t("מהקולקציה", "From the collection")}</h2>
                  <button className="text-button" onClick={() => shop()}>
                    {t("לכל הפריטים", "Explore pieces")}
                  </button>
                </div>
                {catalogueLoading ? (
                  catalogueSkeleton
                ) : catalogueFailed ? (
                  catalogueNotice
                ) : (
                  <div className="product-grid">{featured.map(card)}</div>
                )}
              </section>
            )}
            <DesignerRails
              products={products}
              card={card}
              he={he}
              designers={shownDesigners}
              gate={designerGate}
            />
            {brandsReady && (
              <section className="selection clearance">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">THE LAST EDIT</p>
                    <h2>
                      {t(
                        storeContent.saleTitle || "פריטים בסוף עונה",
                        "End of season",
                      )}
                    </h2>
                  </div>
                  <a className="view-all" href="#/shop">
                    {t("לכל הפריטים", "Explore pieces")}{" "}
                    {he ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
                  </a>
                </div>
                <ProductRail
                  he={he}
                  compact
                  label={t(
                    storeContent.saleTitle || "פריטים בסוף עונה",
                    "End of season",
                  )}
                >
                  {listedProducts
                    .filter((p) => p.previousPrice)
                    .map(compactCard)}
                </ProductRail>
                <p className="demo-note">
                  {t(
                    "פריטים ומחירי מבצע לדוגמה בלבד.",
                    "Illustrative products and sale prices only.",
                  )}
                </p>
              </section>
            )}
            {shownDesigners.length > 0 && (
              <section className="designer-strip">
                <p className="eyebrow">THE LABELS</p>
                <h2>{t("מותגי SHEM", "SHEM designers")}</h2>
                <div>
                  <DesignerChoices
                    designers={shownDesigners}
                    onChoose={(d) => go(`/brand/${d.slug}`)}
                  />
                </div>
              </section>
            )}
            <section className="editorial">
              <div>
                <span className="eyebrow">MORE THAN A LABEL</span>
                <h2 dir="ltr">
                  Their label.
                  <br />
                  Your SHEM.
                </h2>
                <p>
                  {t(
                    "סגנון הוא אישי. בחר את הפריטים שמתאימים לך, ובנה מראה שהוא רק שלך.",
                    "Style is personal. Choose the pieces that speak to you, and make the look your own.",
                  )}
                </p>
                <a className="text-link" href="#/about">
                  {t("הסיפור שלנו", "Our story")}
                  {he ? <ArrowLeft /> : <ArrowRight />}
                </a>
              </div>
              <img
                src="/assets/hero.png"
                alt={t("פרטי סריג שחור", "Black knit detail")}
                loading="lazy"
              />
            </section>
            {(storeContent.blocks || [])
              .filter((b) => b.active)
              .sort((a, b) => a.position - b.position)
              .map((b) => (
                <section className="page content-block" key={b.id}>
                  <h2>{b.title}</h2>
                  <p>{b.text}</p>
                  {b.link && b.label && (
                    <a className="button dark" href={b.link}>
                      {b.label}
                    </a>
                  )}
                </section>
              ))}
            <section className="services">
              <div>
                <Truck size={30} />
                <h3>{t("משלוח עד הבית", "Delivered to your door")}</h3>
                <p>
                  {t(
                    `${deliveryChoices(storeContent.operations || {})[0][4]} · ${money(standardPrice)}`,
                    `Up to ${standardDays} business days · ${money(standardPrice)}`,
                  )}
                </p>
              </div>
              <div>
                <ArrowCounterClockwise size={30} />
                <h3>{t("החלפות והחזרות", "Exchanges & returns")}</h3>
                <p>
                  {t("תוך 14 ימים מקבלת המשלוח", "Within 14 days of delivery")}
                </p>
              </div>
              <div>
                <Handbag size={30} />
                <h3>{t("אופנה לגברים", "Considered menswear")}</h3>
                <p>
                  {t(
                    "בגדים, נעליים ואקססוריז",
                    "Clothing, shoes and accessories",
                  )}
                </p>
              </div>
            </section>
          </>
        ) : route.startsWith("/account") ? (
          <CustomerArea operations={storeContent.operations || {}} />
        ) : route === "/help" ? (
          <HelpCenter />
        ) : [
            "/terms",
            "/privacy",
            "/returns",
            "/accessibility",
            "/payments",
            "/cancel",
            "/contact",
            "/delivery",
          ].includes(route) ? (
          <PolicyPages
            page={route === "/delivery" ? "payments" : route.slice(1)}
            business={storeContent.business || {}}
            operations={storeContent.operations || {}}
          />
        ) : route === "/collections" ? (
          <section className="page">
            <h1>{t("הקולקציות שלנו", "Our collections")}</h1>
            <div className="collection-grid">
              {collections.map((c) => (
                <a href={"#/collection/" + c.id} key={c.id}>
                  <h2>{c.title}</h2>
                  <p>{c.description}</p>
                  <span>
                    {c.productIds.length} {t("פריטים", "pieces")}
                  </span>
                </a>
              ))}
              {!collections.length && (
                <p>
                  {t(
                    "קולקציות חדשות יופיעו כאן בקרוב.",
                    "New collections will appear here soon.",
                  )}
                </p>
              )}
            </div>
          </section>
        ) : route.startsWith("/product/") && !current ? (
          <section className="page narrow">
            <h1>
              {catalogueStatus === "loading"
                ? t("טוענים את הפריט", "Loading your piece")
                : catalogueStatus === "error"
                  ? t(
                      "לא ניתן לטעון את הפריט כרגע",
                      "Unable to load this piece",
                    )
                  : t("הפריט אינו זמין", "This piece is unavailable")}
            </h1>
            {catalogueStatus !== "ready" ? (
              <p role="status">
                {catalogueFailed
                  ? t(
                      "בדקו את החיבור לאינטרנט ונסו שוב.",
                      "Check your connection and try again.",
                    )
                  : t("בודקים את פרטי הקטלוג.", "Loading catalogue details.")}
              </p>
            ) : (
              <a className="button dark" href="#/shop">
                {t("לפריטים נוספים", "Explore other pieces")}
              </a>
            )}
            {catalogueStatus === "error" && (
              <button
                className="button dark catalogue-retry"
                onClick={retryCatalogue}
              >
                {t("ניסיון חוזר", "Retry")}
              </button>
            )}
          </section>
        ) : current ? (
          <section className="pdp page">
            <PdpNav
              id={current.id}
              products={products}
              fallbackIds={listedProducts
                .filter((p) => p.cat === current.cat)
                .map((p) => p.id)}
              fallbackHref="#/shop"
              fallbackLabel=""
              label={{
                nav: t("ניווט בין פריטים", "Browse pieces"),
                back: t("חזרה", "Back"),
                prev: t("הפריט הקודם", "Previous piece"),
                next: t("הפריט הבא", "Next piece"),
              }}
            />
            <div className="pdp-mobile-buy">
              <button
                className="button dark full"
                disabled={soldOutChoice(current)}
                onClick={() => {
                  setError("");
                  if (size) add(current, size, variantId);
                  else setPickSize(true);
                }}
              >
                {buyLabel(current)}
              </button>
            </div>
            <Sheet
              open={pickSize}
              onClose={() => {
                setPickSize(false);
                setError("");
              }}
              he={he}
              title={t("בחירת מידה", "Choose a size")}
            >
              <div className="sheet-options is-sizes">
                {sizeChoices(current).map(({ s, variant, available }) => (
                  <button
                    key={s}
                    type="button"
                    className="pill"
                    disabled={available === 0}
                    aria-label={`${s}${available === 0 ? t(" - לא זמין כעת", " - currently unavailable") : ""}`}
                    onClick={() => {
                      setSize(s);
                      setVariantId(variant?.id || "");
                      add(current, s, variant?.id || "");
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setPickSize(false);
                  setPanel("sizes");
                }}
              >
                {t("מדריך מידות", "Size guide")}
              </button>
            </Sheet>
            <div className="pdp-layout">
              <ProductGallery product={current} he={he} color={selectedColor}>
                <button
                  className="wish-pdp"
                  aria-label={t("שמירה במועדפים", "Save to wishlist")}
                  aria-pressed={wish.includes(current.id)}
                  onClick={() => toggle(current.id)}
                >
                  <Heart
                    size={24}
                    weight={wish.includes(current.id) ? "fill" : "regular"}
                  />
                </button>
              </ProductGallery>
              <div className="pdp-info">
                {shownSlugs.has(designerFor(current.brand)?.slug) && (
                  <p className="pdp-brand" dir="ltr">
                    {designerFor(current.brand).name}
                  </p>
                )}
                <div className="pdp-title">
                  <h1>{t(current.he, current.en)}</h1>
                  <p className="pdp-price">
                    {money(current.price)}
                    {current.previousPrice && (
                      <del className="previous-price">
                        {money(current.previousPrice)}
                      </del>
                    )}
                  </p>
                </div>
                {pieceColors.length > 1 ? (
                  <fieldset className="product-colors">
                    <legend>{t("בחירת צבע", "Select colour")}</legend>
                    {pieceColors.map((color) => (
                      <button
                        type="button"
                        key={color}
                        aria-pressed={selectedColor === color}
                        onClick={() => {
                          setColorChoice(color);
                          setVariantId("");
                          setSize("");
                          setError("");
                        }}
                      >
                        <span
                          style={{
                            backgroundColor:
                              current.colors?.find((c) => c.name === color)
                                ?.hex ||
                              (color === "black" || color === "שחור"
                                ? "#111111"
                                : color === "ivory" || color === "שנהב"
                                  ? "#ede8df"
                                  : "transparent"),
                          }}
                        />
                        {colourName(color, he)}
                      </button>
                    ))}
                  </fieldset>
                ) : (
                  pieceColors.map((color) => (
                    <p className="pdp-colour" key={color}>
                      <span
                        style={{
                          backgroundColor:
                            current.colors?.find((c) => c.name === color)
                              ?.hex ||
                            (color === "black" || color === "שחור"
                              ? "#111111"
                              : color === "ivory" || color === "שנהב"
                                ? "#ede8df"
                                : "transparent"),
                        }}
                      />
                      {t("צבע", "Colour")}: {colourName(color, he)}
                    </p>
                  ))
                )}
                <div className="size-heading">
                  <span>
                    {t("מידה", "Size")}
                    {size && (
                      <>
                        : <bdi>{size}</bdi>
                      </>
                    )}
                  </span>
                  <button
                    className="text-button"
                    onClick={() => setPanel("sizes")}
                  >
                    {t("מדריך מידות", "Size guide")}
                  </button>
                </div>
                <div
                  className={`sizes${error && !size ? " has-error" : ""}`}
                  role="group"
                  aria-label={t("מידות המוצר", "Product sizes")}
                >
                  {sizeChoices(current).map(
                    ({ s, variant, missing, available }) => (
                      <button
                        key={s}
                        type="button"
                        disabled={missing}
                        aria-pressed={s === size}
                        className={
                          (s === size ? "active " : "") +
                          (available === 0 ? "unavailable-size" : "")
                        }
                        aria-label={`${s}${available === 0 ? t(" - לא זמין כעת", " - currently unavailable") : ""}`}
                        onClick={() => {
                          setSize(s);
                          setVariantId(variant?.id || "");
                          setError("");
                        }}
                      >
                        {s}
                      </button>
                    ),
                  )}
                </div>
                {error && !pickSize && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <div className="add-row">
                  <button
                    className="button dark full"
                    disabled={soldOutChoice(current)}
                    onClick={() => add(current, size, variantId)}
                  >
                    {buyLabel(current)}
                  </button>
                </div>
                <p className="muted">
                  {t("המחיר כולל מע״מ.", "Price includes VAT.")}
                </p>
                {(current.stock === 0 ||
                  (!!size && availableSelected === 0)) && (
                  <StockWatch
                    product={current}
                    size={size}
                    variantId={variantId}
                    he={he}
                  />
                )}
                {(current.demo || !catalogueConnected) && (
                  <p className="demo-note">
                    {t(
                      "פריט הדגמה - צילום ונתוני מוצר להמחשה בלבד.",
                      "Demo product - illustrative photography and product details.",
                    )}
                  </p>
                )}
                {current.description && (
                  <p className="pdp-text">{current.description}</p>
                )}
                {current.material && (
                  <p className="pdp-text">
                    {t("הרכב בד", "Fabric")}: {current.material}
                  </p>
                )}
                {current.care && (
                  <p className="pdp-text">
                    {t("הוראות טיפול", "Care")}: {current.care}
                  </p>
                )}
                <details open>
                  <summary>{t("משלוח", "Delivery")}</summary>
                  <p className="delivery-copy">{shippingCopy}</p>
                </details>
                <details>
                  <summary>
                    {t("החלפות והחזרות", "Exchanges & returns")}
                  </summary>
                  <p>
                    {t(
                      "תוך 14 ימים מקבלת המשלוח, באמצעות איסוף שליח עד הבית.",
                      "Within 14 days of delivery, with home courier collection.",
                    )}
                  </p>
                </details>
                <details>
                  <summary>
                    {t("שאלות ותשובות", "Questions and answers")}
                  </summary>
                  <HelpCenter placement="product" />
                </details>
              </div>
            </div>
            <section className="related">
              <h2>{t("להשלמת המראה", "Complete the look")}</h2>
              <div className="product-grid">
                {complementaryProducts(listedProducts, current).map(card)}
              </div>
            </section>
          </section>
        ) : currentDesigner ? (
          catalogueStatus === "loading" || currentDesignerHidden ? (
            <section className="page catalogue catalogue-loading">
              <h1 className="sr-only">{currentDesigner.name}</h1>
              {catalogueSkeleton}
            </section>
          ) : catalogueFailed ? (
            <section className="page catalogue">
              <h1 className="sr-only">{currentDesigner.name}</h1>
              {catalogueNotice}
            </section>
          ) : (
            <DesignerPage
              key={currentDesigner.slug}
              designer={currentDesigner}
              products={products}
              card={card}
              he={he}
              designers={shownDesigners}
              gate={designerGate}
              itemTypes={itemTypes}
              initialType={brandRouteType}
              onAllBrands={() => shop()}
            />
          )
        ) : (route === "/shop" || route === "/wishlist" || !!collection) &&
          catalogueLoading ? (
          <section className="page catalogue catalogue-loading">
            <h1>
              {route === "/wishlist"
                ? t("המועדפים שלך", "Your wishlist")
                : t("הקולקציה", "The collection")}
            </h1>
            <div className="catalogue-placeholder" aria-hidden="true">
              <div className="ph-pills">
                {Array.from({ length: placeholderPills() }, (_, i) => (
                  <span className="ph-round" key={i} />
                ))}
              </div>
              <div className="ph-controls">
                <span className="ph-round" />
                <span className="ph-round" />
                <span className="ph-round" />
              </div>
            </div>
            <div
              className="product-grid catalogue-skeleton"
              role="group"
              aria-busy="true"
              aria-label={t("טוענים את הקולקציה", "Loading the collection")}
            >
              {[0, 1, 2, 3].map((i) => (
                <div className="skeleton-card" aria-hidden="true" key={i}>
                  <div className="skeleton-picture" />
                  <i />
                  <i />
                </div>
              ))}
            </div>
          </section>
        ) : route === "/shop" || route === "/wishlist" || !!collection ? (
          <section className="page catalogue">
            <div className="catalogue-heading">
              <h1>
                {route === "/wishlist"
                  ? t("המועדפים שלך", "Your wishlist")
                  : collection?.title || t("הקולקציה", "The collection")}
              </h1>
              {!catalogueFailed && (
                <span role="status">{pieces(filtered.length)}</span>
              )}
            </div>
            {catalogueFailed ? (
              catalogueNotice
            ) : (
              <>
                <FilterBar
                  key={route}
                  he={he}
                  products={listedProducts}
                  brands={brandOptions}
                  categories={categoryOptions}
                  query={query}
                  onQuery={setQuery}
                  size={filterSize}
                  onSize={setFilterSize}
                  color={filterColor}
                  onColor={setFilterColor}
                  onlyStock={onlyStock}
                  onStock={setOnlyStock}
                  max={max}
                  onMax={setMax}
                  sort={sort}
                  onSort={setSort}
                  count={filtered.length}
                  onClear={clearFilters}
                />
                {query && (
                  <p className="catalogue-query">
                    {t("תוצאות עבור", "Results for")}: “{query}”
                  </p>
                )}
                {filtered.length ? (
                  <div className="product-grid">{filtered.map(card)}</div>
                ) : (
                  <div className="empty">
                    <h2>{t("לא נמצאו פריטים", "No pieces found")}</h2>
                    <p>
                      {t(
                        "נסה לשנות סינון או לשמור פריטים במועדפים.",
                        "Try adjusting filters or saving pieces to your wishlist.",
                      )}
                    </p>
                    <button className="button dark" onClick={clearFilters}>
                      {t("ניקוי הסינון", "Clear filters")}
                    </button>
                    <h3>
                      {t(
                        "אולי הפריטים האלה יתאימו",
                        "You may like these pieces",
                      )}
                    </h3>
                    <div className="product-grid">
                      {listedProducts
                        .filter((p) => p.stock > 0)
                        .slice(0, 4)
                        .map(card)}
                    </div>
                  </div>
                )}
                <p className="demo-note">
                  {t(
                    "קטלוג הדגמה לצורך בדיקת הממשק.",
                    "Demo catalogue for interface testing.",
                  )}
                </p>
              </>
            )}
          </section>
        ) : route === "/cart" ? (
          <section className="page narrow">
            <h1>{t("סל הקניות", "Your bag")}</h1>
            {cartContent()}
          </section>
        ) : route === "/checkout" ? (
          <section className="page checkout">
            <div className="catalogue-heading">
              <h1>{t("פרטי ההזמנה", "Order details")}</h1>
              {cart.length > 0 && brandsReady && !checkoutLocked && (
                <a href="#/cart" className="text-link">
                  {t("עריכת הסל", "Edit bag")}
                </a>
              )}
            </div>
            {(!cart.length || !brandsReady) &&
            !sessionStorage.getItem("shem-checkout-session") ? (
              cartContent()
            ) : (
              <div
                className={
                  "checkout-grid" +
                  (checkoutLocked ? " checkout-is-locked" : "")
                }
              >
                <aside
                  className="order-summary"
                  aria-label={t("סיכום הזמנה", "Order summary")}
                >
                  <details
                    open={wide || summaryOpen}
                    onToggle={(e) => {
                      if (!wide) setSummaryOpen(e.currentTarget.open);
                    }}
                  >
                    <summary>
                      <span>
                        {t("סיכום הזמנה", "Order summary")} · {pieces(count)}
                      </span>
                      <b>{money(payable)}</b>
                    </summary>
                    <h2>{t("סיכום הזמנה", "Order summary")}</h2>
                    {cart.map((c) => {
                      const p = products.find((p) => p.id === c.id);
                      return (
                        <div
                          className="order-line"
                          key={c.id + c.size + (c.variantId || "")}
                        >
                          <img
                            src={
                              p?.imageUrl ||
                              `/assets/${p?.image || p?.id || "knit"}.png`
                            }
                            {...imgVariants(p, p?.imageUrl, SIZES.orderLine)}
                            alt=""
                          />
                          <span>
                            {t(
                              p?.he || "פריט אינו זמין",
                              p?.en || "Unavailable item",
                            )}
                            <small>
                              {c.size} · {lineColour(p, c, he)} · ×{c.qty}
                            </small>
                          </span>
                          <b>
                            {money(
                              (currentQuote?.items?.find(
                                (i) =>
                                  i.id === c.id &&
                                  i.size === c.size &&
                                  (i.variantId || "") === (c.variantId || ""),
                              )?.price ??
                                p?.price ??
                                0) * c.qty,
                            )}
                          </b>
                        </div>
                      );
                    })}
                    {!checkoutLocked && (
                      <CouponQuote
                        cart={cart}
                        shipping={shipping}
                        code={couponCode}
                        setCode={setCouponCode}
                        onQuote={setQuote}
                        onProblem={setQuoteProblem}
                        connected={catalogueConnected}
                        he={he}
                      />
                    )}
                    <div className="summary-line">
                      <span>
                        {t("פריטים כולל מע״מ", "Items including VAT")}
                      </span>
                      {money(total)}
                    </div>
                    {discount > 0 && (
                      <div className="summary-line">
                        <span>{t("הנחת קופון", "Promotion discount")}</span>
                        <span dir="ltr">-{money(discount)}</span>
                      </div>
                    )}
                    <div className="summary-line">
                      <span>{t("משלוח", "Shipping")}</span>
                      {money(delivery)}
                    </div>
                    <div className="summary-line total">
                      <b>{t("סה״כ", "Total")}</b>
                      <b>{money(payable)}</b>
                    </div>
                    <p className="muted">
                      {t(
                        "המחירים כוללים מע״מ. הסכום יאומת לפני התשלום.",
                        "Prices include VAT. Your total is verified before payment.",
                      )}
                    </p>
                  </details>
                </aside>
                <div className="checkout-form">
                  <HomeCheckout
                    onReview={(q) =>
                      setQuote({ ...q, signature: quoteSignature })
                    }
                    onLock={setCheckoutLocked}
                    cart={cart}
                    shipping={shipping}
                    onShipping={setShipping}
                    code={couponCode}
                    customer={customer}
                    setCustomer={setCustomer}
                    operations={storeContent.operations || {}}
                    payable={payable}
                  />
                </div>
              </div>
            )}
          </section>
        ) : route === "/club" || route === "/admin/club" ? (
          <Club he={he} admin={route === "/admin/club"} />
        ) : route === "/designers" ? (
          <section className="page designers">
            <p className="eyebrow">THE LABELS</p>
            <h1>{t("מותגי SHEM", "SHEM designers")}</h1>
            <DesignerChoices
              designers={shownDesigners}
              onChoose={(d) => go(`/brand/${d.slug}`)}
            />
          </section>
        ) : (
          <section className="page narrow story">
            <p className="eyebrow">SHEM</p>
            <h1>
              {route === "/about"
                ? t("הסיפור שלנו", "Our story")
                : route === "/delivery"
                  ? t("משלוחים והחזרות", "Delivery & returns")
                  : t("שירות לקוחות", "Customer care")}
            </h1>
            {route === "/about" ? (
              <>
                <h2 dir="ltr">THEIR LABEL. YOUR SHEM.</h2>
                <p>
                  {t(
                    "SHEM היא חנות אופנה לגברים שבונים לעצמם שם. בגדים, נעליים ואקססוריז, עם מקום לבחירה אישית ולסגנון שלך.",
                    "SHEM is a menswear destination for a considered wardrobe. Clothing, footwear and accessories with room for personal style.",
                  )}
                </p>
                <a href="#/shop" className="button dark">
                  {t("גלה את הקולקציה", "Explore the collection")}
                </a>
              </>
            ) : (
              <>
                <h2>{t("משלוח עד הבית", "Home delivery")}</h2>
                <p className="delivery-copy">{shippingCopy}</p>
                <h2>{t("החלפות והחזרות", "Exchanges & returns")}</h2>
                <p>
                  {t(
                    "תוך 14 ימים מקבלת המשלוח, באמצעות איסוף שליח עד הבית.",
                    "Within 14 days of delivery, with home courier collection.",
                  )}
                </p>
                <p className="demo-note">
                  {t(
                    "פרטי הקשר, אזורי השירות ותנאי האיסוף המלאים יעודכנו לפני פתיחת החנות.",
                    "Contact details, service areas and full collection terms will be updated before launch.",
                  )}
                </p>
              </>
            )}
          </section>
        )}
      </main>
      <section
        className="newsletter"
        aria-labelledby="newsletter-title"
        inert={panel ? true : undefined}
      >
        <div>
          <span className="eyebrow">THE INNER CIRCLE</span>
          <h2 id="newsletter-title">
            {t("להישאר בעניינים. בסטייל.", "Stay in the know. In style.")}
          </h2>
          <p>
            {t(
              "קולקציות חדשות ועדכונים של SHEM",
              "New collections and updates from SHEM",
            )}
          </p>
        </div>
        <a className="button outline" href="#/club">
          {t("למועדון החברים", "Members club")}
        </a>
      </section>
      <section
        className="instagram-ateliers"
        inert={panel ? true : undefined}
        aria-label={t("SHEM באינסטגרם", "SHEM on Instagram")}
      >
        <a
          className="instagram-signature"
          href={
            "https://www.instagram.com/" +
            (storeContent.operations?.instagram || "new.shem").replace(
              /^@/,
              "",
            ) +
            "/"
          }
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            experienceEvent("instagram_click", {
              route:
                route === "/"
                  ? "home"
                  : route.startsWith("/product/")
                    ? "product"
                    : route === "/shop" || route.startsWith("/collection/")
                      ? "shop"
                      : "other",
            })
          }
          aria-label={
            (storeContent.operations?.instagram || "new.shem").replace(
              /^@/,
              "",
            ) +
            ", " +
            t(
              "עמוד האינסטגרם של SHEM, נפתח בחלון חדש",
              "SHEM Instagram profile, opens a new window",
            )
          }
        >
          <InstagramLogo
            className="instagram-symbol"
            size={46}
            weight="light"
            aria-hidden="true"
          />
          <span className="instagram-handle" dir="ltr">
            {(storeContent.operations?.instagram || "new.shem").replace(
              /^@/,
              "",
            )}
          </span>
        </a>
      </section>
      <footer inert={panel ? true : undefined}>
        <div className="footer-quick-links">
          <a href="#/club">{t("מועדון חברים", "Members club")}</a>
        </div>
        <a className="footer-wordmark" href="#/">
          SHEM
        </a>
        <nav>
          <a href="#/about">{t("אודות", "About")}</a>
          <a href="#/delivery">{t("משלוחים והחזרות", "Delivery & returns")}</a>
          <a href="#/wishlist">{t("מועדפים", "Wishlist")}</a>
          <a href="#/contact">{t("שירות לקוחות", "Customer care")}</a>
          <a href="#/help">{t("מרכז העזרה", "Help centre")}</a>
          <a href="#/account">
            {t("הזמנות והחשבון שלי", "My account and orders")}
          </a>
          <a href="#/collections">{t("קולקציות", "Collections")}</a>
          <a href="#/terms">{t("תנאי שימוש", "Terms")}</a>
          <a href="#/privacy">{t("מדיניות פרטיות", "Privacy")}</a>
          <a href="#/returns">{t("החלפות והחזרות", "Returns")}</a>
          <a href="#/payments">
            {t("תשלום ומשלוחים", "Payments and shipping")}
          </a>
          <a href="#/accessibility">{t("הצהרת נגישות", "Accessibility")}</a>
          <a href="#/cancel">{t("ביטול עסקה", "Cancel a purchase")}</a>
          <a href={"mailto:" + SUPPORT_EMAIL} dir="ltr">
            {SUPPORT_EMAIL}
          </a>
        </nav>
        <p dir="ltr">THEIR LABEL. YOUR SHEM.</p>
        <small>© {new Date().getFullYear()} SHEM</small>
      </footer>
      <MeasurementChoice />
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPanel(null);
          }}
        >
          <section
            className={`drawer ${panel === "brands" ? "designer-drawer" : ""}${panel === "cart" ? "cart-drawer" : ""}`}
            onPointerMove={(e) => {
              if (
                e.pointerType !== "mouse" ||
                matchMedia("(prefers-reduced-motion: reduce)").matches
              )
                return;
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty(
                "--pointer-x",
                `${e.clientX - r.left}px`,
              );
              e.currentTarget.style.setProperty(
                "--pointer-y",
                `${e.clientY - r.top}px`,
              );
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
          >
            <div className="drawer-heading">
              <h2
                id="drawer-title"
                className={
                  panel === "brands" ? "designer-menu-title" : undefined
                }
              >
                {panel === "cart" ? (
                  t("סל הקניות", "Your bag") + (count ? ` (${count})` : "")
                ) : panel === "brands" ? (
                  <>
                    <span className="designer-menu-caption">
                      {t("מותגי", "Designers")}
                    </span>{" "}
                    <span className="designer-menu-wordmark" dir="ltr">
                      SHEM
                    </span>
                  </>
                ) : panel === "search" ? (
                  t("חיפוש", "Search")
                ) : panel === "menu" ? (
                  t("תפריט", "Menu")
                ) : panel === "sizes" ? (
                  t("מדריך מידות", "Size guide")
                ) : (
                  t("החשבון שלי", "My account")
                )}
              </h2>
              <button
                ref={closeRef}
                className="icon-button"
                aria-label={t("סגירה", "Close")}
                onClick={() => setPanel(null)}
              >
                <X />
              </button>
            </div>
            {panel === "cart" ? (
              <>
                {justAdded && (
                  <p className="cart-added" role="status">
                    <Check aria-hidden="true" />
                    {t("הפריט נוסף לסל", "Added to your bag")}
                  </p>
                )}
                {cartContent(true)}
              </>
            ) : panel === "search" ? (
              <>
                <form
                  className="search-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCat("");
                    setType("");
                    setBrand("");
                    setMax(null);
                    go("/shop");
                  }}
                >
                  <input
                    aria-label={t(
                      "חיפוש מוצרים או מותגים",
                      "Search products or designers",
                    )}
                    placeholder={t(
                      "חפש פריט או מותג",
                      "Search pieces or designers",
                    )}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <button className="button dark">
                    {t("חיפוש", "Search")}
                  </button>
                </form>
                {catalogueFailed && catalogueNotice}
                {listedProducts
                  .filter((p) => matchesSearch(p, query))
                  .map((p) => (
                    <button
                      className="search-result"
                      key={p.id}
                      onClick={() => go(`/product/${p.id}`)}
                    >
                      <img
                        src={
                          p?.imageUrl ||
                          `/assets/${p?.image || p?.id || "knit"}.png`
                        }
                        {...imgVariants(p, p?.imageUrl, SIZES.search)}
                        alt=""
                      />
                      <span>
                        {t(p.he, p.en)}
                        <DesignerLogo
                          designer={designerFor(p.brand)}
                          className="search-designer-logo"
                        />
                      </span>
                      <b>{money(p.price)}</b>
                    </button>
                  ))}
              </>
            ) : panel === "brands" ? (
              <DesignerChoices
                designers={shownDesigners}
                onChoose={(d) => go(`/brand/${d.slug}`)}
              />
            ) : panel === "menu" ? (
              <nav className="drawer-menu">
                <button onClick={() => go("/club")}>
                  {t("מועדון חברים", "Members club")}
                </button>
                {[
                  ["clothing", "בגדים", "Clothing"],
                  ["shoes", "נעליים", "Shoes"],
                  ["accessories", "אקססוריז", "Accessories"],
                ].map(([c, h, e]) => (
                  <button key={c} onClick={() => shop(c)}>
                    {t(h, e)}
                  </button>
                ))}
                {shownDesigners.length > 0 && (
                  <button onClick={() => setPanel("brands")}>
                    {t("מותגי SHEM", "SHEM designers")}
                  </button>
                )}
                <button onClick={() => shop()}>
                  {t("חדש באתר", "New in")}
                </button>
                <button onClick={() => go("/wishlist")}>
                  {t("המועדפים שלי", "My wishlist")}
                </button>
                <button onClick={() => setLang(he ? "en" : "he")}>
                  HE / EN
                </button>
              </nav>
            ) : panel === "sizes" ? (
              <SizeGuide product={current} he={he} />
            ) : (
              <div className="account-drawer-entry">
                <h2>{t("המרחב שלך ב-SHEM", "Your space at SHEM")}</h2>
                <p>
                  {t(
                    "הזמנות, מעקב משלוחים, חשבוניות והטבות.",
                    "Orders, deliveries, invoices and benefits.",
                  )}
                </p>
                <button className="button dark" onClick={() => go("/account")}>
                  {t("לאזור שלי", "My account")}
                </button>
                <button className="text-link" onClick={() => go("/wishlist")}>
                  {t("המועדפים שלי", "My wishlist")}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
