// POE2 島嶼傳言：截圖辨識（純運算，網頁和 node 測試共用；圖片只在瀏覽器處理）
//   PoeRumour.read({width,height,data}, POE2_RUMOUR) → [{ i, score, sure }]＋.cut，i＝list 的第幾條（null＝有字但認不出來，多半被擋住）；找不到面板就丟出原因
// 做法：找「島嶼傳言」的青色標題（決定位置和倍率）→ 往下三行，每行和 20 條事先畫好的字樣比對
(function (root) {
  const BAR = 187, ROWS = [39, 77.5, 116] // 1080p：標題寬、每行中心離標題中心多遠
  const teal = (r, g, b) => g > 75 && g < 190 && g - r > 9 && b - r > 4 && Math.abs(g - b) < 26
  // 青色長條：縮小成格子，相連的合成一塊，挑長寬像標題的
  function bars(im, c) {
    const W = im.width / c | 0, H = im.height / c | 0, m = new Uint8Array(W * H), out = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = ((y * c + (c >> 1)) * im.width + x * c + (c >> 1)) * 4; m[y * W + x] = teal(im.data[p], im.data[p + 1], im.data[p + 2]) ? 1 : 0 }
    for (let s = 0; s < m.length; s++) if (m[s] === 1) {
      const q = [s]; m[s] = 2; let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0
      while (q.length) { const p = q.pop(), x = p % W, y = p / W | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && m[Y * W + X] === 1) { m[Y * W + X] = 2; q.push(Y * W + X) } } }
      const w = (x1 - x0 + 1) * c, h = (y1 - y0 + 1) * c; if (w > 80 && w / h > 3.5 && w / h < 9 && n > 60) out.push({ x: (x0 + x1 + 1) * c / 2, y: (y0 + y1 + 1) * c / 2, w })
    }
    return out.sort((a, b) => b.w - a.w).slice(0, 12)
  }
  // 以 (cx,cy) 為中心取一塊，換算成 1080p 大小的亮度
  function lum(im, cx, cy, s, w, h) {
    const o = new Float32Array(w * h), N = s > 1.4 ? 3 : 2
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let t = 0
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const X = Math.max(0, Math.min(im.width - 1.01, cx + (i + (b + .5) / N - w / 2) * s - .5)), Y = Math.max(0, Math.min(im.height - 1.01, cy + (j + (a + .5) / N - h / 2) * s - .5)), x = X | 0, y = Y | 0, fx = X - x, fy = Y - y, p = (y * im.width + x) * 4, q = p + im.width * 4, L = k => im.data[k] + im.data[k + 1] + im.data[k + 2]
        t += (L(p) * (1 - fx) + L(p + 4) * fx) * (1 - fy) + (L(q) * (1 - fx) + L(q + 4) * fx) * fy }
      o[j * w + i] = t / (3 * N * N) }
    return o
  }
  const median = o => [...o].sort((a, b) => a - b)[o.length >> 1]
  // 和背景的差（sign -1＝深色字、1＝淺色字）
  function ink(im, cx, cy, s, w, h, sign) { const o = lum(im, cx, cy, s, w, h), mid = median(o); return o.map(v => Math.max(0, sign * (v - mid) - 18)) }
  const memo = new Map()
  function tpl(s, w, h) { if (!memo.has(s)) { const b = atob(s), o = new Float32Array(w * h); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); o[i * 2] = v >> 4; o[i * 2 + 1] = v & 15 } memo.set(s, norm(o)) } return memo.get(s) }
  function norm(o) { let m = 0, s = 0; for (const v of o) m += v / o.length; for (const v of o) s += (v - m) ** 2; s = Math.sqrt(s) || 1; return o.map(v => (v - m) / s) }
  // 小範圍找最吻合的位置
  function match(im, cx, cy, s, sign, tpls, D, r) {
    const best = tpls.map(() => ({ v: -1 })), P = 0
    for (const k of r.k) for (let dy = -r.y; dy <= r.y; dy += r.s) for (let dx = -r.x; dx <= r.x; dx += r.s) {
      const a = norm(ink(im, cx + dx * s, cy + dy * s, s * k, D.w, D.h, sign))
      tpls.forEach((t, i) => { let v = 0; for (let q = P; q < a.length; q++) v += a[q] * t[q]; if (v > best[i].v) best[i] = { v, dx, dy, k } })
    }
    return best
  }
  function read(im, D) {
    const head = tpl(D.head, D.w, D.h), T = D.list.map(r => tpl(r.px, D.w, D.h)); let B = null
    // 取樣間隔不巧會被標題的字切斷，所以換幾種間隔找
    for (const c of new Set([400, 600, 300, 800, 1100].map(v => Math.max(1, Math.round(im.height / v))))) { if (B?.v > .7) break; for (const b of bars(im, c)) { const s = b.w / BAR, m = match(im, b.x, b.y, s, 1, [head], D, { k: [.94, 1, 1.06], x: 6, y: 6, s: 2 })[0]; if (!B || m.v > B.v) B = { ...m, x: b.x + m.dx * s, y: b.y + m.dy * s, s: s * m.k } } }
    if (!B || B.v < .45) throw new Error('找不到「島嶼傳言」。請截到青色標題和下面三行字')
    for (const [k, s] of [[.02, 1], [.007, .5]]) { const m = match(im, B.x, B.y, B.s, 1, [head], D, { k: [1 - 2 * k, 1 - k, 1, 1 + k, 1 + 2 * k], x: 2 * s, y: 2 * s, s })[0]; B = { ...B, v: m.v, x: B.x + m.dx * B.s, y: B.y + m.dy * B.s, s: B.s * m.k } }
    const paper = median(lum(im, B.x, B.y + ROWS[1] * B.s, B.s, 270, 110)) // 整塊羊皮紙的亮度
    const out = []; let cut = false // cut＝下面的行沒截到
    for (const y of ROWS) {
      const cy = B.y + y * B.s; if (cy + 8 * B.s > im.height) { cut = true; break }
      const m = match(im, B.x, cy, B.s, -1, T, D, { k: [.98, 1, 1.02], x: 3, y: 4, s: 1 }).map((o, i) => ({ i, score: o.v })).sort((a, b) => b.score - a.score)
      const dark = lum(im, B.x, cy, B.s, D.w, D.h).filter(v => Math.abs(v - paper) > 78).length / (D.w * D.h) // 空白行和紙差不多；差很多卻不像任何一條＝被擋住。實測空白 0、有字 .008 以上
      if (m[0].score > .35) out.push({ i: m[0].i, score: m[0].score, gap: m[0].score - m[1].score, sure: m[0].score > .65 && m[0].score - m[1].score > .12 })
      else if (dark > .003) out.push({ i: null, score: m[0].score, sure: false })
    }
    return Object.assign(out, { head: B, cut })
  }
  const api = { read }
  if (typeof module !== 'undefined') module.exports = api; else root.PoeRumour = api
})(typeof self !== 'undefined' ? self : this)
