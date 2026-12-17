const BROWN = '#3d2208';

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

/** The two-tone wordmark sits beside the queen in landscape and below her on phones. */
export function logoSVG() {
  const words = (dy, king, bee = king, outline = 'none', width = 0) => `
    <g transform="translate(0 ${dy})" stroke="${outline}" stroke-width="${width}" stroke-linejoin="round">
      <text x="519" y="261" text-anchor="end" fill="${king}">KING</text>
      <text x="550" y="261" fill="${bee}">BEE</text>
    </g>`;
  return `<svg class="kb-logo" viewBox="0 0 980 310" role="img" aria-label="King Bee">
    <defs>
      <linearGradient id="kb-gold" x2="0" y2="1">
        <stop stop-color="#fffab4"/><stop offset=".45" stop-color="#ffde47"/><stop offset=".85" stop-color="#ffac10"/>
      </linearGradient>
      <linearGradient id="kb-cream" x2="0" y2="1">
        <stop offset=".38" stop-color="#fffef5"/><stop offset=".88" stop-color="#ffedbd"/>
      </linearGradient>
      <path id="glint" d="M0 -23Q3 -3 19 0Q3 3 0 23Q-3 3 -19 0Q-3 -3 0 -23Z" fill="#fffdf3"/>
    </defs>
    <g transform="rotate(-4 490 170)" font-size="231" letter-spacing="-3">
      ${words(18, '#562912', '#562912', '#562912', 36)}
      ${words(0, '#77370d', '#77370d', '#562912', 36)}
      ${words(8, '#d88934', '#e37a08')}
      ${words(-4, '#ffffff', '#fffdeb')}
      ${words(0, 'url(#kb-cream)', 'url(#kb-gold)')}
    </g>
    <g transform="translate(95 78) rotate(-17)" stroke="#552812" stroke-width="9" stroke-linejoin="round">
      <path d="M-55 38L-68 -21L-28 7L0 -47L28 7L68 -21L55 38Q0 24 -55 38Z" fill="url(#kb-gold)"/>
      <g fill="#ffdd4c"><circle cy="-46" r="11"/><circle cx="-67" cy="-23" r="10"/><circle cx="67" cy="-23" r="10"/></g>
      <path d="M0 -7L12 6L0 19L-12 6Z" fill="#f4534c" stroke-width="5"/>
    </g>
    <use href="#glint" x="577" y="79"/>
    <use href="#glint" transform="translate(932 254) scale(.86)"/>
    <use href="#glint" transform="translate(963 226) scale(.5)"/>
  </svg>`;
}

/** Small square bee mark (favicon / badges). */
export function beeMarkSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<polygon points="${hexPoints(32, 32, 30)}" fill="#ffc928" stroke="${BROWN}" stroke-width="4"/>
<ellipse cx="22" cy="24" rx="10" ry="6" transform="rotate(-30 22 24)" fill="#fff" stroke="${BROWN}" stroke-width="2.5"/>
<ellipse cx="42" cy="24" rx="10" ry="6" transform="rotate(30 42 24)" fill="#fff" stroke="${BROWN}" stroke-width="2.5"/>
<ellipse cx="32" cy="38" rx="11" ry="12" fill="#ffc928" stroke="${BROWN}" stroke-width="3"/>
<path d="M22 35h20M22 41h20" stroke="${BROWN}" stroke-width="3.5"/>
<circle cx="32" cy="23" r="8" fill="#3a2410"/>
<path d="M25 17l-1-7 4.5 3.5L32 8l3.5 5.5L40 10l-1 7z" fill="#ffd23a" stroke="${BROWN}" stroke-width="2" stroke-linejoin="round"/>
</svg>`;
}
