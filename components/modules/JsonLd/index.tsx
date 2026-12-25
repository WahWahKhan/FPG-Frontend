import Head from 'next/head';
import { jsonLdString } from '../../../lib/seo/schema';

/** Adds one JSON-LD block to the page <head>. `id` keeps it from being added twice. */
const JsonLd = ({ id, data }: { id: string; data: unknown }) => (
  <Head>
    <script type="application/ld+json" key={id} dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />
  </Head>
);

export default JsonLd;
