import JsonLd from '../JsonLd';
import { faqPage, type FaqItem } from '../../../lib/seo/schema';

/**
 * Visible FAQ list plus matching FAQPage markup. The answers are in the page HTML
 * (a closed <details> still counts), so people, search engines and AI tools all
 * read the same text. Use ONE per page, and only facts already on the site.
 */
const FaqSection = ({ id, faqs, heading = 'Frequently asked questions' }: { id: string; faqs: FaqItem[]; heading?: string }) => (
  <section aria-labelledby={`${id}-heading`} className="wrapper px-8 md:px-12 pb-16 pt-4 text-black">
    <JsonLd id={`ld-faq-${id}`} data={faqPage(faqs)} />
    <h2 id={`${id}-heading`} className="mb-4 text-2xl font-semibold sm:text-3xl">
      {heading}
    </h2>
    <div className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white/80">
      {faqs.map(({ q, a }) => (
        <details key={q} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
            <span>{q}</span>
            <span aria-hidden="true" className="text-xl text-amber-600 transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="mt-3 leading-relaxed text-slate-700">{a}</p>
        </details>
      ))}
    </div>
  </section>
);

export default FaqSection;
