import React, { useEffect } from 'react';
import Head from 'next/head';

import JsonLd from "@/modules/JsonLd";
import { breadcrumbList } from "../../lib/seo/schema";
declare global {
  interface Window {
    __PUBLIC_PATH__?: string;
    /** START was tapped before the app finished loading; the app's WelcomeScreen reads this and carries on. */
    __hoseStartQueued?: boolean;
  }
}

// Built from Documents/Website/HoseCalculator-sandbox (npm run build). The names change with every build:
// update these three when copying a new build into public/suite360/static.
const HOSE_SCRIPTS = [
  '/suite360/static/js/198.5e1cb713.js',
  '/suite360/static/js/main.f1864e47.js',
];
const HOSE_LOGO = '/suite360/static/media/fluidpower_logo.38a98410c048a91bb70f.webp';

// Shown inside #root straight away, while the app downloads; the app then replaces it.
// It copies the top of WelcomeScreen.js, so change the two together or the page will jump.
const PLACEHOLDER_HTML = `
<div class="hose-ph"><div class="hose-ph-card">
  <img class="hose-ph-logo" src="${HOSE_LOGO}" alt="FluidPower Group" />
  <div class="hose-ph-title">HOSE36<svg width="44" height="44" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M 16 4 A 12 12 0 1 1 11 5.5" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/><path d="M9.5 4.5 L17.5 6.8 L13 12 Z" fill="#facc15"/></svg></div>
  <p class="hose-ph-text">Build your own Hydraulic Hose.</p>
  <button type="button" class="hose-ph-start" data-hose-start><span data-hose-start-label>START</span><b>→</b></button>
  <p class="hose-ph-time">Takes less than 5 minutes to complete</p>
</div></div>`;
// A constant object, so React never re-writes #root after the app has taken it over.
const PLACEHOLDER = { __html: PLACEHOLDER_HTML };

