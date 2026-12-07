// POE2 台服通貨價格：抓遊戲內「通貨交換」公開的每小時成交摘要（webtw.poecdn.com/poe2），
// 以「神聖石」為本位算出各物品的神聖石價，寫成 data-poe2.js，index.html 讀它顯示。
// 分類：直接用官方 trade2 static 的分組（14 類，含官方繁中標籤與排序）；小分類由 metadata 規則細分。
// 名稱/圖示：exchange metadata id → RePoE(poe2) base_items 取英文名與 art → trade2 static 以 art 對官方繁中名＋圖示。
// 用法：node price-poe2.mjs [聯盟名稱] [--no-open]   聯盟預設為交易量最大的非標準聯盟。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const cache = path.join(here, 'cache')
fs.mkdirSync(path.join(cache, 'hours'), { recursive: true })

const API = 'https://webtw.poecdn.com/api/currency-exchange/poe2/'
const DIVINE = 'Metadata/Items/Currency/CurrencyModValues'   // 神聖石＝本位
const EXALT  = 'Metadata/Items/Currency/CurrencyAddModToRare' // 崇高石（算匯率用）
const CHAOS  = 'Metadata/Items/Currency/CurrencyRerollRare'   // 混沌石
const HOURS = 24          // 價格、熱門、成交量用最近 24 小時
const HIST = 168          // 漲跌、走勢用最近 7 天
const SELL_HOURS = 6      // 賣價參考取最近幾個有成交的小時
const SPARK_POINTS = 28   // 走勢圖點數（每 6 小時一點 × 7 天）

