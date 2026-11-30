// 產生 pob-data.js：遊戲複製的中文物品 → 英文（給 Path of Building 貼上用）的對照表
// 資料來源：Awakened PoE Trade（MIT 授權）的繁中／英文資料，每條詞綴都附同一個英文 ref，可以一一配對
// 用法：node pob-build.mjs   （遊戲改版、APT 更新資料後再跑一次就好，不用每小時跑）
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
  const en = enByRef.get(s.ref); if (!en) continue
  for (const m of s.matchers ?? []) {
    const e = en.matchers?.find(x => !!x.negate === !!m.negate && x.value === m.value); if (!e) continue
    if (m.value != null) lit[sp(m.string)] ??= clean(e.string)
    else stats[key(m.string)] ??= clean(e.string)
  }
}
// 物品名稱：基底、傳奇、寶石……（地圖區域用不到）
const items = {}
for (const i of nd(zhI)) if (i.namespace !== 'AREA' && i.refName && i.name !== i.refName) items[i.name] ??= i.refName
// 介面字串（稀有度: 、物品等級: 、已汙染…）：同一個 key 兩種語言對照
const ec = strs(enC), ui = {}
for (const [k, v] of Object.entries(strs(zhC))) if (ec[k] && v.trim()) ui[v.trim()] = ec[k].trim()

const out = `// 由 pob-build.mjs 產生，請勿手改。資料來源：Awakened PoE Trade（MIT 授權）\nwindow.TW_POB = ${JSON.stringify({ stats, lit, items, ui })}\n`
fs.writeFileSync(path.join(here, 'pob-data.js'), out)
console.log(`詞綴 ${Object.keys(stats).length}＋固定值 ${Object.keys(lit).length}、物品 ${Object.keys(items).length}、介面 ${Object.keys(ui).length}，${(out.length / 1024 / 1024).toFixed(2)} MB`)