const HoseBuilder = () => {
  useEffect(() => {
    // Lock outer page scroll — PWA manages its own scroll internally
    document.body.style.overflow = 'hidden';

    // While a text box is focused the on-screen keyboard is up. The white fade along the bottom of the
    // app would then sit right above the keyboard and wash out the field being typed in, so flag that
    // state and let the fade step aside (see .hose-typing below). We deliberately do NOT resize or scroll
    // anything here: iOS already moves the page enough to show the focused field.
    const root = document.documentElement;
    const isTextBox = (t: EventTarget | null) => !!t && /^(INPUT|TEXTAREA)$/.test((t as HTMLElement).tagName);
    const onFocusIn = (e: Event) => { if (isTextBox(e.target)) root.classList.add('hose-typing'); };
    const onFocusOut = (e: Event) => { if (isTextBox(e.target)) root.classList.remove('hose-typing'); };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    // PHASE 2: Updated paths
    window.__PUBLIC_PATH__ = '/suite360/static/';
    
    window.__hoseStartQueued = false;

    // async = false: both files download at the same time but still run in this order.
    // They are also preloaded in <Head>, so the download starts with the page instead of after it.
    HOSE_SCRIPTS.forEach((src) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onerror = (e) => {
        console.error('Script loading error:', src, e);
        document.querySelectorAll('[data-hose-start-label]').forEach((el) => { el.textContent = 'PLEASE REFRESH'; });
      };
      document.body.appendChild(script);
    });

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      root.classList.remove('hose-typing');
      document.body.style.overflow = '';
      document.querySelectorAll('script[src^="/suite360/"]').forEach(script => {
        script.remove();
      });
    };
  }, []);

  // Only the placeholder's button matches; once the app has loaded this does nothing.
  const onPlaceholderClick = (e: React.MouseEvent) => {
    const button = (e.target as HTMLElement).closest('[data-hose-start]');
    if (!button) return;
    window.__hoseStartQueued = true;
    const label = button.querySelector('[data-hose-start-label]');
    if (label) label.textContent = 'LOADING...';
  };

  return (
    <>
      <Head>
        <title>Hose360 - Fluid Power Group</title>
        <meta name="description" content="Build your own custom hydraulic hose online. Select hose size, end fittings, cut length and quantity. Done in under 5 minutes. Order direct from FluidPower Group." />
        <meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1.00001,viewport-fit=cover" />
        
        <style>{`
          html { background: #fff; }
          .hosebuilder-container {
            height: calc(100vh - 100px);
            height: calc(100dvh - 100px);
            width: 100%;
            position: relative;
            overflow: hidden;
            margin-top: 100px;
            z-index: 1;
          }

          #root {
            display: flex;
            height: 100%;
            position: relative;
          }

          .hose-ph {
            width: 100%;
            box-sizing: border-box;
            padding: 40px 20px;
            overflow: hidden;
            background: #fff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          }
          .hose-ph-card {
            box-sizing: border-box;
            max-width: 600px;
            margin: 0 auto;
            padding: 40px;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            border-radius: 24px;
            box-shadow: 0 20px 30px rgba(0, 0, 0, 0.15);
          }
          .hose-ph-logo { width: 280px; height: 140px; object-fit: contain; margin-bottom: 20px; }
          .hose-ph-title { display: flex; align-items: center; margin-bottom: 30px; font-size: 48px; line-height: normal; font-weight: bold; letter-spacing: 1px; color: #4a4a4a; }
          .hose-ph-text { margin: 0 0 20px; font-size: 17px; line-height: 26px; color: #6b7280; }
          .hose-ph-start { display: flex; align-items: center; justify-content: center; margin-bottom: 16px; padding: 16px 48px; border: 1px solid rgba(250, 204, 21, 0.3); border-radius: 28px; background: rgba(250, 204, 21, 0.9); box-shadow: 0 4px 20px rgba(250, 204, 21, 0.3); color: #4a4a4a; font-family: inherit; font-size: 16px; line-height: normal; font-weight: 600; letter-spacing: 0.5px; cursor: pointer; }
          .hose-ph-start b { margin-left: 8px; font-size: 18px; letter-spacing: 0; }
          .hose-ph-time { margin: 0 0 30px; font-size: 14px; line-height: normal; color: #9ca3af; }
          @media (max-width: 767px) {
            .hose-ph { padding: 20px 12px 24px; }
            .hose-ph-card { padding: 12px 16px; }
            .hose-ph-logo { width: 180px; height: 90px; margin-bottom: 8px; }
            .hose-ph-title { margin-bottom: 8px; }
          }

          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          ::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 4px;
          }
          ::-webkit-scrollbar-thumb {
            background: #888;
            border-radius: 4px;
          }
          ::-webkit-scrollbar-thumb:hover {
            background: #555;
          }

          @supports (-webkit-overflow-scrolling: touch) {
            .scrollable-content {
              -webkit-overflow-scrolling: touch;
              overflow-y: auto;
            }
          }

          .hose-typing .hose-footer-fade {
            opacity: 0 !important;
          }

          .scroll-view {
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            flex: 1;
          }

          .react-native-safe-area-view {
            flex: 1 1 auto;
          }

          img {
            max-width: 100%;
            height: auto;
          }

          .next-button-container {
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 1000;
          }

          #fpg-chat-button {
            position: fixed !important;
            bottom: 60px !important;
            right: 20px !important;
            z-index: 10000 !important;
            pointer-events: auto !important;
          }

          #fpg-chat-modal {
            position: fixed !important;
            z-index: 10001 !important;
            pointer-events: auto !important;
          }


        `}</style>
        {HOSE_SCRIPTS.map((src) => <link key={src} rel="preload" as="script" href={src} />)}
        <link rel="icon" type="image/png" sizes="16x16" href="/suite360/favicon-16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/suite360/favicon-32.png" />
        <link rel="manifest" href="/suite360/manifest.json" />
      </Head>
      <JsonLd id="ld-breadcrumb" data={breadcrumbList([{ name: "Home", path: "/" }, { name: "Suite360", path: "/suite360" }, { name: "Hose360", path: "/suite360/hose360" }])} />
      <div className="hosebuilder-container">
        <h1 className="sr-only">Hose360 - Build Your Custom Hydraulic Hose Online</h1>
        <div id="root" onClick={onPlaceholderClick} dangerouslySetInnerHTML={PLACEHOLDER} />
      </div>
    </>
  );
};

export default HoseBuilder;