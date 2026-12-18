// lib/invoice/branded-pdf.ts
//
// One shared renderer for every FluidPower Group document PDF (tax invoice,
// quotation, PayPal order invoice). Landscape A4, website colours (brand gold
// #ECB444 + near-black), a diagonal "FLUIDPOWER GROUP" watermark on every page.
//
// The backend has an identical copy at lib/invoice/branded-pdf.ts (the two
// repos cannot import from each other). Change both together.

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { COMPANY_INFO } from './invoice-config';
import { COMPANY_LOGO_BASE64, COMPANY_LOGO_PX } from './logo-base64';

type RGB = [number, number, number];

// Website palette (tailwind `primary` is #ecb444)
export const BRAND = {
  gold: [236, 180, 68] as RGB,
  goldDeep: [210, 150, 40] as RGB,
  goldTint: [253, 247, 232] as RGB,
  ink: [24, 24, 27] as RGB,
  text: [45, 45, 50] as RGB,
  muted: [115, 115, 125] as RGB,
  rule: [226, 226, 230] as RGB,
  white: [255, 255, 255] as RGB,
};

export interface BrandedLineItem {
  name: string;
  description?: string;
  partNumber?: string; // printed as "Part No: ..." under the name (custom items)
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface BrandedParty {
  heading: string;
  name: string;
  lines: string[];
}

export interface BrandedDocOptions {
  title: string;                                   // e.g. 'TAX INVOICE'
  docNumber: string;                               // used in the page footer
  meta: { label: string; value: string; highlight?: boolean }[]; // up to 4 cells
  billTo: BrandedParty;
  shipTo: BrandedParty;
  details: { heading: string; rows: { label: string; value: string }[] };
  items: BrandedLineItem[];
  infoPanel: { heading: string; lines: { text: string; bold?: boolean }[] };
  termsPanel: { heading: string; text: string };
  totals: { rows: { label: string; value: string }[]; grandLabel: string; grandValue: string };
  tagline?: string;
}

const safe = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
export const money = (n: number | undefined | null): string =>
  `$${(Number(n) || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatDocDate = (dateString: string): string => {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return safe(dateString);
  return d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
};

// "Pick up from our store": the party panel printed instead of "Deliver To",
// and the freight row. Address + hours come from COMPANY_INFO (invoice-config).
export const pickupParty = (heading = 'Pick Up From'): BrandedParty => {
  const a = COMPANY_INFO.address;
  return {
    heading,
    name: COMPANY_INFO.name,
    lines: [
      a.street,
      `${a.suburb} ${a.state} ${a.postcode}`,
      ...COMPANY_INFO.pickup.hours.map(h => `${h.days}: ${h.time}`),
      'No freight: customer collects in store',
    ],
  };
};

export const freightRow = (shippingCharge: number, fulfilment?: string): { label: string; value: string } =>
  fulfilment === 'pickup'
    ? { label: 'Shipping', value: 'Store Pickup (Free)' }
    : { label: 'Shipping', value: shippingCharge === 0 ? 'Free' : money(shippingCharge) };

export function renderBrandedDocument(o: BrandedDocOptions): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();   // 297
  const H = doc.internal.pageSize.getHeight();  // 210
  const M = 14;
  const footerH = 11;
  const contentBottom = H - footerH - 5;         // lowest y body content may reach
  const contentW = W - 2 * M;

  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
  const draw = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);
  const ink = (c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
  const font = (style: 'normal' | 'bold' | 'italic', size: number) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
  };
  // Small spaced-out uppercase label, as on the website section headings
  const label = (text: string, x: number, y: number, color: RGB = BRAND.muted, align: 'left' | 'right' = 'left') => {
    font('bold', 6.8);
    ink(color);
    const t = text.toUpperCase();
    const cs = 0.6;
    if (align === 'right') {
      const w = doc.getTextWidth(t) + cs * (t.length - 1);
      doc.text(t, x - w, y, { charSpace: cs });
    } else {
      doc.text(t, x, y, { charSpace: cs });
    }
  };

  // Top accent strip
  const drawTopStrip = () => {
    fill(BRAND.gold);
    doc.rect(0, 0, W, 2.2, 'F');
  };

  // ==========================================================================
  // HEADER
  // ==========================================================================
  drawTopStrip();

  // Official logo (badge + lettering in one image), centred on the 9-38 mm
  // band the divider and company block use.
  const logoH = 20;
  const logoW = logoH * (COMPANY_LOGO_PX.w / COMPANY_LOGO_PX.h); // keeps its shape (~59 mm)
  // 'FAST' = compressed; without it jsPDF stores the image raw (~1 MB per PDF).
  doc.addImage(COMPANY_LOGO_BASE64, 'PNG', M, 23.5 - logoH / 2, logoW, logoH, 'fpg-logo', 'FAST');

  // Divider + company block
  const divX = M + logoW + 6;
  draw(BRAND.rule);
  doc.setLineWidth(0.3);
  doc.line(divX, 9, divX, 38);

  const coX = divX + 5;
  font('bold', 9);
  ink(BRAND.ink);
  doc.text(COMPANY_INFO.name, coX, 13);
  font('normal', 7.6);
  ink(BRAND.text);
  const coLines = [
    `ABN ${COMPANY_INFO.abn}`,
    COMPANY_INFO.address.street,
    `${COMPANY_INFO.address.suburb} ${COMPANY_INFO.address.state} ${COMPANY_INFO.address.postcode}`,
    `Phone ${COMPANY_INFO.phone}`,
    COMPANY_INFO.email,
    COMPANY_INFO.website,
  ];
  coLines.forEach((l, i) => doc.text(l, coX, 17.5 + i * 3.7));

  // Title
  font('bold', 24);
  ink(BRAND.ink);
  {
    // jsPDF's align:'right' ignores charSpace, so right-align by hand
    const t = o.title.toUpperCase();
    const cs = 0.8;
    const tw = doc.getTextWidth(t) + cs * (t.length - 1);
    doc.text(t, W - M - tw, 18, { charSpace: cs });
  }

  // Meta cells
  const metas = o.meta.slice(0, 4);
  const cellW = 35;
  const cellH = 13;
  const metaY = 24;
  const metaX0 = W - M - cellW * metas.length;
  metas.forEach((m, i) => {
    const x = metaX0 + i * cellW;
    if (m.highlight) {
      fill(BRAND.gold);
      doc.rect(x, metaY, cellW, cellH, 'F');
    }
    draw(BRAND.ink);
    doc.setLineWidth(0.35);
    doc.rect(x, metaY, cellW, cellH, 'S');
    label(m.label, x + 3, metaY + 4.6, m.highlight ? BRAND.ink : BRAND.muted);
    // Shrink long values (e.g. 17-character invoice numbers) rather than cut them off
    const v = safe(m.value) || '-';
    let size = 8.6;
    font('bold', size);
    while (doc.getTextWidth(v) > cellW - 5 && size > 6) {
      size -= 0.2;
      font('bold', size);
    }
    ink(BRAND.ink);
    doc.text(v, x + 2.5, metaY + 10);
  });

  // Gold + black rule
  const ruleY = 43;
  fill(BRAND.gold);
  doc.rect(M, ruleY, 62, 1.4, 'F');
  fill(BRAND.ink);
  doc.rect(M + 62, ruleY, contentW - 62, 1.4, 'F');

  // ==========================================================================
  // PARTIES (3 columns)
  // ==========================================================================
  const partyY = ruleY + 8;
  const colW = contentW / 3;
  let partyBottom = partyY;

  const drawParty = (p: BrandedParty, x: number) => {
    label(p.heading, x, partyY);
    font('bold', 9.6);
    ink(BRAND.ink);
    const nameLines: string[] = doc.splitTextToSize(safe(p.name) || '-', colW - 8);
    let y = partyY + 5.5;
    nameLines.slice(0, 2).forEach(l => { doc.text(l, x, y); y += 4.4; });
    font('normal', 8);
    ink(BRAND.text);
    p.lines.filter(l => safe(l).trim()).forEach(line => {
      (doc.splitTextToSize(safe(line), colW - 8) as string[]).forEach(l => { doc.text(l, x, y); y += 3.9; });
    });
    partyBottom = Math.max(partyBottom, y);
  };

  drawParty(o.billTo, M);
  drawParty(o.shipTo, M + colW);

  // Details column (label: value rows)
  {
    const x = M + 2 * colW;
    label(o.details.heading, x, partyY);
    let y = partyY + 5.5;
    o.details.rows.forEach(r => {
      font('bold', 8);
      ink(BRAND.ink);
      doc.text(`${r.label}:`, x, y);
      const lw = doc.getTextWidth(`${r.label}: `);
      font('normal', 8);
      ink(BRAND.text);
      const vLines: string[] = doc.splitTextToSize(safe(r.value) || '-', colW - lw - 2);
      vLines.forEach((l, i) => { doc.text(l, x + lw, y + i * 3.9); });
      y += Math.max(1, vLines.length) * 3.9 + 0.6;
    });
    partyBottom = Math.max(partyBottom, y);
  }

  // ==========================================================================
  // ITEMS TABLE
  // ==========================================================================
  const descColW = contentW - 12 - 22 - 34 - 36;
  const descFont = 7.4;
  const descLineH = 3.3;

  // Muted lines under the product name: "Part No: ..." (normal) then the
  // description (italic).
  const subLinesFor = (item: BrandedLineItem): { text: string; italic: boolean }[] => {
    const out: { text: string; italic: boolean }[] = [];
    const pn = safe(item.partNumber).trim();
    if (pn) {
      font('normal', descFont);
      (doc.splitTextToSize(`Part No: ${pn}`, descColW - 6) as string[]).forEach(text => out.push({ text, italic: false }));
    }
    const desc = safe(item.description).trim();
    if (desc) {
      font('italic', descFont);
      (doc.splitTextToSize(desc, descColW - 6) as string[]).forEach(text => out.push({ text, italic: true }));
    }
    return out;
  };

  const body = o.items.map((item, idx) => {
    const lines = subLinesFor(item);
    const hasDesc = lines.length > 0;
    return [
      { content: String(idx + 1), styles: { textColor: BRAND.muted } },
      {
        content: safe(item.name),
        styles: {
          fontStyle: 'bold',
          minCellHeight: hasDesc ? 9 + lines.length * descLineH : undefined,
        },
      },
      safe(item.quantity),
      money(item.unitPrice),
      money(item.subtotal),
    ];
  });

  autoTable(doc, {
    startY: partyBottom + 4,
    head: [['#', 'PRODUCT / DESCRIPTION', 'QTY', 'UNIT PRICE', 'AMOUNT']],
    body: body as any,
    theme: 'plain',
    margin: { left: M, right: M, top: 14, bottom: H - contentBottom },
    rowPageBreak: 'avoid',
    headStyles: {
      fillColor: BRAND.ink,
      textColor: BRAND.white,
      fontStyle: 'bold',
      fontSize: 7.6,
      cellPadding: { top: 3.4, bottom: 3.4, left: 3, right: 3 },
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.6,
      textColor: BRAND.text,
      cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
      lineColor: BRAND.rule,
      lineWidth: { bottom: 0.2 } as any,
      valign: 'top',
    },
    alternateRowStyles: { fillColor: BRAND.goldTint },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center', valign: 'middle' },
      1: { cellWidth: 'auto', halign: 'left' },
      // Qty / price / amount sit in the middle of the row when the product cell
      // is taller (part number or description lines under the name).
      2: { cellWidth: 22, halign: 'center', valign: 'middle' },
      3: { cellWidth: 34, halign: 'right', valign: 'middle' },
      4: { cellWidth: 36, halign: 'right', valign: 'middle', fontStyle: 'bold', textColor: BRAND.ink },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        const i = data.column.index;
        data.cell.styles.halign = i === 0 || i === 2 ? 'center' : i >= 3 ? 'right' : 'left';
        data.cell.styles.lineWidth = 0;
      }
    },
    // Repeat the gold strip on every page the table starts
    willDrawPage: (data) => {
      if (data.pageNumber > 1) drawTopStrip();
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 1) return;
      const item = o.items[data.row.index];
      if (!item) return;
      const lines = subLinesFor(item);
      if (!lines.length) return;
      ink(BRAND.muted);
      let y = data.cell.y + 9;
      lines.forEach(l => {
        font(l.italic ? 'italic' : 'normal', descFont);
        doc.text(l.text, data.cell.x + 3, y);
        y += descLineH;
      });
      font('normal', 8.6);
      ink(BRAND.text);
    },
  });

  // Gold rule closing the table
  let y = (doc as any).lastAutoTable.finalY;
  fill(BRAND.gold);
  doc.rect(M, y, contentW, 0.8, 'F');
  y += 6;

  // ==========================================================================
  // SUMMARY: info panel | terms & notes | totals
  // ==========================================================================
  const payW = 92;
  const totW = 86;
  const gap = 8;
  const termsX = M + payW + gap;
  const termsW = contentW - payW - totW - 2 * gap;
  const totX = W - M - totW;

  font('normal', 7.8);
  const termLines: string[] = doc.splitTextToSize(safe(o.termsPanel.text), termsW);
  const infoH = 10 + o.infoPanel.lines.length * 4.4 + 3;
  const totalsH = o.totals.rows.length * 5.6 + 4 + 13;
  const termsH = 8 + termLines.length * 3.7;
  const blockH = Math.max(infoH, totalsH, Math.min(termsH, 60));

  if (y + blockH > contentBottom) {
    doc.addPage();
    drawTopStrip();
    y = 14;
  }

  // Info panel (bordered, gold accent bar)
  draw(BRAND.rule);
  doc.setLineWidth(0.35);
  doc.rect(M, y, payW, infoH, 'S');
  fill(BRAND.gold);
  doc.rect(M, y, 1.4, infoH, 'F');
  label(o.infoPanel.heading, M + 6, y + 6);
  {
    let iy = y + 11.5;
    o.infoPanel.lines.forEach(l => {
      font(l.bold ? 'bold' : 'normal', 8);
      ink(l.bold ? BRAND.ink : BRAND.text);
      doc.text((doc.splitTextToSize(safe(l.text), payW - 10) as string[])[0] || '', M + 6, iy);
      iy += 4.4;
    });
  }

  // Totals
  {
    let ty = y + 4;
    o.totals.rows.forEach(r => {
      font('normal', 8.6);
      ink(BRAND.text);
      doc.text(r.label, totX + 4, ty);
      ink(BRAND.ink);
      doc.text(r.value, W - M - 4, ty, { align: 'right' });
      ty += 5.6;
    });
    draw(BRAND.rule);
    doc.setLineWidth(0.3);
    doc.line(totX, ty - 2.6, W - M, ty - 2.6);
    fill(BRAND.gold);
    doc.rect(totX, ty, totW, 12, 'F');
    label(o.totals.grandLabel, totX + 4, ty + 7.4, BRAND.ink);
    font('bold', 13);
    ink(BRAND.ink);
    doc.text(o.totals.grandValue, W - M - 4, ty + 8, { align: 'right' });
  }

  // Terms & notes (may run onto further pages if very long)
  label(o.termsPanel.heading, termsX, y + 6);
  font('normal', 7.8);
  ink(BRAND.text);
  {
    let ny = y + 11.5;
    termLines.forEach(l => {
      if (ny > contentBottom) {
        doc.addPage();
        drawTopStrip();
        ny = 18;
        font('normal', 7.8);
        ink(BRAND.text);
      }
      doc.text(l, termsX, ny);
      ny += 3.7;
    });
  }

  // ==========================================================================
  // EVERY PAGE: watermark + footer band
  // ==========================================================================
  const pageCount = doc.getNumberOfPages();
  const GState = (doc as any).GState;
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);

    // Diagonal watermark (transparent, so it shows through table fills)
    const wm = 'FLUIDPOWER GROUP';
    const angle = 28;
    font('bold', 64);
    const cs = 2;
    const tw = doc.getTextWidth(wm) + cs * (wm.length - 1);
    const rad = (angle * Math.PI) / 180;
    const cx = W / 2;
    const cy = H / 2 + 6;
    // Centre the rotated string on (cx, cy); jsPDF rotates about the start point
    // and the baseline sits ~0.35em below the visual middle.
    const half = 8;
    const sx = cx - (tw / 2) * Math.cos(rad) + half * Math.sin(rad);
    const sy = cy + (tw / 2) * Math.sin(rad) + half * Math.cos(rad);
    if (GState) doc.setGState(new GState({ opacity: 0.09 }));
    ink(BRAND.goldDeep);
    doc.text(wm, sx, sy, { angle, charSpace: cs } as any);
    if (GState) doc.setGState(new GState({ opacity: 1 }));

    // Continuation pages: small running header above the table
    if (p > 1) {
      label(`${o.title}  ·  ${safe(o.docNumber)}  ·  continued`, M, 9.5);
    }

    // Footer band
    fill(BRAND.ink);
    doc.rect(0, H - footerH, W, footerH, 'F');
    fill(BRAND.gold);
    doc.rect(0, H - footerH, W, 0.8, 'F');
    font('normal', 7.4);
    ink([215, 215, 220]);
    doc.text(
      `${COMPANY_INFO.website}  ·  ${COMPANY_INFO.phone}  ·  ${COMPANY_INFO.email}`,
      M,
      H - footerH / 2 + 1.6
    );
    if (pageCount > 1) {
      doc.text(`${safe(o.docNumber)}  ·  Page ${p} of ${pageCount}`, W / 2, H - footerH / 2 + 1.6, { align: 'center' });
    }
    label(o.tagline || 'Thank you for your business', W - M, H - footerH / 2 + 1.6, BRAND.gold, 'right');
  }
  doc.setPage(pageCount);
  ink([0, 0, 0]);

  return doc;
}
