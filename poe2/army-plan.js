// POE2 排兵：排陣計算（純運算，網頁 Worker 與 node 測試共用）
//   PoePlan.plan({ enemy:[8 格], pool:[{n,q,rank}], need, siege:null|'auto'|1|2 }, units) → { cells, score, … }
// 格子編號 0–3＝I 前排、4–7＝II 後排，同一行上下相差 4；每格 { n, q, rank } 或 null。siege 的 1／2＝後排左起第 2／3 格
// 遊戲沒有公開戰鬥公式：下面 ASSUME 全是假設，要依實戰調整就改這裡。有根據的規則（編年史、遊戲內說明）寫在 build()／hit()
(function (root) {
  const ASSUME = {
    weak: 2, resist: .5,        // 編年史：剋弱點 +100%、遇抗性 -50%（野獸承受閃電 +100% 就是「閃電脆弱」，不重複算）
    intangiblePhys: .1,         // 英文圖示名稱就是 Intangible＝90% less Physical Damage Taken
    heal: 1.2,                  // 治療相鄰友軍：量沒有寫，當成多 20% 生命
    daze: .5,                   // 目眩「無法還擊」：持續時間沒有寫，當成目標少一半輸出，只影響一疊
    backMelee: 1,               // 前排還在時，後排近戰能打到人的比例；三場實戰比對
    backThrown: .8,             // 投擲型（射程有限）在後排；三場實戰比對
    byPower: .8,                // 編年史的生命和傷害是單次攻擊，沒有攻擊速度和範圍，直接用會低估遠程兵。所以往遊戲給的戰力拉 80%（0＝不修正）：遠程平均 ×2.2，近戰 ×.9，象龜 ×1。
                                // 開源工具 VaalBattles 也這樣修（85%）。六場實戰：各場調好敵方強度後，單格誤差 .082 → .064，但進步大多來自第 6 場，還要更多實戰確認
    foe: 1.65,                  // 挑陣型用的敵方強度（生命和傷害都乘）：每場不同，二十一場反推約 .1、.2、.2、.46、.53、.6、.66、.67、.72、.79、.83、.87、1、1.22、1.24、1.29、1.29、1.32、1.4、1.65、2.16，取偏保守的值；同一批敵人重打兩次是 .83、.79，所以差異來自地圖或敵方組成，不是每次隨機
    foeHigh: 2.2, foeMid: 1, foeLow: .5, // 顯示損失範圍用：最強、一般（二十一場的中間值附近）、偏弱
    foeOften: 1.4,              // 常見的上限：二十一場有十九場在這以下；不到這個倍率就會輸的，不建議打
    walk: 3,                    // 進場順序：走 3 格的時間當成打掉一隊平均的敵人。沒有玩家移動速度和傷害的資料，這是估的；14 場敵人改成 2、4、8 試算，第一個目標有 12 場相同
    revive: .8,                 // 詛咒黎明教團．戟兵打完後復活的比例（1.0.1 Hotfix 9 由 100% 降為 80%，官方說之後還會再改）
    steps: 40,                  // 模擬長度；一步＝每個兵攻擊一次
  }
  const RANK = { regular: 1, veteran: 1.5, elite: 2 }
  const row = i => i >> 2, col = i => i & 3
  const near = (a, b) => (row(a) === row(b) && Math.abs(col(a) - col(b)) === 1) || (col(a) === col(b) && row(a) !== row(b))
  // 對齊＝同一直行、含自己。英文字面（in a line in front of, behind, left and right）像是連同排也算，但 2026-12-27 實測不是：
  // 先祖號角手放前排第 3 格（對面沒有能抵銷的兵），只有牠自己有金箭頭，同排沒有弱點的三隊都沒有。截圖箭頭寫在 plan.test.cjs 第九段
  const lined = (a, b) => col(a) === col(b)
  const isFront = (a, b) => row(a) === 1 && b === a - 4 // b 在 a 的正前方
  const RANGE = { adjacent: near, aligned: lined, front: isFront }

  // 一方 8 格 → 每格的數值，buffs 記錄加成來自哪幾格：來源還活著才有效（clash() 每一步檢查）。對方的虹吸、破盾、目眩也在 clash()
  // isFoe＝敵方：吸血加成只對玩家的軍隊有效（官方 1.0.0b Hotfix 2）
  function build(cells, U, isFoe) {
    const vamps = isFoe ? 1 : cells.filter(c => c && U[c.n].vamp).length
    const s = cells.map((c, i) => {
      if (!c || !c.q) return null
      const u = U[c.n], k = RANK[c.rank || 'regular'] * (20 * u.power / Math.sqrt(u.life * u.dmg)) ** ASSUME.byPower, alone = u.alone && !cells.some((o, j) => o && near(i, j)) ? u.alone : 1, v = u.vamp ? 1 + u.vamp * (vamps - 1) : 1
      return { i, u, q: c.q, dmg: c.q * u.dmg * k * (u.hits || 1) * alone * v, life: c.q * u.life * k * alone * v, buffs: {}, melee: u.tags.includes('近戰'), phys: u.taken?.phys ?? 1 }
    })
    for (const a of s) if (a) {
      for (const [area, fx] of a.u.aura || []) for (const b of s) if (b && RANGE[area](a.i, b.i)) {
        if (fx === 'meleeFire' || fx === 'meleeLightning') { if (b.melee) (b.buffs[fx] ??= []).push(a.i) } else (b.buffs[fx] ??= []).push(a.i)
      }
      if (a.u.heal) for (const b of s) if (b && b !== a && near(a.i, b.i)) (b.buffs.heal ??= []).push(a.i)
    }
    return s
  }
  // a 打 d 的倍率（不含友軍加成和灌注；ghost＝d 處於「無形」）
  // el＝被灌注的屬性：英文是 Empowers Adjacent Melee Troops with Fire Damage，套用「火焰傷害」的定義（弱點 ×2，不受物理減傷影響）。
  // Empowers 是強化，所以和原本的傷害取較高者，遇到抗性不倒扣（clash() 的 Math.max；VaalBattles 也這樣解讀）
  function hit(a, d, noBlock, ghost, el = a.u.el) {
    if (a.u.unholy && d.u.noUnholy) return 0 // 皇家騎士「不會受到不潔魔法的傷害」
    let m = 1
    for (const t in a.u.vs || {}) if (d.u.tags.includes(t)) m *= a.u.vs[t]
    if (el) m *= d.u.weak.includes(el) ? ASSUME.weak : d.u.res.includes(el) ? ASSUME.resist : 1
    else m *= (ghost ? Math.min(d.phys, ASSUME.intangiblePhys) : d.phys) * (d.u.res.includes('phys') && !d.u.taken?.phys ? ASSUME.resist : 1)
    if (!a.melee && d.u.taken?.ranged && !noBlock) m *= d.u.taken.ranged
    return m
  }
  // 攻擊順序：先打同一行（前排倒了接著打他身後），再打旁邊的行。2026-12-27 兩場實戰一起比對，比「前排全倒才打後排」「打最近的」都準
  // 特別寫明「打後排／打最遠」的照說明
  const ORDER = (() => {
    const o = { front: [], back: [], far: [] }
    for (let i = 0; i < 8; i++) {
      const c = col(i), by = j => Math.abs(col(j) - c), all = [0, 1, 2, 3, 4, 5, 6, 7]
      o.front[i] = [...all].sort((a, b) => by(a) - by(b) || row(a) - row(b) || a - b)
      o.back[i] = [...all].sort((a, b) => row(b) - row(a) || by(a) - by(b) || a - b)
      o.far[i] = [...all].sort((a, b) => row(b) - row(a) || by(b) - by(a) || a - b)
    }
    return o
  })()

  // keep＝整場平均保住的我方戰力（評估「先打掉哪一疊」用）
  function clash(mine, foe, steps = ASSUME.steps) {
    const S = [mine, foe], M = [[], []], G = [[], []], brk = [mine, foe].map(a => [0, 1, 2, 3].map(j => a[j]?.u.curse?.some(c => c[1] === 'noBlock'))), dz = [[], []], sip = [[], []], life = [[], []], hp = [[], []]
    for (const s of [0, 1]) for (let i = 0; i < 8; i++) { const x = S[s][i]; life[s][i] = x ? x.life * (s ? ASSUME.foe : 1) : 0 }
    for (const s of [0, 1]) for (const a of S[s]) if (a) {
      const o = S[1 - s]
      for (const [area, fx] of a.u.curse || []) if (fx === 'siphoned') for (const j of [col(a.i), col(a.i) + 4]) if (o[j]) (sip[1 - s][j] ??= []).push(a.i) // 「汲取對面敵人」＝同一行；生命減半換算成受傷加倍
      if (a.u.daze) { // 影響對面最強的一疊
        const t = o.filter(b => b && !b.u.noDaze && (a.u.daze === 'front' ? col(b.i) === col(a.i) && row(b.i) === 0 : a.u.daze === 'melee' ? b.melee : !b.melee)).sort((p, q) => q.dmg - p.dmg)[0]
        if (t) (dz[1 - s][t.i] ??= []).push(a.i)
      }
    }
    for (const s of [0, 1]) for (let i = 0; i < 8; i++) {
      const a = S[s][i]; M[s][i] = []; G[s][i] = []; hp[s][i] = life[s][i]
      if (a) for (let j = 0; j < 8; j++) { const d = S[1 - s][j]; const nb = d && row(j) === 0 && S[s][col(j)]?.u.curse?.some(c => c[1] === 'noBlock'); M[s][i][j] = d ? hit(a, d, nb) : 0; G[s][i][j] = d && d.buffs.intangible ? hit(a, d, nb, true) : M[s][i][j] } // 破盾：正對面的前排
    }
    // 雙方都換算成「剩下的戰力 ÷ 敵方原本戰力」：用比例會讓小隊占便宜（死光也不扣分）
    const pw = S.map(a => a.map(x => x ? x.q * x.u.power : 0)), ref = pw[1].reduce((a, b) => a + b, 0) || 1
    const val = s => { let t = 0; for (let i = 0; i < 8; i++) if (pw[s][i] && hp[s][i] > 0) t += pw[s][i] * hp[s][i] / life[s][i]; return t / ref }
    const EL = e => S.map((a, s) => a.map((x, i) => x && x.melee ? S[1 - s].map((d, j) => d ? hit(x, d, false, false, e) : 0) : null)), IF = EL('fire'), IL = EL('lightning')
    let lead = 0, keep = 0
    const on = (s, x, fx) => { const b = x.buffs[fx]; if (!b) return false; for (const j of b) if (hp[s][j] > 0) return true; return false }
    const alive = (s, src) => { if (src) for (const j of src) if (hp[s][j] > 0) return true; return false } // 削弱和加成一樣：來源死光就失效
    for (let step = 0; step < steps; step++) {
      const out = [Array(8).fill(0), Array(8).fill(0)]; let live = [0, 0]
      // 同一種加成不疊加；鼓舞與振奮不同名，兩者相乘。生命加成換算成少受傷害，來源一死就失效
      const soft = [0, 1].map(s => S[s].map(x => x ? (on(s, x, 'endurance') ? 1 / 1.5 : 1) * (on(s, x, 'heal') ? 1 / ASSUME.heal : 1) * (alive(1 - s, sip[s][x.i]) ? 2 : 1) : 1)), ghost = [0, 1].map(s => S[s].map(x => x && on(s, x, 'intangible')))
      for (const s of [0, 1]) {
        const o = hp[1 - s], frontUp = hp[s][0] > 0 || hp[s][1] > 0 || hp[s][2] > 0 || hp[s][3] > 0
        for (let i = 0; i < 8; i++) if (hp[s][i] > 0) {
          live[s]++; const a = S[s][i]
          let d = (s ? ASSUME.foe : 1) * a.dmg * hp[s][i] / life[s][i] * (alive(1 - s, dz[s][i]) ? ASSUME.daze : 1) * (on(s, a, 'inspired') ? 1.5 : 1) * (on(s, a, 'exalted') ? 2 : 1); if (row(i) && frontUp && a.melee) d *= a.u.thrown ? ASSUME.backThrown : ASSUME.backMelee
          const fire = on(s, a, 'meleeFire'), bolt = on(s, a, 'meleeLightning')
          for (const j of ORDER[a.u.target || 'front'][i]) { // 打死了，多的傷害轉給下一個
            if (o[j] <= out[1 - s][j]) continue
            const d0 = S[1 - s][j].u.taken, shut = !a.melee && d0?.ranged && row(j) === 0 && brk[s][j] && !(hp[s][j] > 0) ? d0.ranged : 1 // 破盾的兵倒了，盾牌恢復
            const m = shut * Math.max((ghost[1 - s][j] ? G : M)[s][i][j], fire ? IF[s][i][j] : 0, bolt ? IL[s][i][j] : 0) * soft[1 - s][j]; if (!m) continue
            const left = o[j] - out[1 - s][j]; if (d * m <= left) { out[1 - s][j] += d * m; break } out[1 - s][j] = o[j]; d -= left / m
          }
        }
      }
      if (!live[0] || !live[1]) { lead += (val(0) - val(1)) * (steps - step); keep += val(0) * (steps - step); break }
      for (const s of [0, 1]) for (let i = 0; i < 8; i++) hp[s][i] = Math.max(0, hp[s][i] - out[s][i])
      lead += val(0) - val(1); keep += val(0)
    }
    return { score: .6 * (val(0) - val(1)) + .4 * lead / steps, keep: keep * ref / steps, left: hp.map((h, s) => h.map((v, i) => life[s][i] ? v / life[s][i] : 0)), M }
  }

  const key = c => c.n + '|' + (c.rank || 'regular')
  // 合併同兵種同階級；排進 k 格就平分
  function group(pool) { const m = new Map(); for (const c of pool) if (c.q > 0) { const k = key(c), o = m.get(k); if (o) o.q += c.q; else m.set(k, { n: c.n, rank: c.rank || 'regular', q: c.q }) } return [...m.values()] }
  // 有加成的兵另外列一種「只放幾隻」（one＝本隊的編號），最多四格：加成跟數量無關。巴哈「T15 戰場圖 0 戰損」影片每個前排後面放 1 隻嚮導就夠；
  // 這裡放 10 隻（本隊不到 80 隻就放 1/8）：模擬 1 隻一開場就被波及打死，第 2 場會從贏變輸、第 3 場損失 11% → 62%，多放 9 隻只多花不到 1% 戰力
  const withOnes = (types, U) => [...types, ...types.flatMap((t, i) => U[t.n].aura && !U[t.n].dies && t.q > 8 ? [{ ...t, q: Math.min(10, t.q >> 3), one: i }] : [])]
  function toCells(slots, types) {
    const k = {}; for (const t of slots) if (t >= 0) k[t] = (k[t] || 0) + 1
    const seen = {}
    return slots.map(t => { if (t < 0) return null; const T = types[t]; if (T.one >= 0) return { n: T.n, rank: T.rank, q: T.q, t: T.one, one: true }
      const q = T.q - slots.reduce((s, x) => s + (types[x]?.one === t ? types[x].q : 0), 0), i = seen[t] = (seen[t] || 0) + 1, base = Math.floor(q / k[t]); return { n: T.n, rank: T.rank, q: base + (i <= q - base * k[t] ? 1 : 0), t } })
  }
  // 打完實際剩下幾成：戰鬥結束時死亡的算全死；會復活的補回來
  const keeps = (u, left) => u.dies ? 0 : u.keeps ? left + (1 - left) * ASSUME.revive : left
  const powerOf = (cells, U) => cells.reduce((s, c) => s + (c ? c.q * U[c.n].power : 0), 0)

  // 挑陣型：打得贏就比誰死的兵少（戰力計，結束時會死的兵算死），不比剩多少——剩多少會變成帶越多越好。打不贏才看 score
  function worth(my, foe) {
    const k = ASSUME.foe, ref = foe.reduce((s, x) => s + (x ? x.q * x.u.power : 0), 0) || 1
    const at = f => { ASSUME.foe = f; const r = clash(my, foe, 1000); return r.left[1].some(x => x > 0) ? { score: clash(my, foe).score } : { win: 1, loss: my.reduce((s, x, i) => s + (x ? x.q * x.u.power * (1 - keeps(x.u, r.left[0][i])) : 0), 0) / ref } }
    try { // 先求贏，再求敵方更強時也贏，最後才比死多少；1e3＝贏的一定排在輸的前面
      const a = at(k); if (!a.win) return a.score; const b = at(ASSUME.foeHigh)
      return b.win ? 2e3 - a.loss - b.loss : 1e3 - a.loss
    } finally { ASSUME.foe = k }
  }
  function search(real, foe, need, block, U, opt) {
    const types = withOnes(real, U), many = (s, t) => s.filter(x => x === t).length < (types[t].one >= 0 ? 4 : 2) && (types[t].one >= 0 || types[t].q >= 2)
    const free = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== block), tp = types.map(t => t.one >= 0 ? 0 : t.q * U[t.n].power), n = types.length
    const maxP = tp.slice().sort((a, b) => b - a).slice(0, free.length).reduce((a, b) => a + b, 0), goal = Math.min(need || 0, maxP), memo = new Map()
    const evalS = slots => {
      const k = slots.join(); if (memo.has(k)) return memo.get(k)
      let p = 0; const used = new Set(); for (const t of slots) if (t >= 0 && !used.has(t)) { used.add(t); p += tp[t] }
      const v = p < goal ? -10 - (goal - p) / (goal || 1) : worth(build(toCells(slots, types), U), foe); memo.set(k, v); return v
    }
    let seed = 7; const rnd = m => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % m }
    const order = tp.map((p, i) => i).sort((a, b) => tp[b] - tp[a]); let best = null
    for (let r = 0; r < (opt.restarts ?? 10); r++) {
      const s = Array(8).fill(-1); const f = free.slice(); for (let i = f.length - 1; i > 0; i--) { const j = rnd(i + 1); [f[i], f[j]] = [f[j], f[i]] }
      f.forEach((c, i) => { const t = i < n ? order[i] : rnd(n); s[c] = i < n || many(s, t) ? t : -1 })
      if (r === 0) f.forEach((c, i) => { s[c] = i < n ? order[i] : -1 })
      let cur = evalS(s), go = true
      while (go) { // 每輪找出最好的一步：交換位置，或換一種兵
        go = false; let bs = null, bv = cur + 1e-6
        // 兵種夠多就不留空格：留空格在模擬裡損失更少，但靠的是「多的傷害轉給誰」這個假設，敵方很強時反而會輸
        const test = z => { const v = evalS(z); if (v > bv) { bv = v; bs = z } }
        for (let a = 0; a < free.length; a++) {
          for (let b = a + 1; b < free.length; b++) if (s[free[a]] !== s[free[b]]) { const z = s.slice(); [z[free[a]], z[free[b]]] = [z[free[b]], z[free[a]]]; test(z) }
          for (let t = real.length < free.length ? -1 : 0; t < n; t++) if (t !== s[free[a]] && (t < 0 || many(s, t))) { const z = s.slice(); z[free[a]] = t; test(z) }
        }
        if (bs) { bs.forEach((v, i) => { s[i] = v }); cur = bv; go = true }
      }
      if (!best || cur > best.v) best = { v: cur, s: s.slice() }
    }
    return { ...best, maxP, block }
  }

  const list = a => [...new Set(a)].slice(0, 3).join('、')
  const FXN = { inspired: '鼓舞（傷害 +50%）', exalted: '振奮（傷害 +100%）', endurance: '耐力（生命 +50%）', intangible: '無形（物理傷害 -90%）', meleeFire: '火焰灌注', meleeLightning: '閃電灌注', heal: '治療' }
  function reasons(cells, i, my, foe, M, U) {
    const a = my[i], out = [], en = foe.filter(Boolean); if (!a) return out
    const el = d => [d.buffs.meleeFire && 'fire', d.buffs.meleeLightning && 'lightning'].filter(Boolean) // 被灌注的屬性
    const strong = en.filter(d => hit(a, { ...d, phys: 1, u: { ...d.u, taken: undefined } }) >= 1.9)
    if (strong.length) out.push(`對${list(strong.map(d => d.u.n))}傷害加倍`)
    const tot = en.reduce((s, d) => s + d.dmg, 0), phys = en.filter(d => !d.u.el && !el(d).length).reduce((s, d) => s + d.dmg, 0) / tot, rng = en.filter(d => !d.melee).reduce((s, d) => s + d.dmg, 0) / tot
    if ((a.phys < 1 || a.buffs.intangible) && phys > .3) out.push(`${a.buffs.intangible ? '站在先祖嚮導前面，' : ''}承受物理傷害 -${Math.round((1 - (a.buffs.intangible ? ASSUME.intangiblePhys : a.phys)) * 100)}%，敵方有 ${Math.round(phys * 100)}% 傷害是物理`)
    if (a.u.taken?.ranged && rng > .15) out.push(`遠程傷害 -75%，敵方有 ${Math.round(rng * 100)}% 傷害是遠程`)
    for (const [area, fx] of a.u.aura || []) { const to = my.filter(b => b && b !== a && RANGE[area](i, b.i) && (b.melee || !fx.startsWith('melee'))); if (to.length) out.push(`給${area === 'aligned' ? '同一直行的' : ''}${list(to.map(b => b.u.n))}${FXN[fx]}`) }
    if (a.u.heal) { const to = my.filter(b => b && near(i, b.i)); if (to.length) out.push(`治療${list(to.map(b => b.u.n))}`) }
    const got = Object.entries(a.buffs).filter(([f, by]) => f !== 'intangible' && by.some(j => j !== i)).map(([f, by]) => `${list(by.filter(j => j !== i).map(j => my[j].u.n))}的${FXN[f]}`); if (got.length) out.push('得到' + got.join('、'))
    for (const [area, fx] of a.u.curse || []) if (fx === 'siphoned') { const to = en.filter(d => col(d.i) === col(i)); if (to.length) out.push(`讓同一行的${list(to.map(d => d.u.n))}生命減半`) } else if (fx === 'noBlock') { const to = en.filter(d => col(d.i) === col(i) && row(d.i) === 0 && d.u.taken?.ranged); if (to.length) out.push(`擊破${list(to.map(d => d.u.n))}的盾牌`) }
    if (a.u.target) out.push(a.u.target === 'back' ? '直接打敵方後排' : '打最遠的敵人')
    if (row(i) === 1 && !a.melee) out.push('遠程放後排，先由前排擋')
    if (!out.length) out.push(row(i) ? '提供戰力與輸出' : a.u.life / a.u.power >= 110 ? `耐打（每個生命 ${a.u.life.toLocaleString('en-US')}），負責擋前排` : '補滿前排，分攤傷害') // 77 種兵的生命÷戰力中位數是 92
    if (a.u.dies) out.push('⚠ 這種兵打完整批會死亡')
    if (a.u.keeps) out.push(`陣亡後約 ${Math.round(ASSUME.revive * 100)}% 會復活，適合擋前面消耗`)
    const danger = en.filter(d => Math.max(M[1][d.i][i], ...el(d).map(e => hit(d, a, false, false, e))) >= 1.9); if (danger.length) out.push(`⚠ 被${list(danger.map(d => d.u.n))}剋制`)
    return out
  }

  // 玩家自己的進場順序：每一步挑「打掉牠能少死多少兵 ÷（打掉要花的力氣＋走過去的距離）」最高的一隊，打完從那一格接著算
  // 重生點固定在我方後排第 2、3 格中間（使用者 2026-12-30 回報）。座標：x＝第幾格，y＝我方後排 0、前排 1、敵方前排 2、後排 3
  // 第二個目標起：你走到之前就會被我方打光的不排（使用者第 15 場回報，打完第一隊時牠身後那隊已經死光），前排還擋著的也先不排牠身後那隊
  // ponytail: 每打一隊當成過了 PACE 步，使用者說戰場太亂，後排近戰會往前走混進前排，看不準誰還活著，所以那些回報不能拿來調這個值
  const PACE = 2, SPAWN = [1.5, 0], spot = i => [col(i), 2 + row(i)]
  function route(my, foe, enemy, U, max = 4) {
    const out = [], left = foe.filter(Boolean), without = ids => clash(my, build(enemy.map((c, i) => ids.includes(i) ? null : c), U, true)).keep
    const work = d => d.life / Math.max(...my.filter(Boolean).map(a => hit(a, d, false)), .1), avg = left.reduce((s, d) => s + work(d), 0) / left.length
    // 你打掉 ids 之後，過了幾步敵方還有哪幾隊站著（用一般的敵方強度）
    const stand = (ids, n) => { const k = ASSUME.foe; try { ASSUME.foe = ASSUME.foeMid; return clash(my, build(enemy.map((c, i) => ids.includes(i) ? null : c), U, true), n).left[1].map(x => x > 0) } finally { ASSUME.foe = k } }
    let at = SPAWN, base = without([])
    while (left.length && out.length < max) {
      const gone = out.map(o => o.i), up = stand(gone, PACE * out.length), can = left.filter(d => !out.length || up[d.i] && !(row(d.i) && up[d.i - 4])); if (!can.length) break
      const rate = can.map(d => { const [x, y] = spot(d.i), keep = without([...gone, d.i]), far = Math.hypot(x - at[0], y - at[1]); return { i: d.i, n: d.u.n, q: d.q, far, keep, v: Math.max(keep - base, 0) / (work(d) / avg + far / ASSUME.walk) } }).sort((a, b) => b.v - a.v || a.far - b.far)
      const t = rate[0]; if (out.length && !(t.v > 0)) break
      out.push({ ...t, gain: t.keep - base }); base = t.keep; at = spot(t.i); left.splice(left.findIndex(d => d.i === t.i), 1)
    }
    return out
  }

  function plan(input, units, opt = {}) {
    const U = Object.fromEntries(units.map(u => [u.n, u])), foe = build(input.enemy, U, true), types = group(input.pool)
    if (!foe.some(Boolean)) throw new Error('還沒有敵方部隊'); if (!types.length) throw new Error('還沒有可用的兵')
    const blocks = input.siege === 'auto' ? [5, 6] : input.siege ? [4 + input.siege] : [-1]
    const runs = blocks.map(b => search(types, foe, input.need, b, U, opt)).sort((a, b) => b.v - a.v), best = runs[0]
    const cells = toCells(best.s, withOnes(types, U)), my = build(cells, U), res = clash(my, foe), power = powerOf(cells, U), need = input.need || 0
    const used = new Set(cells.filter(c => c && !c.one).map(c => c.t)), ones = new Set(cells.filter(c => c?.one).map(c => c.t))
    // 沒上場的：硬換上去會差多少，並說明原因
    const benched = types.map((t, i) => ({ t, i })).filter(x => !used.has(x.i)).map(({ t, i }) => {
      const u = U[t.n], a = build([{ ...t }, ...Array(7).fill(null)], U)[0], why = [], bad = foe.filter(d => d && hit(d, a, false) >= 1.9)
      const p = t.q * u.power; if (ones.has(i)) why.push('已經放幾隻給加成，其餘留著')
      if (bad.length) why.push(`被${list(bad.map(d => d.u.n))}剋制`)
      if (need && p < need / 8 * .5) why.push(`整批只有 ${p.toLocaleString()} 戰力，占一格不划算`)
      if (!why.length) why.push('換上去的模擬結果比較差')
      return { ...t, power: p, why: why.join('；') }
    }).sort((a, b) => b.power - a.power)
    // 敵方弱點：先打掉哪一疊能讓我方少死最多（除以打掉它要花的力氣）
    // 以兵種為單位：同種的幾疊一起算
    const targets = [...new Set(foe.filter(Boolean).map(d => d.u))].map(u => {
      const ds = foe.filter(d => d && d.u === u), gain = clash(my, build(input.enemy.map((c, i) => ds.some(d => d.i === i) ? null : c), U, true)).keep - res.keep, why = []
      const eff = ds.reduce((s, d) => s + d.life / Math.max(...my.filter(Boolean).map(a => hit(a, d, false)), .1), 0)
      const g = (u.aura || []).map(x => FXN[x[1]]); if (g.length) why.push(`提供${g.join('、')}`)
      if (u.heal) why.push('會治療友軍')
      if (u.life <= 200) why.push(`每個生命只有 ${u.life}`)
      if (u.aura?.some(x => x[0] === 'aligned')) why.push('只加成同一直行'); else if (ds.length > 1 && g.length) why.push(`${ds.length} 疊都要打掉才會失效`)
      if (u.weak.length) why.push('怕' + u.weak.map(w => ({ fire: '火焰', cold: '冰冷', lightning: '閃電' }[w] || w)).join('、'))
      return { at: ds.map(d => d.i), n: u.n, q: ds.reduce((s, d) => s + d.q, 0), v: Math.max(gain, 0) / eff, why: why.join('，') || '輸出高' }
    }).sort((a, b) => b.v - a.v), way = route(my, foe, input.enemy, U).map((t, j) => ({ ...t, why: [!row(t.i) ? '' : foe[t.i].melee ? '近戰，開打後會往前走，多半混在前排裡' : !j && foe[t.i - 4] ? '在後排，要先穿過前排' : '', targets.find(x => x.n === t.n).why].filter(Boolean).join('；') }))
    // 優先補的兵：花同樣黃金，換掉貢獻最小的一格，看哪種進步最多。自己陣營的堡壘招募便宜很多；別陣營只有前哨站價
    const price = u => Math.min(u.cost.atlas ?? Infinity, u.fac === input.fac ? u.cost.bastion ?? Infinity : Infinity)
    const slots = cells.map((c, i) => c ? i : -1).filter(i => i >= 0), empty = cells.map((c, i) => !c && i !== best.block ? i : -1).filter(i => i >= 0)
    const loss = slots.map(i => { const z = cells.slice(); z[i] = null; return [i, clash(build(z, U), foe).score] }).sort((a, b) => b[1] - a[1]), spots = empty.length ? empty : loss.slice(0, 2).map(x => x[0]), gold = 25 * Math.max(1500, power / slots.length / 2) // 前哨站約 25 黃金換 1 戰力
    const per = (u, k) => u[k] * 100 / price(u), mid = k => { const v = units.filter(u => price(u) < Infinity).map(u => per(u, k)).sort((x, y) => x - y); return v[v.length >> 1] }, mL = mid('life'), mD = mid('dmg')
    const bulk = u => per(u, 'life') / mL >= per(u, 'dmg') / mD ? `便宜耐打：每 100 黃金買到 ${Math.round(per(u, 'life')).toLocaleString('en-US')} 生命（一般兵約 ${Math.round(mL).toLocaleString('en-US')}）` : `便宜輸出高：每 100 黃金買到 ${Math.round(per(u, 'dmg')).toLocaleString('en-US')} 傷害（一般兵約 ${Math.round(mD).toLocaleString('en-US')}）`
    const recruit = units.filter(u => price(u) < Infinity && !u.dies).map(u => {
      const q = Math.round(gold / price(u)); let v = -9; for (const i of spots) { const z = cells.slice(); z[i] = { n: u.n, q, rank: 'regular' }; v = Math.max(v, clash(build(z, U), foe).score) }
      const a = { u, buffs: {}, melee: u.tags.includes('近戰') }, str = foe.filter(d => d && hit(a, d, false) >= 1.9)
      return { n: u.n, q, gold: price(u), gain: v - res.score, why: str.length ? `對${list(str.map(d => d.u.n))}傷害加倍` : u.taken?.phys ? '耐物理' : u.aura || u.heal ? '強化友軍' : bulk(u) }
    }).filter(r => r.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 5)
    const short = Math.max(0, need - power)
    // 打到分出勝負（評分只看 40 步）。敵方強度每場不同，分別算偏強、一般、偏弱
    const wins = r => r.left[0].some(x => x > 0) && r.left[1].every(x => !(x > 0)), k = ASSUME.foe
    const at = f => { try { ASSUME.foe = f; const r = clash(my, foe, 1000), ok = wins(r), l = cells.map((c, i) => c ? ok || U[c.n].dies ? keeps(U[c.n], r.left[0][i]) : r.left[0][i] : 0); return { win: ok, left: l, remain: cells.reduce((s, c, i) => s + (c ? c.q * U[c.n].power * l[i] : 0), 0) / power } } finally { ASSUME.foe = k } }
    const hard = at(ASSUME.foeHigh), avg = at(ASSUME.foeMid), easy = at(ASSUME.foeLow), left = avg.left
    // 會輸的那條線：敵方到幾倍就打不贏（一般會贏、最強會輸時才有）。人多的一方贏面會突然翻轉，所以說「強多少會輸」比說損失範圍有用
    let edge = 0; if (avg.win && !hard.win) for (edge = ASSUME.foeMid + .05; edge < ASSUME.foeHigh && at(edge).win;) edge += .05
    return {
      win: avg.win, close: avg.win && !hard.win, edge, avoid: !avg.win || edge > 0 && edge <= ASSUME.foeOften + 1e-9, remain: avg.remain, range: [hard.win ? hard.remain : 0, easy.win ? easy.remain : 0],
      cells, power, need, short, block: best.block, score: res.score, left, maxPower: best.maxP,
      why: cells.map((c, i) => c ? [...(c.one ? [`只放 ${c.q} 隻，加成一樣完整`] : []), ...reasons(cells, i, my, foe, res.M, U)] : []), benched, targets: targets.slice(0, 3), route: way, recruit,
      fill: short ? units.filter(u => price(u) < Infinity && !u.dies).map(u => { const add = empty.length || cells.some(c => c && c.n === u.n && c.rank === 'regular') ? 0 : Math.min(...cells.filter(Boolean).map(c => c.q * U[c.n].power)), q = Math.ceil((short + add) / u.power); return { n: u.n, q, gold: price(u) } }).sort((a, b) => a.q * a.gold - b.q * b.gold).slice(0, 3) : [],
      otherBlock: runs[1] ? { block: runs[1].block, diff: runs[0].v - runs[1].v } : null,
    }
  }
  const api = { plan, build, clash, group, route, ASSUME, powerOf }
  if (typeof module !== 'undefined') module.exports = api; else root.PoePlan = api
})(typeof self !== 'undefined' ? self : this)
