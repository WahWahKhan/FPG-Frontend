import Footer from "@/modules/Footer";
import Header from "@/modules/Header";
import RouteProgressBar from "@/modules/RouteProgressBar";
import { useEffect, useState, useContext } from "react";
import { useRouter } from 'next/router';
import CartWrapper, { CartContext } from "context/CartWrapper";
import { Trac360Provider } from 'context/Trac360Context'; // ✅ IMPORTANT: Named import, NOT default
import { Function360Provider } from '../context/Function360Context';
import { Tube360Provider } from '../context/Tube360Context';
import { AnimatePresence, motion } from "framer-motion";
import type { AppProps } from "next/app";
import InAppChat from '../components/InAppChat';
import SiteNotice from '../components/modules/SiteNotice';
import Head from "next/head";
import "styles/globals.css";
import axios from "axios";
import { Category } from "types/products";
import Script from 'next/script';
import { META_PIXEL_ID, trackPageView } from '../lib/metaPixel';
import { gaEvent } from '../lib/ga4';
import { INTERNAL_DEVICE_BOOT_SCRIPT } from '../lib/internalDevice';
import { CLARITY_ID, clarityBootScript } from '../lib/clarity';
import { warmImages } from '../utils/warmImages';
import { buyOptions } from '@/modules/Header/MenuHeader/BuyMenuHeader';

