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
  // 尺寸以 1080p 為準；倍率由 read() 找
  const GEO = {
    enemy: { tw: 12, th: 71, dx: -322.5, dy: 3, px: 81.3, py: 70, w: 78, h: 66, top: 'II' },
    mine: { tw: 12, th: 86, dx: -400, dy: 1.5, px: 101, py: 88, w: 95, h: 81, top: 'I' },
  }
  function norm(t) { const n = t.length, z = new Float32Array(n); let m = 0, s = 0; for (let i = 0; i < n; i++) m += t[i]; m /= n; for (let i = 0; i < n; i++) { const v = t[i] - m; z[i] = v; s += v * v } s = Math.sqrt(s) || 1; for (let i = 0; i < n; i++) z[i] /= s; return z }
  function findStrips(im, side, s, min) {
    const G = GEO[side], W = Math.floor(im.width / s / 2), H = Math.floor(im.height / s / 2), g = gray(crop(im, 0, 0, W * 2 * s, H * 2 * s, W, H)), raw = bytes(TM[side]), hits = []
    const idx = []; for (let k = 0; k < raw.length; k += 3) idx.push(k)
    const zs = norm(idx.map(k => raw[k])), off = idx.map(k => (k / G.tw | 0) * W + k % G.tw), n = idx.length
    for (let y = 0; y + G.th <= H; y++) for (let x = 0; x + G.tw <= W; x++) {
      const b = y * W + x; let a = 0, aa = 0, d = 0
      for (let i = 0; i < n; i++) { const v = g[b + off[i]]; a += v; aa += v * v; d += v * zs[i] }
      const sc = d / Math.sqrt(Math.max(n * 9, aa - a * a / n)); if (sc > min) hits.push([sc, x, y])
    }
    hits.sort((p, q) => q[0] - p[0]); const keep = []
    for (const h of hits) if (!keep.some(k => Math.abs(k[1] - h[1]) < 20 && Math.abs(k[2] - h[2]) < 40)) keep.push(h)
    const full = norm(raw) // 全解析度細修
    return keep.slice(0, 6).map(([, x, y]) => { let b = [-1]; for (let dy = -2; dy <= 2; dy += .5) for (let dx = -2; dx <= 2; dx += .5) { const v = norm(gray(crop(im, (x * 2 + dx) * s, (y * 2 + dy) * s, G.tw * 2 * s, G.th * 2 * s, G.tw, G.th))); let d = 0; for (let i = 0; i < v.length; i++) d += v[i] * full[i]; if (d > b[0]) b = [d, x * 2 + dx, y * 2 + dy] } return { score: b[0], x: b[1], y: b[2], s } }).sort((p, q) => q.score - p.score)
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

  // ---- 階級：左上角金色箭頭，用編年史的圖示比對（透明處以格子平均色填）----
  const RANK_MIN = .65
  function rank(im, r, faces) {
    const k = r.w / 95, got = { veteran: -1, elite: -1 }
    for (const name of ['veteran', 'elite']) {
      const f = faces['_' + name]; if (!f) continue
      for (const n of [24, 25, 26]) {
        const t = crop(f, 0, 0, f.width, f.height, n, n), al = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) al.push(f.data[((j + .5) * f.height / n | 0) * f.width * 4 + ((i + .5) * f.width / n | 0) * 4 + 3] / 255)
        for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) {
          const c = crop(im, r.x + (1 + dx) * k, r.y + (1 + dy) * k, n * k, n * k, n, n), m = [0, 0, 0], N = n * n
          for (let i = 0; i < N * 3; i++) m[i % 3] += c.d[i] / N
          const a = norm(c.d), b = norm(t.d.map((v, i) => v * al[i / 3 | 0] + m[i % 3] * (1 - al[i / 3 | 0]))); let d = 0; for (let i = 0; i < a.length; i++) d += a[i] * b[i]
          if (d > got[name]) got[name] = d
        }
      }
    }
    // 實測（有階級的兵種）：有圖示 0.79 以上、沒有的 0.49 以下，落在中間才請使用者確認
    // 老兵（一個勾）的菁英分數總是低 0.2 以上；菁英的上面那個勾也像老兵，兩個分數會很近，所以差不多時就是菁英
    const e = got.elite - got.veteran, n = e > -.08 ? 'elite' : 'veteran', hi = got[n]
    if (e > .1 && hi > .55) return ['elite', hi, true] // 明顯比較像兩個勾：深色兵種（邪教射手）只有 .67，但比一個勾高 .22；沒有勾的最高 .37、一個勾的都是負的
    return hi > RANK_MIN ? [n, hi, hi > .7 && (e > -.02 || e < -.14)] : ['regular', hi, hi < .6]
  }

  // ---- 數字：15×20 的字型樣本；位距 18、千分位逗號多 4.5（都以放大後的格子為準）----
  const TW = 15, TH = 20, PITCH = 18, COMMA = 4.5
  const DIG = (() => { const a = new Int8Array(bytes(TM.digits).buffer), o = []; for (let d = 0; d < 10; d++) o.push(norm(a.slice(d * 300, d * 300 + 300))); return o })()
  const lum = c => { const o = new Float32Array(c.w * c.h); for (let i = 0; i < o.length; i++) o[i] = Math.min(c.d[i * 3], c.d[i * 3 + 1], c.d[i * 3 + 2]); return o }
  function digitAt(o, W, H, x0, y0) { const v = new Float32Array(300); for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const X = x0 + i, Y = y0 + j; v[j * TW + i] = X < 0 || X >= W || Y < 0 || Y >= H ? 0 : o[Y * W + X] } const z = norm(v); let q = -1, g = 0, q2 = -1, g2 = 0; for (let d = 0; d < 10; d++) { let s = 0; const t = DIG[d]; for (let i = 0; i < 300; i++) s += z[i] * t[i]; if (s > q) { q2 = q; g2 = g; q = s; g = d } else if (s > q2) { q2 = s; g2 = d } } return [q, g, q - q2, g2] }
  function count(im, r) { // 格子下方的數量，置中
    const k = r.w / 95, o = lum(crop(im, r.x + r.w / 2 - 24 * k, r.y + 57.5 * k, 48 * k, 18 * k, 96, 36)); let best = { score: -1, m: -1, v: null, len: 0 }; const per = {}
    const memo = new Map(), at = (x, y) => { const key = x * 100 + y + 9; if (!memo.has(key)) memo.set(key, digitAt(o, 96, 36, x, y)); return memo.get(key) }
    let lit = 0; for (let y = 8; y < 28; y++) for (let x = 30; x < 66; x++) lit = Math.max(lit, o[y * 96 + x]); lit = Math.min(120, lit * .55) // 多亮算有字：糊掉的畫面字比較暗
    for (let n = 1; n <= 5; n++) {
      const tot = PITCH * n + (n > 3 ? COMMA : 0)
      for (let y = 3; y <= 12; y++) {
        // 兩側緊鄰處還有字＝位數猜太少（464 只看中間會像 6）
        // 數字框剛好放 4 位。3 位數的兩側已經碰到框邊和部隊圖，有亮點不代表有字，所以還要長得像數字（框邊的直線像 1，約 .59）。不能再往內找，會碰到自己的最後一位
        const near = sg => { let q = 0; for (let dy = -1; dy <= 1; dy++) for (let d = -3; d <= 3; d++) q = Math.max(q, at(Math.round(48 + sg * (tot / 2 + 9 - d) - TW / 2), y + dy)[0]); return q > .7 }
        const ink = x0 => { let c = 0; for (let j = 4; j < TH - 3; j++) for (let i = 0; i < 6; i++) if ((o[(y + j) * 96 + x0 + i] ?? 0) > lit) c++; return c }
        const side = (x0, sg) => { const c = ink(x0); return n === 3 && c > 3 && !near(sg) ? 0 : c }, L = n < 4 ? side(Math.round(48 - tot / 2 - 9), -1) : 9, R = n < 4 ? side(Math.round(48 + tot / 2 + 3), 1) : 9
        if (n < 4 && L > 3 && R > 3) continue
        let t = '', lo = 1, sum = 0, gap = 1, or = null // or＝最不確定的那一位換成次像的數字
        for (let i = 0; i < n; i++) { const c = Math.round(48 - tot / 2 + PITCH * (i + .5) + (n > 3 && i >= n - 3 ? COMMA : 0) - TW / 2); let q = [-1, 0]; for (let dy = -1; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++) { const z = at(c + dx, y + dy); if (z[0] > q[0]) q = z } t += q[1]; lo = Math.min(lo, q[0]); if (q[2] < gap) { gap = q[2]; or = [i, q[3]] } sum += q[0] }
        if (t[0] !== '0' && !(per[n]?.score >= lo)) per[n] = { v: +t, score: lo, len: n }
        // 位數越多越可信：中間那一位單獨看也會很像，所以只要每一位都夠像就取較長的
        const ok = lo > (n === 5 ? .82 : .7), m = sum / n; if (t[0] !== '0' && (ok ? n > best.len || (n === best.len && m > best.m) : !best.len && m > best.m)) best = { score: lo, m, v: +t, len: ok ? n : 0, gap, or: or && +(t.slice(0, or[0]) + or[1] + t.slice(or[0] + 1)), alone: L + R === 0, cut: n < 4 && (L > 3 || R > 3) }
      }
    }
    // alts＝更長、但不夠像的讀數：有的話就不能確定位數沒少讀
    // alone＝兩側完全沒有字，位數就是確定的；cut＝有一側還有字，可能少讀一位，要使用者確認
    return { v: best.v, score: best.cut ? 0 : best.score, gap: best.gap ?? 0, or: best.or, cut: best.cut, alts: best.alone ? [] : Object.values(per).filter(p => p.len > best.len && p.score > (p.len === 5 ? .7 : .5)).map(p => p.v) }
  }
  // 一行數字（總戰力、需求）：位置和字級不固定，滑動找最長的一串
  function line(im, x, y, w, h, heights) {
    let best = { v: null, score: 0, sum: 0 }; const all = new Set()
    for (const dh of heights) { // dh＝數字實際高度；樣本裡的數字高約 18
      let mine = { v: null, sum: 0 }; const k = 18 / dh, W = Math.round(w * k), H = Math.round(h * k), o = lum(crop(im, x, y, w, h, W, H))
      for (let yy = -2; yy <= H - TH + 2; yy++) {
        const row = []; for (let i = 0; i <= W - TW; i++) row.push(digitAt(o, W, H, i, yy))
        for (let i = 0; i < row.length; i++) {
          if (row[i][0] < .72) continue
          let t = '' + row[i][1], sum = row[i][0] - .5, lo = row[i][0], at = i
          for (;;) { let q = null; for (let g = 15; g <= 25; g++) { const z = row[at + g]; if (z && z[0] > .72 && (!q || z[0] > q[0])) q = [z[0], z[1], at + g] } if (!q) break; t += q[1]; sum += q[0] - .5; lo = Math.min(lo, q[0]); at = q[2] }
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
  function cell(im, r, units, faces) {
    if (r.x < -2 || r.y < -2 || r.x + r.w > im.width + 2 || r.y + r.h > im.height + 2) return null // 格子不在圖裡
    const c = crop(im, r.x + r.w * .05, r.y + r.h * .05, r.w * .9, r.h * .55, 24, 12); let m = 0; for (const v of c.d) m += v / c.d.length
    if (m < EMPTY && who(im, r, units, faces, [[0, 0]])[0].score < .4) return null // 空格是暗的；有些兵的圖也很暗，所以要再看像不像兵
    let top = who(im, r, units, faces); if (top[0].score > .6 && top[0].score < .93) { const k = r.w / 95, z = { ...r, x: r.x + top[0].dx * k, y: r.y + top[0].dy * k }, t = who(im, z, units, faces); if (t[0].score > top[0].score) { top = t; r = z } } // 偏超過 2px 就再找一次
    if (m < EMPTY && top[0].score < .6) return null // 真的兵 0.95 以上，空格 0.4 以下
    // 數字對位置很敏感（偏 1px 就會認錯），預備部隊又比 GEO 偏左約 1px：每格用自己的部隊圖對準。
    // -.65、-.8＝對準時部隊圖本來就有的偏移；對不準（圖不像）就不動
    const face = faces[units.find(u => u.n === top[0].n).slug]; let go = { ...r }
    for (let t = 0; t < 3 && top[0].score >= .8; t++) { const [d, dx, dy] = peak(im, go, face), k = r.w / 95, ex = dx + .65, ey = dy + .8; if (d < .8) { go = { ...r }; break } go = { ...go, x: go.x + ex * k, y: go.y + ey * k }; if (Math.abs(ex) < 1 && Math.abs(ey) < 1) break }
    if (Math.abs(go.x - r.x) < r.w * .06 && Math.abs(go.y - r.y) < r.h * .06) r = go
    const q = count(im, r)
    const [rk, rs, rsure] = units.find(u => u.n === top[0]?.n)?.ranked ? rank(im, r, faces) : ['regular', 1, true] // 編年史只有部分兵種有階級
    const known = top[0].score >= SURE && top[0].score - top[1].score >= GAP && rsure, solid = known && q.score >= .75 && q.gap >= .12 // known＝兵種和階級確定；solid＝數字也夠清楚（.75：真實截圖都在 .77 以上，太糊而讀錯的多半更低）
    // 給使用者看的原因：哪裡不確定、還可能是什麼
    const why = [!(top[0].score >= SURE && top[0].score - top[1].score >= GAP) && `兵種：也可能是${top[1].n}`, !rsure && '階級：看不清楚左上角有幾個勾', q.v === null || q.score < .5 && !q.cut ? '數量：太模糊' : q.cut || q.alts.length ? '數量：可能少讀一位' : (q.score < .75 || q.gap < .12) && (q.or ? `數量：也可能是 ${q.or.toLocaleString('en-US')}` : '數量：不夠清楚')].filter(Boolean).join('；')
    return { why, box: r, n: top[0]?.n ?? null, q: q.v, known, qg: q.gap, alts: q.alts, rank: rk, rs, top, qs: q.score, sure: solid && !q.alts.length }
  }
  // 介面大小跟著遊戲畫面高度走。視窗模式擷取到的圖多了標題列、邊框，所以要扣掉常見的高度；差一點點沒關係，fit() 會校正
  const FULL = im => [0, 31, 39, 23].map(d => (im.height - d) / 1080).concat(im.width / 1920).filter(s => s >= .5) // 低於 .5＝裁切圖，不是整個畫面
  // 需求讀到的數字不到總戰力 2/3 的一半＝讀錯（實例：37,419 的需求讀成 1）：總戰力驗算過就用算的，否則當成沒讀到，請使用者填
  const checkNeed = (need, w, match) => need.v >= w / 2 ? need : match ? { ...need, v: w, score: 1 } : { ...need, score: 0 }
  const COMMON = [1, 4 / 3, 2, 5 / 6, 2 / 3]
  // side＝null：自動分辨敵方／我方。同一倍率兩邊都找，先吻合的算；都不夠吻合才各讀一次，取兵種比較像的
  function which(im) {
    for (const s of [...FULL(im), ...COMMON]) { if (im.height / s < 200 || im.width / s < 345) continue; const [e, m] = ['enemy', 'mine'].map(d => findStrips(im, d, s, .6)[0]?.score ?? 0); if (Math.max(e, m) >= .985) return e > m ? 'enemy' : 'mine' }
    return null
  }
  // 倍率差 1%，離標記最遠的格子就偏 4px，數字會讀錯。用各格部隊圖的實際位移反推精確的倍率和位置
  const ART = { enemy: [-.0024, -.87, -.67], mine: [.0018, -.18, -.84] } // 部隊圖和格子座標（GEO）的固定偏差 [比例, x, y]，以 1080p 全螢幕截圖量得
  function fit(im, hits, side, units, faces) {
    const G = GEO[side], B = ART[side], s = hits[0].s, P = []
    for (const h of hits) { if (P.length >= 6) break
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
        const X = G.dx + i * G.px, Y = G.dy + j * G.py, R = { x: (h.x + X) * s, y: (h.y + Y) * s, w: G.w * s, h: G.h * s }, k = R.w / 95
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
  const LIMIT = 8000 // 找不到標準大小時，每一邊最多仔細找幾毫秒
  function read(im, side, units, faces) {
    if (!(side ??= which(im))) {
      const fit = r => { const c = r.panels.flatMap(p => [...p.I, ...p.II]).filter(Boolean); return c.length ? c.reduce((s, x) => s + x.top[0].score, 0) / c.length : 0 }
      const got = ['enemy', 'mine'].map(d => { try { return read(im, d, units, faces) } catch { return null } }).filter(r => r && fit(r) > .7).sort((a, b) => fit(b) - fit(a))[0]
      if (!got) throw new Error('畫面裡找不到部隊。請開到遠征節點（敵方）或軍隊管理（我方）再讀一次'); return got
    }
    const TEAM = 224.3, G = GEO[side], top = h => h[0]?.score ?? 0; let hits = []
    let t0 = Date.now(); const tryScales = (list, stop) => { for (const s of list) { if (Date.now() - t0 > LIMIT) return; if (im.height / s < 200 || im.width / s < 345) continue; const h = findStrips(im, side, s, .6).filter(p => p.score > .8); if (top(h) > top(hits)) hits = h; if (top(hits) >= stop) return } }
    // 先當成全螢幕；不夠吻合（裁切過、視窗有標題列）再試常見解析度，最後才整段掃，掃到後細修倍率
    tryScales(FULL(im), .985)
    if (top(hits) < .985) {
      tryScales(COMMON, .985)
      if (top(hits) < .985) { tryScales(Array.from({ length: 28 }, (_, i) => .55 * 1.05 ** (27 - i)), 2) /* 大的先：比較快 */; t0 = Date.now() - LIMIT / 2; if (hits.length) for (const step of [.02, .008, .003]) { const s0 = hits[0].s; tryScales([1 - step, 1 + step].map(v => v * s0), 2) } }
    }
    if (!hits.length) throw new Error(side === 'enemy' ? '找不到敵方面板：請開到遠征節點，讓敵方 8 格都看得到' : '找不到我方面板：請開到軍隊管理畫面')
    if (side === 'enemy') hits = hits.slice(0, 1); else hits.sort((a, b) => a.y - b.y)
    for (let t = 0; t < 2; t++) { const old = hits; hits = fit(im, hits, side, units, faces); if (Math.abs(hits[0].s / old[0].s - 1) < .002) break }
    const P = Object.fromEntries(units.map(u => [u.n, u.power]))
    const rect = (h, dx, dy, i, j) => ({ x: (h.x + dx + i * G.px) * h.s, y: (h.y + dy + j * G.py) * h.s, w: G.w * h.s, h: G.h * h.s })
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
        p.need = [0, dy].map(d => line(im, (h.x - 160) * h.s, (h.y + 226 + d) * h.s, 56 * h.s, 24 * h.s, [8.6, 9, 9.3, 9.6].map(v => v * h.s))).sort((a, b) => b.sum - a.sum)[0]
      } else p.power = line(im, (h.x - 70) * h.s, (h.y - 27) * h.s, 66 * h.s, 26 * h.s, [8.6, 9, 9.3, 9.6, 11.2, 11.6].map(v => v * h.s))
      const cs = [...p.I, ...p.II].filter(Boolean), total = () => cs.reduce((a, c) => a + c.q * (P[c.n] ?? 0), 0)
      p.sum = total()
      if (![...p.I, ...p.II].some(Boolean) && !(p.power.v >= 100 && p.power.score > .8)) p.power = { v: 0, score: 1, all: [0] } // 整隊空的
      // 驗算：總戰力吻合，或需求剛好是總戰力的 2/3（敵方；6 張截圖都是，無條件捨去）
      // near＝只漏讀頭尾一位（1 很細，37,071 會讀成 3707、7071）：單獨不算驗算過，只是不拿它來懷疑每一格
      const near = (all, t) => t >= 1e4 && all.some(v => { const a = String(v), b = String(t); return a.length === b.length - 1 && (b.startsWith(a) || b.endsWith(a)) }), want = t => Math.floor(t * 2 / 3)
      const all = p.power.all, need = p.need?.all ?? [], exact = t => all.includes(t), good = t => exact(t) || t >= 1e4 && need.includes(want(t)) || near(all, t) && near(need, want(t))
      p.match = good(p.sum); if (p.match) { for (const c of cs) if (c.known) c.sure = true } // 總和吻合：數字等於驗算過，只看兵種和階級確不確定
      else if (all.length) { // 總和不符：換成較長的讀數試試，剛好一組吻合才採用，只標紅換過的；都不吻合就整隊標紅。總戰力沒讀到就維持各格自己的判斷
        const find = ok => { const fits = []; (function go(i, sum, pick) { if (fits.length > 1) return; if (i === cs.length) { if (sum && ok(sum)) fits.push(pick); return } for (const q of new Set([cs[i].q, ...cs[i].alts])) go(i + 1, sum + q * (P[cs[i].n] ?? 0), [...pick, q]) })(0, 0, []); return fits }
        let fits = find(exact); if (!fits.length) fits = find(good)
        if (fits.length === 1) { cs.forEach((c, i) => { c.sure = c.known && c.q === fits[0][i]; if (c.q !== fits[0][i]) c.why = `數量：原本讀到 ${c.q}，依總戰力改的`; c.q = fits[0][i] }); p.sum = total(); p.match = true }
        else if (near(all, p.sum)) p.power.v = p.sum
        else for (const c of cs) { c.sure = false; c.why ||= '加總和畫面上的總戰力不合，這隊有某一格讀錯' }
      }
      if (p.match) { p.power.v = p.sum; const w = want(p.sum); if (need.includes(w) || near(need, w)) p.need = { ...p.need, v: w, score: 1 } } // 需求也可能漏讀一位
      if (p.need) p.need = checkNeed(p.need, want(p.power.v), p.match)
      return p
    })
    if (side === 'mine') { // 預備部隊：在第一個面板右邊，同樣的格子，往下排
      const h = { ...hits[0], y: hits[0].y - panels[0].team * TEAM }, res = []
      for (let j = 0; j < 9; j++) res.push(...[0, 1, 2, 3].map(i => cell(im, rect(h, 61, G.dy, i, j), units, faces)))
      while (res.length && !res[res.length - 1]) res.pop() // 部隊是連續排的：中間有缺＝被擋住了
      return { side, panels, reserve: res.filter(Boolean), gap: res.some(c => !c), guess: panels.length < 4 && !whole(hits[0]), hidden: [0, 1, 2, 3].filter(t => !panels.some(p => p.team === t)) } // hidden＝沒看到的隊伍（常是滑鼠提示框擋住）；gap＝預備部隊中間有缺；guess＝圖片裁切過，第幾隊是猜的
    }
    return { side, panels }
  }
  const api = { read, GEO, cell, checkNeed }
  if (typeof module !== 'undefined') module.exports = api; else root.PoeArmy = api
})(typeof self !== 'undefined' ? self : this)
