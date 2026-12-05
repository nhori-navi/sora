// TenMiru v50：流星群（inapp.js のあとに読み込む）
// ・今夜の空に1行（見頃の間だけ。押すと見方の説明）
// ・空に向けた画面に放射点（星形の印と四方への薄い線。画面の外なら端に矢印。飛行機・ISS の矢印とは重ならないように）
// ・空に向けた画面の下に「🌠 見た！」（見頃の夜だけ）。数えた数は sora_meteor_v1 に残し、今日の空・自己ベスト・バッジに
// ・極大の日の18時に知らせる（MichiMiru アプリの中ではスマホの通知を予約、Chrome では開いているときに画面の知らせ）。設定の「流星群の極大を知らせる」
// 保存：sora_meteor_v1 {nights:{'夕方の日付':{id, n}}, years:{'id|年':n}, total}、sora_ntfMet（知らせの入切）、sora_met_said（Chrome で知らせた極大）
(window.SORA_FV = window.SORA_FV || {}).meteor = 50;
// [id, 名前, 極大の太陽黄経（J2000・度）, 放射点の赤経（時）, 赤緯（度）, 見頃：極大の前（日）, 後（日）]
const SHOWERS = [
  ['qua', 'しぶんぎ座流星群', 283.15, 15.33, 49.5, 2, 1],
  ['lyr', 'こと座流星群', 32.32, 18.07, 33.6, 3, 2],
  ['eta', 'みずがめ座η流星群', 45.5, 22.53, -1.0, 4, 4],
  ['per', 'ペルセウス座流星群', 140.0, 3.2, 58.0, 5, 3],
  ['ori', 'オリオン座流星群', 208.0, 6.33, 15.5, 4, 4],
  ['leo', 'しし座流星群', 235.27, 10.2, 21.6, 3, 2],
  ['gem', 'ふたご座流星群', 262.2, 7.47, 32.5, 4, 2],
  ['urs', 'こぐま座流星群', 270.7, 14.47, 75.4, 2, 1]];
const MET_NT = 7970; // MichiMiru アプリの通知の番号（7970〜7977。MichiMiru の ISS 7000〜・散歩 7100〜7899・曲がり角 7950 と重ならない）
let MET = lsGet('sora_meteor_v1', null);
if (!MET || typeof MET !== 'object' || !MET.nights) MET = {nights:{}, years:{}, total:0};
MET.years = MET.years || {}; MET.total = MET.total || 0;
const metSave = () => lsSet('sora_meteor_v1', MET);
const metYmd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const metNight = t => metYmd(new Date(t - 12 * 3600000)); // 夜の名前：夕方の日付（朝の4時なら前の日）
const metShort = nm => nm.replace('流星群', '');
// 極大の時刻：太陽が決まった黄経に来る時刻（流星群の黄経は J2000 なので、その年の春分点に直す＝歳差 1.397°／100年）
const metPeakCache = {};
function metPeaks(y) {
  if (metPeakCache[y]) return metPeakCache[y];
  const out = [];
  if (typeof Astronomy !== 'undefined') SHOWERS.forEach(s => {
    try {
      const L = (s[2] + 1.39697 * (y - 2000) / 100) % 360;
      const t = Astronomy.SearchSunLongitude(L, new Date(Date.UTC(y, 0, 1)), 366);
      if (t) { const pk = t.date.getTime(), nk = metNight(pk), n0 = new Date(nk + 'T00:00:00').getTime();
        out.push({id:s[0], name:s[1], ra:s[3], dec:s[4], pk, nk, y, from:n0 - s[5] * 86400000 + 12 * 3600000, to:n0 + (s[6] + 1) * 86400000 + 12 * 3600000}); }
    } catch (e) {}
  });
  return (metPeakCache[y] = out);
}
// いま見頃の流星群（夕方12時〜翌12時を1晩として、極大の夜の前後 何晩か）
function metActive(now) {
  const y = new Date(now).getFullYear();
  return [...metPeaks(y - 1), ...metPeaks(y), ...metPeaks(y + 1)].find(m => now >= m.from && now < m.to) || null;
}
function metUpcoming(now, days) {
  const y = new Date(now).getFullYear();
  return [...metPeaks(y), ...metPeaks(y + 1)].filter(m => m.pk > now - 6 * 3600000 && m.pk < now + days * 86400000).sort((a, b) => a.pk - b.pk);
}
// その夜の月明かり：20時〜翌4時の1時間ごとに、月が出ていれば照らされている割合を足して平均
function metMoon(nk) {
  if (typeof Astronomy === 'undefined' || !pos) return '';
  const obs = new Astronomy.Observer(pos[1], pos[0], 100), t0 = new Date(nk + 'T20:00:00').getTime();
  let sum = 0, n = 0;
  for (let h = 0; h <= 8; h++) {
    const d = new Date(t0 + h * 3600000); n++;
    try { const eq = Astronomy.Equator('Moon', d, obs, true, true), hz = Astronomy.Horizon(d, obs, eq.ra, eq.dec, 'normal');
      if (hz.altitude > 0) sum += Astronomy.Illumination('Moon', d).phase_fraction; } catch (e) {}
  }
  const v = n ? sum / n : 0;
  return v < 0.15 ? '少なめ' : v < 0.45 ? 'あり' : '強い';
}
const metPeakLabel = m => { const d = new Date(Math.round(m.pk / 3600000) * 3600000); return `${d.getMonth() + 1}/${d.getDate()}（${'日月火水木金土'[d.getDay()]}）${d.getHours()}時ごろ`; };
function metYearN(m) { return MET.years[m.id + '|' + m.y] || 0; }
function metBest(id) { let b = null; Object.entries(MET.years).forEach(([k, n]) => { const [i, y] = k.split('|'); if (i === id && (!b || n > b.n)) b = {y:+y, n}; }); return b; }

