/* [T-091] รายการยาว → โชว์ทีละ 10 + ปุ่ม "ดูเพิ่ม" (ui-balance R7: หน้าไม่ยาวเกินจอ · เจ้าของเลือกแบบ C 2026-12-17)
 * limitList(wrap, itemSel, opts) — เรียกซ้ำได้เสมอ (หลัง render ใหม่ / หลังค้นหา) ผลเท่าเดิม
 *   นับเฉพาะ item ที่ไม่ได้ถูกซ่อนด้วยเหตุอื่น (class .hidden เช่นโดนค้นหากรองออก)
 *   opts.btnClass = class ของปุ่มตามสไตล์หน้านั้น · opts.step = ทีละกี่รายการ (ค่าเริ่ม 10) */
const SHOW_MORE_STEP = 10;

function limitList(wrap, itemSel, opts) {
  if (typeof wrap === 'string') wrap = document.getElementById(wrap);
  if (!wrap) return;
  const step = (opts && opts.step) || SHOW_MORE_STEP;
  const btnClass = (opts && opts.btnClass) || '';
  const all = [...wrap.querySelectorAll(itemSel)];
  all.forEach(el => el.classList.remove('more-hidden'));
  const old = wrap.querySelector(':scope > .show-more');
  if (old) old.remove();

  const items = all.filter(el => !el.classList.contains('hidden'));
  let shown = step;
  const apply = () => items.forEach((el, i) => el.classList.toggle('more-hidden', i >= shown));
  apply();
  if (items.length <= shown) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = (btnClass + ' show-more').trim();
  const label = () => {
    const tpl = (window.APP_TEXT && APP_TEXT.common.showMoreTpl) || 'ดูเพิ่มอีก {n} รายการ';
    btn.textContent = tpl.replace('{n}', items.length - shown);
  };
  label();
  btn.onclick = () => {
    shown += step;
    apply();
    if (items.length <= shown) btn.remove(); else label();
  };
  wrap.appendChild(btn);
}
