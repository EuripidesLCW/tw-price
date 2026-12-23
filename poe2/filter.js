// POE2 過濾器調整：讀玩家的過濾器（FilterBlade 等），在最上面加兩種規則，原內容一字不改。
//   A. 只留玩家勾選的武器／防具類型／副手，其他普通～稀有的隱藏（傳奇不受影響）
//   B. 台服價格和作者分級差很多的物品，改用作者自己同價位物品的樣式
// 做法同 POE1 的 filter.js（模擬遊戲由上往下比對 → 依樣式分組 → 組內台服價中間值＝作者認定的價位），POE2 的不同處：
//   - 單位是崇高石；成交太少的物品升級、降級都不動（POE2 冷門物品常掛 1 神聖石卻一天只成交 1 個）
//   - 只寫原檔出現過的底材名稱：交易站名稱不一定是底材名，遊戲遇到不認得的名稱會整份載入失敗
//   - 降級只在地圖階段（AreaLevel >= 65）生效，不影響升級期
//   - 再上傳產生過的檔案時，先拿掉上次加的那一段
// 網頁與 node 測試（filter.test.cjs）共用：poe2Filter(TW_DATA, 原檔文字, 選項) → { text, changes, … }
(function (root) {
  const BEGIN = '# ===== 台服過濾器調整 開始 =====', END = '# ===== 台服過濾器調整 結束 ====='
  const RATIO = 5, MIN_VOL = 20, MIN_GROUP = 3 // 一種樣式至少 3 件才拿來推價位（少於 3 件多半是專屬樣式）
  const FIXED = new Set(['Divine Orb', 'Exalted Orb', 'Chaos Orb']) // 基本交易通貨照作者
  const AREA = 80
  const STYLE = /^(Set(Text|Background|Border)Color|SetFontSize|PlayAlertSound(Positional)?|CustomAlertSound(Optional)?|(Disable|Enable)DropSound(IfAlertSound)?|MinimapIcon|PlayEffect)$/
  const SOUND = ['PlayAlertSound', 'PlayAlertSoundPositional', 'CustomAlertSound', 'CustomAlertSoundOptional']
  const LOOK = ['SetTextColor', 'SetBackgroundColor', 'SetBorderColor', 'SetFontSize', 'PlayEffect', 'MinimapIcon']
  const RARITY = ['Normal', 'Magic', 'Rare', 'Unique']

  // ── A. 裝備類型（名稱：流亡2編年史）──
  const WEAPONS = [['One Hand Swords', '單手劍'], ['Two Hand Swords', '雙手劍'], ['One Hand Maces', '單手錘'], ['Two Hand Maces', '雙手錘'], ['Spears', '長矛'], ['Daggers', '匕首'], ['Quarterstaves', '細杖'],
    ['Bows', '弓'], ['Crossbows', '十字弓'], ['Traps', '陷阱'], ['Talismans', '魔符'], ['Wands', '法杖'], ['Sceptres', '權杖'], ['Staves', '長杖']]
  const OFFHAND = [['Tower Shields', '塔盾', [1, 0, 0]], ['Targes', '圓盾', [1, 1, 0]], ['Crest Shields', '紋章盾', [1, 0, 1]], ['Bucklers', '輕盾', [0, 1, 0]], ['Foci', '法器', [0, 0, 1]], ['Quivers', '箭袋', [0, 0, 0]]] // 第三欄：有沒有護甲、閃避、能量護盾
  const DEF = [['a', '護甲', [1, 0, 0]], ['e', '閃避', [0, 1, 0]], ['s', '能量護盾', [0, 0, 1]], ['ae', '護甲＋閃避', [1, 1, 0]], ['as', '護甲＋能量護盾', [1, 0, 1]], ['es', '閃避＋能量護盾', [0, 1, 1]]]
  const q = a => a.map(x => `"${x}"`).join(' ')
  function gearRules(g = {}) {
    const out = [], hide = (...l) => out.push('Hide', '    Rarity Normal Magic Rare', ...l.map(x => '    ' + x), '')
    for (const [all, sel] of [[WEAPONS, g.weapons], [OFFHAND, g.offhand]]) {
      if (!sel?.length) continue // 沒勾＝不篩選
      const rest = all.map(x => x[0]).filter(c => !sel.includes(c))
      if (rest.length) hide('Class == ' + q(rest))
    }
    if (g.def?.length) for (const [k, , f] of DEF) if (!g.def.includes(k))
      hide('Class == "Body Armours" "Boots" "Gloves" "Helmets"', ...['BaseArmour', 'BaseEvasion', 'BaseEnergyShield'].map((n, i) => n + (f[i] ? ' > 0' : ' 0')))
    return out
  }

  // ── 讀過濾器 ──
  function tokens(line) {
    const out = [], re = /"([^"]*)"|(#.*)|(\S+)/g; let m
    while ((m = re.exec(line))) { if (m[2] != null) break; out.push(m[1] ?? m[3]) }
    return out
  }
  function parse(text) {
    const blocks = []; let b = null
    for (const raw of text.split(/\r?\n/)) {
      const [k, ...rest] = tokens(raw.trim())
      if (!k) continue
      if (k === 'Show' || k === 'Hide' || k === 'Minimal') { blocks.push(b = { show: k !== 'Hide', cont: false, conds: [], style: {} }); continue }
      if (!b) continue
      if (k === 'Continue') b.cont = true
      else if (STYLE.test(k)) b.style[k] = raw.trim().replace(/\s+#.*$/, '').replace(/\s+/g, ' ')
      else b.conds.push({ key: k, op: /^(==|!=|<=|>=|<|>|=|!)$/.test(rest[0]) ? rest.shift() : '=', vals: rest })
    }
    return blocks
  }
  const cmp = (a, op, b) => op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : op === '>=' ? a >= b : op[0] === '!' ? a !== b : a === b
  function test({ key, op, vals }, it) {
    if (key === 'Class' || key === 'BaseType') {
      const v = key === 'Class' ? it.cls : it.en, hit = vals.some(x => op === '==' || op === '!=' ? x === v : v.includes(x))
      return op[0] === '!' ? !hit : hit
    }
    if (key === 'Rarity') return vals.some(x => cmp(RARITY.indexOf(it.rarity ?? 'Normal'), op, RARITY.indexOf(x)))
    const n = { StackSize: it.stack ?? 1, AreaLevel: it.area ?? AREA, GemLevel: it.lv, BaseArmour: it.def?.[0], BaseEvasion: it.def?.[1], BaseEnergyShield: it.def?.[2] }[key]
    return n != null && vals.some(x => cmp(n, op, +x)) // 其他條件（插槽、詞綴…）是裝備用的，當作不符合
  }
  function simulate(blocks, it) {
    let style = {}, last = null
    for (const b of blocks) {
      if (!b.conds.every(c => test(c, it))) continue
      style = { ...style, ...b.style }; last = b
      if (!b.cont) break
    }
    return { show: last ? last.show : true, style }
  }

  const lookKey = s => (s.show ? 'S|' : 'H|') + LOOK.map(k => s.style[k] ?? '').join('|')
  const soundOf = st => SOUND.map(k => st[k]).find(Boolean) ?? ''
  const median = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2 }
  // 醒目程度：確認升級真的更醒目、降級真的更不起眼
  function loud(s) {
    if (!s.show) return -1
    const n = l => +(l ?? '').split(' ')[1], st = s.style, mm = st.MinimapIcon ? n(st.MinimapIcon) : -1
    return (n(st.SetFontSize) || 32) + (st.PlayEffect ? 15 : 0) + (mm >= 0 ? 3 - mm : 0) * 6 + (soundOf(st) ? 10 : 0) + (st.SetBackgroundColor ? 5 : 0)
  }
  // 過濾器的 Class（由官方物品代號判斷）；未切割寶石的規則不寫 Class，用 GemLevel
  const classOf = i => i.id.includes('/SoulCores/') ? 'Augment' : /^Omen /.test(i.en) ? 'Omen' : /^Uncut /.test(i.en) ? 'Uncut' : /\/Gems?\//.test(i.id) ? 'Support Gems' : i.id.includes('/Currency/') ? 'Stackable Currency' : 'Other'

  // 單價（崇高石）：成交量較大那個市場的參考價；hist＝近 48 小時中位數（走勢 6 小時一點），短暫跌價時不降級
  function priced(i, RX) {
    const d = i.div != null ? { p: i.sell, v: i.vol || 0, sp: i.sp, k: RX } : null, e = i.ex ? { p: i.ex.sell, v: i.ex.vol || 0, sp: i.ex.sp, k: 1 } : null
    const m = d && (!e || d.v > e.v) ? d : e
    if (!m || !(m.p > 0)) return null
    const h = (m.sp || []).slice(-8).filter(x => x > 0)
    return { v: m.p * m.k, vol: (d?.v || 0) + (e?.v || 0), hist: h.length ? median(h) * m.k : m.p * m.k }
  }

  function strip(text) { // 拿掉上次產生的那一段
    const a = text.indexOf(BEGIN), b = text.indexOf(END)
    return a >= 0 && b > a ? text.slice(0, a) + text.slice(b + END.length).replace(/^(\r?\n){1,2}/, '') : text
  }

  function poe2Filter(T, original, opt = {}) {
    const bom = original.charCodeAt(0) === 0xfeff, body = strip(bom ? original.slice(1) : original)
    const ratio = opt.ratio ?? RATIO, minVol = opt.minVol ?? MIN_VOL, minPrice = opt.minPrice ?? 1, keep = new Set(opt.keep ?? []), usePrice = opt.price !== false
    const blocks = parse(body), RX = T.rateExalted
    if (blocks.filter(b => b.conds.length).length < 20) throw new Error('這個檔案看起來不是過濾器（讀不到規則）')
    if (blocks.some(b => b.conds.some(c => c.key === 'Class' && c.vals.some(v => /^Divination/.test(v))))) throw new Error('這是 POE1 的過濾器，請選「Path of Exile 2」資料夾裡的檔案')
    if (usePrice && !RX) throw new Error('目前還沒有神聖石換崇高石的成交價，暫時不能依價格調整；可以先關閉「依台服價格調整」')

    // 檔案最上面（第一條 Show 之前）已手動整類隱藏玩家勾選的裝備（例：「只留匕首」）：勾了也不會出現，要提醒
    const top = blocks.slice(0, blocks.findIndex(b => b.show))
    const plain = top.filter(b => !b.cont && b.conds.some(c => c.key === 'Class') && b.conds.every(c => /^(Class|Rarity|Base(Armour|Evasion|EnergyShield))$/.test(c.key)))
    const g = opt.gear ?? {}, blocked = it => plain.some(b => b.conds.every(c => test(c, { rarity: 'Rare', ...it })))
    const conflict = [
      ...WEAPONS.filter(([c]) => g.weapons?.includes(c) && blocked({ cls: c })),
      ...OFFHAND.filter(([c, , def]) => g.offhand?.includes(c) && blocked({ cls: c, def })),
      ...DEF.filter(([k, , def]) => g.def?.includes(k) && blocked({ cls: 'Body Armours', def })),
    ].map(x => x[1])

    const names = new Set(blocks.flatMap(b => b.conds.filter(c => c.key === 'BaseType').flatMap(c => c.vals)))
    const stacks = [...new Set(blocks.flatMap(b => b.conds.filter(c => c.key === 'StackSize').flatMap(c => c.vals.map(Number))))].filter(n => n > 0)
    // 類別以原檔為準（同一條規則同時寫了 Class 和這個底材），原檔沒寫 Class 才用猜的
    const clsBy = new Map()
    for (const b of blocks) {
      const c = b.conds.find(c => c.key === 'Class'), n = b.conds.find(c => c.key === 'BaseType')
      if (c && n?.op === '==') for (const v of n.vals) (clsBy.get(v) ?? clsBy.set(v, new Set()).get(v)).add(c.vals.join('|'))
    }
    const clsOf = (i, base) => { const own = [...clsBy.get(base) ?? []].flatMap(x => x.split('|')), guess = classOf(i); return !own.length || own.includes(guess) ? guess : own[0] }
    const stackRules = blocks.filter(b => b.conds.some(c => c.key === 'StackSize'))
    const items = [], skipped = [], guarded = []
    if (usePrice) for (const i of T.items) {
      if (!i.en) continue
      const lv = +(i.en.match(/^Uncut .*\(Level (\d+)\)$/)?.[1] ?? 0) || undefined, base = lv ? i.en.replace(/ \(Level.*/, '') : i.en
      const pr = priced(i, RX)
      if (!pr) continue
      if (!names.has(base)) { skipped.push(i); continue } // 原檔沒寫到的名稱不碰
      const it = { en: i.en, cls: clsOf(i, base), lv }, s = simulate(blocks, it), key = i.catId + '#' + it.cls + '#' + lookKey(s)
      // 樣式會隨疊數改變的（例：碎片疊到 20 個更醒目）照作者，加一條固定樣式會蓋掉
      const byStack = stackRules.some(b => b.conds.every(c => c.key === 'StackSize' || test(c, it))) && stacks.some(n => [n, n + 1].some(k => { const x = simulate(blocks, { ...it, stack: k }); return lookKey(x) !== lookKey(s) || soundOf(x.style) !== soundOf(s.style) }))
      items.push({ i, it, base, ...pr, ...s, key, orig: { show: s.show, style: s.style }, byStack })
    }
    const grouping = () => {
      const m = new Map()
      for (const x of items) (m.get(x.key) ?? m.set(x.key, { items: [] }).get(x.key)).items.push(x)
      for (const g of m.values()) {
        // 代表價位只看成交夠多的物品；都不夠就用全部
        const ok = g.items.filter(x => x.vol >= minVol); g.med = median((ok.length ? ok : g.items).map(x => x.v))
        g.sample = g.items.find(x => !x.moved) ?? g.items[0]
        const snd = new Set(g.items.map(x => soundOf(x.style))); g.sound = snd.size === 1
      }
      return m
    }
    const borrow = (g, x) => { // 外觀照那組；音效整組相同才借，否則保留自己原本的
      const st = {}, src = g.sound ? g.sample.style : x.orig.style
      for (const [k, v] of Object.entries(g.sample.style)) if (!SOUND.includes(k)) st[k] = v
      for (const k of SOUND) if (src[k]) st[k] = src[k]
      return st
    }
    // 一輪只看作者原本的分級，不反覆搬移：搬過的物品不會再影響別組的價位
    const groups = grouping(), usable = [...groups.values()].filter(g => g.items.length >= MIN_GROUP && g.sample.show), changes = []
    for (const x of items) {
      const g = groups.get(x.key), r = x.v / g.med, up = r > 1
      if (g.items.length < MIN_GROUP || FIXED.has(x.it.en) || x.byStack || !x.show) continue // 作者（或玩家）隱藏的不會打開
      if (r < ratio && r > 1 / ratio) continue
      if (up && x.v < minPrice) continue // 便宜貨不升級
      // 升級只看成交量（漏掉值錢的比多撿一次便宜的嚴重）；降級還要近 48 小時都便宜
      if (x.vol < minVol || !up && x.hist / g.med > 1 / ratio) { guarded.push(x.i); continue }
      let best = null
      for (const t of usable) {
        if (t === g || t.sample.i.catId !== x.i.catId || t.sample.it.cls !== x.it.cls) continue
        const d = Math.abs(Math.log(x.v / t.med)), s = { show: true, style: borrow(t, x) }
        if (d >= Math.abs(Math.log(r)) || best && d >= best.d) continue
        if (up ? loud(s) <= loud(x) : loud(s) >= loud(x)) continue
        best = { t, d, style: s.style }
      }
      if (best) changes.push({ item: x.i, base: x.base, lv: x.it.lv, value: x.v, vol: x.vol, up, kept: keep.has(x.i.en), from: { ...x.orig, med: g.med }, to: { show: true, style: best.style, med: best.t.med, sample: best.t.sample.i } })
    }
    changes.sort((a, b) => b.value - a.value)

    // ── 輸出 ──
    const applied = changes.filter(c => !c.kept), gear = gearRules(opt.gear), out = []
    if (gear.length) out.push('# 只留勾選的裝備類型（傳奇不受影響）', ...gear)
    const by = new Map()
    for (const c of applied) { const k = [c.up, c.lv ?? '', c.lv ? c.base : '', JSON.stringify(c.to.style)].join('|'); (by.get(k) ?? by.set(k, []).get(k)).push(c) }
    for (const cs of by.values()) {
      const c = cs[0]
      out.push(`Show # 台服價格${c.up ? '升級' : '降級'}，樣式同「${c.to.sample.en}」原本的`)
      if (c.lv) out.push(`    BaseType "${c.base}"`, `    GemLevel ${c.lv}`); else out.push(`    BaseType == ${q(cs.map(x => x.base).sort())}`)
      if (!c.up) out.push('    AreaLevel >= 65')
      out.push(...Object.values(c.to.style).map(l => '    ' + l), '')
    }
    const nl = /\r\n/.test(body) ? '\r\n' : '\n', d = new Date(T.updated), p = n => String(n).padStart(2, '0')
    const head = out.length ? [BEGIN, `# ${T.league}，台服價格 ${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:00。價格會變，把這個檔案再上傳一次就能更新。`, '', ...out, END, ''].join(nl) + nl : ''
    return { text: (bom ? '\ufeff' : '') + head + body, changes, applied: applied.length, gear: gear.length > 0, judged: items.length, guarded, skipped, conflict, reused: body.length !== original.length - (bom ? 1 : 0), rules: blocks.length }
  }
  Object.assign(poe2Filter, { WEAPONS, OFFHAND, DEF, MIN_VOL, RATIO, parse, simulate, strip })
  root.poe2Filter = poe2Filter
})(typeof window !== 'undefined' ? window : globalThis)
