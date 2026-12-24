// POE2 台服傳奇物品價格：查台服交易站（trade2）每個傳奇物品最便宜的「即刻購買」掛單，產生 uniques-poe2.js
//
// 頻率限制（2026-12-08 實測 X-Rate-Limit-Ip 標頭；搜尋是瓶頸，取得掛單寬鬆很多）：
//   搜尋 search：5/10秒(罰60秒)、15/60秒(罰300秒)、30/300秒(罰1800秒)、600/6小時(罰3600秒)
//   取得 fetch ：12/4秒、16/12秒、50/300秒、1000/6小時
// 我們的上限（使用者 2026-12-21 同意固定加速）：每小時最多 50 次搜尋（官方長期上限的 50%），每次間隔 9 秒，
//   分兩批跑（每批最多 20 次，實際每小時約 40 次），避開 :20–:40 那一輪（官方新資料發布後的那次更新不被拖慢）。
// 防懲罰：每次查完讀官方回傳的使用量，任一規則用到 70% 就結束這一輪；收到 429 立刻停，並記住解封時間，期間不再查。
//
// 分級更新：依當下價格排名＋波動（見下方 every），還沒查過的優先。
// 價格：最便宜的 10 筆「即刻購買」掛單換算成神聖石，去掉最低的 1/5（常見的釣魚低價），剩下取中位數。
//   交易站的價格排序用它自己的舊匯率（2026-12-17 實測 1 崇高石排在 2 神聖石後面），不能直接取前 10 筆：
//   20 筆以內全抓；超過就另外查一次「只看崇高石標價」，兩批合併後用本頁匯率重排。
// 最低／最高（mn／mx）：即購掛單裡最便宜的一筆，和不超過參考價 10 倍裡最貴的一筆（使用者 2026-12-21 決定，排除亂開的價）。
//   交易站把崇高石標價排在神聖石之上，所以分開查：10 倍上限有 1 神聖石以上先找神聖石標價，沒有才找崇高石標價。
//   ponytail: 有神聖石標價時不再比崇高石／混沌石標價，後者若更貴會漏掉（少見），要完全準確得每種通貨各查一次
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
const METHOD = 2 // 價格算法版本：改算法就加 1，舊算法的價格不再顯示、優先重查
const PER_HOUR = 50, PER_RUN = 20, PER_6H = 300, GAP = 9e3
const CAP = 10 // 最高價只算參考價幾倍以內的掛單
const GUARD = 0.7
const H = 3.6e6
const args = process.argv.slice(2), force = args.includes('--force')
const maxArg = Number.isFinite(+args[args.indexOf('--max') + 1]) && args.includes('--max') ? +args[args.indexOf('--max') + 1] : Infinity
const sleep = ms => new Promise(r => setTimeout(r, ms))

// 部位：圖示路徑（例 2DItems/Armours/Helmets/Uniques/…）對到交易站官方分類名稱（data/filters 的 category）
const SLOT = { Rings: '戒指', Amulets: '項鍊', Belts: '腰帶', Helmets: '頭盔', BodyArmours: '胸甲', Gloves: '手套', Boots: '鞋子', Shields: '盾', Bucklers: '輕盾', Foci: '法器', Quivers: '箭袋',
  Claws: '爪', Daggers: '匕首', OneHandSwords: '單手劍', OneHandAxes: '單手斧', OneHandMaces: '單手錘', Spears: '長鋒', Flails: '鏈錘', TwoHandSwords: '雙手劍', TwoHandAxes: '雙手斧', TwoHandMaces: '雙手錘',
  Warstaves: '細杖', Quarterstaves: '細杖', Talismans: '魔符', Bows: '弓', Crossbows: '十字弓', Wands: '法杖', Sceptres: '權杖', Staves: '長杖', Jewels: '珠寶', Charms: '護符' }
