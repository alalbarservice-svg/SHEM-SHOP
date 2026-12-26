import { useState } from "react";
import { FilterBar } from "./FilterBar";
import { matchesAvailability, matchesSearch } from "../experience";
import { brandLogoAssets } from "../brand-logo-assets";
import { logoRatios } from "../logo-ratios";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import {
  designers as allDesigners,
  designerProducts,
  defaultProductTypes,
  visibleProductTypes,
  productType,
} from "../designers";
import { ProductRail } from "./ProductRail";
export function DesignerLogo({
  designer,
  tone = "black",
  className = "",
  priority = false,
}) {
  if (!designer) return null;
  const ratio = logoRatios[designer.slug] || 3;
  const src = brandLogoAssets[`${designer.slug}-${tone}`];
  const classes = `designer-logo designer-logo--${tone} ${className} logo-${designer.slug}`;
  if (tone === "white")
    return (
      <span
        role="img"
        aria-label={designer.name}
        className={classes}
        style={{ "--r": ratio, "--m": `url("${src}")` }}
      />
    );
  return (
    <img
      className={classes}
      src={src}
      alt={designer.name}
      style={{ "--r": ratio }}
      width={Math.round(ratio * 100)}
      height={100}
      loading="eager"
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
}
export function DesignerChoices({
  onChoose,
  selected,
  className = "",
  list,
  designers = allDesigners,
}) {
  return (
    <div className={`designer-choices ${className}`}>
      {(list ?? designers).map((d) => (
        <button
          key={d.slug}
          type="button"
          aria-label={d.name}
          aria-pressed={selected === d.slug}
          onClick={() => onChoose(d)}
        >
          <DesignerLogo designer={d} />
        </button>
      ))}
    </div>
  );
}
export function DesignerRails({
  products,
  card,
  he,
  designers = allDesigners,
  gate = false,
}) {
  return (
    <div className="designer-collections">
      {designers.map((d) => {
        const items = designerProducts(products, d, gate);
        // A brand without a piece in stock shows no strip, in every mode.
        if (!items.length) return null;
        return (
          <section
            className="selection designer-collection"
            key={d.slug}
            aria-label={d.name}
          >
            <div className="designer-band">
              <span className="designer-index">קולקציית</span>
              <h2>
                <a
                  href={`#/brand/${d.slug}`}
                  aria-label={he ? `לקולקציית ${d.name}` : `Explore ${d.name}`}
                >
                  <DesignerLogo designer={d} tone="white" />
                </a>
              </h2>
              <span className="designer-meta" dir="ltr">
                THE COLLECTION
                {` · ${items.length} ${items.length === 1 ? "PIECE" : "PIECES"}`}
              </span>
            </div>
            <>
              <ProductRail
                he={he}
                label={he ? `פריטי ${d.name}` : `${d.name} pieces`}
              >
                {items.map(card)}
              </ProductRail>
              <div className="designer-cta-row">
                <a className="button luxe" href={`#/brand/${d.slug}`}>
                  {he ? `לקולקציית ${d.name}` : `Explore ${d.name}`}
                  {he ? <ArrowLeft size={19} /> : <ArrowRight size={19} />}
                </a>
              </div>
            </>
          </section>
        );
      })}
    </div>
  );
}
export function DesignerPage({
  designer,
  products,
  card,
  he,
  designers = allDesigners,
  gate = true,
  itemTypes = defaultProductTypes,
  initialType = "",
  onAllBrands = () => {
    location.hash = "/shop";
  },
}) {
  const [type, setType] = useState(initialType),
    [sort, setSort] = useState("featured");
  const groups = visibleProductTypes(products, designer, gate, itemTypes);
  const groupKeys = new Set(groups.map(([key]) => key));
  const all = designerProducts(products, designer, gate).filter((p) => {
    const k = productType(p, itemTypes);
    return !k || groupKeys.has(k);
  });
  const hasOther = all.some((p) => !productType(p, itemTypes));
  const allGroups = hasOther ? [...groups, ["", "אחר", "Other"]] : groups;
  const [query, setQuery] = useState(""),
    [size, setSize] = useState(""),
    [color, setColor] = useState(""),
    [onlyStock, setOnlyStock] = useState(false);
  const clear = () => {
    setType("");
    setQuery("");
    setSize("");
    setColor("");
    setOnlyStock(false);
  };
  const visible = all
    .filter(
      (p) =>
        (!type || productType(p, itemTypes) === type) &&
        matchesSearch(p, query) &&
        matchesAvailability(p, size, color, onlyStock),
    )
    .slice()
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : 0,
    );
  return (
    <section className="designer-page" aria-label={designer.name}>
      <header className="designer-page-hero">
        <h1>
          <DesignerLogo designer={designer} tone="white" priority />
        </h1>
      </header>
      <div className="designer-page-content">
        <div className="designer-page-topline">
          <a className="designer-back" href="#/designers">
            {he ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
            {he ? "מותגי SHEM" : "SHEM designers"}
          </a>
          <span className="designer-page-signature" dir="ltr">
            SHEM / THE EDIT
          </span>
        </div>
        <div className="catalogue-heading">
          <h2>{he ? "הקולקציה" : "The collection"}</h2>
          <span role="status">
            {visible.length === 1
              ? he
                ? "פריט אחד"
                : "1 piece"
              : `${visible.length} ${he ? "פריטים" : "pieces"}`}
          </span>
        </div>
        <FilterBar
          products={all}
          he={he}
          brands={[
            {
              key: "",
              label: he ? "כל המותגים" : "All brands",
              pressed: false,
              onPick: onAllBrands,
            },
            ...designers.map((d) => ({
              key: d.slug,
              label: d.name,
              pressed: d.slug === designer.slug,
              onPick: () => {
                location.hash = `/brand/${d.slug}`;
              },
            })),
          ]}
          categories={[
            {
              key: "",
              label: he ? "הכול" : "All",
              pressed: !type,
              onPick: () => setType(""),
            },
            ...groups.map(([key, h, e]) => ({
              key,
              label: he ? h : e,
              pressed: type === key,
              onPick: () => setType(type === key ? "" : key),
            })),
          ]}
          query={query}
          onQuery={setQuery}
          size={size}
          onSize={setSize}
          color={color}
          onColor={setColor}
          onlyStock={onlyStock}
          onStock={setOnlyStock}
          sort={sort}
          onSort={setSort}
          count={visible.length}
          onClear={clear}
        />
        {visible.length ? (
          <div className="designer-type-sections">
            {allGroups
              .filter(([key]) => !type || key === type)
              .map(([key, h, e], index) => {
                const items = visible.filter(
                  (p) => productType(p, itemTypes) === key,
                );
                return items.length ? (
                  <section key={key} className="designer-type-section">
                    <div className="designer-type-heading">
                      <span
                        className="designer-section-index"
                        aria-hidden="true"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h2>{he ? h : e}</h2>
                      <span className="designer-section-count">
                        {items.length} {he ? "פריטים" : "pieces"}
                      </span>
                    </div>
                    <div className="product-grid">{items.map(card)}</div>
                  </section>
                ) : null;
              })}
          </div>
        ) : all.length ? (
          <div className="empty designer-page-empty">
            <h2>
              {he
                ? "לא נמצאו פריטים בסינון שבחרתם"
                : "No pieces match your filters"}
            </h2>
            <button className="button dark" onClick={clear}>
              {he ? "ניקוי הסינון" : "Clear filters"}
            </button>
          </div>
        ) : null}
        <nav
          className="designer-page-more"
          aria-label={he ? "מותגים נוספים" : "More designers"}
        >
          <div className="designer-more-heading">
            <h2>{he ? "עוד ממותגי SHEM" : "More SHEM designers"}</h2>
            <a href="#/designers">{he ? "כל המותגים" : "All designers"}</a>
          </div>
          <div className="designer-page-other-brands">
            {designers
              .filter((d) => d.slug !== designer.slug)
              .map((d) => (
                <a key={d.slug} href={`#/brand/${d.slug}`} aria-label={d.name}>
                  <DesignerLogo designer={d} />
                </a>
              ))}
          </div>
        </nav>
      </div>
    </section>
  );
}
