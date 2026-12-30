/*
 * util.js — 공용 유틸 (DOM 비의존: 브라우저와 Node 시뮬레이터가 같이 쓴다)
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.W = 960;
  PK.H = 600;
  PK.PATH_W = 44;

  PK.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  PK.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  PK.lerp = (a, b, t) => a + (b - a) * t;

  // 시드 고정 난수(mulberry32) — 같은 시드면 같은 결과
  PK.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // 받침에 맞는 조사를 붙인다: PK.josa('왕건', '이/가') → '왕건이', PK.josa(72, '은/는') → '72는'
  PK.josa = function (word, pair) {
    const w = String(word), ch = w.charCodeAt(w.length - 1), p = pair.split('/');
    let closed = false;
    if (ch >= 0xac00 && ch <= 0xd7a3) closed = (ch - 0xac00) % 28 !== 0;
    else if (ch >= 48 && ch <= 57) closed = '013678'.indexOf(w[w.length - 1]) >= 0;
    return w + (closed ? p[0] : p[1]);
  };

  PK.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = (h ? String(m).padStart(2, '0') : String(m)), ss = String(s).padStart(2, '0');
    return h ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  };

  // 꺾은선 경로: 진행 거리 d → 좌표
  class Path {
    constructor(pts, idx) {
      this.idx = idx || 0;
      this.pts = pts.map((p) => ({ x: p[0], y: p[1] }));
      this.seg = [];
      this.total = 0;
      for (let i = 0; i < this.pts.length - 1; i++) {
        const a = this.pts[i], b = this.pts[i + 1];
        const len = PK.dist(a.x, a.y, b.x, b.y);
        this.seg.push({ a, b, len, start: this.total });
        this.total += len;
      }
    }
    pos(d) {
      d = PK.clamp(d, 0, this.total);
      for (const s of this.seg) {
        if (d <= s.start + s.len) {
          const t = s.len ? (d - s.start) / s.len : 0;
          return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
        }
      }
      const l = this.pts[this.pts.length - 1];
      return { x: l.x, y: l.y };
    }
    // 가장 가까운 경로 위 점: {x, y, d(진행 거리), dist}
    nearest(px, py) {
      let best = null;
      for (const s of this.seg) {
        const vx = s.b.x - s.a.x, vy = s.b.y - s.a.y, L2 = vx * vx + vy * vy || 1;
        const t = PK.clamp(((px - s.a.x) * vx + (py - s.a.y) * vy) / L2, 0, 1);
        const x = s.a.x + vx * t, y = s.a.y + vy * t, dd = PK.dist(px, py, x, y);
        if (!best || dd < best.dist) best = { x, y, d: s.start + s.len * t, dist: dd };
      }
      return best;
    }
  }
  PK.Path = Path;
})();
