// /pages/products/[id].tsx
// SSR conversion: getServerSideProps added at bottom
// Data fetching useEffect removed — products/series now arrive as props, fully rendered for Googlebot
// Scroll useEffect kept — client-side UX only, not data fetching
// useState for items/subcategories kept — required for cart quantity interactions
// fetchProducts and fetchSeriesDetails imported from new utilities
// getProducts.ts and getSeriesDetails.ts API routes remain completely untouched
// Breadcrumbs (visual + schema) added — built server-side via fetchBreadcrumbs()

import {
  DescriptionProduct,
  ImageProduct,
  OrderSummaryProduct,
  TableProduct,
} from '@/views/Product';
import { GridProducts } from '@/views/Products';
import { useEffect, useState } from 'react';
import { trackEvent } from '../../lib/metaPixel';
import { gaEvent } from '../../lib/ga4';
import Head from 'next/head';
import { FiInfo } from 'react-icons/fi';

// ─── Adjust this to change how many lines show before "Read more" ──────────
const CATEGORY_DESCRIPTION_LINE_CLAMP = 3;
// ───────────────────────────────────────────────────────────────────────────
import Link from 'next/link';
import { IItemCart } from 'types/cart';
import { useRouter } from 'next/router';
import { GetStaticPaths, GetStaticProps } from 'next';
import { withBlurPlaceholders } from '../../utils/swell/blurPlaceholders';
import { fetchProducts, fetchProductsBySlug } from 'utils/swell/fetchProducts';
import { fetchSeriesDetails, fetchSeriesDetailsBySlug, fetchBreadcrumbs, fetchSiblingCategories, isUnderHiddenRoot, ISeries, IBreadcrumb, ISiblingCategory } from 'utils/swell/fetchSeriesDetails';
import { sortProductsAlphanumerically } from '../../utils/productSorting';
import { findLiveFamilyCategorySlug } from 'utils/swell/findLiveFamilyCategory';

import { ORG_ID, flatShippingDetails } from '../../lib/seo/schema';
interface ProductPageProps {
  initialItems: IItemCart[];
  initialSubcategories: any[];
  series: ISeries | null;
  breadcrumbs: IBreadcrumb[];
  relatedCategories: ISiblingCategory[];
  noIndex: boolean;
}

// ---------------------------------------------------------------------------
// Breadcrumb visual component — shared shape with [slug].tsx
// ---------------------------------------------------------------------------
const Breadcrumbs = ({ crumbs }: { crumbs: IBreadcrumb[] }) => {
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="wrapper px-8 md:px-12 pt-28 pb-2">
      <ol className="flex flex-wrap items-center gap-1 text-gray-500" style={{ fontSize: "1.125rem" }}>
        <li>
          <Link href="/catalogue" className="hover:text-gray-800 transition-colors duration-150">Products</Link>
        </li>

        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <li key={crumb.id} className="flex items-center gap-1">
              <span className="text-gray-300 select-none" aria-hidden="true">›</span>
              {isLast ? (
                <span className="font-medium text-gray-800" aria-current="page">
                  {crumb.name}
                </span>
              ) : (
                <Link href={`/products/${crumb.slug}`} className="hover:text-gray-800 transition-colors duration-150">{crumb.name}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

// ---------------------------------------------------------------------------
// BreadcrumbList schema.org JSON-LD
// ---------------------------------------------------------------------------
const buildBreadcrumbSchema = (crumbs: IBreadcrumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Products",
      "item": "https://www.fluidpowergroup.com.au/catalogue"
    },
    ...crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      "position": index + 2,
      "name": crumb.name,
      "item": `https://www.fluidpowergroup.com.au/products/${crumb.slug}`
    }))
  ]
});

// The four real Steel Tubes leaf category slugs (verified live against Swell
// 2026-09-02 — same tree as STEEL_TUBES_CATEGORY_IDS in the backend's
// lib/pricing/website.js). Ordering more than 1 metre of any tube on these
// pages triggers the flat $80 shipping rule; this note tells the customer
// why before they order, so it's never a surprise at checkout.
const STEEL_TUBES_LEAF_SLUGS = new Set([
  'carbon-steel-tubes-cs-imperial-tubes',
  'carbon-steel-tubes-cs-metric-tubes',
  'stainless-steel-tubes-ss-imperial-tubes',
  'stainless-steel-tubes-ss-metric-tubes',
]);