// Create a new component that has access to CartContext
function AppContent({ Component, pageProps, router }: AppProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const nextRouter = useRouter();
  
  // Access cart context here
  const { open: isCartOpen } = useContext(CartContext);

  useEffect(() => {
    let cancelled = false;

    axios
      .get(`/api/getCategories`)
      .then((result) => {
        if (cancelled) return;
        const cats: Category[] = result.data.categories || [];
        setCategories(cats);
        // Pre-load the BuyProducts mega-menu thumbnails while the page is idle,
        // so the menu opens with images instead of empty boxes. sizes must
        // match the <Image sizes="96px"> in SubCategories / BuyMenuHeader.
        warmImages(
          [
            ...buyOptions.map((o) => o.image),
            ...cats.flatMap((c) => (c.subCategories || []).map((sc) => sc?.image || '/product-3.png')),
          ],
          { sizes: '96px' }
        );
      })
      .catch((err) => {
        console.error('Failed to load nav categories:', err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Add payment debug logging
  useEffect(() => {
    // Only log if we're in the browser (not during SSR)
    if (typeof window !== 'undefined') {
    }
  }, [nextRouter.asPath, nextRouter.query, nextRouter.pathname]);

  // GA4: contact-link clicks (phone, email, text) anywhere on the site, as
  // conversion events for Google Ads. One delegated listener; no number/address is sent.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="tel:"], a[href^="mailto:"], a[href^="sms:"]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const name = href.startsWith('tel:') ? 'click_to_call' : href.startsWith('sms:') ? 'click_sms' : 'click_email';
      gaEvent(name, { link_location: window.location.pathname });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // Log when routes change
  useEffect(() => {
    const handleRouteChange = (url: string) => {
      // Meta Pixel: the base code fires the first PageView; later in-site
      // (client-side) navigations need an explicit one.
      trackPageView();
    };

    nextRouter.events.on('routeChangeComplete', handleRouteChange);

    return () => {
      nextRouter.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [nextRouter.events]);

  const canonicalUrl = `https://www.fluidpowergroup.com.au${nextRouter.asPath.split('?')[0]}`;

  return (
    <div className="min-h-screen flex flex-col">
      <RouteProgressBar />

      <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-1868GVBDGX"
          strategy="afterInteractive"
        />
        {META_PIXEL_ID && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`
              ${INTERNAL_DEVICE_BOOT_SCRIPT}
              if (!window.__fpgInternal) {
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${META_PIXEL_ID}');
              fbq('track', 'PageView');
              }
            `}
          </Script>
        )}
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {clarityBootScript(CLARITY_ID)}
          </Script>
        )}
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            ${INTERNAL_DEVICE_BOOT_SCRIPT}
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-1868GVBDGX');
          `}
        </Script>
        
      <Header categories={categories} />
      <main className="flex-grow">
        <Head>
          <link rel="canonical" href={canonicalUrl} key="canonical" />
          <meta name="description" content="Australia's growing hydraulics company providing competitive prices using new technology and cutting edge services to deliver products & custom solutions. Strength & reliability delivered." />
          <meta name="google-site-verification" content="_gR0pKYQplY_yqDv8fZIJfD_FWFNrKhcgWpvGf9kMFg" />
          {process.env.NEXT_PUBLIC_META_DOMAIN_VERIFICATION && (
            <meta name="facebook-domain-verification" content={process.env.NEXT_PUBLIC_META_DOMAIN_VERIFICATION} />
          )}
          <meta property="og:site_name" content="FluidPower Group" key="og:site_name" />
          <meta property="og:type" content="website" key="og:type" />
          <meta property="og:url" content={canonicalUrl} key="og:url" />
          <meta property="og:title" content="FluidPower Group | Hydraulic Hoses, Fittings & Custom Solutions" key="og:title" />
          <meta property="og:description" content="Australia's growing hydraulics company providing competitive prices using new technology and cutting edge services to deliver products & custom solutions." key="og:description" />
          <meta property="og:image" content="https://www.fluidpowergroup.com.au/og-default.jpg" key="og:image" />
          <meta property="og:image:width" content="1200" key="og:image:width" />
          <meta property="og:image:height" content="630" key="og:image:height" />
          <meta property="og:locale" content="en_AU" key="og:locale" />
          <meta name="twitter:card" content="summary_large_image" key="twitter:card" />
          <meta name="twitter:title" content="FluidPower Group | Hydraulic Hoses, Fittings & Custom Solutions" key="twitter:card:title" />
          <meta name="twitter:description" content="Australia's growing hydraulics company delivering hydraulic products & custom solutions." key="twitter:card:desc" />
          <meta name="twitter:image" content="https://www.fluidpowergroup.com.au/og-default.jpg" key="twitter:card:img" />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "LocalBusiness",
                "name": "FluidPower Group",
                "alternateName": [
                  "Fluid Power Group",
                  "FluidPower",
                  "Fluid Power",
                  "FPG",
                  "FluidPower Group Wangaratta"
                ],
                "description": "Australia's hydraulics company providing competitive prices using new technology and cutting edge services to deliver products & custom hydraulic solutions.",
                "url": "https://www.fluidpowergroup.com.au",
                "telephone": "+61347203323",
                "email": "info@fluidpowergroup.com.au",
                "image": "https://www.fluidpowergroup.com.au/logo-schema.png",
                "address": {
                  "@type": "PostalAddress",
                  "streetAddress": "44a Murrell St",
                  "addressLocality": "Wangaratta",
                  "addressRegion": "VIC",
                  "postalCode": "3677",
                  "addressCountry": "AU"
                },
                "geo": {
                  "@type": "GeoCoordinates",
                  "latitude": -36.3582,
                  "longitude": 146.3132
                },
                "openingHoursSpecification": [
                  {
                    "@type": "OpeningHoursSpecification",
                    "dayOfWeek": ["Tuesday", "Wednesday", "Thursday", "Friday", "Monday"],
                    "opens": "08:00",
                    "closes": "17:00"
                  },
                  {
                    "@type": "OpeningHoursSpecification",
                    "dayOfWeek": ["Saturday", "Sunday"],
                    "opens": "09:00",
                    "closes": "17:00"
                  }
                ],
                "sameAs": [
                  "https://www.instagram.com/fluidpowergroup/",
                  "https://www.facebook.com/p/FluidPower-Group-100067417586106/"
                ],
                "priceRange": "$$",
                "currenciesAccepted": "AUD",
                "paymentAccepted": "PayPal",
                "areaServed": "Australia"
              })
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "WebSite",
                "name": "FluidPower Group",
                "url": "https://www.fluidpowergroup.com.au",
                "potentialAction": {
                  "@type": "SearchAction",
                  "target": {
                    "@type": "EntryPoint",
                    "urlTemplate": "https://www.fluidpowergroup.com.au/catalogue?search={search_term_string}"
                  },
                  "query-input": "required name=search_term_string"
                }
              })
            }}
          />
        </Head>

        <AnimatePresence
          mode="wait"
          onExitComplete={() => window.scrollTo(0, 0)}
        >
          <motion.div
            key={router.route}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            <Component {...pageProps} />
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />

      <SiteNotice />

      {/* Chat component now has access to cart state */}
      <InAppChat 
        buttonColor="#ffc100" 
        companyName="FluidPower Group"
        customerName="Guest"
        hideWhenCartOpen={isCartOpen}
      />
    </div>
  );
}

function MyApp(props: AppProps) {
  return (
    <CartWrapper>
      <Trac360Provider>
      <Function360Provider>
      <Tube360Provider>
        <AppContent {...props} />
        </Tube360Provider>
        </Function360Provider>
      </Trac360Provider>
    </CartWrapper>
  );
}

export default MyApp;