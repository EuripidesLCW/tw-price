// 產生 pob-data.js：遊戲複製的中文物品 → 英文（給 Path of Building 貼上用）的對照表
// 資料來源：Awakened PoE Trade（MIT 授權）的繁中／英文資料（每條詞綴都附同一個英文 ref，可以一一配對），
// 再用台服／國際服交易網站的詞綴清單（同一個 id 一中一英）補新詞綴
// 稀有物品的隨機名字（前半＋後半兩個詞）：遊戲檔案的 Words 表，存在 pob-words.json
// 用法：node pob-build.mjs   （遊戲改版、APT 更新資料後再跑一次就好，不用每小時跑）
//   更新稀有名字字庫：在任一資料夾放 config.json
//     { "patch": "<https://raw.githubusercontent.com/poe-tool-dev/latest-patch-version/main/latest.txt 的版本>", "files": [],
//       "translations": ["English", "Traditional Chinese"], "tables": [{ "name": "Words", "columns": ["Wordlist", "Text", "Text2"] }] }
//   執行 npx pathofexile-dat（SnosMe 的開源工具，從官方更新伺服器讀檔）後，node pob-build.mjs --words "<那個資料夾>/tables"
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const BASE = 'https://raw.githubusercontent.com/SnosMe/awakened-poe-trade/master/renderer/public/data/'
const get = async f => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.text() }
const nd = t => t.split('\n').filter(Boolean).map(l => JSON.parse(l))
// client_strings.js 是 ES module：只取「KEY: '字串'」，正規式那些用不到
const strs = t => Object.fromEntries([...t.matchAll(/^\s*([A-Z_0-9]+):\s*(['"])(.*?)\2,?\s*$/gm)].map(m => [m[1], m[3]]))

const [zhS, enS, zhI, enI, zhC, enC] = await Promise.all(['cmn-Hant/stats.ndjson', 'en/stats.ndjson', 'cmn-Hant/items.ndjson', 'en/items.ndjson',
  'cmn-Hant/client_strings.js', 'en/client_strings.js'].map(get))

// 詞綴：key＝中文去空白（含零寬空白）、數字換成 #；值＝英文模板。有固定數值的（例如「1 個附加的天賦…」）另外存原字
const sp = s => s.replace(/[\s​-‍﻿]+/g, '')
const key = s => sp(s).replace(/[+-]?#/g, '#')
const clean = s => s.replace(/[​-‍﻿]/g, '').trim()
// 「同一句話在不同裝備上意思不同」的詞綴（例如護甲上的能量護盾是本地屬性）包成 resolve 一組，要拆開讀
const flat = list => list.flatMap(s => s.stats ?? [s])
const enByRef = new Map(flat(nd(enS)).map(s => [s.ref, s]))
const stats = {}, lit = {}
// 偽屬性（「total」合計）是查價工具自己算的，遊戲文字不會出現，不收；同一句中文對到多條時優先用一般隨機詞綴那條
const ids = s => s.trade?.ids ?? {}
const rank = s => ids(s).explicit ? 0 : ids(s).implicit ? 1 : 2
for (const s of flat(nd(zhS)).filter(s => Object.keys(ids(s)).some(k => k !== 'pseudo')).sort((a, b) => rank(a) - rank(b))) {
  const en = enByRef.get(s.ref)
  for (const m of s.matchers ?? []) {
    // 英文那邊配對不到（兩邊歸類不同，例如「暴擊時獲得狂怒球」英文併在「#% 機率…」底下）：ref 本身就是英文原文，直接用
    const e = en?.matchers?.find(x => !!x.negate === !!m.negate && x.value === m.value)?.string ?? (!m.negate && (m.value == null || !s.ref.includes('#')) ? s.ref : null)
    if (!e) continue
    if (m.value != null) lit[sp(m.string)] ??= clean(e)
    else stats[key(m.string)] ??= clean(e)
    splitLines(m.string, e)
  }
}
// 多行詞綴也逐行收一份（中英行數相同才收）：例如永恆珠寶第二行「範圍內的天賦臣服於卡魯」單獨也翻得出來，
// 遇到資料只收了單行版的變體（基洛瓦）時，另一行仍然對得上
function splitLines(zh, en) {
  const z = zh.split('\n'), e = en.split('\n')
  if (z.length > 1 && z.length === e.length) z.forEach((l, i) => { if (l.trim()) stats[key(l)] ??= clean(e[i]) })
}
// 第二個來源：台服／國際服交易網站的詞綴清單（同一個 id 一中一英），補 APT 還沒收錄的新詞綴
const trade = async u => (await (await fetch(u, { headers: { 'user-agent': 'tw-price-build' } })).json()).result.flatMap(g => g.entries)
const [twT, enT] = await Promise.all([trade('https://pathofexile.tw/api/trade/data/stats'), trade('https://www.pathofexile.com/api/trade/data/stats')])
const enById = new Map(enT.map(e => [e.id, e.text]))
let added = 0
for (const t of twT) {
  const e = enById.get(t.id); if (!e || t.type === 'pseudo' || t.text.includes('\n') !== e.includes('\n')) continue
  const k = key(t.text); if (!stats[k]) { stats[k] = clean(e); added++ }
  splitLines(t.text, e)
  // 永恆珠寶：交易網站的單行版少了「名」（「基洛瓦指揮領導超過#戰士」），遊戲裡是「…超過14245名戰士」
  if (/指揮領導超過#戰士$/.test(k)) stats[k.replace(/#戰士$/, '#名戰士')] ??= clean(e)
}
// 稀有物品名字：Words 表的類別 1＝前半（亂世→Entropy）、2＝後半（之途→Road）；英文、繁中兩份同順序一對一
// 同一個中文對到多個英文時（例如「災變」＝Twisted／Cataclysm）只能取第一個，名字只是顯示用
const wordsFile = path.join(here, 'pob-words.json'), wi = process.argv.indexOf('--words')
if (wi > 0) {
  const dir = process.argv[wi + 1], E = JSON.parse(fs.readFileSync(path.join(dir, 'English/Words.json'), 'utf8'))
  const T = JSON.parse(fs.readFileSync(path.join(dir, 'Traditional Chinese/Words.json'), 'utf8'))
  if (E.length !== T.length) throw new Error('英文與繁中 Words 筆數不同')
  const w = { pre: {}, suf: {} }
  T.forEach((t, i) => { const m = t.Wordlist === 1 ? w.pre : t.Wordlist === 2 ? w.suf : null; if (m && t.Text2.trim()) m[t.Text2.trim()] ??= E[i].Text2.trim() })
  fs.writeFileSync(wordsFile, JSON.stringify(w))
}
const names = JSON.parse(fs.readFileSync(wordsFile, 'utf8'))
// 物品名稱：基底、傳奇、寶石……（地圖區域用不到）
const items = {}
for (const i of nd(zhI)) if (i.namespace !== 'AREA' && i.refName && i.name !== i.refName) items[i.name] ??= i.refName
// 介面字串（稀有度: 、物品等級: 、已汙染…）：同一個 key 兩種語言對照
const ec = strs(enC), ui = {}
for (const [k, v] of Object.entries(strs(zhC))) if (ec[k] && v.trim()) ui[v.trim()] = ec[k].trim()
// APT 沒有的武器屬性
Object.assign(ui, { '混沌傷害:': 'Chaos Damage:', '武器距離:': 'Weapon Range:' })

const out = `// 由 pob-build.mjs 產生，請勿手改。資料來源：Awakened PoE Trade（MIT 授權）、Path of Exile 交易網站詞綴清單、遊戲檔案 Words 表\nwindow.TW_POB = ${JSON.stringify({ stats, lit, items, ui, names })}\n`
fs.writeFileSync(path.join(here, 'pob-data.js'), out)
// 自我檢查：每一條中文詞綴代入數字，用頁面上真正的轉換函式（template.html 的 toPob）跑一次，必須全部翻得出來
{
  const html = fs.readFileSync(path.join(here, 'template.html'), 'utf8')
  const toPob = new Function('return ' + html.slice(html.indexOf('function toPob('), html.indexOf('async function pobCopy')))()
  const P = { stats, lit, items, ui, names }, bad = []
  for (const s of flat(nd(zhS))) for (const m of s.matchers ?? []) {
    if (!stats[key(m.string)] && !lit[sp(m.string)]) continue // 對照表沒收的（偽屬性等）不算
    const line = clean(m.string.replace(/#/g, '12'))
    if (toPob('稀有度: 稀有\n測試\n皮革腰帶\n--------\n' + line, P).skipped) bad.push(line)
  }
  console.log(bad.length ? `⚠ 有 ${bad.length} 條翻不出來：\n  ${bad.slice(0, 10).join('\n  ')}` : '自我檢查：全部詞綴都翻得出來 ✓')
}
console.log(`詞綴 ${Object.keys(stats).length}（交易網站補 ${added}）＋固定值 ${Object.keys(lit).length}、物品 ${Object.keys(items).length}、介面 ${Object.keys(ui).length}，${(out.length / 1024 / 1024).toFixed(2)} MB`)
