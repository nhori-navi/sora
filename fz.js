// TenMiru v51：文字の大きさ（MichiMiru の設定「文字の大きさ」walk_font＝1／1.15／1.3 をそのまま使う。MichiMiru は変えない）
// 大きくするのは文字の部分（下半分の一覧・設定・記録、図鑑・都市・今日の空・バッジ・シェア・使い方の中身）。地図・空に向けた画面（絵）・知らせの帯はそのまま
(window.SORA_FV = window.SORA_FV || {}).fz = 51;
(function () {
  const FZ_OK = ['1', '1.15', '1.3'];
  function fzApply() {
    let v = '1'; try { v = localStorage.getItem('walk_font') || '1'; } catch (e) {}
    if (!FZ_OK.includes(v)) v = '1';
    document.documentElement.style.setProperty('--fz', v);
  }
  fzApply();
  window.addEventListener('storage', e => { if (!e.key || e.key === 'walk_font') fzApply(); }); // MichiMiru で変えたら、すぐ合わせる（同じアドレスなので届く）
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fzApply(); });
  const st = document.createElement('style');
  st.textContent = '#panel>*,#zukan>*:not(.ovh),#day>*:not(.ovh),#badge>*:not(.ovh),#share>*:not(.ovh),#helpBox>*:not(.ovh),#intro>*,#cities>*:not(#citiesMap):not(.ovh){zoom:var(--fz,1)}'; // 上の見出しの帯（.ovh）は今の大きさ（端に寄せる余白がずれるため）
  document.head.appendChild(st);
  const sb = document.getElementById('setBox'), th = document.getElementById('themeRow');
  if (sb) { const n = document.createElement('div'); n.id = 'fzNote'; n.className = 'small'; n.style.cssText = 'padding:6px 0;border-top:1px solid var(--line,#ddd)';
    n.textContent = '文字の大きさは、MichiMiru の設定（設定 →「画面の明るさ・文字の大きさ」）に合わせています';
    if (th && th.nextSibling) sb.insertBefore(n, th.nextSibling); else sb.appendChild(n); }
})();