const SteelTubesShippingNote = () => (
  <div className="wrapper px-8 md:px-12">
    <div className="flex items-start gap-3 rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3 mb-4">
      <FiInfo className="text-yellow-600 text-xl flex-shrink-0 mt-0.5" />
      <p className="text-sm text-gray-700">
        Orders of more than 1 metre on this page are shipped at a flat A$80 to
        cover the additional freight required for longer lengths. This is the
        actual cost of freight — we don&apos;t add a margin to shipping charges.
      </p>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// RelatedCategories — sideways internal links to sibling categories
// (SEO Fix Plan 2, Phase 3.3). Styled to match Breadcrumbs above.
// ---------------------------------------------------------------------------
const RelatedCategories = ({ categories }: { categories: ISiblingCategory[] }) => {
  if (categories.length === 0) return null;

  return (
    <nav aria-label="Related categories" className="wrapper px-8 md:px-12 py-6">
      <h2 className="text-xl font-semibold mb-3">Related categories</h2>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-gray-500" style={{ fontSize: '1.125rem' }}>
        {categories.map((category) => (
          <li key={category.id}>
            <Link href={`/products/${category.slug}`} className="hover:text-gray-800 transition-colors duration-150">{category.name}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};

// ---------------------------------------------------------------------------
// CategoryDescription — clamped with Read more / Read less (desktop only)
// ---------------------------------------------------------------------------
const CategoryDescription = ({ description }: { description: string }) => {
  const [expanded, setExpanded] = useState(false);

  // Swell CMS wraps some category descriptions in <h1>, which duplicates the
  // page's real <h1>. Downgrade to <p> defensively regardless of CMS content.
  const safeDescription = description
    .replace(/<h1(\s[^>]*)?>/gi, '<p$1>')
    .replace(/<\/h1>/gi, '</p>');

  return (
    <div className="mt-2 flex flex-col items-center">
      <div
        className="text-gray-600 text-center w-full"
        style={{
          maxWidth: '680px',
          textAlign: 'justify',
          ...(!expanded ? {
            display: '-webkit-box',
            WebkitLineClamp: CATEGORY_DESCRIPTION_LINE_CLAMP,
            WebkitBoxOrient: 'vertical' as const,
            overflow: 'hidden',
          } : {})
        }}
        dangerouslySetInnerHTML={{ __html: safeDescription }}
      />
      <button
        onClick={() => setExpanded(!expanded)}
        className="mt-1 text-sm font-bold text-gray-900 underline underline-offset-2 bg-transparent border-none p-0 cursor-pointer focus:outline-none"
        style={{ WebkitTapHighlightColor: 'transparent', outline: 'none' }}
      >
        {expanded ? 'Read less' : 'Read more'}
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------
const ProductPage = ({ initialItems, initialSubcategories, series, breadcrumbs, relatedCategories, noIndex }: ProductPageProps) => {
  const router = useRouter();
  const id = router.query.id;

  // items needs useState — user can change quantities for cart interactions
  // Reset items whenever the page id changes (new product page navigation)
  const [items, setItems] = useState<IItemCart[]>(initialItems);
  useEffect(() => {
    setItems(initialItems);
  }, [id, initialItems]);

  // Meta Pixel: ViewContent once per product page view
  useEffect(() => {
    if (series?.slug) {
      gaEvent('view_item_list', {
        item_list_id: series.slug,
        item_list_name: series.name,
      });
      trackEvent('ViewContent', {
        content_name: series.name,
        content_ids: [series.slug],
        content_type: 'product_group',
      });
    }
  }, [series?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep scroll UX — purely client-side, unrelated to data fetching
  useEffect(() => {
    if (router.isReady && id) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [id, router.isReady]);

  // If series failed to load server-side, show a clean error
  if (!series) {
    return (
      <div className="wrapper px-8 md:px-12 py-12 min-h-screen flex flex-col items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Category Not Found</h2>
          <p className="text-gray-600">This category could not be loaded. Please try again.</p>
        </div>
      </div>
    );
  }

  // Derive a real per-page meta description from the CMS instead of a
  // template that only swaps the category name — used by both branches below
  // and by the JSON-LD blocks further down. Falls back to the template only
  // when nothing usable comes from the CMS at all.
  //
  // Two sources, in priority order:
  //  1. `series.meta_description` — Swell's own dedicated SEO field (a plain
  //     text input in the admin, separate from the rich-text body editor).
  //     Was never read here before 2026-09-21 — a category editor filling
  //     this in had silently done nothing. Preferred when set, since it's
  //     content someone deliberately wrote FOR this exact purpose.
  //  2. `series.description` (the body) — stripped of tags, same as before.
  //
  // Both are run through decodeHtmlEntities. Confirmed via a full sitemap
  // sweep on 2026-09-21 that stripping tags alone (the old behaviour) leaves
  // literal entity text in the output on 124 of 220 product/category pages
  // (56%) — any normal punctuation typed into Swell's rich-text editor
  // (an apostrophe, a ° angle symbol, a quoted thread label like "E") is
  // stored as an HTML entity, and this is genuinely the vast majority of the
  // catalogue, not a couple of one-off typos. Some of the observed data is
  // even double-encoded ("&amp;nbsp;" instead of "&nbsp;" or a real
  // non-breaking space), which is why the decoder runs multiple passes.
  const derivedDescription = series.meta_description?.trim()
    ? decodeHtmlEntities(series.meta_description.trim())
    : series.description
      ? decodeHtmlEntities(series.description.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
      : '';
  const metaDescription = derivedDescription
    ? derivedDescription.slice(0, 155).trim() + (derivedDescription.length > 155 ? '…' : '')
    : `Buy ${series.name} hydraulic products from FluidPower Group. Available online with Australia-wide delivery.`;

  // If we have subcategories, show them in a grid
  if (initialSubcategories.length > 0) {
    return (
      <div className="pt-4 pb-12 lg:pt-6 lg:pb-20 flex flex-col gap-4 sm:gap-8">
        <Head>
          <title>{`${series.name} | FluidPower Group`}</title>
          {noIndex && <meta name="robots" content="noindex, nofollow" />}
          <link rel="canonical" href={`https://www.fluidpowergroup.com.au/products/${series.slug}`} key="canonical" />
          <meta name="description" content={metaDescription} />
          <meta property="og:title" content={`${series.name} | FluidPower Group`} key="og:title" />
          <meta property="og:url" content={`https://www.fluidpowergroup.com.au/products/${series.slug}`} key="og:url" />
          <meta property="og:image" content={series.images?.[0] || "https://www.fluidpowergroup.com.au/og-default.jpg"} key="og:image" />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(buildBreadcrumbSchema(breadcrumbs)) }}
          />
        </Head>

        <Breadcrumbs crumbs={breadcrumbs} />

        <div className="wrapper px-8 md:px-12">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold">{series?.name}</h1>
            {series?.description && (
              <CategoryDescription description={series.description} />
            )}
          </div>
          <h2 className="text-xl font-semibold mb-3">Browse {series.name} by type</h2>
          <GridProducts
            seriesList={initialSubcategories}
            showDescription={series.slug !== 'jic-adapters'}
          />
        </div>
        <RelatedCategories categories={relatedCategories} />
      </div>
    );
  }

  // Default: show products in table format
  return (
    <div className="pt-4 pb-12 lg:pt-6 lg:pb-20 flex flex-col gap-10 sm:gap-16">
      <Head>
        <title>{`${series.name} | FluidPower Group`}</title>
          {noIndex && <meta name="robots" content="noindex, nofollow" />}
          <link rel="canonical" href={`https://www.fluidpowergroup.com.au/products/${series.slug}`} key="canonical" />
        <meta name="description" content={metaDescription} />
        <meta property="og:title" content={`${series.name} | FluidPower Group`} key="og:title" />
        <meta property="og:url" content={`https://www.fluidpowergroup.com.au/products/${series.slug}`} key="og:url" />
        <meta property="og:image" content={series.images?.[0] || "https://www.fluidpowergroup.com.au/og-default.jpg"} key="og:image" />

        {/* BreadcrumbList schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(buildBreadcrumbSchema(breadcrumbs)) }}
        />

        {/* ItemList + Product schema — unchanged from original */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              "name": series.name,
              "description": derivedDescription,
              "url": `https://www.fluidpowergroup.com.au/products/${series.slug}`,
              "numberOfItems": items.length,
              "itemListElement": items
                .filter(item => item.price && item.price > 0)
                .map((item, index) => ({
                  "@type": "ListItem",
                  "position": index + 1,
                  "item": {
                    "@type": "Product",
                    "name": item.name,
                    "sku": item.name,
                    "mpn": item.name,
                    ...(series.images?.[0] ? { "image": series.images[0] } : {}),
                    "description": derivedDescription,
                    "category": series.name,
                    "url": `https://www.fluidpowergroup.com.au/products/${series.slug}`,
                    "brand": {
                      "@type": "Brand",
                      "name": "FluidPower Group"
                    },
                    "offers": {
                      "@type": "Offer",
                      "url": `https://www.fluidpowergroup.com.au/products/${series.slug}`,
                      "priceCurrency": "AUD",
                      "price": item.price,
                      // Prices on the site are shown excluding GST (GST is added at checkout).
                      "priceSpecification": {
                        "@type": "UnitPriceSpecification",
                        "price": item.price,
                        "priceCurrency": "AUD",
                        "valueAddedTaxIncluded": false
                      },
                      "availability": (item.stock ?? 0) > 0
                        ? "https://schema.org/InStock"
                        : "https://schema.org/OutOfStock",
                      "availableDeliveryMethod": "https://schema.org/OnSitePickup",
                      // Flat A$12.85 shipping. Steel tubes are left out: over 1 metre they ship
                      // at a flat A$80, which one flat rate here would misstate.
                      ...(STEEL_TUBES_LEAF_SLUGS.has(series.slug) ? {} : { "shippingDetails": flatShippingDetails }),
                      "seller": {
                        "@type": "Organization",
                        "@id": ORG_ID,
                        "name": "FluidPower Group"
                      }
                    }
                  }
                }))
            })
          }}
        />
      </Head>

      <Breadcrumbs crumbs={breadcrumbs} />

      <div className="max-w-2xl lg:max-w-full w-full mx-auto mb-4">
        <div className="grid grid-cols-12 h-full space-y-6 lg:space-y-0 space-x-0 lg:space-x-6 mx-auto wrapper px-8 md:px-12 overflow-hidden">
          <ImageProduct images={series.images} productName={series.name} />
          <DescriptionProduct items={items[0]} series={series} />
        </div>
      </div>
      {STEEL_TUBES_LEAF_SLUGS.has(series.slug) && <SteelTubesShippingNote />}
      {items.length !== 0 && (
        <div className="wrapper px-8 md:px-12">
          <h2 className="text-xl font-semibold mb-3">{series.name} sizes &amp; specifications</h2>
        </div>
      )}
      {items.length !== 0 && <TableProduct items={items} setItems={setItems} />}
      <div className="max-w-2xl lg:max-w-full w-full mx-auto">
        <OrderSummaryProduct
          items={items}
          series={series}
          handleClear={() =>
            setItems(items.map((item) => ({ ...item, quantity: 0 })))
          }
        />
      </div>
      <RelatedCategories categories={relatedCategories} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Decodes named + numeric HTML entities in plain text pulled from a CMS rich-
// text field, after tags have already been stripped from it (order matters:
// stripping tags AFTER decoding would risk a decoded "&lt;"/"&gt;" being
// mistaken for a real tag and eaten by the tag-strip regex).
//
// Confirmed (full sitemap sweep, 2026-09-21) that 124 of 220 product/category
// pages leak literal entity text into their meta description without this —
// not a couple of one-off typos, but the expected result any time a Swell
// editor types an apostrophe, a ° angle symbol, or a quoted thread label like
// "E", all of which the rich-text editor stores as an entity. Some observed
// data is even double-encoded ("&amp;nbsp;" instead of "&nbsp;"), which is
// why this runs multiple passes — a string with no entities left is
// unaffected by the extra passes, so this is safe to over-apply.
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>',
  deg: '°', mdash: '—', ndash: '–', hellip: '…', trade: '™', copy: '©', reg: '®',
};

const decodeEntitiesOnce = (input: string): string =>
  input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      const num = parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : match;
    }
    const named = NAMED_ENTITIES[code.toLowerCase()];
    return named !== undefined ? named : match;
  });

const decodeHtmlEntities = (input: string): string =>
  decodeEntitiesOnce(decodeEntitiesOnce(decodeEntitiesOnce(input)));

// Matches standard UUID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
// Also matches MongoDB ObjectID: 24-character hex string (e.g. 634c0ba595e16400126463b2)
// Both are used by Swell — UUIDs for some resources, ObjectIDs for others
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;

const isUuid = (value: string) => UUID_REGEX.test(value) || OBJECT_ID_REGEX.test(value);

// ---------------------------------------------------------------------------
// getStaticPaths + getStaticProps (ISR) - was getServerSideProps
// ---------------------------------------------------------------------------
// Each page is built on its first request (fallback: 'blocking', so visitors
// and Googlebot always get full HTML, never a loading shell), served from
// Vercel's CDN, and regenerated in the background at most every 5 minutes.
// With gSSP every visit ran ~5 Swell round-trips (~1.0-1.2s after idle) and
// Next could not prefetch the data, so a menu click always waited. As a static
// page, <Link> prefetches its data while the menu is open -> instant clicks.
// Same 5-minute freshness as /catalogue and the in-memory taxonomyCache.
const REVALIDATE_SECONDS = 300;
// Short so a newly added category/slug starts resolving within a minute.
const NOT_FOUND_REVALIDATE_SECONDS = 60;

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [],
  fallback: 'blocking'
});

export const getStaticProps: GetStaticProps = async (context) => {
  const { id: param } = context.params as { id: string };

  try {
    // Detect whether param is a UUID or a human-readable slug and
    // call the appropriate fetch functions accordingly.
    // This lets a single [id].tsx handle both /products/abc123-uuid
    // and /products/orfs-adapters without a second page file.
    const isUuidParam = isUuid(param);

    // Legacy UUID/ObjectID URLs (e.g. /products/634c0ba595e16400126463b2) were listed
    // in the sitemap before slug URLs replaced them. Google still holds ~129 of them —
    // half of everything Search Console reports as "not indexed". They already carry a
    // canonical pointing at the slug, but a canonical is a hint: Google was consolidating
    // them at roughly one a month. A 301 is a directive, so it collapses them outright
    // and returns the crawl budget to real pages.
    //
    // Safe because every internal link builds from `.slug` — no internal link uses an id.
    // Falls through to normal rendering when the slug is missing, rather than redirecting
    // to a broken URL. The series fetch below re-reads this from taxonomyCache.
    if (isUuidParam) {
      const seriesById = await fetchSeriesDetails(param);

      if (!seriesById) {
        return { notFound: true, revalidate: NOT_FOUND_REVALIDATE_SECONDS };
      }

      if (seriesById.slug && seriesById.slug !== param) {
        return {
          redirect: {
            destination: `/products/${seriesById.slug}`,
            permanent: true
          }
        };
      }
    }

    const [productResult, series] = await Promise.all([
      isUuidParam ? fetchProducts(param) : fetchProductsBySlug(param),
      isUuidParam ? fetchSeriesDetails(param) : fetchSeriesDetailsBySlug(param)
    ]);

    if (!series) {
      // A deleted product: rather than a dead end, send it to the still-live
      // family category its slug names (hydraulic-valves-fpg-gdv60 ->
      // hydraulic-valves). Conservative by design — see findLiveFamilyCategory.ts;
      // anything it isn't sure about is a plain 404, which is the right answer
      // for a page that is gone. Permanent, matching the legacy-UUID redirect
      // above: a deleted product isn't expected back, and if it ever is, this
      // branch simply stops running because the slug exists again.
      if (!isUuidParam) {
        const familySlug = await findLiveFamilyCategorySlug(param);
        if (familySlug) {
          return {
            redirect: {
              destination: `/products/${familySlug}`,
              permanent: true
            }
          };
        }
      }
      return { notFound: true, revalidate: NOT_FOUND_REVALIDATE_SECONDS };
    }

    // Breadcrumbs and sibling categories both need series resolved first,
    // but are independent of each other — fetch concurrently
    const [breadcrumbs, relatedCategories] = await Promise.all([
      fetchBreadcrumbs(series),
      fetchSiblingCategories(series)
    ]);

    // Determine whether this page belongs to the hidden supplier/developer subtree
    // (Build My Hose and everything beneath it). If so, it still renders normally
    // for direct-link/secret-code access, but carries a noindex tag for Google.
    const noIndex = await isUnderHiddenRoot(series);

    const initialItems = productResult && productResult.products.length > 0
      ? sortProductsAlphanumerically(productResult.products)
      : [];

    // Tiles get a real blurred preview of their photo (up to 24 - the ones a
    // visitor sees first); fetched here, at build/regeneration time only.
    const initialSubcategories = productResult && productResult.series.length > 0
      ? await withBlurPlaceholders(
          sortProductsAlphanumerically(productResult.series.filter((s: any) => s.slug !== 'hydraulic-hoses-custom-hose-assembly')),
          24
        )
      : [];

    return {
      props: {
        initialItems,
        initialSubcategories,
        series,
        breadcrumbs,
        relatedCategories,
        noIndex
      },
      revalidate: REVALIDATE_SECONDS
    };
  } catch (err: any) {
    console.error('getStaticProps error in [id].tsx:', err);

    // Throwing during a background regeneration makes Next keep serving the
    // last good version (previously a Swell hiccup returned a 404, which
    // Google could see). A page that was never built yet shows the error page
    // and is retried on the next request - nothing gets cached.
    throw err;
  }
};

export default ProductPage;