// coffee-loading-achenan
// An animated coffee cup that fills up while your page loads.
// No dependencies. Works as a custom element <coffee-loader> or with createCoffeeLoader().

const CSS = `
:host { display: inline-grid; justify-items: center; gap: 6px; color: var(--coffee-text, #F3EDE2);
  font: 600 13px/1.3 var(--coffee-font, system-ui, sans-serif); letter-spacing: .14em; text-transform: uppercase; }
svg { width: var(--coffee-size, 120px); height: auto; overflow: visible; }
.steam path { fill: none; stroke: var(--coffee-steam, rgba(243,237,226,.55)); stroke-width: 3; stroke-linecap: round;
  stroke-dasharray: 30 60; animation: steam 2.4s linear infinite; opacity: 0; }
.steam path:nth-child(2) { animation-delay: .8s; } .steam path:nth-child(3) { animation-delay: 1.6s; }
@keyframes steam { 0% { stroke-dashoffset: 0; opacity: 0; } 20% { opacity: 1; } 100% { stroke-dashoffset: -90; opacity: 0; } }
.liquid { transition: transform .5s cubic-bezier(.3,.7,.3,1); }
.wave { animation: wave 2.2s ease-in-out infinite alternate; }
@keyframes wave { from { transform: translateX(-12px); } to { transform: translateX(0); } }
.bean { transform-origin: 60px 60px; animation: spin 6s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.pct { font-variant-numeric: tabular-nums; opacity: .75; }
:host([done]) .steam path { animation-duration: 1.2s; }
@media (prefers-reduced-motion: reduce) { .steam path, .wave, .bean { animation: none; } .steam path { opacity: .5; } .liquid { transition: none; } }
`;

const SVG = `
<svg viewBox="0 0 120 130" role="img" aria-hidden="true">
  <defs>
    <clipPath id="cup"><path d="M22 44 h70 l-6 62 a12 12 0 0 1 -12 10 h-34 a12 12 0 0 1 -12 -10 z"/></clipPath>
  </defs>
  <g class="steam"><path d="M44 36 c-8 -8 8 -14 0 -22 s8 -14 0 -22"/><path d="M58 36 c-8 -8 8 -14 0 -22 s8 -14 0 -22"/><path d="M72 36 c-8 -8 8 -14 0 -22 s8 -14 0 -22"/></g>
  <g clip-path="url(#cup)">
    <rect x="0" y="0" width="120" height="130" fill="var(--coffee-cup-inside, #2a1c14)"/>
    <g class="liquid" style="transform: translateY(72px)">
      <g class="wave"><path d="M0 44 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v90 h-120 z" fill="var(--coffee-color, #6F4A2E)"/>
      <path d="M0 44 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v4 h-120 z" fill="var(--coffee-foam, #C89B6D)"/></g>
    </g>
  </g>
  <path d="M22 44 h70 l-6 62 a12 12 0 0 1 -12 10 h-34 a12 12 0 0 1 -12 -10 z" fill="none" stroke="var(--coffee-cup, #F3EDE2)" stroke-width="4" stroke-linejoin="round"/>
  <path d="M91 56 h6 a12 12 0 0 1 0 24 h-9" fill="none" stroke="var(--coffee-cup, #F3EDE2)" stroke-width="4" stroke-linecap="round"/>
  <path d="M12 122 h90" stroke="var(--coffee-cup, #F3EDE2)" stroke-width="4" stroke-linecap="round"/>
</svg>
<div class="label" part="label"></div>
<div class="pct" part="percent"></div>`;

export class CoffeeLoader extends HTMLElement {
  static get observedAttributes() { return ['progress', 'label']; }
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>${SVG}`;
    this._liquid = root.querySelector('.liquid');
    this._label = root.querySelector('.label');
    this._pct = root.querySelector('.pct');
  }
  connectedCallback() {
    this.setAttribute('role', 'progressbar');
    this.setAttribute('aria-valuemin', '0');
    this.setAttribute('aria-valuemax', '100');
    this._render();
  }
  attributeChangedCallback() { if (this.isConnected) this._render(); }
  get progress() { return Math.max(0, Math.min(1, parseFloat(this.getAttribute('progress')) || 0)); }
  set progress(v) { this.setAttribute('progress', String(v)); }
  _render() {
    const p = this.progress, label = this.getAttribute('label') ?? 'Café en préparation';
    // empty cup: liquid pushed 72px down; full cup: 4px down
    this._liquid.style.transform = `translateY(${72 - p * 68}px)`;
    this._label.textContent = label;
    this._pct.textContent = Math.round(p * 100) + ' %';
    this.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    this.setAttribute('aria-label', label);
    this.toggleAttribute('done', p >= 1);
  }
}
if (!customElements.get('coffee-loader')) customElements.define('coffee-loader', CoffeeLoader);

/**
 * Show a full-screen coffee loader.
 * const loader = createCoffeeLoader({ label: 'Chargement…' });
 * loader.setProgress(0.5);   // 0 to 1
 * loader.done();             // fills the cup, then fades away
 * Options: target (element, default document.body), label, background, auto (true: fills slowly by itself)
 */
export function createCoffeeLoader({ target = document.body, label, background = '#070B16', auto = true } = {}) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:${background};transition:opacity .6s`;
  const el = document.createElement('coffee-loader');
  if (label) el.setAttribute('label', label);
  wrap.appendChild(el); target.appendChild(wrap);
  let p = 0, timer = null;
  // without real progress, creep towards 90 % so the user sees it moving
  if (auto) timer = setInterval(() => { p += (0.9 - p) * 0.06; el.progress = p; }, 120);
  return {
    element: el,
    setProgress(v) { p = v; el.progress = v; },
    done() {
      clearInterval(timer); el.progress = 1;
      setTimeout(() => { wrap.style.opacity = '0'; setTimeout(() => wrap.remove(), 650); }, 450);
    },
  };
}
