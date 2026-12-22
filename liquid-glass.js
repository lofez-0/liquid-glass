/*!
 * liquid-glass.js — <liquid-glass> 웹 컴포넌트
 * MIT License, Copyright (c) 2026 Lofez
 *
 * 뒤에 있는 화면을 실제로 굴절시키는 유리 패널입니다.
 * 요소 크기에 맞춘 변위 맵(displacement map)을 캔버스로 만들고,
 * SVG 필터(feDisplacementMap)를 backdrop-filter로 걸어 가장자리에서 빛이 휘는 효과를 냅니다.
 *
 * 사용법
 *   <script src="liquid-glass.js"></script>
 *   <liquid-glass refraction="48" blur="1.5" chroma="0.08" bezel="26" saturate="1.6"
 *                 style="--lg-radius: 999px">내용</liquid-glass>
 *
 * 속성
 *   refraction  가장자리에서 배경이 밀리는 최대 거리(px)      기본 40
 *   blur        굴절 전에 거는 가우시안 블러(stdDeviation)   기본 1.5
 *   chroma      색수차 세기(0 ~ 0.3)                         기본 0.06
 *   bezel       굴절이 일어나는 가장자리 폭(px)               기본 24
 *   saturate    배경 채도 배율                               기본 1.6
 *
 * CSS 변수
 *   --lg-radius  모서리 둥글기   --lg-tint  유리 색   --lg-rim  테두리 하이라이트   --lg-shadow  그림자
 *
 * 굴절 필터는 Chromium 계열(Chrome, Edge, Arc, Electron)에서 동작합니다.
 * Safari·Firefox는 backdrop-filter의 url()을 지원하지 않아 블러 유리로 자동 대체됩니다.
 */