const slotOf = img => { try { return JSON.parse(Buffer.from(img.match(/image\/([^/]+)\//)[1], 'base64url')).at(-1).f.split('/').map(s => SLOT[s]).find(Boolean) } catch {} }
// 詞綴說明：掛單物品的詞綴，數值換成官方擲骰範圍（magnitudes），格式同 desc-poe2.js（r 需求、m 詞綴、f 風味文字、- 分隔線）
const tagTxt = s => s.replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1')
function modLine(m) {
  if (typeof m === 'string') return tagTxt(m)
  const t = tagTxt(m.description || ''), mg = (m.mods || []).flatMap(x => x.magnitudes || []); let i = 0
  if ((t.match(/\d+(?:\.\d+)?/g) || []).length !== mg.length) return t // 數字和範圍對不上：照掛單的數值顯示
  let bad = false // 任一個數字不在對應範圍內＝順序對不上：整行照掛單的數值顯示，不要混搭出錯的範圍
  const out = t.replace(/\d+(?:\.\d+)?/g, v => { const g = mg[i++], [lo, hi] = [Math.abs(+g.min), Math.abs(+g.max)].sort((a, b) => a - b)
    if (!(+v >= lo && +v <= hi)) bad = true
    return lo === hi ? v : `(${lo}–${hi})` })
  return bad ? t : out
}
function descOf(it) {
  if (!it) return null
  const d = [], lv = it.requirements?.find(r => r.name === '等級')?.values?.[0]?.[0]
  if (lv) d.push(['r', `需求: 等級 ${lv}`])
  for (const g of [it.implicitMods, it.explicitMods]) if (g?.length) d.push(['-', null], ...g.map(m => ['m', modLine(m)]))
  if (it.flavourText?.length) d.push(['-', null], ['f', it.flavourText.join('').replace(/\r/g, '\n')])
  while (d[0]?.[0] === '-') d.shift()
  return d.length ? d : null
}
const now = Date.now()

const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {}
st.items ||= {}; st.log ||= []
// 從 repo 裡的備援 uniques-poe2.js 補回缺的物品（雲端快取不見、資料被清掉時）：同聯盟、同算法才補；已有的、官方已改名移除的（st.gone）不補
const backup = (() => { try { return Function('const window={};' + fs.readFileSync(OUT, 'utf8') + ';return window.TW_UNIQ')() } catch { return {} } })()
function mergeBackup() {
  if (!backup.league || backup.league !== st.league) return
  for (const { n, s, ds, ps, w, ...x } of backup.items || []) if (!st.items[n] && x.v === METHOD && !st.gone.includes(n)) { if (ds === 'pdb') delete x.d; st.items[n] = x } // 部位、編年史說明是輸出時加的，不存進 state
}
st.gone ||= []; st.league ||= backup.league; mergeBackup()
st.log = st.log.filter(t => now - t < 6 * H)
for (const x of Object.values(st.items)) if (x.mx > x.p * CAP) delete x.mx // 加上限以前存的最高價：重查

// 通貨匯率：用同一次執行剛產生的 data-poe2.js（神聖石本位）
global.window = {}
const T = (Function(fs.readFileSync(path.join(here, 'data-poe2.js'), 'utf8') + ';return window.TW_DATA')())
const RX = T.rateExalted || 100, RC = T.rateChaos || null
const divOf = new Map(T.items.map(it => [it.n, it.div != null ? it.sell : it.ex ? it.ex.sell / RX : null]))

// 該查哪個聯盟：通貨頁的聯盟在交易站開放了就用它，否則用標準模式（開服前挑戰聯盟還沒開放查詢）
function reason() {
  if (st.blockedUntil > now) return `被限制中，${new Date(st.blockedUntil).toISOString()} 前不查`
  if (force) return ''
  // 通貨價這一輪沒抓成功、沿用舊檔：匯率不能用，聯盟也可能是舊的（2026-12-24 因此把 506 件價格清掉過）
  // generated＝抓取時間；updated＝成交資料的時段，官方停發時會往回找最多 48 小時
  if (now - (T.generated || 0) > 2 * H || now - (T.updated || 0) > 6 * H) return '通貨價不是最新的，這一輪不查'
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

// 物品說明與部位：流亡2編年史的傳奇總表（一頁列出全部傳奇的部位、需求、詞綴範圍；CC BY-NC-SA 3.0，頁面標示來源）。
// 不佔交易站查詢額度，沒掛單的物品也有說明。一天抓一次，抓不到就沿用上一份、1 小時後再試；避開 :20–:40 那一輪（不拖慢官方新資料的更新）。
// 編年史沒收錄的（名稱不同、新物品）才用交易站掛單的詞綴
const PDB = path.join(here, 'cache', 'uniques-pdb.json')
let pdb = {}; try { pdb = JSON.parse(fs.readFileSync(PDB, 'utf8')) } catch {}
const savePdb = () => { fs.mkdirSync(path.dirname(PDB), { recursive: true }); fs.writeFileSync(PDB, JSON.stringify(pdb)) }
const pm = new Date(now).getUTCMinutes()
if (!(now - (pdb.t || 0) < 24 * H) && (force || pm < 20 || pm >= 40)) try {
  const r = await req('https://poe2db.tw/tw/Unique_item')
  if (!r.ok) throw new Error('編年史回 ' + r.status)
  const parts = (await r.text()).split(/href="\/tw\/([^"]*)"><span class="uniqueName">/), items = {}
  const ent = h => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  const txt = h => ent(h.replace(/<[^>]+>/g, '')).replace(/—/g, '–').replace(/\s+/g, ' ').trim()
  for (let i = 1; i < parts.length; i += 2) {
    const ch = parts[i + 1], n = txt(ch.slice(0, ch.indexOf('</span>'))), d = []
    const rq = ch.match(/<div class="requirements">([\s\S]*?)<\/div>/)?.[1]; if (rq) d.push(['r', txt(rq)])
    let sep = true // 隱含詞綴和一般詞綴之間有 separator
    for (const [, k, v] of ch.matchAll(/<div class="(implicitMod|explicitMod|separator)">([\s\S]*?)<\/div>/g)) {
      if (k === 'separator') { sep = true; continue }
      if (sep) { d.push(['-', null]); sep = false }
      d.push(['m', txt(v)])
    }
    while (d[0]?.[0] === '-') d.shift()
    let ps = ent(parts[i]); try { ps = decodeURIComponent(ps) } catch {} // 頁面用 encodeURIComponent 組網址，這裡存原字
    if (n && !items[n]) items[n] = { ps, cls: txt(ch.match(/<\/a><\/div><div>([^<]*)<\/div>/)?.[1] || ''), d }
  }
  if (Object.keys(items).length < 100) throw new Error(`編年史傳奇總表只解析到 ${Object.keys(items).length} 件，格式可能改了`)
  pdb = { t: now, items }; savePdb()
  console.log(`編年史傳奇總表：${Object.keys(items).length} 件`)
} catch (e) { console.log('編年史傳奇總表沒更新：' + e.message); pdb.t = now - 23 * H; savePdb() }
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
    const open = lg.result.some(l => l.id === T.league), league = open ? T.league : '標準模式'
    if (open) delete st.missSince
    else if (st.league === T.league && now - (st.missSince ||= now) < 24 * H) throw new Error(`交易站的聯盟清單暫時沒有「${T.league}」，這一輪不查`) // 超過一天才當作聯盟真的結束
    if (st.league !== league) { // 換聯盟：舊價格不適用，但收起來不刪，切回來就還原
      const back = st.parked?.league === league ? st.parked.items : {}
      if (st.league) st.parked = { league: st.league, items: st.items }
      st.league = league; st.items = back; mergeBackup()
    }
    // 交易站的通貨代號 → 神聖石價
    const curDiv = { divine: 1, exalted: 1 / RX, ...(RC && { chaos: 1 / RC }) }
    for (const c of stat.result) for (const e of c.entries) if (!(e.id in curDiv) && divOf.get(e.text) != null) curDiv[e.id] = divOf.get(e.text)

    const all = new Map() // 傳奇名稱 → 分類（同名不同基底只查一次）
    for (const c of items.result) for (const e of c.entries) if (e.flags?.unique && !all.has(e.name)) all.set(e.name, { cat: c.label, base: e.type })
    // 官方改名或移除的（例：英文名後來有了中文名）：舊名永遠查不到，會一直算「待重查」而停不了追趕模式，刪掉。清單異常短時不刪
    if (all.size > 100) for (const n of Object.keys(st.items)) if (!all.has(n)) { delete st.items[n]; if (!st.gone.includes(n)) st.gone.push(n) }
    // 分級看「當下排名」不看固定金額（前期 1 神聖石就很貴，固定門檻會失準）：前 10% 每 3 小時、前 40% 每 12 小時、其餘 24 小時；
    // 上次和前一次價差 ≥30%（實況主帶動、頭目限定裝等）間隔減半。總量仍受每小時 50 次限制，查不完時最逾期的先查
    const ranked = Object.entries(st.items).filter(([, x]) => x.v === METHOD && x.p != null).sort((a, b) => b[1].p - a[1].p)
    const pct = new Map(ranked.map(([n], i) => [n, i / ranked.length]))
    const every = (n, x) => { const q = pct.get(n), base = q == null ? 24 * H : q < 0.1 ? 3 * H : q < 0.4 ? 12 * H : 24 * H
      return x.pp && x.p && Math.abs(x.p / x.pp - 1) >= 0.3 ? base / 2 : base }
    // 有掛單、編年史沒說明、也還沒存交易站詞綴的：當成逾期 1.5 倍補查（不壓過更逾期的熱門物品）
    const due = [...all.keys()].map(n => { const x = st.items[n]; if (x?.v !== METHOD) return [n, Infinity]; let o = (now - x.t) / every(n, x)
      if (x.p != null && x.mx == null && !x.err) o = Math.max(8, o) // 還沒有最低／最高價：優先補查，但逾期 24 小時的熱門物品仍會輪到
      return [n, x.c > 0 && !x.d && !pdb.items?.[n]?.d?.length ? Math.max(1.5, o) : o] })
      .filter(([, o]) => o >= 1).sort((a, b) => a[1] === b[1] ? (st.items[b[0]]?.p || 0) - (st.items[a[0]]?.p || 0) : b[1] - a[1]).slice(0, budget).map(([n]) => n)

    // 查一次：回傳 { s: 結果, near: 使用量達 70% }；stop＝要結束這一輪（不動既有價格）
    const search = async (name, price, dir = 'asc') => {
      if (done) await sleep(GAP)
      const r = await req(`${API}/search/poe2/${encodeURIComponent(league)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: { status: { option: 'securable' }, name, ...(price && { filters: { trade_filters: { filters: { price } } } }) }, sort: { price: dir } }) })
      st.log.push(Date.now()); done++
      const c = check(r)
      if (c === 'block') return { stop: true }
      const s = await r.json().catch(() => null)
      // 交易站錯誤頁（維護、5xx、被擋）
      if (!r.ok && !s?.error || !s) { st.lastNote = `搜尋回 ${r.status}，結束這一輪`; return { stop: true } }
      return { s, near: !!c }
    }
    const fetchIds = async (s, ids) => {
      if (!ids.length) return { res: [] }
      await sleep(1000)
      const f = await req(`${API}/fetch/${ids.join(',')}?query=${s.id}&realm=poe2`), c = check(f)
      if (c === 'block') return { stop: true }
      const fj = f.ok ? await f.json().catch(() => null) : null
      if (!fj?.result) { st.lastNote = `取得掛單回 ${f.status}，結束這一輪`; return { stop: true } }
      return { res: fj.result.filter(x => x?.item), near: !!c }
    }
    for (const name of due) {
      if (done + 4 > budget && done) break // 一件最多查 4 次，額度不夠就留到下一輪
      const prev = st.items[name], old = prev?.v === METHOD ? prev : prev && { img: prev.img, d: prev.d } // 舊算法的價格不沿用
      const q1 = await search(name)
      if (q1.stop) break
      const s = q1.s
      // 查詢本身被拒（例如名稱有問題）：記下時間照一般間隔再試，不要每輪都排第一個浪費額度
      if (s.error) { st.items[name] = { ...old, ...all.get(name), v: METHOD, t: Date.now(), err: s.error.message, d: old?.d || [] }; console.log(name, '搜尋錯誤', s.error.message); if (q1.near) break; continue }
      const ids = s.result || [], f1 = await fetchIds(s, ids.slice(0, 10))
      if (f1.stop) break
      let f2 = { res: [] }, near = q1.near || f1.near
      if (ids.length > 20) {
        const q2 = await search(name, { option: 'exalted' })
        if (q2.stop) break // 查詢被拒時沒有 result，只用第一批
        f2 = await fetchIds(q2.s, (q2.s.result || []).slice(0, 10)); near ||= q2.near
      } else if (ids.length > 10) f2 = await fetchIds(s, ids.slice(10))
      if (f2.stop) break
      near ||= f2.near
      const res = [...new Map([...f1.res, ...f2.res].map(x => [x.id, x])).values()] // 兩次查詢可能抓到同一筆
      const img = res.find(x => x.item.icon)?.item.icon || old?.img
      const its = res.map(x => x.item).filter(i => i.explicitMods)
      const d = descOf(its.find(i => !i.corrupted) || its[0]) || old?.d || (res.length ? [] : undefined) // 查過但沒詞綴也記下（空陣列），不再補查
      const px = r => r.map(x => x.listing?.price).filter(p => p && curDiv[p.currency] != null).map(p => p.amount * curDiv[p.currency]).sort((a, b) => a - b)
      const low = px(res), ls = low.slice(0, 10)
      const k = ls.slice(Math.floor(ls.length / 5)), m = k.length >> 1
      const p = k.length ? (k.length % 2 ? k[m] : (k[m - 1] + k[m]) / 2) : null
      // 最高價：不超過參考價 10 倍裡最貴的一筆（20 筆以內前面已全抓）。先看排序最後 10 筆（不用多查），沒有合用的才請交易站找上限以內最貴的
      const lim = p * CAP, hi = []; let hiErr = '', stop = false // hiErr：查詢被拒，不寫最高價（否則會把便宜的掛單當成最高）
      if (p != null && ids.length > 20) {
        const has = cur => hi.some(x => x.listing?.price?.currency === cur && x.listing.price.amount * curDiv[cur] <= lim)
        const add = f => { if (f.stop) stop = true; else { near ||= f.near; hi.push(...f.res) } }
        const curs = lim >= 1 ? ['divine', 'exalted'] : ['exalted']
        if (s.total <= ids.length) add(await fetchIds(s, ids.slice(-10)))
        for (const cur of curs) {
          if (stop || hiErr || has(curs[0]) || has(cur)) break
          const q = await search(name, { option: cur, max: Math.floor(lim / curDiv[cur]) }, 'desc')
          if (q.stop) { stop = true; break }
          near ||= q.near; hiErr = q.s.error?.message || ''
          if (!hiErr) add(await fetchIds(q.s, (q.s.result || []).slice(0, 10)))
        }
      }
      if (stop) break
      const inCap = px([...res, ...hi]).filter(v => v <= lim)
      const r4 = v => +v.toPrecision(4), pp = old?.p // 前一次價格：算波動用
      st.items[name] = { ...all.get(name), v: METHOD, t: Date.now(), c: s.total || 0, img, ...(d && { d }), ...(pp != null && { pp }), ...(p != null && { p: r4(p), lo: r4(k[0]), hi: r4(k.at(-1)), k: k.length, ...(!hiErr && { mn: r4(inCap[0]), mx: r4(inCap.at(-1)) }) }), ...(hiErr && { err: hiErr }) }
      console.log(name, s.total || 0, '筆', p != null ? r4(p) + ' 神' : '—')
      if (near) { st.lastNote = '官方使用量達 70%，提早結束這一輪'; break }
    }
  } catch (e) { st.lastNote = '中斷：' + e.message; console.log(st.lastNote) } // 網路錯誤也要把已查到的價格和查詢紀錄存起來
  st.lastRun = Date.now(); st.lastCount = done
}

fs.mkdirSync(path.dirname(STATE), { recursive: true })
fs.writeFileSync(STATE + '.tmp', JSON.stringify(st)); fs.renameSync(STATE + '.tmp', STATE)
const PCLS = { 頭部: '頭盔', 長矛: '長鋒' } // 編年史的部位名稱 → 交易站官方分類名稱（其他兩邊相同）
// 部位：編年史 → 圖示路徑 → 同基底其他物品的部位 → 基底名稱結尾；都沒有就用交易站大類（飾品、護甲…）
const baseSlot = new Map(Object.values(st.items).map(x => [x.base, slotOf(x.img || '')]).filter(([, v]) => v))
// 結尾規則由已知部位的基底歸納（沒掛單就沒圖示時才用到；對不到的留在大類）
const SFX = [[/(戒指|之戒)$/, '戒指'], [/腰帶$/, '腰帶'], [/(項鍊|護身符)$/, '項鍊'], [/(護手|手套)$/, '手套'], [/(靴|鞋|腿甲)$/, '鞋子'], [/(法衣|外套|裝束|鎧甲|胸甲)$/, '胸甲'],
  [/(盔|頭環|便帽|面具|之面|頭冠)$/, '頭盔'], [/法器$/, '法器'], [/箭袋$/, '箭袋'], [/輕盾$/, '輕盾'], [/盾$/, '盾']]
const sfx = b => SFX.find(([re]) => re.test(b))?.[1]
const list = Object.entries(st.items).filter(([, x]) => x.c != null || x.p != null || x.v !== METHOD) // 只有錯誤、從沒查到的不列
  .map(([n, o]) => { let x = o
    if (x.v !== METHOD) { const { p, pp, lo, hi, k, c, mn, mx, ...rest } = x; x = { ...rest, w: 1 } } // 舊算法的價格不顯示，標「重新查詢中」
    const q = pdb.items?.[n]
    return { n, ...x, s: (q?.cls && (PCLS[q.cls] || q.cls)) || slotOf(x.img || '') || baseSlot.get(x.base) || sfx(x.base || '') || x.cat,
      ...(q?.d?.length ? { d: q.d, ds: 'pdb', ps: q.ps } : x.d?.length ? { ds: 'trade' } : {}) } })
fs.writeFileSync(OUT + '.tmp', 'window.TW_UNIQ = ' + JSON.stringify({ league: st.league || null, lastRun: st.lastRun || null, note: st.lastNote || '', total: list.length, items: list }))
fs.renameSync(OUT + '.tmp', OUT)
console.log(`傳奇物品：本輪查 ${budget > 0 ? st.lastCount : 0} 次，已有 ${list.length} 件價格。${st.lastNote || ''}`)
