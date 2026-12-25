import { useState } from "react";
import { CaretDown, SlidersHorizontal } from "@phosphor-icons/react";
import { money } from "../commerce";
import { colourName } from "../experience";
import { Sheet } from "./Sheet";

const sorts = [
  ["featured", "מומלצים", "Featured"],
  ["low", "מחיר: מהנמוך לגבוה", "Price: low to high"],
  ["high", "מחיר: מהגבוה לנמוך", "Price: high to low"],
];

const Options = ({ items, columns = "" }) => (
  <div className={`sheet-options ${columns}`}>
    {items.map((o) => (
      <button
        type="button"
        key={o.key}
        className="pill"
        aria-pressed={o.pressed}
        onClick={o.onPick}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/* One bar for the shop, the wishlist, a collection and a brand page.
   Phones: three equal buttons (brand / filter / sort). From 900px: brand buttons, filter, sort.
   brands and categories: [{ key, label, pressed, onPick }], the first one means "all". */
export function FilterBar({
  he = true,
  products,
  brands,
  categories,
  query,
  onQuery,
  size,
  onSize,
  color,
  onColor,
  onlyStock,
  onStock,
  max = null,
  onMax,
  sort,
  onSort,
  count,
  onClear,
}) {
  const [sheet, setSheet] = useState("");
  const close = () => setSheet("");
  const t = (h, e) => (he ? h : e);
  // Letter sizes first (in the order of the catalogue), then number sizes from small to large.
  const allSizes = [...new Set(products.flatMap((p) => p.sizes || []))];
  const isNumber = (s) => /^\d+([.,]\d+)?$/.test(s);
  const sizes = [
    ...allSizes.filter((s) => !isNumber(s)),
    ...allSizes.filter(isNumber).sort((a, b) => parseFloat(a) - parseFloat(b)),
  ];
  const colors = [
    ...new Set(
      products
        .flatMap((p) =>
          p.variants?.length ? p.variants.map((v) => v.color) : [p.color],
        )
        .filter(Boolean),
    ),
  ];
  const top = Math.max(299, ...products.map((p) => p.price));
  const category = categories.slice(1).some((c) => c.pressed);
  const active = [
    category,
    query && String(query).trim(),
    size,
    color,
    onlyStock,
    max !== null,
  ].filter(Boolean).length;
  const chosenBrand = brands.slice(1).find((b) => b.pressed);
  const sortLabel = sorts.find(([k]) => k === sort) || sorts[0];
  const number = active ? ` (${active})` : "";
  const toggles = (list, value, set, all, label = (v) => v) => [
    { key: "", label: all, pressed: !value, onPick: () => set("") },
    ...list.map((v) => ({
      key: v,
      label: label(v),
      pressed: value === v,
      onPick: () => set(value === v ? "" : v),
    })),
  ];
  return (
    <div className="shop-bar">
      <div className="shop-bar-row">
        {brands.length > 1 && (
          <button
            type="button"
            className={`pill only-phone${chosenBrand ? " is-on" : ""}`}
            aria-haspopup="dialog"
            onClick={() => setSheet("brand")}
          >
            {chosenBrand ? (
              <bdi>{chosenBrand.label}</bdi>
            ) : (
              <>
                {t("מותג", "Brand")}
                <CaretDown aria-hidden="true" />
              </>
            )}
          </button>
        )}
        {brands.length > 1 && (
          <div
            className="shop-bar-brands only-desktop"
            role="group"
            aria-label={t("מותגי SHEM", "SHEM designers")}
          >
            {brands.map((b) => (
              <button
                type="button"
                key={b.key}
                className="pill"
                aria-pressed={b.pressed}
                onClick={b.onPick}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className={`pill${active ? " is-on" : ""}`}
          aria-haspopup="dialog"
          onClick={() => setSheet("filter")}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="only-phone">
            {t("סינון", "Filter")}
            {number}
          </span>
          <span className="only-desktop">
            {t("קטגוריה ומידה", "Category and size")}
            {number}
          </span>
        </button>
        <button
          type="button"
          className="pill"
          aria-haspopup="dialog"
          onClick={() => setSheet("sort")}
        >
          <span>
            {t("מיון", "Sort")}
            <span className="only-desktop">
              : {t(sortLabel[1], sortLabel[2])}
            </span>
          </span>
          <CaretDown aria-hidden="true" />
        </button>
      </div>
      <Sheet
        open={sheet === "brand"}
        onClose={close}
        he={he}
        title={t("מותגי SHEM", "SHEM designers")}
      >
        <Options
          items={brands.map((b) => ({
            ...b,
            onPick: () => {
              close();
              b.onPick();
            },
          }))}
        />
      </Sheet>
      <Sheet
        open={sheet === "sort"}
        onClose={close}
        he={he}
        title={t("מיון", "Sort")}
      >
        <Options
          columns="is-single"
          items={sorts.map(([key, h, e]) => ({
            key,
            label: t(h, e),
            pressed: sort === key,
            onPick: () => {
              onSort(key);
              close();
            },
          }))}
        />
      </Sheet>
      <Sheet
        open={sheet === "filter"}
        onClose={close}
        he={he}
        title={t("סינון", "Filter")}
      >
        <label className="sheet-search">
          {t("חיפוש פריטים", "Search pieces")}
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t("שם פריט, מותג או מק״ט", "Piece, designer or SKU")}
          />
        </label>
        {categories.length > 1 && (
          <section>
            <h3>{t("קטגוריה", "Category")}</h3>
            <Options items={categories} />
          </section>
        )}
        {sizes.length > 0 && (
          <section>
            <h3>{t("מידה", "Size")}</h3>
            <Options
              columns="is-sizes"
              items={toggles(sizes, size, onSize, t("הכול", "All"))}
            />
          </section>
        )}
        {colors.length > 0 && (
          <section>
            <h3>{t("צבע", "Colour")}</h3>
            <Options
              items={toggles(colors, color, onColor, t("הכול", "All"), (c) =>
                colourName(c, he),
              )}
            />
          </section>
        )}
        {onMax && (
          <label className="sheet-price">
            <span>
              {t("עד מחיר", "Up to")} <b>{money(max ?? top)}</b>
            </span>
            <input
              type="range"
              aria-label={t("מחיר מרבי", "Maximum price")}
              min="0"
              max={top}
              value={max ?? top}
              onChange={(e) => onMax(Number(e.target.value))}
            />
          </label>
        )}
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={onlyStock}
            onChange={(e) => onStock(e.target.checked)}
          />
          {t("זמינים במלאי בלבד", "Available only")}
        </label>
        <div className="sheet-actions">
          <button type="button" className="button dark full" onClick={close}>
            {count === 1
              ? t("הצגת פריט אחד", "Show 1 piece")
              : t(`הצגת ${count} פריטים`, `Show ${count} pieces`)}
          </button>
          <button
            type="button"
            className="text-button"
            disabled={!active}
            onClick={onClear}
          >
            {t("ניקוי הסינון", "Clear filters")}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