(() => {
  // 서버 렌더링(Next.js 등)에서는 브라우저 API가 없으므로 아무것도 하지 않습니다.
  if (typeof window === 'undefined' || !window.customElements) return;
  if (customElements.get('liquid-glass')) return;

  const NS = 'http://www.w3.org/2000/svg';
  const UA = navigator.userAgent;
  const supportsRefraction = /Chrome\/\d+/.test(UA) && !/Firefox\//.test(UA);

  const style = document.createElement('style');
  style.textContent = `
liquid-glass {
  --lg-radius: 28px;
  --lg-tint: rgb(255 255 255 / 0.06);
  --lg-rim: rgb(255 255 255 / 0.7);
  --lg-shadow: 0 12px 32px rgb(0 0 0 / 0.18), 0 2px 6px rgb(0 0 0 / 0.1);
  display: block;
  position: relative;
  isolation: isolate;
  border-radius: var(--lg-radius);
  background: var(--lg-tint);
  box-shadow:
    var(--lg-shadow),
    inset 0 1px 1px rgb(255 255 255 / 0.45),
    inset 0 -1px 1px rgb(255 255 255 / 0.12);
  -webkit-backdrop-filter: blur(14px) saturate(1.7);
  backdrop-filter: blur(14px) saturate(1.7);
}
liquid-glass[hidden] { display: none; }
liquid-glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(135deg, var(--lg-rim), transparent 32%, transparent 68%, var(--lg-rim));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
  z-index: 1;
}
liquid-glass::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(120% 70% at 25% 0%, rgb(255 255 255 / 0.18), transparent 60%);
  pointer-events: none;
  z-index: -1;
}`;
  document.head.appendChild(style);

  let defs = null;
  function getDefs() {
    if (defs && defs.isConnected) return defs;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    defs = document.createElementNS(NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  // 둥근 사각형의 가장자리(bezel) 안쪽에서만 배경을 안쪽으로 끌어오는 변위 맵.
  // R = x 변위, G = y 변위, 128 = 변위 없음.
  const mapCache = new Map();
  function displacementMap(w, h, r, bezel) {
    const key = `${w}x${h}:${r}:${bezel}`;
    const hit = mapCache.get(key);
    if (hit) return hit;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const hx = w / 2;
    const hy = h / 2;
    // bezel이 모서리 반지름보다 넓으면 대각선에서 굴절 방향이 갑자기 바뀌어 이음새가 생깁니다.
    // 굴절 계산에만 더 큰 반지름을 써서 방향이 부드럽게 이어지게 합니다.
    const R = Math.max(r, bezel);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hx;
        const py = y + 0.5 - hy;
        const qx = Math.abs(px) - (hx - R);
        const qy = Math.abs(py) - (hy - R);
        let dist, nx, ny;
        if (qx > 0 && qy > 0) {
          const l = Math.hypot(qx, qy);
          dist = R - l;
          nx = qx / l;
          ny = qy / l;
        } else if (qx > qy) {
          dist = R - qx;
          nx = 1;
          ny = 0;
        } else {
          dist = R - qy;
          nx = 0;
          ny = 1;
        }
        let dx = 0;
        let dy = 0;
        if (dist < bezel) {
          const t = 1 - Math.max(0, dist) / bezel;            // 0: 안쪽 경계, 1: 바깥 테두리
          const mag = 1 - Math.sqrt(1 - t * t);  // 볼록 렌즈처럼 테두리로 갈수록 급격히 휨
          dx = -nx * Math.sign(px) * mag;
          dy = -ny * Math.sign(py) * mag;
        }
        const i = (y * w + x) * 4;
        d[i] = 128 + dx * 127;
        d[i + 1] = 128 + dy * 127;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL();
    if (mapCache.size > 48) mapCache.delete(mapCache.keys().next().value);
    mapCache.set(key, url);
    return url;
  }

  let uid = 0;

  class LiquidGlass extends HTMLElement {
    static supportsRefraction = supportsRefraction;

    static get observedAttributes() {
      return ['refraction', 'blur', 'chroma', 'bezel', 'saturate'];
    }

    connectedCallback() {
      this.toggleAttribute('data-refraction', supportsRefraction);
      if (!supportsRefraction) return;
      this._ro = new ResizeObserver(() => this.refresh());
      this._ro.observe(this);
      this.refresh();
    }

    disconnectedCallback() {
      this._ro?.disconnect();
      this._ro = null;
      cancelAnimationFrame(this._raf);
      this._raf = 0;
      this._filter?.remove();
      this._filter = null;
    }

    attributeChangedCallback() {
      if (this.isConnected) this.refresh();
    }

    /** 크기나 모서리를 CSS로 바꾼 뒤 필터를 다시 만들고 싶을 때 호출합니다. */
    refresh() {
      if (!supportsRefraction || this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = 0;
        this._render();
      });
    }

    _num(name, fallback) {
      const v = parseFloat(this.getAttribute(name));
      return Number.isFinite(v) ? v : fallback;
    }

    _render() {
      if (!this.isConnected) return;
      const w = Math.round(this.offsetWidth);
      const h = Math.round(this.offsetHeight);
      if (!w || !h) return;

      const raw = getComputedStyle(this).borderTopLeftRadius;
      let r = parseFloat(raw) || 0;
      if (raw.trim().endsWith('%')) r = (r / 100) * Math.min(w, h);
      r = Math.round(Math.min(r, w / 2, h / 2));

      const bezel = Math.round(Math.max(1, Math.min(this._num('bezel', 24), Math.min(w, h) / 2)));
      const refraction = Math.max(0, this._num('refraction', 40));
      const blur = Math.max(0, this._num('blur', 1.5));
      const chroma = Math.min(0.5, Math.max(0, this._num('chroma', 0.06)));
      const saturate = Math.max(0, this._num('saturate', 1.6));

      const map = displacementMap(w, h, r, bezel);
      const s = refraction * 2; // 맵 값이 ±0.5 범위이므로 2배
      const disp = (scale, result) =>
        `<feDisplacementMap in="blurred" in2="map" scale="${scale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
      const channels =
        chroma > 0
          ? `${disp(s * (1 + chroma), 'dr')}${disp(s, 'dg')}${disp(s * (1 - chroma), 'db')}
             <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
             <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
             <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
             <feBlend in="r" in2="g" mode="screen" result="rg"/>
             <feBlend in="rg" in2="b" mode="screen"/>`
          : disp(s, 'out');

      const id = `liquid-glass-${++uid}`;
      const filter = document.createElementNS(NS, 'filter');
      filter.setAttribute('id', id);
      filter.setAttribute('x', '0');
      filter.setAttribute('y', '0');
      filter.setAttribute('width', String(w));
      filter.setAttribute('height', String(h));
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      filter.innerHTML = `
        <feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="blurred"/>
        ${channels}`;
      getDefs().appendChild(filter);

      // 필터 id를 바꿔 끼워야 Chromium이 새 필터로 다시 그립니다.
      const old = this._filter;
      this._filter = filter;
      const value = `url(#${id}) saturate(${saturate})`;
      this.style.backdropFilter = value;
      this.style.webkitBackdropFilter = value;
      old?.remove();
    }
  }

  customElements.define('liquid-glass', LiquidGlass);
})();
