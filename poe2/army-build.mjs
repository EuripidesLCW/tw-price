// 產生「排兵」頁的兵種資料 army-data.js 和部隊圖 army-faces.js（來源：流亡2編年史）。賽季資料，手動執行就好，不進每小時排程。
//   node army-build.mjs
// 特性用「原文整句」對照成欄位：文字或數值一變就對不到，直接報錯、不覆寫舊檔，不會默默算錯。
import { writeFileSync } from 'node:fs'
const URL_ = 'https://poe2db.tw/tw/Conquerors_of_Wraeclast'
const PORTRAIT = 'https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Conquerors/Portraits/'
const OUT = new URL('./army-data.js', import.meta.url)

const el = (type, zh) => [`對${zh}脆弱的部隊造成 100% 更多傷害。 / 對具有${zh}抗性的部隊造成 50% 更少傷害`, { el: type }]
// vs＝對某標籤的傷害倍率；el＝傷害屬性（剋弱點 ×2、遇抗性 ×0.5）；taken＝承傷倍率；hits＝攻擊次數
// aura＝給友軍的效果、curse＝給敵軍的效果：[範圍, 效果]；daze＝目眩對象；vamp＝每多一格吸血部隊的加成；alone＝沒有相鄰友軍時的傷害、生命倍率
const FX = new Map([
  ['對巨型部隊造成 100% 更多傷害', { vs: { 巨型: 2 } }],
  ['對輕型部隊造成 100% 更多傷害', { vs: { 輕型: 2 } }],
  ['對不死生物造成 100% 更多傷害', { vs: { 不死: 2 } }],
  ['對野獸造成 100% 更多傷害', { vs: { 野獸: 2 } }],
  ['對人類造成 100% 更多傷害', { vs: { 人類: 2 } }],
  el('fire', '火焰'), el('cold', '冰冷'), el('lightning', '閃電'),
  ['承受來自敵方遠程傷害的傷害總量少 75%', { taken: { ranged: 0.25 } }],
  ['承受 50% 更少物理傷害', { taken: { phys: 0.5 } }],
  ['承受 90% 更少物理傷害', { taken: { phys: 0.1 } }],
  ['可抵抗閃電傷害', { res: ['lightning'] }],
  ['造成兩次傷害', { hits: 2 }],
  ['與此部隊對齊的友軍受到鼓舞', { aura: [['aligned', 'inspired']] }],
  ['前方的友軍受到振奮', { aura: [['front', 'exalted']] }],
  ['相鄰的友軍擁有耐力', { aura: [['adjacent', 'endurance']] }],
  ['前方的友軍為無形', { aura: [['front', 'intangible']] }],
  ['以火焰傷害強化相鄰的近戰部隊', { aura: [['adjacent', 'meleeFire']] }],
  ['以閃電傷害強化相鄰的近戰部隊', { aura: [['adjacent', 'meleeLightning']] }],
  ['與此部隊對齊的敵方部隊受到虹吸', { curse: [['aligned', 'siphoned']] }],
  ['相鄰的敵方部隊無法格擋傷害', { curse: [['adjacent', 'noBlock']] }],
  ['使距離較遠的敵方部隊目眩，使其無法行動', { daze: 'far' }],
  ['使距離較近的敵方部隊目眩，使其無法行動', { daze: 'near' }],
  ['無法被目眩', { noDaze: true }],
  ['使用不潔魔法', { unholy: true }],
  ['不會受到不潔魔法的傷害', { noUnholy: true }],
  ['以距離較遠的敵方部隊為目標', { target: 'far' }],
  ['射程有限，但視為近戰', { thrown: true }],
  ['軍隊中每有一個其他配置了吸血部隊的位置，便造成 20% 更多傷害並擁有 20% 更多生命', { vamp: 0.2 }],
  ['若沒有相鄰的友軍，則造成 100% 更多傷害並擁有 100% 更多生命', { alone: 2 }],
  ['死亡時不會從軍隊中移除', { keeps: true }],
  ['在戰鬥結束時死亡', { dies: true }],
])
const TAG = { 人類: '人類', 野獸: '野獸', 不死: '不死', 巨型部隊: '巨型', 輕型部隊: '輕型', 近戰: '近戰', 遠程: '遠程' }
const EL = { 火焰: 'fire', 冰冷: 'cold', 閃電: 'lightning', 物理攻擊: 'phys' }
// 名詞定義（編年史的說明視窗，2026-12-27 查）：鼓舞、振奮＝傷害；耐力、虹吸＝生命
const KEYWORDS = { inspired: { dmg: 1.5 }, exalted: { dmg: 2 }, endurance: { life: 1.5 }, siphoned: { life: 0.5 } }

