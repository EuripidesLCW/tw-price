// POE2 台服傳奇物品價格：查台服交易站（trade2）每個傳奇物品最便宜的在線掛單，產生 uniques-poe2.js
//
// 頻率限制（2026-12-08 實測 X-Rate-Limit-Ip 標頭；搜尋是瓶頸，取得掛單寬鬆很多）：
//   搜尋 search：5/10秒(罰60秒)、15/60秒(罰300秒)、30/300秒(罰1800秒)、600/6小時(罰3600秒)
//   取得 fetch ：12/4秒、16/12秒、50/300秒、1000/6小時
// 我們的上限（使用者同意的方案 A）：每小時最多 25 次搜尋（官方長期上限的 25%），每次間隔 12 秒，
//   分兩批跑（每批最多 13 次），避開 :20–:40 那一輪（官方新資料發布後的那次更新不被拖慢）。
// 防懲罰：每次查完讀官方回傳的使用量，任一規則用到 70% 就結束這一輪；收到 429 立刻停，並記住解封時間，期間不再查。
//
// 分級更新：依當下價格排名＋波動（見下方 every），還沒查過的優先。
// 價格：在線賣家依價格低到高取前 10 筆，換算成神聖石，去掉最低的 1/5（常見的釣魚低價），剩下取中位數。
//
// 用法：node uniques-poe2.mjs [--force] [--max N]   （--force 忽略時段與每小時額度，只在本機測試用）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const STATE = path.join(here, 'cache', 'uniques-state.json')
const OUT = path.join(here, 'uniques-poe2.js')
const API = 'https://pathofexile.tw/api/trade2'
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' }
const PER_HOUR = 25, PER_RUN = 13, PER_6H = 150, GAP = 12e3, GUARD = 0.7
const H = 3.6e6
const args = process.argv.slice(2), force = args.includes('--force')
const maxArg = Number.isFinite(+args[args.indexOf('--max') + 1]) && args.includes('--max') ? +args[args.indexOf('--max') + 1] : Infinity
const sleep = ms => new Promise(r => setTimeout(r, ms))
const now = Date.now()

const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {}
st.items ||= {}; st.log ||= []
// 雲端快取不見（或第一次在 CI 跑）：從 repo 裡的備援 uniques-poe2.js 還原價格，不要輸出空清單
if (!fs.existsSync(STATE) && fs.existsSync(OUT)) try {
  const U = Function('const window={};' + fs.readFileSync(OUT, 'utf8') + ';return window.TW_UNIQ')()
  st.league = U.league; for (const { n, ...x } of U.items || []) st.items[n] = x
} catch {}
st.log = st.log.filter(t => now - t < 6 * H)

// 通貨匯率：用同一次執行剛產生的 data-poe2.js（神聖石本位）
global.window = {}
const T = (Function(fs.readFileSync(path.join(here, 'data-poe2.js'), 'utf8') + ';return window.TW_DATA')())
const RX = T.rateExalted || 100, RC = T.rateChaos || null
const divOf = new Map(T.items.map(it => [it.n, it.div != null ? it.sell : it.ex ? it.ex.sell / RX : null]))

// 該查哪個聯盟：通貨頁的聯盟在交易站開放了就用它，否則用標準模式（開服前挑戰聯盟還沒開放查詢）
function reason() {
  if (st.blockedUntil > now) return `被限制中，${new Date(st.blockedUntil).toISOString()} 前不查`
  if (force) return ''
  const m = new Date(now).getUTCMinutes()
  if (m >= 20 && m < 40) return '這一輪是官方新資料的更新，不查（避免拖慢）'
  return ''
}
// 用 55 分鐘的窗口算「這小時」：一小時兩輪（約 :07、:47），前一小時同一輪的紀錄剛好 60 分鐘前，排程稍微提早就會被算進來而查不到
const hourUsed = st.log.filter(t => now - t < 55 * 6e4).length
let budget = force ? Math.min(PER_RUN, maxArg) : Math.min(PER_RUN, maxArg, PER_HOUR - hourUsed, PER_6H - st.log.length)
const skip = reason()
if (skip) budget = 0
st.lastNote = skip || (budget <= 0 ? `本小時已查 ${hourUsed} 次，額度用完` : '')

// 每個請求最多等 20 秒（卡住時不要拖到 CI 逾時、整輪資料沒存）
const req = (u, o = {}) => fetch(u, { ...o, headers: { ...UA, ...o.headers }, signal: AbortSignal.timeout(20e3) })
async function get(u) { const r = await req(u); if (!r.ok) throw new Error(`${u} → ${r.status}`); return r.json() }
// 官方使用量：每條規則「次數:秒數:懲罰中剩幾秒」對照上限。
// 'block'＝429 或正在懲罰（記住解封時間，解封前完全不查）；'near'＝任一條 ≥70%（結束這一輪）
function check(r) {
  const lim = (r.headers.get('x-rate-limit-ip') || '').split(',').map(x => x.split(':').map(Number))
  const cur = (r.headers.get('x-rate-limit-ip-state') || '').split(',').map(x => x.split(':').map(Number))
  const pen = Math.max(0, ...cur.map(c => c[2] || 0))
  if (r.status === 429 || pen > 0) {
    const sec = Math.max(pen, +(r.headers.get('retry-after') || 0)) || 3600
    st.blockedUntil = Date.now() + sec * 1000; st.lastNote = `官方限制中（${r.status}），停查 ${sec} 秒`; return 'block'
  }
  return cur.some(([n], i) => lim[i] && n >= lim[i][0] * GUARD) ? 'near' : ''
}

