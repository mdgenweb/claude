// Inline SVG icons (ink-outlined, toybox style). No emoji, no image files.
const S = (body: string, vb = '0 0 24 24') => `<svg viewBox="${vb}" fill="none" stroke="#123047" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const ICON = {
  sling: S('<path d="M12 22v-8" stroke-width="3"/><path d="M12 14 6 4M12 14l6-10" stroke-width="3"/><path d="M6 4c1 5 3.5 8 6 9.5 2.5-1.5 5-4.5 6-9.5" stroke="#ff6f59" stroke-width="1.8"/><rect x="9.6" y="11.6" width="4.8" height="3.4" rx="1.2" fill="#8a5a3c"/>'),
  bolt: S('<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="#ffe066"/>'),
  coin: S('<circle cx="12" cy="12" r="9" fill="#ffd84f"/><path d="M12 7v10M9.5 9.5c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 1.8-2.5 2.2-2.5 1-2.5 2.3 1.1 2 2.5 2 2.5-.8 2.5-2" stroke-width="1.8"/>'),
  shop: S('<path d="M4 9h16l-1.5 11h-13z" fill="#fff8ec"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/><path d="M3 9h18" />'),
  book: S('<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z" fill="#fff8ec"/><path d="M20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z" fill="#fff8ec"/>'),
  paw: S('<ellipse cx="12" cy="16" rx="4.5" ry="3.6" fill="#fff8ec"/><circle cx="6" cy="11" r="2" fill="#fff8ec"/><circle cx="9.5" cy="7" r="2" fill="#fff8ec"/><circle cx="14.5" cy="7" r="2" fill="#fff8ec"/><circle cx="18" cy="11" r="2" fill="#fff8ec"/>'),
  rebirth: S('<path d="M20 12a8 8 0 1 1-2.4-5.7" fill="none"/><path d="M20 4v5h-5" /><circle cx="12" cy="12" r="3" fill="#ffe066"/>'),
  egg: S('<path d="M12 3c3.6 0 6.5 5.4 6.5 10a6.5 6.5 0 0 1-13 0C5.5 8.4 8.4 3 12 3z" fill="#fff8ec"/><path d="M8 13l2 1.5 2-2 2 2 2-1.5" stroke-width="1.6"/>'),
  gear: S('<circle cx="12" cy="12" r="3.2" fill="#fff8ec"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M5.2 18.8l2.1-2.1M16.7 7.3l2.1-2.1"/>'),
  lock: S('<rect x="5" y="10" width="14" height="10" rx="2.5" fill="#ffe066"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>'),
  oar: S('<path d="M5 19 15 9" stroke-width="2.6"/><path d="M14 10c1-3 3.5-6 6-6-0.2 2.6-3 5-6 6z" fill="#d9a066"/><path d="M4 20l2-2" stroke-width="3.2"/>'),
  net: S('<circle cx="12" cy="12" r="8" fill="#e8f6ff"/><path d="M4.5 9.5h15M4.5 14.5h15M9.5 4.5v15M14.5 4.5v15" stroke-width="1.4"/>'),
  turbo: S('<path d="M12 2c2 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" fill="#ff9a3c"/><path d="M12 13c1 1 2 2 2 3.5a2 2 0 0 1-4 0c0-1.5 1-2.5 2-3.5z" fill="#ffe066"/>'),
  arrow: S('<path d="M5 12h12M12 6l6 6-6 6" stroke="#fff" stroke-width="3"/>'),
  close: S('<path d="M6 6l12 12M18 6 6 18" stroke="#fff" stroke-width="3.4"/>'),
  star: S('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="#ffe066"/>'),
  alarm: S('<path d="M12 3 2 20h20z" fill="#ff4f6a"/><path d="M12 9v5M12 17v.5" stroke="#fff" stroke-width="2.6"/>'),
  boat: S('<path d="M8 50h48l-6 9H14z" fill="#ff6f59"/><path d="M32 8v40M32 10 50 42H32z" fill="#fff8ec"/><path d="M30 14 16 42h14z" fill="#16b5a5"/>', '0 0 64 64'),
  music: S('<path d="M9 18V6l10-2v12" /><circle cx="7" cy="18" r="2.5" fill="#fff8ec"/><circle cx="17" cy="16" r="2.5" fill="#fff8ec"/>'),
  mill: S('<circle cx="12" cy="12" r="8" fill="#fff8ec"/><path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3 6.3 17.7" stroke-width="1.6"/><circle cx="12" cy="12" r="2" fill="#16b5a5"/>'),
  pen: S('<ellipse cx="12" cy="15" rx="8" ry="4" fill="#fff8ec"/><path d="M4 15v-3M20 15v-3M8 18.5v-3M16 18.5v-3"/>'),
};

/** A small coloured boat silhouette for shop cards. */
export function boatArt(hull: string, sail: string, masts = 1, glow = false) {
  const m = Array.from({ length: masts }, (_, i) => {
    const x = 32 + (i - (masts - 1) / 2) * 14;
    return `<path d="M${x} 12v34M${x} 14 ${x + 12} 42H${x}z" fill="${glow ? '#ffe6ff' : sail}"/><path d="M${x - 1} 18 ${x - 11} 42h10z" fill="${sail}" opacity=".85"/>`;
  }).join('');
  return S(`<path d="M6 46h52l-7 10H13z" fill="${hull}"/>${m}<path d="M4 58c6 2 10-2 14 0s8 2 14 0 8-2 14 0 8 2 14 0" stroke="#3a8dff"/>`, '0 0 64 64');
}