// 階級：左上角金色箭頭（一個＝老兵、兩個＝菁英）；戰力不變（2026-12-27 截圖驗算：老兵古靈狙擊手仍算 9）
const RANKS = { veteran: 1.5, elite: 2 }, RANK_TEXT = { 'Regular': 1, '50%更多生命和傷害': 1.5, '100%更多生命和傷害': 2 }

const text = s => s.replace(/<br\s*\/?>/g, ' / ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
const die = m => { throw new Error(m) }
const num = (s, what) => /^[\d,]+$/.test(s ?? '') ? +s.replace(/,/g, '') : die(`${what} 不是數字：${s}`)

function parse(card) {
  const n = text(card.match(/<span href="[^"]+"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? '') || die('有一筆抓不到名稱')
  const slug = card.match(/<span href="([^"]+)"/)[1]
  const hover = card.match(/<span href="[^"]+" data-hover="(https:[^"]+)"/)?.[1] // 偶爾有一兩筆還沒產生連結，用同兵種其他筆的
  const prop = {}
  for (const m of card.matchAll(/<div class="property">([^<:]+): <span class='colourDefault'>([\s\S]*?)<\/span><\/div>/g)) prop[m[1]] = text(m[2])
  const top = card.match(/<div class="property"><span class='colourDefault'>([\s\S]*?)<\/span><\/div>/)?.[1] ?? die(`${n}：沒有標籤`)
  const tags = text(top).split(' ').map(t => TAG[t] ?? die(`${n}：沒看過的標籤「${t}」`))
  if (tags.includes('近戰') === tags.includes('遠程')) die(`${n}：近戰／遠程應該剛好一個`)
  const rank = card.match(/<img[^>]*data-bs-title="([^"]*)"\/>/)?.[1] // 舊版頁面沒有這個圖示
  if (rank !== undefined && !(rank in RANK_TEXT)) die(`${n}：沒看過的階級「${rank}」`)
  const u = { slug, n, hover, fac: prop.Faction || die(`${n}：沒有陣營`), power: num(prop['戰力'], n + ' 戰力'), life: num(prop['生命'], n + ' 生命'), dmg: num(prop['傷害'], n + ' 傷害'), tags, weak: [], res: [] }
  // 弱點、抗性圖示
  for (const m of top.matchAll(/alt="IconEnemy[^>]*data-bs-title="([^"]+)"/g)) {
    const [, e, k] = m[1].match(/^(.+)(脆弱|抗性)$/) ?? die(`${n}：沒看過的圖示「${m[1]}」`)
    u[k === '脆弱' ? 'weak' : 'res'].push(EL[e] ?? die(`${n}：沒看過的屬性「${e}」`))
  }
  u.text = [...card.matchAll(/FeatureIcons\/[^>]*>\s*<div>([\s\S]*?)<\/div>/g)].map(m => text(m[1]))
  const icons = (card.match(/FeatureIcons\//g) ?? []).length
  if (icons !== u.text.length) die(`${n}：有 ${icons} 個特性，只讀到 ${u.text.length} 個`)
  for (const t of u.text) {
    const f = FX.get(t) ?? die(`${n}：沒看過的特性「${t}」，請在 FX 補上`)
    for (const [k, v] of Object.entries(f)) {
      if (k === 'res') u.res = [...new Set([...u.res, ...v])]
      else if (Array.isArray(v)) u[k] = [...(u[k] ?? []), ...v]
      else if (typeof v === 'object') u[k] = { ...u[k], ...v }
      else if (u[k] !== undefined) die(`${n}：「${k}」重複出現，欄位放不下`)
      else u[k] = v
    }
  }
  u.cost = {}
  for (const [k, p] of [['atlas', 'Atlas Cost'], ['bastion', 'Bastion Cost']]) if (prop[p]) u.cost[k] = num(prop[p].replace(/ Gold$/, ''), n + ' ' + p)
  return u
}

const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', Referer: 'https://poe2db.tw/' }, signal: AbortSignal.timeout(60000) }); if (!r.ok) die(`${u} 回應 ${r.status}`); await new Promise(r => setTimeout(r, 60)); return r }
const html = await (await get(URL_)).text()
const a = html.indexOf('id="Troops"'), b = html.indexOf('id="Buildings"', a)
if (a < 0 || b < 0) die('找不到兵種區塊，編年史可能改版')
const cards = html.slice(a, b).split('<div class="col">').slice(1)
const total = +html.slice(a, b).match(/Troops \/(\d+)/)?.[1]
if (cards.length !== total) die(`頁面寫 ${total} 筆，只讀到 ${cards.length} 筆`)

// 同一種兵會重複列出（一般／老兵／菁英，花費也可能不同）：合併，其他欄位不一樣就報錯
const units = new Map()
for (const u of cards.map(parse)) {
  const o = units.get(u.slug)
  if (!o) { units.set(u.slug, u); continue }
  o.hover ??= u.hover; u.hover = o.hover
  o.ranked = u.ranked = true // 有老兵、菁英階級
  for (const [k, v] of Object.entries(u.cost)) if (o.cost[k] !== undefined && o.cost[k] !== v) die(`${u.n}：${k} 花費有兩種`); else o.cost[k] = v
  if (JSON.stringify({ ...u, cost: 0, hover: 0 }) !== JSON.stringify({ ...o, cost: 0, hover: 0 })) die(`${u.n}：重複的資料不一致`)
}
const list = [...units.values()]
if (new Set(list.map(u => u.n)).size !== list.length) die('有兩種兵同名')

// 說明視窗：說明文字（有些行為只寫在這裡）和部隊圖（就是遊戲格子的原圖）。圖存成本地檔：編年史不允許別的網站讀像素
const DESC = [
  [/以敵方後排為目標/, { target: 'back' }], [/距離最遠的敵人/, { target: 'far' }],
  [/(治療相鄰的友軍|相鄰的友軍回復生命|相鄰的友軍部隊將會重生)/, { heal: 'adjacent' }],
  [/敵方遠程單位目眩/, { daze: 'ranged' }], [/敵方近戰單位目眩/, { daze: 'melee' }], [/使前方的敵人目眩/, { daze: 'front' }],
]
const faces = {}
for (const u of list) {
  const h = await (await get(u.hover ?? die(`${u.n}：沒有說明視窗連結`))).text(); delete u.hover
  u.desc = text(h.match(/FlavourText">([\s\S]*?)<\/div>/)?.[1] ?? '') || die(`${u.n}：沒有說明文字`)
  for (const [re, f] of DESC) if (re.test(u.desc)) Object.assign(u, f)
  if (/遠程士兵/.test(u.desc)) u.tags = u.tags.map(t => t === '近戰' ? '遠程' : t) // 艾茲麥長弓兵標籤寫近戰、說明寫遠程，以說明為準
  u.img = h.match(/Portraits\/([^"]*MediumPortrait[^"]+\.webp)/)?.[1] ?? die(`${u.n}：沒有部隊圖`)
  const b = Buffer.from(await (await get(PORTRAIT + u.img)).arrayBuffer())
  if (b.subarray(8, 12).toString() !== 'WEBP') die(`${u.n}：部隊圖格式不對`)
  faces[u.slug] = b.toString('base64')
}
if (new Set(Object.values(faces)).size !== list.length) die('有兩種兵的圖相同，編年史可能有錯（2026-12-27 總表發生過），晚點再試')
if (list.some(u => u.daze === 'far' || u.daze === 'near')) die('有目眩的對象沒寫在說明裡')
for (const k of ['Veteran', 'Elite']) faces['_' + k.toLowerCase()] = Buffer.from(await (await get(PORTRAIT.replace('Portraits/', `IconRank${k}.webp`))).arrayBuffer()).toString('base64')
const data = { source: URL_, updated: new Date().toISOString().slice(0, 10), keywords: KEYWORDS, ranks: RANKS }
const body = `// 由 army-build.mjs 產生，不要手改。資料：流亡2編年史（CC BY-NC-SA 3.0）\nwindow.POE2_ARMY = ${JSON.stringify(data).slice(0, -1)},"units":[\n${list.map(u => JSON.stringify(u)).join(',\n')}\n]}\n`
writeFileSync(OUT, body)
writeFileSync(new URL('./army-faces.js', import.meta.url), `// 由 army-build.mjs 產生。部隊圖（webp base64），來源：流亡2編年史\nwindow.POE2_FACES = ${JSON.stringify(faces)}\n`)
console.log(`${cards.length} 筆 → ${list.length} 種兵，${new Set(list.flatMap(u => u.text)).size} 種特性全部轉換完成`)