// ---------- 今夜の空に1行 ----------
let metOpen = false;
{
  const renderNightV49 = renderNight;
  renderNight = function () {
    renderNightV49();
    const el = $('night'); if (!el || nightRel || typeof Astronomy === 'undefined' || !pos) return;
    const now = Date.now(), m = metActive(now); if (!m) return;
    const nk = metNight(now), when = nk === m.nk ? (now <= m.pk ? '今夜が極大' : '今夜が見頃（極大は過ぎたばかり）') : now < m.pk ? '今夜は見頃' : '今夜も見頃（極大は過ぎました）';
    const cnt = MET.nights[nk] && MET.nights[nk].id === m.id ? MET.nights[nk].n : 0, best = metBest(m.id);
    const row = document.createElement('div'); row.id = 'metRow';
    row.innerHTML = `<span class="metHd">🌠 <b>${esc(m.name)}</b>　極大 ${metPeakLabel(m)}　${when}・月明かり${metMoon(nk)}</span>` +
      (cnt || best ? `<br><span class="small">${cnt ? `今夜 見た流れ星 ${cnt}個` : ''}${cnt && best ? '・' : ''}${best ? `自己ベスト ${best.n}個（${best.y}年）` : ''}</span>` : '') +
      `<div id="metHow" class="small" style="display:${metOpen ? 'block' : 'none'}">流れ星は、放射点（流れ出すように見える点）から四方へ飛びます。放射点だけを見ずに、空全体を広く見上げてください。夜中から明け方、放射点が高くなるほど多く見えます。明かりの少ない場所で、目が暗さに慣れるまで15分ほど待ちます。空に向ける画面に放射点が出ます。見えたら「🌠 見た！」で数えられます。</div>`;
    row.querySelector('.metHd').onclick = () => { metOpen = !metOpen; $('metHow').style.display = metOpen ? 'block' : 'none'; };
    el.appendChild(row);
  };
}
// ---------- 空に向けた画面の放射点 ----------
let metRad = null; // {m, az, el, t}
function metRadNow(now) {
  if (!pos || typeof Astronomy === 'undefined') return null;
  if (metRad && now - metRad.t < 10000 && metRad.p === pos) return metRad.m ? metRad : null;
  const m = metActive(now); metRad = {m, t:now, p:pos};
  if (!m || sunAt(pos[1], pos[0], new Date(now)).el > -6) { metRad.m = null; return null; }
  try { const h = Astronomy.Horizon(new Date(now), new Astronomy.Observer(pos[1], pos[0], 100), m.ra, m.dec, 'normal'); metRad.az = h.azimuth; metRad.el = h.altitude; }
  catch (e) { metRad.m = null; return null; }
  if (metRad.el <= 0) { metRad.m = null; return null; }
  return metRad;
}
function metStar(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function metDraw(g, toXY, W) {
  const R = metRadNow(Date.now()); if (!R) return;
  const [x, y] = toXY(R.az, R.el), H = $('scopeBox').clientHeight;
  if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
  g.save(); g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,224,138,.38)'; g.lineWidth = 1.5; g.setLineDash([6, 5]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, l = 38 + (i % 3) * 14; g.beginPath(); g.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.lineTo(x + Math.cos(a) * (14 + l), y + Math.sin(a) * (14 + l)); g.stroke(); }
  g.setLineDash([]);
  g.fillStyle = '#ffe08a'; metStar(g, x, y, 8);
  g.font = 'bold 12px sans-serif'; g.textAlign = x > W - 150 ? 'right' : 'left';
  g.fillText(R.m.name + 'の放射点', x + (x > W - 150 ? -12 : 12), y - 10);
  g.restore();
}
// 画面の外なら端に矢印（飛行機の矢印 cdBox・ISS の矢印 issBox から離す）
function metArrow(g, toXY) {
  const R = metRadNow(Date.now()); if (!R) return;
  const box = $('scopeBox'), W = box.clientWidth, H = box.clientHeight, cx = W / 2, cy = H / 2;
  const [x, y] = toXY(R.az, R.el);
  if (x > 12 && x < W - 12 && y > 30 && y < H - 50) return;
  const X0 = 30, X1 = W - 30, Y0 = 110, Y1 = H - 90;
  const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const kx = ux > 0 ? (X1 - cx) / ux : ux < 0 ? (X0 - cx) / ux : Infinity;
  const ky = uy > 0 ? (Y1 - cy) / uy : uy < 0 ? (Y0 - cy) / uy : Infinity;
  const k = Math.max(0, Math.min(kx, ky)), a = Math.atan2(uy, ux);
  let ax = cx + ux * k, ay = cy + uy * k;
  const others = [typeof cdBox !== 'undefined' ? cdBox : null, typeof issBox !== 'undefined' ? issBox : null].filter(b => b && b.x != null);
  for (let tries = 0; tries < 3; tries++) {
    const o = others.find(b => Math.hypot(ax - b.x, ay - b.y) < 46); if (!o) break;
    if (kx <= ky) { const s = ay >= o.y ? 1 : -1; ay = o.y + s * 46; if (ay > Y1 || ay < Y0) ay = o.y - s * 46; ay = Math.max(Y0, Math.min(Y1, ay)); }
    else { const s = ax >= o.x ? 1 : -1; ax = o.x + s * 46; if (ax > X1 || ax < X0) ax = o.x - s * 46; ax = Math.max(X0, Math.min(X1, ax)); }
  }
  const lab = '🌠 ' + metShort(R.m.name) + 'の放射点';
  g.save(); g.shadowBlur = 0; g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
  g.translate(ax, ay); g.rotate(a);
  g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.fill();
  g.rotate(-a); g.translate(-ax, -ay);
  const tw = g.measureText(lab).width, d = 20 + Math.abs(ux) * tw / 2 + Math.abs(uy) * 8;
  let lx = ax - ux * d, ly = ay - uy * d + 4;
  [typeof cdBox !== 'undefined' ? cdBox : null, typeof issBox !== 'undefined' ? issBox : null].forEach(b => {
    if (!b) return; const Rr = b.r;
    if (lx - tw / 2 < Rr.x + Rr.w && lx + tw / 2 > Rr.x && ly - 13 < Rr.y + Rr.h && ly + 3 > Rr.y) { const up = Rr.y - 6, dn = Rr.y + Rr.h + 16; ly = (ly < Rr.y + Rr.h / 2 && up > 20) || dn > H - 50 ? up : dn; }
  });
  lx = Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, lx));
  g.fillStyle = '#fff3cf'; g.fillText(lab, lx, ly);
  g.restore();
}
{
  const conLayerV49 = conLayer;
  conLayer = function (g, toXY, dAz, off, W, H, cx, cy, sc) { const r = conLayerV49(g, toXY, dAz, off, W, H, cx, cy, sc); metDraw(g, toXY, W); return r; };
  const catchStepV49 = catchStep;
  catchStep = function (g, toXY, off) { issBox = null; catchStepV49(g, toXY, off); metArrow(g, toXY); };
}
// ---------- 「🌠 見た！」 ----------
const metBtn = document.createElement('button');
metBtn.id = 'metBtn'; metBtn.type = 'button'; metBtn.style.display = 'none';
metBtn.style.cssText += ';background:rgba(120,90,10,.75);border-color:#ffe08a;color:#fff6d8;font-weight:bold';
if ($('skyCtl')) $('skyCtl').insertBefore(metBtn, $('skyCtl').firstChild);
function metBtnUpd() {
  const now = Date.now(), m = sky && pos && !(typeof viewOnly === 'function' && viewOnly()) ? metActive(now) : null;
  const dark = m && sunAt(pos[1], pos[0], new Date(now)).el < -6;
  if (!m || !dark) { metBtn.style.display = 'none'; return; }
  const nk = metNight(now), n = MET.nights[nk] && MET.nights[nk].id === m.id ? MET.nights[nk].n : 0;
  metBtn.textContent = '🌠 見た！' + (n ? `　今夜${n}個` : '');
  metBtn.style.display = '';
}
metBtn.onclick = () => {
  const now = Date.now(), m = metActive(now); if (!m) return;
  const nk = metNight(now);
  if (!MET.nights[nk] || MET.nights[nk].id !== m.id) MET.nights[nk] = {id:m.id, n:0};
  MET.nights[nk].n++; MET.years[m.id + '|' + m.y] = (MET.years[m.id + '|' + m.y] || 0) + 1; MET.total++;
  const ks = Object.keys(MET.nights).sort(); while (ks.length > 120) delete MET.nights[ks.shift()]; // 夜の記録は120晩まで（年ごとの数と合計は残る）
  metSave();
  try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
  metBtnUpd();
  try { badgeCheck(false); } catch (e) {}
  if ($('night') && $('night').querySelector('#metRow')) renderNight();
};
setInterval(metBtnUpd, 5000);
{ const setSkyV49 = setSky; setSky = function (on) { const r = setSkyV49(on); metBtnUpd(); return r; }; }
// ---------- 今日の空とバッジ ----------
{
  const renderDayV49 = renderDay;
  renderDay = function (k) {
    renderDayV49(k);
    const v = MET.nights[k]; if (!v || !v.n) return;
    const s = SHOWERS.find(x => x[0] === v.id), el = document.createElement('div'); el.className = 'drow';
    el.innerHTML = `<b>流れ星</b>　${v.n}個（${esc(s ? s[1] : '流星群')}）`;
    const sp = [...$('dayBody').querySelectorAll('.dhead')].find(x => x.textContent === '見た場所');
    $('dayBody').insertBefore(el, sp || null);
  };
}
BADGES.push(['met', '宇宙', '流れ星を見た（🌠 見た！で数えた数）', [10], () => MET.total || 0, '個']);
// ---------- 極大の日の知らせ ----------
const metNtfEl = $('ntfMet');
if (metNtfEl) { metNtfEl.checked = lsGet('sora_ntfMet', true) !== false; metNtfEl.addEventListener('change', () => { lsSet('sora_ntfMet', metNtfEl.checked); metSchedule(true); }); }
const metNtfOn = () => !metNtfEl || metNtfEl.checked;
let metSig = '';
async function metSchedule(force) {
  let P = null; try { P = (typeof IN_MICHI !== 'undefined' && IN_MICHI) ? window.parent : null; } catch (e) {}
  const C = P && P.Capacitor;
  if (!C || typeof C.nativePromise !== 'function') return false;
  const now = Date.now(), list = metNtfOn() ? metUpcoming(now, 60).map(m => ({m, at:new Date(m.nk + 'T18:00:00').getTime()})).filter(x => x.at > now + 60000).slice(0, 8) : [];
  const sig = list.map(x => x.m.id + x.at).join(',');
  if (!force && sig === metSig) return true;
  metSig = sig;
  try { await C.nativePromise('LocalNotifications', 'cancel', {notifications: Array.from({length: 8}, (_, i) => ({id: MET_NT + i}))}); } catch (e) {}
  if (!list.length) return true;
  const mk = ch => list.map((x, i) => Object.assign({id: MET_NT + i, title: `🌠 今夜は${x.m.name}の${x.m.pk >= x.at ? '極大' : '見頃'}です`,
    body: `極大は${metPeakLabel(x.m)}。月明かり${metMoon(x.m.nk)}。明かりの少ない所で、空全体を見上げてください`,
    schedule: {at: new Date(x.at).toISOString(), allowWhileIdle: true}, isExactNotification: false, smallIcon: 'ic_tracking', iconColor: '#2fbf71', extra: {ov: 'sora'}}, ch ? {channelId: 'miru_walk'} : {}));
  try { await C.nativePromise('LocalNotifications', 'schedule', {notifications: mk(true)}); }
  catch (e) { try { await C.nativePromise('LocalNotifications', 'schedule', {notifications: mk(false)}); } catch (e2) { metSig = ''; return false; } }
  return true;
}
// Chrome などで開いているとき：極大の夜の18時から極大の6時間後まで、1回だけ画面の知らせ
function metSay() {
  if (!metNtfOn() || !pos) return;
  const now = Date.now(), m = metActive(now); if (!m) return;
  const at = new Date(m.nk + 'T18:00:00').getTime(); if (now < at || now > m.pk + 6 * 3600000) return;
  const said = lsGet('sora_met_said', ''), key = m.id + '|' + m.y; if (said === key) return;
  lsSet('sora_met_said', key);
  try { alertMsg(`🌠 今夜は${m.name}の${now <= m.pk ? '極大' : '見頃'}です（極大 ${metPeakLabel(m)}）。空に向ける画面に放射点が出ます`, null, false); } catch (e) {}
}
setTimeout(() => { metSchedule(false); metSay(); }, 4000);
setInterval(() => { if (!document.hidden) { metSchedule(false); metSay(); } }, 600000);