const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' }
const getJson = async url => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }) // 對方卡住不回應時 30 秒放棄，不要卡住整個排程
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`)
  return r.json()
}
// 對照資料一天更新一次
const cached = async (file, url) => {
  const f = path.join(cache, file)
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 864e5) return JSON.parse(fs.readFileSync(f, 'utf8'))
  try { const j = await getJson(url); fs.writeFileSync(f, JSON.stringify(j)); return j }
  catch (e) { // 對照資料來源暫時掛掉：有舊檔就先用舊的，價格照常更新
    if (!fs.existsSync(f)) throw e
    console.warn(`⚠ ${file} 更新失敗，沿用舊檔：${e.message}`); return JSON.parse(fs.readFileSync(f, 'utf8'))
  }
}
// 過去的小時摘要不會再變，抓過就存；還沒發布的小時回傳空 markets，不存
const hour = async ts => {
  const f = path.join(cache, 'hours', ts + '.json')
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'))
  const j = await getJson(API + ts)
  // 維護中或格式變動時可能沒有 markets：統一成空陣列，下游不用每處判斷
  if (!Array.isArray(j?.markets)) return { ...j, markets: [] }
  if (j.markets.length) fs.writeFileSync(f, JSON.stringify(j))
  return j
}

// ---- 1. 每小時摘要：從最近一個已發布的小時往回抓 7 天 ----
const MAX_BACK = 48 // 最多往回找 48 小時；再找不到就是 API 停擺或改版，報錯結束，不要無限請求
let latest = Math.floor(Date.now() / 3.6e6) * 3600 - 3600
for (let tries = 1; !(await hour(latest)).markets.length; tries++) {
  if (tries >= MAX_BACK) { console.error(`往回 ${MAX_BACK} 小時都沒有已發布的成交摘要（API 維護或格式變動？），本次不更新`); process.exit(1) }
  latest -= 3600
}
const stamps = Array.from({ length: HIST }, (_, i) => latest - i * 3600)
const all = []
for (let i = 0; i < HIST; i += 12)
  all.push(...await Promise.all(stamps.slice(i, i + 12).map((ts, j) =>
    i + j < HOURS ? hour(ts) : hour(ts).catch(() => ({ markets: [] })))))
const digests = all.slice(0, HOURS)
for (const f of fs.readdirSync(path.join(cache, 'hours'))) if (+f.split('.')[0] < latest - 7 * 86400) fs.rmSync(path.join(cache, 'hours', f))

const rows = digests.flatMap(d => d.markets)
const volByLeague = {}
for (const m of rows) volByLeague[m.league] = (volByLeague[m.league] ?? 0) + 1
const league = process.argv.slice(2).find(a => !a.startsWith('--'))
  || Object.keys(volByLeague).filter(l => l !== '標準模式').sort((a, b) => volByLeague[b] - volByLeague[a])[0]
if (!league || !volByLeague[league]) { console.error(`找不到聯盟「${league ?? '（沒有非標準聯盟的成交）'}」，可用：${Object.keys(volByLeague).join('、')}`); process.exit(1) }

// ---- 2. 名稱/圖示/分類解析 ----
//   metadata id → base_items(英文名+art) → trade2 static(繁中名+圖示+官方分組+遊戲排序)
const base = await cached('base_items_poe2.json', 'https://repoe-fork.github.io/poe2/base_items.json')
const stat = await cached('trade2_static.json', 'https://pathofexile.tw/api/trade2/data/static')
const b64 = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
const artOfImage = img => { try { return JSON.parse(b64(img.split('/gen/image/')[1].split('/')[0]))[2].f } catch { return null } }
// art leaf → { zh, icon, cat(官方繁中), catId(英文), ord(遊戲順序) }
// 兩種對照：①trade2 id（=英文名 slug，基礎/高階/完美各有各的 id，最精確）②art leaf（同圖多階會撞，只當備援）
const leafInfo = new Map(), twById = new Map()
stat.result.forEach((g, gi) => g.entries.forEach((e, ei) => {
  const rec = { zh: e.text, icon: e.image ? 'https://web.poecdn.com' + e.image : null, cat: g.label || g.id, catId: g.id, ord: gi * 1000 + ei }
  if (e.id) twById.set(e.id, rec)
  const art = artOfImage(e.image || ''); if (!art) return
  const leaf = art.split('/').pop()
  if (!leafInfo.has(leaf)) leafInfo.set(leaf, rec)
}))
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
// 例：Uncut Skill Gem (Level 19) → uncut-skill-gem-level-19 → uncut-skill-gem-19
const slugCands = en => { const a = slug(en); return [a, a.replace(/-level-/, '-')] }
const ddsLeaf = v => (v?.visual_identity?.dds_file || '').match(/\/([^/.]+)\.dds/)?.[1]

// 小分類（group）：官方只有 14 大類，大類內依 metadata 規則再分（名詞用已核對過的 poe2db 譯名）
const subOf = (id, catId, catLabel) => {
  const leaf = id.split('/').pop() // 只看檔名：資料夾 SoulCores/ 底下也有魔偶、邪眼、渡鴉碎片
  if (catId === 'Ritual') return /Omen/i.test(leaf) ? '預兆' : /Talisman|Idol/i.test(leaf) ? '魔偶' : '祭祀'
  if (catId === 'Breach') return /JewelleryQuality|JewelQuality/i.test(id) ? '催化劑' : /Breach/i.test(id) ? '裂痕' : catLabel
  if (catId === 'Delirium') return /DistilledEmotion|Emotion/i.test(id) ? '液態情緒' : /Affliction|Simulacrum/i.test(id) ? '幻像' : catLabel
  if (catId === 'Vaal') return /SoulCore/i.test(leaf) ? '靈魂核心' : /Incursion|Corrupt/i.test(id) ? '瓦爾通貨' : catLabel
  if (catId === 'Abyss') return /Gaze/i.test(leaf) ? '邪眼' : '骸骨'
  if (catId === 'Essences') return /Perfect/i.test(id) ? '完美精髓' : /Greater/i.test(id) ? '高階精髓' : /Corrupted/i.test(id) ? '腐化精髓' : '精髓'
  if (catId === 'Currency') return /Perfect/i.test(id) ? '完美通貨' : /Greater|AddModToRare2|RerollRare2|UpgradeMagicToRare2/i.test(id) ? '高階通貨' : '通貨'
  if (catId === 'Expedition') return /Logbook|Saga/i.test(id) ? '探險日誌' : catLabel
  return catLabel
}

const resolved = new Map()
const info = id => {
  if (resolved.has(id)) return resolved.get(id)
  const v = base[id]
  const en = v?.name || id.split('/').pop()
  const leaf = ddsLeaf(v)
  const s = slugCands(en).map(k => twById.get(k)).find(Boolean) || (leaf && leafInfo.get(leaf))
  const catId = s?.catId || 'Misc'
  const cat = s?.cat || '其他'
  const r = { id, en, name: s?.zh || en, icon: s?.icon || null, cat, catId, ord: s?.ord ?? 99999, group: subOf(id, catId, cat), unresolved: !s }
  resolved.set(id, r); return r
}

// ---- 3. 價格：神聖石價只看「物品↔神聖石」、崇高石價只看「物品↔崇高石」的實際成交，互不換算（同 POE1 的混沌／神聖）----
//   price = 最近一個有成交的小時的成交均價（付出量÷換得量）；soldOut＝最新一小時摘要裡沒有它的掛單紀錄（只給「近 1 小時在售」篩選用）。
// ---- 4. 漲跌與走勢（成交量加權均價 VWAP，只用實際成交）----
function market(C) {
  const listed = new Map() // 最新一小時「物品」在售數量
  for (const m of digests[0].markets) if (m.league === league) {
    const [a, b] = m.market_pair
    for (const [x, y] of [[a, b], [b, a]]) if (y === C && m.highest_stock[x] > 0) listed.set(x, [m.lowest_stock[x], m.highest_stock[x]])
  }
  const px = {} // 物品 id → 價格資料
  // 往回看 7 天：24 小時內沒成交的物品（例：精髓、富豪石）也列出，價格取最近一次成交（灰色＋標幾天前）
  for (const [i, d] of all.entries()) for (const m of d.markets) {
    if (m.league !== league || !Object.values(m.volume_traded).every(v => v > 0)) continue
    const [a, b] = m.market_pair
    for (const [x, y] of [[a, b], [b, a]]) {
      if (y !== C) continue
      const stock = listed.get(x)
      const q = (px[x] ??= { stock: stock ?? [0, 0], soldOut: !stock, vol24: 0, vol1: 0 })
      const v = m.volume_traded
      if (i < HOURS) q.vol24 += v[x]
      else if (q.vol24) continue    // 24 小時內有成交的物品：價格照舊只看 24 小時
      if (i === 0) q.vol1 += v[x]   // 最新一小時成交量（熱門·近1h 用）
      const okR = [m.lowest_ratio[x], m.lowest_ratio[y], m.highest_ratio[x], m.highest_ratio[y]].every(r => r > 0 && isFinite(r))
      const avg = v[y] / v[x], lo = !okR ? avg : Math.min(m.lowest_ratio[y] / m.lowest_ratio[x], m.highest_ratio[y] / m.highest_ratio[x]),
            hi = !okR ? avg : Math.max(m.lowest_ratio[y] / m.lowest_ratio[x], m.highest_ratio[y] / m.highest_ratio[x])
      // 每小時賣家的最高/最低成交價；超過均價 3 倍或不到 1/3 視為掛錯單，用均價
      // 只取最近一次成交起 24 小時內的時段（24h 內沒成交的物品才不會混到一週前的價格）
      if ((q.h ??= []).length < SELL_HOURS && (q.ago == null || i - q.ago < HOURS)) q.h.push([lo < avg / 3 ? avg : lo, hi > avg * 3 ? avg : hi])
      if (q.price) continue
      Object.assign(q, { price: avg, ago: i, range: [lo, hi], volH: v[x] }) // 區間、成交量都是這個時段的（同 POE1）
    }
  }
  const sums = {} // 物品 id → 第 i 小時 [物品量, 通貨量]
  for (const [i, d] of all.entries()) for (const m of d.markets) {
    if (m.league !== league || !Object.values(m.volume_traded).every(v => v > 0)) continue
    const [a, b] = m.market_pair
    for (const [x, y] of [[a, b], [b, a]]) {
      if (y !== C) continue
      const h = ((sums[x] ??= [])[i] ??= [0, 0]); h[0] += m.volume_traded[x]; h[1] += m.volume_traded[y]
    }
  }
  return { px, sums }
}
const median = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2 }
const vwap = (s, from, to) => { let x = 0, y = 0, n = 0; for (let i = from; i < to; i++) if (s[i]) { x += s[i][0]; y += s[i][1]; n++ } return n ? { p: y / x, n } : null }
// 一種通貨的價格區塊（明細用）：參考價、均價、區間、成交、在售、漲跌、走勢
function block(q, s) {
  const now = s && vwap(s, 0, 24)
  const chg = before => now?.n >= 2 && before?.n >= 2 ? Math.round((now.p / before.p - 1) * 1000) / 10 : null
  // 走勢：每 6 小時一點，舊→新（左→右），與 index.html 的 spark() 一致（all[0]=最新）
  const sp = s ? Array.from({ length: SPARK_POINTS }, (_, k) => {
    const v = vwap(s, HIST - 6 * (k + 1), HIST - 6 * k); return v ? +v.p.toPrecision(4) : null
  }) : null
  return {
    price: +q.price.toPrecision(5), soldOut: q.soldOut || undefined, stock: q.soldOut ? undefined : q.stock,
    vol: Math.round(q.vol24), vol1: Math.round(q.vol1),
    ago: q.ago || undefined, range: q.range.map(r => +r.toPrecision(5)), volH: Math.round(q.volH), sellN: q.h.length,
    d1: chg(vwap(s, 24, 48)), d7: chg(vwap(s, 144, 168)), sp,
    // 掛單賣參考價（同 POE1）：最近 6 個有成交的小時，每小時最高成交價的中位數；quick＝最低成交價的中位數
    sell: +median(q.h.map(h => h[1])).toPrecision(5), quick: +median(q.h.map(h => h[0])).toPrecision(5),
  }
}
const { px, sums } = market(DIVINE)
const EXM = market(EXALT)
const exBlock = id => EXM.px[id]?.price ? block(EXM.px[id], EXM.sums[id]) : undefined

// ---- 5. 組成每個物品 ----
// 神聖石或崇高石任一有成交就列出（同 POE1：混沌或神聖任一有成交就列）
const items = []
for (const id of new Set([...Object.keys(px), ...Object.keys(EXM.px)])) {
  if (id === DIVINE) continue // 本位另外處理
  const q = px[id]?.price ? px[id] : null, ex = exBlock(id)
  if (!q && !ex) continue
  const meta = info(id)
  // 神聖石價放在最外層（div 等欄位；只有崇高石成交的物品沒有 div），崇高石價（獨立市場）放 ex
  const b = q ? { ...block(q, sums[id]), price: undefined } : { vol: ex.vol, vol1: ex.vol1 }
  items.push({
    id, n: meta.name, en: meta.en, cat: meta.cat, catId: meta.catId, group: meta.group, ord: meta.ord,
    img: meta.icon,
    ...b, div: q ? +q.price.toPrecision(5) : undefined,
    ex,
    unresolved: meta.unresolved || undefined,
  })
}
// 神聖石本身（本位）：固定 1
const divMeta = info(DIVINE)
let divVol = 0, divVol1 = 0
for (const [i, d] of digests.entries()) for (const m of d.markets) if (m.league === league && m.market_pair.includes(DIVINE)) {
  divVol += m.volume_traded[DIVINE] || 0; if (i === 0) divVol1 += m.volume_traded[DIVINE] || 0
}
items.unshift({
  id: DIVINE, n: '神聖石', en: 'Divine Orb', cat: divMeta.cat, catId: divMeta.catId, group: divMeta.group, ord: divMeta.ord,
  img: divMeta.icon, div: 1, base: true, vol: Math.round(divVol), vol1: Math.round(divVol1),
  d1: null, d7: null, sp: Array(SPARK_POINTS).fill(1), sell: 1, quick: 1, ex: exBlock(DIVINE),
})

// 匯率（1 神聖 ＝ ? 崇高 / ? 混沌）＝各自神聖石價的倒數
const rateOf = metaId => { const it = items.find(i => i.id === metaId); return it?.div ? Math.round(1 / it.div) : null }
// 熱門：神聖石市場＋崇高石市場的成交總值（崇高石部分用匯率換成神聖石，只用來排名；同 POE1 把神聖石換成混沌石排名）
const RX = rateOf(EXALT) || 100
const w = (it, k) => (it.div ? it.div * it[k] : 0) + (it.ex ? it.ex.price * it.ex[k] / RX : 0)
const worth = it => w(it, 'vol'), worth1 = it => (it.div ? it.div * it.vol1 : 0) + (it.ex ? it.ex.price * it.ex.vol1 / RX : 0)
const hot = [...items].filter(i => !i.base && worth(i) > 0).sort((a, b) => worth(b) - worth(a)).slice(0, 30).map(i => i.id)
const hot1 = [...items].filter(i => !i.base && worth1(i) > 0).sort((a, b) => worth1(b) - worth1(a)).slice(0, 30).map(i => i.id)

// 分類清單：照官方 trade2 排序，只留有物品的；每類取「神聖石成交總值最高」的物品圖示當 icon
const catOrder = {}; stat.result.forEach((g, i) => catOrder[g.id] = i)
const cats = []
for (const catId of [...new Set(items.map(i => i.catId))].sort((a, b) => (catOrder[a] ?? 99) - (catOrder[b] ?? 99))) {
  const inCat = items.filter(i => i.catId === catId)
  const icon = [...inCat].sort((a, b) => worth(b) - worth(a)).find(i => i.img)?.img || null
  cats.push({ k: catId, name: inCat[0].cat, icon, n: inCat.length })
}

const data = {
  generated: Date.now(), league, updated: (latest + 3600) * 1000,
  rateExalted: rateOf(EXALT), rateChaos: rateOf(CHAOS),
  // 頁首匯率的區間：崇高石的神聖石成交區間取倒數 → 1 神聖 ＝ 低～高 崇高（資料時段的成交）
  exRange: px[EXALT]?.range && [1 / px[EXALT].range[1], 1 / px[EXALT].range[0]].map(r => +r.toPrecision(4)), exAgo: px[EXALT]?.ago,
  hours: HOURS, hist: HIST, spark: SPARK_POINTS,
  cats, hot, hot1, items,
}
fs.writeFileSync(path.join(here, 'data-poe2.js.tmp'), 'window.TW_DATA = ' + JSON.stringify(data))
fs.renameSync(path.join(here, 'data-poe2.js.tmp'), path.join(here, 'data-poe2.js'))
const unres = items.filter(i => i.unresolved).length
console.log(`${league}：${items.length} 種（24h 有成交 ${items.filter(i => i.vol || i.ex?.vol).length}、神聖石價 ${items.filter(i => i.div).length}、崇高石價 ${items.filter(i => i.ex).length}、只有崇高石 ${items.filter(i => !i.div).length}），${cats.length} 分類，1 神聖 ≈ ${data.rateExalted} 崇高 / ${data.rateChaos} 混沌，` +
  `未解析繁中 ${unres} 種（${(100 - unres / items.length * 100).toFixed(0)}% 已對照），資料到 ${new Date(data.updated).toLocaleString('zh-TW')}`)