if (budget > 0) {
  let done = 0
  try {
    const [items, stat, lg] = await Promise.all([get(API + '/data/items'), get(API + '/data/static'), get(API + '/data/leagues')])
    const league = lg.result.some(l => l.id === T.league) ? T.league : '標準模式'
    if (st.league !== league) { st.league = league; st.items = {} } // 換聯盟：舊價格不適用
    // 交易站的通貨代號 → 神聖石價
    const curDiv = { divine: 1, exalted: 1 / RX, ...(RC && { chaos: 1 / RC }) }
    for (const c of stat.result) for (const e of c.entries) if (!(e.id in curDiv) && divOf.get(e.text) != null) curDiv[e.id] = divOf.get(e.text)

    const all = new Map() // 傳奇名稱 → 分類（同名不同基底只查一次）
    for (const c of items.result) for (const e of c.entries) if (e.flags?.unique && !all.has(e.name)) all.set(e.name, { cat: c.label, base: e.type })
    // 分級看「當下排名」不看固定金額（前期 1 神聖石就很貴，固定門檻會失準）：前 10% 每 3 小時、前 40% 每 12 小時、其餘 24 小時；
    // 上次和前一次價差 ≥30%（實況主帶動、頭目限定裝等）間隔減半。總量仍受每小時 25 次限制，查不完時最逾期的先查
    const ranked = Object.entries(st.items).filter(([, x]) => x.p != null).sort((a, b) => b[1].p - a[1].p)
    const pct = new Map(ranked.map(([n], i) => [n, i / ranked.length]))
    const every = (n, x) => { const q = pct.get(n), base = q == null ? 24 * H : q < 0.1 ? 3 * H : q < 0.4 ? 12 * H : 24 * H
      return x.pp && x.p && Math.abs(x.p / x.pp - 1) >= 0.3 ? base / 2 : base }
    const due = [...all.keys()].map(n => { const x = st.items[n]; return [n, x ? (now - x.t) / every(n, x) : Infinity] })
      .filter(([, o]) => o >= 1).sort((a, b) => b[1] - a[1]).slice(0, budget).map(([n]) => n)

    for (const name of due) {
      if (done) await sleep(GAP)
      const old = st.items[name]
      const r = await req(`${API}/search/poe2/${encodeURIComponent(league)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: { status: { option: 'online' }, name }, sort: { price: 'asc' } }) })
      st.log.push(Date.now()); done++
      const c1 = check(r)
      if (c1 === 'block') break
      const s = await r.json().catch(() => null)
      // 交易站錯誤頁（維護、5xx、被擋）：不動既有價格，結束這一輪
      if (!r.ok && !s?.error || !s) { st.lastNote = `搜尋回 ${r.status}，結束這一輪`; break }
      // 查詢本身被拒（例如名稱有問題）：記下時間照一般間隔再試，不要每輪都排第一個浪費額度
      if (s.error) { st.items[name] = { ...old, ...all.get(name), t: Date.now(), err: s.error.message }; console.log(name, '搜尋錯誤', s.error.message); if (c1) break; continue }
      const ids = (s.result || []).slice(0, 10); let ls = [], img = old?.img, c2 = ''
      if (ids.length) {
        await sleep(1000)
        const f = await req(`${API}/fetch/${ids.join(',')}?query=${s.id}&realm=poe2`)
        c2 = check(f)
        if (c2 === 'block') break
        const fj = f.ok ? await f.json().catch(() => null) : null
        if (!fj?.result) { st.lastNote = `取得掛單回 ${f.status}，結束這一輪`; break }
        img = fj.result.find(x => x?.item?.icon)?.item.icon || img
        ls = fj.result.map(x => x?.listing?.price).filter(p => p && curDiv[p.currency] != null).map(p => p.amount * curDiv[p.currency]).sort((a, b) => a - b)
      }
      const k = ls.slice(Math.floor(ls.length / 5)), m = k.length >> 1
      const p = k.length ? (k.length % 2 ? k[m] : (k[m - 1] + k[m]) / 2) : null
      const r4 = v => +v.toPrecision(4), pp = old?.p // 前一次價格：算波動用
      st.items[name] = { ...all.get(name), t: Date.now(), c: s.total || 0, img, ...(pp != null && { pp }), ...(p != null && { p: r4(p), lo: r4(k[0]), hi: r4(k.at(-1)), k: k.length }) }
      console.log(name, s.total || 0, '筆', p != null ? r4(p) + ' 神' : '—')
      if (c1 || c2) { st.lastNote = '官方使用量達 70%，提早結束這一輪'; break }
    }
  } catch (e) { st.lastNote = '中斷：' + e.message; console.log(st.lastNote) } // 網路錯誤也要把已查到的價格和查詢紀錄存起來
  st.lastRun = Date.now(); st.lastCount = done
}

fs.mkdirSync(path.dirname(STATE), { recursive: true })
fs.writeFileSync(STATE + '.tmp', JSON.stringify(st)); fs.renameSync(STATE + '.tmp', STATE)
const list = Object.entries(st.items).filter(([, x]) => x.c != null || x.p != null).map(([n, x]) => ({ n, ...x })) // 只有錯誤、從沒查到的不列
fs.writeFileSync(OUT + '.tmp', 'window.TW_UNIQ = ' + JSON.stringify({ league: st.league || null, lastRun: st.lastRun || null, note: st.lastNote || '', total: list.length, items: list }))
fs.renameSync(OUT + '.tmp', OUT)
console.log(`傳奇物品：本輪查 ${budget > 0 ? st.lastCount : 0} 次，已有 ${list.length} 件價格。${st.lastNote || ''}`)
