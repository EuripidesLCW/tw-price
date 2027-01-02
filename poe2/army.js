// POE2 排兵：截圖辨識（純運算，網頁與 Worker 共用；圖片只在瀏覽器處理）
//   PoeArmy.read(ImageData 或 {width,height,data}, 'enemy'|'mine', units, faces) → { panels:[…] } 或丟出原因
// 做法：用右側 I／II 標記找面板 → 整格和編年史的部隊原圖比對 → 固定字型讀數字 → 左上角階級 → 總戰力驗算（只當輔助）
(function (root) {
  const TM = {"digits": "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", "enemy": "MCklJiQnLCciIxQIMCAcGx4dISEfIg8OKxQKCgkKDA4SGBEPMiMKCggIBwgOGxIKKC0NCwsKCQgMGxIHKDEqDAsLCQgLHRQJKyYlGwwLCQgMGhMLJyIeDw0QCQgOHRYNJycZFB8wFhARIRkPJzcxJjNBJCQdIx0QJykxLihDIBATJR0OIRIXGxwzMBsUKB8NJhYYGBcjJB8eKR0NJxgeIyUjGhsgKSIMKR9PRV9VIxgcIiIPKB1/QnZmJxgZIiERKh57OmRPIRgWHyQSJx53NVpGHRcVHx4QKB50M1dCGBYZIRkPJSFnS1dWGxUdJBkOJBQWFxYXFBYmIx8NIxcSEhIWHC8wJSQMHxQTERAdLTMkLyMOIRYSGBYfKhYTLykPKB0aGxYrGRERLykQGiUXFBkrGx4YKycTHyERDA8XCggSLyUWIhwUDQsLCQcQLSURKikaEgsKCQgNJiQNIywkDQoJCQgOJSIOJSQRDQoJCAgOJR0QJx8PDwwMCQgPKSAOIhQNDw0KCQgQKSENIA0LCwsJCAcPJB4NGQ0MDAsKCQgOJBwRIA0LCwsLCggPJyAVJw4LDQoKCQgQJR0SLhkODQoICQcPIhoMMyQPEAwLCwgPIRcNKCsSEw4MCgkPIRcQJi8pEQ0LCgkPIRsSKCEiHgwLCwgOHxsQJSIfDw8QDQkMGRsSJikdEyExFw8QHBoQKTMuIy9AJiMcIRoOLSotJyNBIBERHhkOIhUXGRkvMR8SHBgOIxkYGRciIiIfHxYNJBweJCUdGBshIhgMJB8pXlkqHBcbHxgNIiEpgGIsIBcXHxgQIyEmdEoiHRcWGxoTIx0hakIeGhYVHRkVIxwdZz0aGBQXIRgWIxseXlEYFBIdJRUVHxcVFhUSERMlIhIWHBYTExESFigpHBERHRISEREdKi0ZFxEUHhISGBkhKBMLGREQIx0cGxUsGQ0LGRIVHSQYFBkpHBoUGBEWICESCg8VCQgLGRERHhsUDAkICAYJFREXISEYEwoIBwUHFxEYHyYfCgkICAYHFxAcHiAKBwgHCAUHFhAWIBsIBgYGBwUHGBEUGRAJCQkICQkLFxEZIx4aGx4gHh4fGgwYJSMgHh0fISEhHA0PGBogFxAPEBUTFRAS", "mine": "Qy8wListMDA4NCwyNBcQDw4ODxAVExUYNxwPBwgHBwYGCAoTNScbCAkLCAgHBwgSKyofCQoMCwoKBwcRHjEpGAoMCwoJBwcSKywwMBIKCwsICAcSLSYiHh8ODAoICAgRKx0kGQ8NEg4JCAkUJyQiFRISMh4OCwoYJC41LCUjSTsiJx0cJCw2LykxPzUVERAdLxonLy4iK0MfDgwbLRQWFh0dHi0sHA4ZMBkdHR8cGyUgHR0aNB0iJiopIx4YGR0cNB8kLT1ENCUZFhkcNyEmN4GhTCweFRUdMiEoMW6OQCshFxIfNiEoLF5zLyUgGBEaMCEmJVlrJCAeGBIZLx8kI1hoIBwcGBIcMyAiHlhkGxsaFRAgLBwgIltwLBgYEhUiLhcYFxUWFxUUDx4oKxkUFhUVFRURIisoKBYVFBIREB8sOjgfKBITEREdCx8tLBwgKBYVEhgdDiImEQodLh4cGhkVGisQDgkdGRwdFhQWKjQeJBcfGSAhEBAOIxQODg4dHyIZEQsLFQwJBwggJBsYEw0MCwoJBwgeKCojFRQNCgsJBwgXIi0uKQ0LCgkKCAcYICchEwwKCQgJCAgYLCAfDQ0LCQkHCAcYKR0ZDRAPDQ0ICAkcKhgQDRAPDAoJCAgcKhAMCwwLCgkJBwgaJgwMCwsLCwgHBwcZJQwNCg0KCwoJCAgaKgwMCgoJCgwJCAgcMg4MCwwKCQsKCAkdNRwODA4JCAkJCAgbNh8XDg4MCwoKBwkbNCceDxEPCwsLCAgaKCogDxIPDAwKCQgcHTAsJBAOCgsKCggbKiQmKRwNCQsKCQgbKx4eGhoOCwwLCQgWJh4lGw4PGBEMCwgSJCUmGRMaOCYVEgwWIi0tJyAiSDgkKR4bMCU1LCQpNjoXEhAZLhcdIiEaIj4qFRAYKBMUExgYGystKRUZKBYZGhwbGyMkIyceKhkeHiMmKSgeISIkKhwlLjE9TT0lHCEiJR0zlV1ouFovIBwfJxwkkU1Jp0AuIRcfKRwklEo7mC0nIRYdKhwhl0Y0lSYjHhYcKhshmkAvkiMfGhQfKRogmkMskiEbFxUlJxkoW1c7aDUXExonIBgYFhsXFxUTEiUqHhUUExYTFRYSJywkJBQTEhERERwpLiwVIhAQDhIkDR8tJg8RJRgRFRkZEiYeCwYRJxkhHBgYHDEUDgkQGx0hFxUTKiseIhcUHCAgDQwOIBEKCAcQHyIcEwoKDwkIBwYQHhkWEg8KCQcHBgYPIiAfFxQKCQgIBgYOGygmIwwLCQgIBgUOHx0ZCAgJCAgHBQULIR0aBwcHBgYHBQYMIRYRBgYFBQUGBQYLHRILCQkJCQkKCgsNKyMjICEhJSQjIiQkKiUjHyAgIyMjJSMi", "siege": "CQkJCQoJCQkJCQoJCQoJCQkJCgkJCQkJCQoLCgoJCQkJCgsJCQkJCQoLDAoICQkJCQsLCgkJCQkJCQkJCQkICQoJCQkJCQgJCgoKCQkJCQkJCgoJCQkJCgsJCQkICQkKDAkHCQkJCQoKCQkJCQgJCQkJCAkUCQkJCQkJChQKCQwMChIWFQ8JCgsKDxESExYXGRcKCAkQFRIREAoQEhMTDwkICQ8SExISECB0FwgJCQkJGHUYCQsKEVN5dEkQCgoRSF1fYHZ6hnIVCA9FXV1dThpPXF1cQw8ID0JcX19bTGeHJhcWFhMLHJAdExwdJWWDb4gkCgkblY2HeHdtX0UPCBV2kXqHhimGeXiQdBUJEV+HnZ2Hco6Ue3l8d1QYKJQyW5iTkqGpm5pnEQgbkzgnJCQiIBsSBxV5gDdoiSuDMjB/eBUICBIkfn4uV6GHeX2fiFxOhquKfZA0LmmNLCUXCQkbnH12d3d6eXZhERV1kHmHjTSHfnyQdBQICAcWeXovg6FoIS+RThkaX6Job5ZkYG6JJVsVCQscnH53d3yejXlhEhZQaGhvlXBqlpBuUBYJCAcWeYFjkX17IFSNIAkKI5IuYJt+lnSLNYMaCgsckikWFieMZR8RDTt0fYKLoIN+jKCKdTwNCQcVeHsxSi2KNoByFQkJG5EnXYk3iWKdeXgXERYokykXFiaMZR8UERlZbY2LZFxmiZt4XhgJCQ8jfYlrZyN/jJUmCgkJG5I1Y34qgDOZmkwVQnJ+o353d3yejHp0UyJUjow3JRclM3OYbBwKD018mZR+Vhxio4MYCAoTK56Pk3s2hTOSiCgbQnJ5hYuAeX+PhXl0W1yMpY+EjyyPhYyolU8REVhuVCEZHyqKk40qFBJPiYVpjHKCi2Wag2FlHB4vcJFUI0uMfjMfExQphjI0kzCUNDKOZRoKCRIUEAsjc490LmqOax4TGxkvhyYjY45zl39yHUyDiFUYChAleY1cEQkbjWRlmTCbZ2WXXxIJCQkICRZ0fk0aCxxfiVUQCBJjbxYXeVYndIpLHnxzJBEKCgoKH2R4Fgkah3h5jiuOe3mPVxIJCQkJCQoXFg4JCQoSGRMKCQkVFQoLFxELFRkQCxgVCgkKCwwKChMWCQkLGhcWGQ0ZFxgaEgoJCQkJCgkICAcICQkICQkJCAgJCQsLCgkIBwgICQoJCQkJCgoKCgoICAkKDAkICQkJCAoLCQkICQkJCwoJCQkJCQkJCQoKCQkJCgwLCgkIBwgJCQoJCQkJCgkJCQoJCAkMDAoJCQkJCQoLCgkI"}
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  // ---- 取樣：來源矩形縮放成 w×h 的 RGB ----
  function crop(im, x0, y0, sw, sh, w, h) {
    const o = new Float32Array(w * h * 3), D = im.data, N = Math.max(1, Math.min(3, Math.ceil(sw / w)))
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let r = 0, g = 0, b = 0
      for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) {
        const X = Math.min(im.width - 1.001, Math.max(0, x0 + (i + (c + .5) / N) * sw / w - .5)), Y = Math.min(im.height - 1.001, Math.max(0, y0 + (j + (a + .5) / N) * sh / h - .5))
        const xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, p = (yi * im.width + xi) * 4, q = p + im.width * 4, A = (1 - fx) * (1 - fy), B = fx * (1 - fy), C = (1 - fx) * fy, E = fx * fy
        r += D[p] * A + D[p + 4] * B + D[q] * C + D[q + 4] * E; g += D[p + 1] * A + D[p + 5] * B + D[q + 1] * C + D[q + 5] * E; b += D[p + 2] * A + D[p + 6] * B + D[q + 2] * C + D[q + 6] * E
      }
      const k = (j * w + i) * 3; o[k] = r / (N * N); o[k + 1] = g / (N * N); o[k + 2] = b / (N * N)
    }
    return { w, h, d: o }
  }
  const gray = c => { const g = new Float32Array(c.w * c.h); for (let i = 0; i < g.length; i++) g[i] = (c.d[i * 3] + c.d[i * 3 + 1] + c.d[i * 3 + 2]) / 3; return g }

  // ---- 找面板：右側 I／II 標記。敵方 II 在上、我方 I 在上，兩種樣本不同，所以前後排跟著標記走 ----
  // 尺寸以 1080p 為準；倍率由 read() 找。font＝數字相對格子的大小（敵方的格子小，字沒有等比縮小）
  const GEO = {
    enemy: { tw: 12, th: 71, dx: -322.5, dy: 3, px: 81.3, py: 70, w: 78, h: 66, top: 'II', font: 1.05 },
    mine: { tw: 12, th: 86, dx: -400, dy: 1.5, px: 101, py: 88, w: 95, h: 81, top: 'I' },
  }
  function norm(t) { const n = t.length, z = new Float32Array(n); let m = 0, s = 0; for (let i = 0; i < n; i++) m += t[i]; m /= n; for (let i = 0; i < n; i++) { const v = t[i] - m; z[i] = v; s += v * v } s = Math.sqrt(s) || 1; for (let i = 0; i < n; i++) z[i] /= s; return z }
  function findStrips(im, side, s, min) {
    const G = GEO[side], W = Math.floor(im.width / s / 2), H = Math.floor(im.height / s / 2), g = gray(crop(im, 0, 0, W * 2 * s, H * 2 * s, W, H)), raw = bytes(TM[side]), hits = []
    const idx = []; for (let k = 0; k < raw.length; k += 3) idx.push(k)
    const zs = norm(idx.map(k => raw[k])), off = idx.map(k => (k / G.tw | 0) * W + k % G.tw), n = idx.length
    const few = idx.map((_, i) => i).filter(i => i % 7 === 0), fz = norm(few.map(i => raw[idx[i]])), fo = few.map(i => off[i]), fn = few.length // 先用少數幾點粗篩，明顯不像的跳過
    for (let y = 0; y + G.th <= H; y++) for (let x = 0; x + G.tw <= W; x++) {
      const b = y * W + x; let a = 0, aa = 0, d = 0
      for (let i = 0; i < fn; i++) { const v = g[b + fo[i]]; a += v; aa += v * v; d += v * fz[i] }
      if (d < .4 * Math.sqrt(Math.max(fn * 9, aa - a * a / fn))) continue
      a = aa = d = 0
      for (let i = 0; i < n; i++) { const v = g[b + off[i]]; a += v; aa += v * v; d += v * zs[i] }
      const sc = d / Math.sqrt(Math.max(n * 9, aa - a * a / n)); if (sc > min) hits.push([sc, x, y])
    }
    hits.sort((p, q) => q[0] - p[0]); const keep = []
    for (const h of hits) if (!keep.some(k => Math.abs(k[1] - h[1]) < 20 && Math.abs(k[2] - h[2]) < 40)) keep.push(h)
    const full = norm(raw) // 全解析度細修
    return keep.slice(0, 6).map(([, x, y]) => { let b = [-1]; for (let dy = -2; dy <= 2; dy += .5) for (let dx = -2; dx <= 2; dx += .5) { const v = norm(gray(crop(im, (x * 2 + dx) * s, (y * 2 + dy) * s, G.tw * 2 * s, G.th * 2 * s, G.tw, G.th))); let d = 0; for (let i = 0; i < v.length; i++) d += v[i] * full[i]; if (d > b[0]) b = [d, x * 2 + dx, y * 2 + dy] } return { score: b[0], x: b[1], y: b[2], s } }).sort((p, q) => q.score - p.score)
  }

  // 縮到約 1/4 粗略看這個倍率有多像，只用來決定先試哪個倍率。base＝先縮好的灰階圖（每個倍率共用），f＝縮了幾倍
  function rough(base, f, side, s) {
    const G = GEO[side], q = 4 * s / f, W = Math.floor(base.w / q) - 1, H = Math.floor(base.h / q) - 1, g = new Float32Array(W * H), raw = bytes(TM[side]), tw = G.tw >> 1, th = G.th >> 1, t = []; let top = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.max(0, (x + .5) * q - .5), Y = Math.max(0, (y + .5) * q - .5), a = X | 0, b = Y | 0, u = X - a, v = Y - b, k = b * base.w + a, d = base.d; g[y * W + x] = (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + base.w] * (1 - u) + d[k + base.w + 1] * u) * v }
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const k = 2 * j * G.tw + 2 * i; t.push((raw[k] + raw[k + 1] + raw[k + G.tw] + raw[k + G.tw + 1]) / 4) }
    const all = t.map((_, k) => k), few = all.filter(k => k % 7 === 0), set = l => [norm(l.map(k => t[k])), l.map(k => (k / tw | 0) * W + k % tw)], [z, zo] = set(all), [f1, fo] = set(few)
    const ncc = (b, z, o) => { let a = 0, aa = 0, d = 0; const n = o.length; for (let i = 0; i < n; i++) { const v = g[b + o[i]]; a += v; aa += v * v; d += v * z[i] } return d / Math.sqrt(Math.max(n * 9, aa - a * a / n)) }
    for (let y = 0; y + th <= H; y++) for (let x = 0; x + tw <= W; x++) { const b = y * W + x; if (ncc(b, f1, fo) > .35) top = Math.max(top, ncc(b, z, zo)) }
    return top
  }

  // ---- 兵種：編年史的 MediumPortrait 就是遊戲格子的原圖，整格直接比對 ----
  const CW = 32, CH = 27
  const SEEN = (() => { const o = []; for (let j = 1; j < CH - 1; j++) for (let i = 1; i < CW - 1; i++) if (!(j < 9 && i < 9) && !(j > 17 && i > 8 && i < 23)) o.push(j * CW + i); return o })() // 避開左上階級、下方數字框
  const pick = c => { const v = new Float32Array(SEEN.length * 3); SEEN.forEach((p, k) => { v[k * 3] = c.d[p * 3]; v[k * 3 + 1] = c.d[p * 3 + 1]; v[k * 3 + 2] = c.d[p * 3 + 2] }); return norm(v) }
  const arts = new WeakMap()
  const art = f => { if (!arts.has(f)) arts.set(f, pick(crop(f, 0, 0, f.width, f.height, CW, CH))); return arts.get(f) }
  // off＝要試的位移（以 1080p 的像素計）；回傳前三名，各帶最吻合的位移 dx、dy
  const NEAR = [], WIDE = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) NEAR.push([x, y])
  for (let y = -9; y <= 9; y += 3) for (let x = -12; x <= 12; x += 3) WIDE.push([x, y])
  function who(im, r, units, faces, off = NEAR) {
    const best = units.map(u => ({ n: u.n, score: -1, dx: 0, dy: 0 })), k = r.w / 95
    for (const [dx, dy] of off) {
      const c = pick(crop(im, r.x + dx * k, r.y + dy * k, r.w, r.h, CW, CH))
      units.forEach((u, i) => { const t = art(faces[u.slug]); let d = 0; for (let q = 0; q < c.length; q++) d += c[q] * t[q]; if (d > best[i].score) best[i] = { n: u.n, score: d, dx, dy } })
    }
    return best.sort((p, q) => q.score - p.score).slice(0, 3)
  }

  // ---- 階級：左上角金色箭頭，用編年史的圖示比對（透明處填這個兵種自己的圖：有些兵左上角本來就很亮）----
  function rank(im, r, faces, face) {
    const k = r.w / 95, got = { regular: -1, veteran: -1, elite: -1 }
    for (const n of [24, 25, 26]) {
      const K = face.width / 95, bg = crop(face, 1.65 * K, 1.8 * K, n * K, n * K, n, n).d, plain = norm(bg)
      const N = n * n, marks = ['veteran', 'elite'].filter(m => faces['_' + m]).map(name => { const f = faces['_' + name], al = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) al.push(f.data[((j + .5) * f.height / n | 0) * f.width * 4 + ((i + .5) * f.width / n | 0) * 4 + 3] / 255); return { name, al, t: crop(f, 0, 0, f.width, f.height, n, n).d } })
      for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) {
        const c = crop(im, r.x + (1 + dx) * k, r.y + (1 + dy) * k, n * k, n * k, n, n)
        const a = norm(c.d); let z = 0; for (let i = 0; i < a.length; i++) z += a[i] * plain[i]; if (z > got.regular) got.regular = z
        for (const { name, al, t } of marks) { const b = norm(t.map((v, i) => v * al[i / 3 | 0] + bg[i] * (1 - al[i / 3 | 0]))); let d = 0; for (let i = 0; i < a.length; i++) d += a[i] * b[i]; if (d > got[name]) got[name] = d }
      }
    }
    // 沒有勾、一個勾、兩個勾三選一。實測 14 張截圖 172 格：最像的都比第二名高 .17 以上
    const [a, b] = Object.entries(got).sort((p, q) => q[1] - p[1])
    return [a[0], a[1] - b[1], a[1] > .6 && a[1] - b[1] > .1]
  }

  // ---- 數字：15×20 的字型樣本；位距、千分位逗號、每個數字的樣本偏移（OFF）都是 65 格真實數字反推的，誤差平均 .06（以放大後的格子為準）----
  const TW = 15, TH = 20, PITCH = 16.05, COMMA = 7.83, OFF = [.2, -1.4, -.3, -1.1, -.3, -.5, .2, 1.4, 1.3, .5]
  const DIG = (() => { const a = new Int8Array(bytes(TM.digits).buffer), o = []; for (let d = 0; d < 10; d++) o.push(norm(a.slice(d * 300, d * 300 + 300))); return o })()
  const red = c => { const o = new Float32Array(c.w * c.h); for (let i = 0; i < o.length; i++) o[i] = c.d[i * 3]; return o } // 紅字：戰力不夠時的需求
  const lum = c => { const o = new Float32Array(c.w * c.h); for (let i = 0; i < o.length; i++) o[i] = Math.min(c.d[i * 3], c.d[i * 3 + 1], c.d[i * 3 + 2]); return o }
  // 某個位置像 0～9 各多少
  function sims(o, W, H, x0, y0) { const v = new Float32Array(300); for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const X = x0 + i, Y = y0 + j; v[j * TW + i] = X < 0 || X >= W || Y < 0 || Y >= H ? 0 : o[Y * W + X] } const z = norm(v); return DIG.map(t => { let s = 0; for (let i = 0; i < 300; i++) s += z[i] * t[i]; return s }) }
  function digitAt(o, W, H, x0, y0) { const s = sims(o, W, H, x0, y0); let g = 0; for (let d = 1; d < 10; d++) if (s[d] > s[g]) g = d; return [s[g], g] }
  function count(im, r) { // 格子下方的數量，置中。整串數字共用同一個左右偏移，各位的位置由位距決定
    const k = r.w / 95, f = k * (r.font ?? 1), o = lum(crop(im, r.x + r.w / 2 - 24 * f, r.y + 66.5 * k - 9 * f, 48 * f, 18 * f, 96, 36)); let best = { score: -1, m: -1, v: null, len: 0 }; const per = {}
    const memo = new Map(), at = (x, y) => { const key = x * 100 + y + 9; if (!memo.has(key)) memo.set(key, sims(o, 96, 36, x, y)); return memo.get(key) }
    let lit = 0; for (let y = 8; y < 28; y++) for (let x = 30; x < 66; x++) lit = Math.max(lit, o[y * 96 + x]); lit = Math.min(120, lit * .55) // 多亮算有字：糊掉的畫面字比較暗
    for (let n = 1; n <= 5; n++) {
      const w = PITCH * n + (n > 3 ? COMMA : 0)
      for (let y = 4; y <= 12; y++) for (let mid = 46; mid <= 51; mid += .5) {
        let t = '', lo = 1, sum = 0, gap = 1, or = null // or＝最不確定的那一位換成次像的數字
        for (let i = 0; i < n; i++) {
          const c = mid - w / 2 + PITCH * (i + .5) + (n > 3 && i >= n - 3 ? COMMA : 0) - TW / 2; let q = -1, g = 0, q2 = -1, g2 = 0
          for (let d = i ? 0 : 1; d < 10; d++) { const x = c + OFF[d], a = x | 0, f = x - a, v = at(a, y)[d] * (1 - f) + at(a + 1, y)[d] * f; if (v > q) { q2 = q; g2 = g; q = v; g = d } else if (v > q2) { q2 = v; g2 = d } }
          t += g; lo = Math.min(lo, q); sum += q; if (q - q2 < gap) { gap = q - q2; or = [i, g2] }
        }
        const m = sum / n; if (!(per[n]?.m >= m)) per[n] = { v: +t, m, score: lo, len: n, gap, or: +(t.slice(0, or[0]) + or[1] + t.slice(or[0] + 1)), y, mid, w }
      }
    }
    // 位數：每一位都夠像的裡面取最長的（中間那幾位單獨看也會很像）；都不夠像就取平均最像的
    const all = Object.values(per), ok = all.filter(p => p.score > (p.len === 5 ? .82 : .68)); best = ok.length ? ok[ok.length - 1] : all.sort((a, b) => b.m - a.m)[0]
    // cut＝緊鄰的左右還有字，可能少讀一位，要使用者確認；數字框剛好放 4 位，所以 4 位以上不用看
    const ink = x0 => { let c = 0; for (let j = 4; j < TH - 3; j++) for (let i = 0; i < 6; i++) if ((o[(best.y + j) * 96 + Math.round(x0) + i] ?? 0) > lit) c++; return c }
    const cut = best.len < 4 && (ink(best.mid - best.w / 2 - 8) > 3 || ink(best.mid + best.w / 2 + 2) > 3)
    return { v: best.v, score: cut ? 0 : best.score, gap: best.gap, or: best.or, cut, alts: cut || !ok.length ? all.filter(p => p.len > best.len && p.score > .5).map(p => p.v) : [] }
  }
  // 五位數放不進數字框，遊戲會折成兩行、字縮小成 .855：10,611 → 上面「10,61」壓在框線上，下面「1」被切掉一半。
  // 只讀得準上面四位；最後一位由總戰力決定（read()）
  function wrapped(im, r) {
    const k = r.w / 95, f = k * (r.font ?? 1) * .855, o = lum(crop(im, r.x + r.w / 2 - 24 * f, r.y + 66.5 * k - 9 * f - 9.6 * k, 48 * f, 18 * f, 96, 36)), w = PITCH * 4 + COMMA
    const memo = new Map(), at = (x, y) => { const key = x * 100 + y; if (!memo.has(key)) memo.set(key, sims(o, 96, 36, x, y)); return memo.get(key) }; let best = { m: -1 }
    for (let y = 2; y <= 14; y++) for (let mid = 42; mid <= 54; mid += .5) {
      let t = '', sum = 0, lo = 1
      for (let i = 0; i < 4; i++) { const c = mid - w / 2 + PITCH * (i + .5) + (i > 1 ? COMMA : 0) - TW / 2; let q = -1, g = 0; for (let d = i ? 0 : 1; d < 10; d++) { const x = c + OFF[d], a = Math.floor(x), v = at(a, y)[d] * (1 - x + a) + at(a + 1, y)[d] * (x - a); if (v > q) { q = v; g = d } } t += g; sum += q; lo = Math.min(lo, q) }
      if (sum / 4 > best.m) best = { m: sum / 4, lo, v: +t }
    }
    return best
  }
  // 一行數字（總戰力、需求）：位置和字級不固定，滑動找最長的一串
  function line(im, x, y, w, h, heights, ink = lum) {
    let best = { v: null, score: 0, sum: 0 }; const all = new Set()
    for (const dh of heights) { // dh＝數字實際高度；樣本裡的數字高約 18
      let mine = { v: null, sum: 0 }; const k = 18 / dh, W = Math.round(w * k), H = Math.round(h * k), o = ink(crop(im, x, y, w, h, W, H))
      for (let yy = -2; yy <= H - TH + 2; yy++) {
        const row = []; for (let i = 0; i <= W - TW; i++) row.push(digitAt(o, W, H, i, yy))
        for (let i = 0; i < row.length; i++) {
          if (row[i][0] < .72) continue
          let t = '' + row[i][1], sum = row[i][0] - .5, lo = row[i][0], at = i
          for (;;) { let q = null; for (let g = 12; g <= 28; g++) { const z = row[at + g], e = z && g - PITCH - OFF[z[1]] + OFF[+t[t.length - 1]]; if (z && z[0] > .72 && Math.min(Math.abs(e), Math.abs(e - COMMA)) <= 2 && (!q || z[0] > q[0])) q = [z[0], z[1], at + g] } if (!q) break; t += q[1]; sum += q[0] - .5; lo = Math.min(lo, q[0]); at = q[2] }
          if (t[0] !== '0' && sum > mine.sum) mine = { v: +t, sum }
          if (t[0] !== '0' && sum > best.sum) best = { v: +t, score: lo, sum }
        }
      }
      if (mine.v !== null) all.add(mine.v)
    }
    return { v: best.v, score: best.score, sum: best.sum, all: [...all] } // all＝各字級的讀數，驗算時任一個吻合就採用
  }
  const ncc = (im, x, y, w, h, tw, th, tm) => { const a = norm(gray(crop(im, x, y, w, h, tw, th))), b = norm(bytes(tm)); let d = 0; for (let i = 0; i < a.length; i++) d += a[i] * b[i]; return d }

  // ---- 組合 ----
  const EMPTY = 45, SURE = .85, GAP = .1
  const dark = (im, r) => { const c = crop(im, r.x + r.w * .05, r.y + r.h * .05, r.w * .9, r.h * .55, 24, 12); let m = 0; for (const v of c.d) m += v / c.d.length; return m < EMPTY }
  function cell(im, r, units, faces) {
    if (r.x < -2 || r.y < -2 || r.x + r.w > im.width + 2 || r.y + r.h > im.height + 2) return null // 格子不在圖裡
    const m = dark(im, r)
    let top = who(im, r, units, faces, [[0, 0]]); if (m && top[0].score < .4) return null // 空格是暗的；有些兵的圖也很暗，所以要再看像不像兵
    if (top[0].score < .9 || top[0].score - top[1].score < .2) top = who(im, r, units, faces); if (top[0].score > .6 && top[0].score < .93) { const k = r.w / 95, z = { ...r, x: r.x + top[0].dx * k, y: r.y + top[0].dy * k }, t = who(im, z, units, faces); if (t[0].score > top[0].score) { top = t; r = z } } // 偏超過 2px 就再找一次
    if (m && top[0].score < .6) return null // 真的兵 0.95 以上，空格 0.4 以下
    // 數字對位置很敏感（偏 1px 就會認錯），預備部隊又比 GEO 偏左約 1px：每格用自己的部隊圖對準。
    // -.65、-.8＝對準時部隊圖本來就有的偏移；對不準（圖不像）就不動
    const face = faces[units.find(u => u.n === top[0].n).slug]; let go = { ...r }
    for (let t = 0; t < 3 && top[0].score >= .8; t++) { const [d, dx, dy] = peak(im, go, face), k = r.w / 95, ex = dx + .65, ey = dy + .8; if (d < .8) { go = { ...r }; break } go = { ...go, x: go.x + ex * k, y: go.y + ey * k }; if (Math.abs(ex) < 1 && Math.abs(ey) < 1) break }
    if (Math.abs(go.x - r.x) < r.w * .06 && Math.abs(go.y - r.y) < r.h * .06) r = go
    const q = count(im, r), two = q.v < 10 || q.score < .6 ? wrapped(im, r) : null
    // 實測：真的折行 .76 以上（縮到 .7 倍再壓縮 .6 左右），真的只有幾隻的 .42 以下
    const wrap = !!two && two.m > .5 && two.lo > .35; if (wrap) Object.assign(q, { v: two.v * 10, score: two.m, gap: 0, cut: false, alts: Array.from({ length: 9 }, (_, i) => two.v * 10 + i + 1) })
    const [rk, rs, rsure] = units.find(u => u.n === top[0]?.n)?.ranked ? rank(im, r, faces, face) : ['regular', 1, true] // 編年史只有部分兵種有階級
    const known = top[0].score >= SURE && top[0].score - top[1].score >= GAP && rsure, solid = known && q.score >= .75 && q.gap >= .12 // known＝兵種和階級確定；solid＝數字也夠清楚（.75：真實截圖都在 .77 以上，太糊而讀錯的多半更低）
    // 給使用者看的原因：哪裡不確定、還可能是什麼
    const why = [wrap && '數量：五位數折成兩行，最後一位看不到，請核對', !(top[0].score >= SURE && top[0].score - top[1].score >= GAP) && `兵種：也可能是${top[1].n}`, !rsure && '階級：看不清楚左上角有幾個勾', !wrap && (q.v === null || q.score < .5 && !q.cut ? '數量：太模糊' : q.cut || q.alts.length ? '數量：可能少讀一位' : (q.score < .75 || q.gap < .12) && (q.or ? `數量：也可能是 ${q.or.toLocaleString('en-US')}` : '數量：不夠清楚'))].filter(Boolean).join('；')
    return { why, wrap, box: r, n: top[0]?.n ?? null, q: q.v, known, qg: q.gap, alts: q.alts, rank: rk, rs, top, qs: q.score, sure: solid && !q.alts.length }
  }
  // 介面大小跟著遊戲畫面高度走。視窗模式擷取到的圖多了標題列、邊框，所以要扣掉常見的高度；差一點點沒關係，fit() 會校正
  const FULL = im => [0, 31, 39, 23].map(d => (im.height - d) / 1080).concat(im.width / 1920).filter(s => s >= .5) // 低於 .5＝裁切圖，不是整個畫面
  // 需求讀到的數字不到總戰力 2/3 的一半＝讀錯（實例：37,419 的需求讀成 1）：總戰力驗算過就用算的，否則當成沒讀到，請使用者填
  const checkNeed = (need, w, match) => need.v >= w / 2 ? need : match ? { ...need, v: w, score: 1 } : { ...need, score: 0 }
  // 找標記的位置和倍率；side＝null 時敵我都找，取比較像的。真的標記倍率差 1% 內有 .97、差 3% 有 .9，不是標記的都在 .55 以下
  function locate(im, side) {
    let best = { score: 0, side, hits: [] }; const t0 = Date.now(), ratio = im.width / im.height
    const go = (s, sides) => { if (im.height / s < 140 || im.width / s < 345) return; for (const d of sides) { const h = findStrips(im, d, s, .6).filter(p => p.score > .8); if ((h[0]?.score ?? 0) > best.score) best = { score: h[0].score, side: d, hits: h } } }
    // 長寬比像螢幕的先當成整個遊戲畫面；裁切圖多半沒有縮放（1）；都不是就整段粗看，從最像的倍率開始仔細找
    const both = side ? [side] : ['enemy', 'mine']
    for (const s of [...(ratio > 1.5 && im.height > 700 ? FULL(im) : []), 1]) if (best.score <= .9) go(s, both)
    if (best.score <= .9) {
      const f = 2, w = im.width / f | 0, h = im.height / f | 0, base = { w, h, d: gray(crop(im, 0, 0, w * f, h * f, w, h)) }
      const list = Array.from({ length: 37 }, (_, i) => .5 * 1.04 ** i).filter(s => im.height / s >= 140 && im.width / s >= 345).flatMap(s => both.map(d => [s, d, rough(base, f, d, s)])).sort((a, b) => b[2] - a[2])
      for (const [s, d] of list) { if (best.score > .9 || Date.now() - t0 > LIMIT) break; go(s, [d]) }
    }
    if (best.hits.length) for (const step of [.02, .01, .004]) { if (best.score > .99) break; const s = best.hits[0].s; for (const v of [1 - step, 1 + step]) go(v * s, [best.side]) }
    return best
  }
  // 倍率差 1%，離標記最遠的格子就偏 4px，數字會讀錯。用各格部隊圖的實際位移反推精確的倍率和位置
  const ART = { enemy: [-.0024, -.87, -.67], mine: [.0018, -.18, -.84] } // 部隊圖和格子座標（GEO）的固定偏差 [比例, x, y]，以 1080p 全螢幕截圖量得
  function fit(im, hits, side, units, faces) {
    const G = GEO[side], B = ART[side], s = hits[0].s, P = []
    for (const h of hits) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        if (P.length >= 8) break
        const X = G.dx + i * G.px, Y = G.dy + j * G.py, R = { x: (h.x + X) * s, y: (h.y + Y) * s, w: G.w * s, h: G.h * s }, k = R.w / 95
        if (dark(im, R)) continue // 空格不用找
        const a = who(im, R, units, faces, WIDE)[0]; if (a.score < .55) continue
        const [d, dx, dy] = peak(im, { ...R, x: R.x + a.dx * k, y: R.y + a.dy * k }, faces[units.find(u => u.n === a.n).slug]); if (d < .85) continue
        P.push([X * s, Y * s, (a.dx + dx) * k - (B[1] + B[0] * X) * s, (a.dy + dy) * k - (B[2] + B[0] * Y) * s])
      }
    }
    if (P.length < 2) return hits
    const mean = i => P.reduce((t, p) => t + p[i], 0) / P.length, [mx, my, ox, oy] = [0, 1, 2, 3].map(mean); let up = 0, dn = 0
    for (const p of P) { up += (p[0] - mx) * (p[2] - ox) + (p[1] - my) * (p[3] - oy); dn += (p[0] - mx) ** 2 + (p[1] - my) ** 2 }
    const b = dn ? up / dn : 0, n = s * (1 + b)
    return hits.map(h => ({ ...h, s: n, x: (h.x * s + ox - b * mx) / n, y: (h.y * s + oy - b * my) / n }))
  }
  // 某一種兵的圖在這格附近最吻合的位置，內插到小數像素
  function peak(im, R, f) {
    const k = R.w / 95, t = art(f), at = (x, y) => { const c = pick(crop(im, R.x + x * k, R.y + y * k, R.w, R.h, CW, CH)); let d = 0; for (let i = 0; i < c.length; i++) d += c[i] * t[i]; return d }
    let b = [-1, 0, 0]; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const d = at(x, y); if (d > b[0]) b = [d, x, y] }
    const [d, x, y] = b, mid = (l, r) => { const q = l - 2 * d + r; return q < 0 ? Math.max(-.5, Math.min(.5, (l - r) / (2 * q))) : 0 }
    return [d, x + mid(at(x - 1, y), at(x + 1, y)), y + mid(at(x, y - 1), at(x, y + 1))]
  }
  // 預備部隊的捲軸（在部隊右邊）：長度＝看得到幾成，位置＝捲到哪裡。看得到的高度 VIEW、軌道都以 1080p 量得
  // ponytail: 假設捲軸沒有最短長度限制（看過 12 排；真的有的話，排數會算少）
  const VIEW = 847
  function scroll(im, h) { // 回傳 { off 捲掉多少, rows 總共幾排 }；沒有捲軸回傳 null
    const H = 858, W = 8, c = crop(im, (h.x + 474) * h.s, (h.y - 2) * h.s, W * h.s, H * h.s, W, H), on = []
    for (let y = 0; y < H; y++) { let m = -99; for (let x = 0; x < W; x++) { const p = (y * W + x) * 3; m = Math.max(m, c.d[p + 1] - c.d[p + 2]) } on.push(m > 9) } // 捲軸是金色的（綠比藍多；旁邊的紅色花邊不會）
    let a = 0, b = 0, s = 0, miss = 0; for (let y = 0; y < H; y++) { if (on[y]) { if (y - s + 1 - miss > b - a) { a = s; b = y + 1 } miss = 0 } else if (++miss > 6) s = y + 1 }
    if (b - a < 40) return null
    const all = VIEW * VIEW / (b - a), rows = Math.round((all + 7) / GEO.mine.py)
    return { off: Math.max(0, (a - 1) * all / VIEW), rows, slack: 4 + 2 * all / VIEW }
  }
  const LIMIT = 15000 // 找倍率最多幾毫秒
  function read(im, side, units, faces) {
    const at = locate(im, side), TEAM = 224.3; let hits = at.hits
    if (!hits.length) throw new Error(side ? side === 'enemy' ? '找不到敵方面板：請開到遠征節點，讓敵方 8 格都看得到' : '找不到我方面板：請開到軍隊管理畫面' : '畫面裡找不到部隊。請開到遠征節點（敵方）或軍隊管理（我方）再讀一次')
    side = at.side; const G = GEO[side]
    if (side === 'enemy') hits = hits.slice(0, 1); else hits.sort((a, b) => a.y - b.y)
    for (let t = 0; t < 2; t++) { const old = hits; hits = fit(im, hits, side, units, faces); if (Math.abs(hits[0].s / old[0].s - 1) < .002) break }
    const P = Object.fromEntries(units.map(u => [u.n, u.power]))
    const rect = (h, dx, dy, i, j) => ({ x: (h.x + dx + i * G.px) * h.s, y: (h.y + dy + j * G.py) * h.s, w: G.w * h.s, h: G.h * h.s, font: G.font })
    // 我方四隊的間距固定。整個遊戲畫面時可由位置得知是第幾隊；裁切過的圖就當第一個是「你的軍隊」
    const whole = h => { const d = im.height / h.s - 1080; return d > -6 && d < 60 }
    const nth = h => { const y0 = whole(h) ? 132 + Math.max(0, im.height / h.s - 1080) : hits[0].y; return Math.round((h.y - y0) / TEAM) }
    const panels = hits.map(h => {
      const rows = [0, 1].map(j => [0, 1, 2, 3].map(i => cell(im, rect(h, G.dx, G.dy, i, j), units, faces)))
      const p = { [G.top]: rows[0], [G.top === 'I' ? 'II' : 'I']: rows[1], found: +h.score.toFixed(3) }
      if (side === 'mine') p.team = nth(h)
      if (side === 'enemy') {
        p.power = line(im, (h.x - 155) * h.s, (h.y - 31) * h.s, 105 * h.s, 24 * h.s, [8.6, 9, 9.3, 9.6].map(v => v * h.s))
        p.siege = Math.max(...[-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => ncc(im, (h.x - 158 + a) * h.s, (h.y + 194 + b) * h.s, 54 * h.s, 18 * h.s, 54, 18, TM.siege)))) > .8
        const dy = p.siege ? 0 : -36 // 沒有攻城兵器那一行時的位置還沒有截圖可驗證，兩處都試
        // 六位數比較寬，往左多看一點；戰力夠是白字，不夠是紅字；左邊多一個資源框時（玩家的要塞）整個右移 52
        const got = [...new Set([0, dy])].flatMap(d => [0, 52].flatMap(dx => [lum, red].map(ink => line(im, (h.x - 170 + dx) * h.s, (h.y + 226 + d) * h.s, 66 * h.s, 24 * h.s, [8.6, 9, 9.3, 9.6].map(v => v * h.s), ink))))
        p.need = { ...got.sort((a, b) => b.sum - a.sum)[0], all: got.flatMap(g => g.all) }
      } else p.power = line(im, (h.x - 70) * h.s, (h.y - 27) * h.s, 66 * h.s, 26 * h.s, [8.6, 9, 9.3, 9.6, 11.2, 11.6].map(v => v * h.s))
      const cs = [...p.I, ...p.II].filter(Boolean), total = () => cs.reduce((a, c) => a + c.q * (P[c.n] ?? 0), 0)
      p.sum = total()
      if (![...p.I, ...p.II].some(Boolean) && !(p.power.v >= 100 && p.power.score > .8)) p.power = { v: 0, score: 1, all: [0] } // 整隊空的
      // 驗算：總戰力吻合，或需求剛好是總戰力的 2/3（敵方；6 張截圖都是，無條件捨去）
      // near＝只漏讀頭尾一位（1 很細，37,071 會讀成 3707、7071）：單獨不算驗算過，只是不拿它來懷疑每一格
      const near = (all, t) => t >= 1e4 && all.some(v => { const a = String(v), b = String(t); return a.length === b.length - 1 && (b.startsWith(a) || b.endsWith(a)) }), want = t => Math.floor(t * 2 / 3)
      const noise = v => v * 20 < p.sum; if (noise(p.power.v)) p.power = { ...p.power, score: 0, all: p.power.all.filter(v => !noise(v)) } // 比加總少兩位數以上＝沒截到總戰力，讀到的是雜訊（漏讀一位、或某一格多讀一位都不會差這麼多）
      const all = p.power.all, need = p.need?.all ?? [], exact = t => all.includes(t), good = t => exact(t) || t >= 1e4 && need.includes(want(t)) || near(all, t) && near(need, want(t))
      p.match = good(p.sum); if (p.match) { for (const c of cs) if (c.known) c.sure = true } // 總和吻合：數字等於驗算過，只看兵種和階級確不確定
      else if (all.length) { // 總和不符：換成較長的讀數試試，剛好一組吻合才採用，只標紅換過的；都不吻合就整隊標紅。總戰力沒讀到就維持各格自己的判斷
        const find = ok => { const fits = []; (function go(i, sum, pick) { if (fits.length > 1) return; if (i === cs.length) { if (sum && ok(sum)) fits.push(pick); return } for (const q of new Set([cs[i].q, ...cs[i].alts])) go(i + 1, sum + q * (P[cs[i].n] ?? 0), [...pick, q]) })(0, 0, []); return fits }
        let fits = find(exact); if (!fits.length) fits = find(good)
        if (fits.length === 1) { cs.forEach((c, i) => { c.sure = c.known && (c.wrap || c.q === fits[0][i]); if (c.q !== fits[0][i] && !c.wrap) c.why = `數量：原本讀到 ${c.q}，依總戰力改的`; c.q = fits[0][i] }); p.sum = total(); p.match = true }
        else if (near(all, p.sum)) p.power.v = p.sum
        else if (!all.some(v => { const d = v - p.sum, z = cs.filter(c => c.wrap); return z.length > 1 && d >= 0 && d <= z.reduce((a, c) => a + 9 * P[c.n], 0) })) for (const c of cs) { c.sure = false; c.why ||= '加總和畫面上的總戰力不合，這隊有某一格讀錯' } // 兩格以上折行：只差在看不到的那幾位，只標紅那幾格
      }
      if (p.match) { p.power.v = p.sum; const w = want(p.sum); if (need.includes(w) || near(need, w)) p.need = { ...p.need, v: w, score: 1 } } // 需求也可能漏讀一位
      if (p.need) p.need = checkNeed(p.need, want(p.power.score ? p.power.v : p.sum), p.match)
      return p
    })
    if (side === 'mine') { // 預備部隊：在第一個面板右邊，同樣的格子，往下排
      // 超過 9 排會有捲軸：由捲軸算出畫面最上面是第幾排，每格記下它在整份名單的位置 at，捲動後再讀一次就能接起來
      const h = { ...hits[0], y: hits[0].y - panels[0].team * TEAM }, res = [], bar = scroll(im, h), first = bar ? Math.ceil((bar.off - 6) / G.py) : 0
      let dy = G.dy + (bar ? first * G.py - bar.off : 0); const row = j => [0, 1, 2, 3].map(i => rect(h, 61, dy, i, j))
      if (bar) { // 捲軸 1px＝畫面好幾 px，用部隊圖對準
        const at = dy; let top = [-1, at]; for (let d = 0; d <= bar.slack; d += 3) for (const e of d ? [-d, d] : [0]) { dy = at + e; const v = [...row(2), ...row(4)].reduce((a, r) => a + who(im, r, units, faces, [[0, 0]])[0].score, 0); if (v > top[0]) top = [v, dy] }
        dy = top[1]
      }
      for (let j = 0; j < 9 && dy + j * G.py + G.h < VIEW + 6; j++) res.push(...row(j).map(r => cell(im, r, units, faces)))
      if (!res.some(c => c?.top[0].score > .8)) res.length = 0 // 沒有一格像兵＝這個畫面右邊不是預備部隊（例如戰場、招募）
      const rows = res.length && bar ? bar.rows : 0, last = rows ? (rows - 1) * 4 : first * 4 // 最後一排後面可以是空的
      while (res.length && !res[res.length - 1] && first * 4 + res.length > last + 1) res.pop() // 部隊是連續排的：中間有缺＝被擋住了
      res.forEach((c, i) => { if (c) c.at = first * 4 + i }); const holes = res.flatMap((c, i) => c ? [] : [first * 4 + i])
      return { side, panels, reserve: res.filter(Boolean), rows, holes, seen: rows ? Array.from({ length: Math.ceil(res.length / 4) }, (_, j) => first + j) : [], gap: holes.length > 0, guess: panels.length < 4 && !whole(hits[0]), hidden: [0, 1, 2, 3].filter(t => !panels.some(p => p.team === t)) } // hidden＝沒看到的隊伍（常是滑鼠提示框擋住）；gap＝預備部隊中間有缺（holes＝哪幾格）；rows＝總共幾排（0＝沒有捲軸，全都在畫面上）；seen＝這次讀到第幾排；guess＝圖片裁切過，第幾隊是猜的
    }
    return { side, panels }
  }
  const api = { read, GEO, cell, checkNeed }
  if (typeof module !== 'undefined') module.exports = api; else root.PoeArmy = api
})(typeof self !== 'undefined' ? self : this)
