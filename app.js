/* app.js — UI logic: login/เบิก/รับเข้า/พิมพ์ฉลาก/สต๊อก/หมดอายุ + init (แตกจาก index.html — T-030) */

/* ===== Session ===== */
// [T-014] token อายุ 30 วัน → ใช้ localStorage (รอดข้ามการปิดเบราว์เซอร์ ไม่ต้อง login ทุกวัน)
function saveSession(o){ try{ localStorage.setItem('tj_user', JSON.stringify(o)); }catch(e){} }
function clearSession(){ try{ localStorage.removeItem('tj_user'); sessionStorage.removeItem('tj_user'); }catch(e){} }
function loadSession(){ try{ const r=localStorage.getItem('tj_user'); return r?JSON.parse(r):null; }catch(e){ return null; } }
// [T-014] token หมดอายุ/ถูกลบฝั่ง server → เคลียร์ session กลับหน้า login (เรียกจาก apiPost จุดเดียว)
function forceRelogin(){
  if(!CURRENT) return;
  stopCam(); CURRENT=null; clearSession();
  hideAdminTab();   // [T-066]
  $('app').classList.add('hidden'); $('login').classList.remove('hidden');
  $('pinInput').value='';
  toast(APP_TEXT.login.sessionExpired, false);
}

/* ===== Toast ===== */
function toast(msg, ok=true){
  const el=$('toast'); el.textContent=msg;
  el.className='toast show '+(ok?'ok':'err');
  clearTimeout(el._t); el._t=setTimeout(()=>el.className='toast', 2500);
  if(navigator.vibrate) navigator.vibrate(ok?60:[60,40,60]);
}

/* ===== Login ===== */
function loadUsers(){
  const sel=$('userSel');
  apiGet('getUsers')
    .then(res=>{
      if(!res||!res.ok){ sel.innerHTML=`<option value="">⚠️ ${esc((res&&res.error)||APP_TEXT.login.noUsers)}</option>`; return; }
      if(!res.users.length){ sel.innerHTML=`<option value="">${APP_TEXT.login.noUsers}</option>`; return; }
      sel.innerHTML=res.users.map(u=>`<option value="${esc(u.user_id)}">${esc(u.display_name)}</option>`).join('');
    })
    .catch(e=>{
      sel.innerHTML=`<option value="">⚠️ โหลดรายชื่อไม่ได้</option>`;
      toast(tf(APP_TEXT.login.loadUsersFailTpl,{msg:e.message}),false);
    });
}
function doLogin(){
  const user_id=$('userSel').value; const pin=$('pinInput').value.trim();
  if(!user_id){ toast(APP_TEXT.login.pickUser,false); return; }
  if(!pin){ toast(APP_TEXT.login.enterPin,false); $('pinInput').focus(); return; }
  $('loginBtn').disabled=true;
  apiPost({action:'verifyPin', user_id, pin})
    .then(res=>{
      $('loginBtn').disabled=false;
      if(!res||!res.ok){ toast((res&&res.error)||APP_TEXT.login.failed,false); $('pinInput').select(); return; }
      CURRENT=res; saveSession(res); enterApp();
    })
    .catch(e=>{ $('loginBtn').disabled=false; toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false); });
}
function doLogout(){
  // [T-014] แจ้ง server ลบ token (best-effort — เน็ตล่มก็ออกจากหน้าจอได้)
  if(CURRENT && CURRENT.token){ try{ apiPost({action:'logout'}).catch(()=>{}); }catch(e){} }
  stopCam(); CURRENT=null; clearSession();
  hideAdminTab();   // [T-066]
  $('app').classList.add('hidden'); $('login').classList.remove('hidden');
  $('pinInput').value=''; $('pinInput').focus();
}
function enterApp(){
  $('whoName').textContent=CURRENT.display_name;
  $('login').classList.add('hidden'); $('app').classList.remove('hidden');
  // [T-066] แท็บจัดการโชว์เฉพาะ admin — แค่ UX ซ่อนปุ่ม เกราะจริงคือ ADMIN_ACTIONS เช็ค role ฝั่ง server (ADR-0005)
  $('tab-btn-admin').classList.toggle('hidden', CURRENT.role!=='admin');
  renderRecent();   // [review I2] วาดประวัติที่กู้จาก sessionStorage (กัน refresh มือถือแล้วลิสต์ว่าง)
  showTab('issue');
}
// [T-066] ออกจากระบบ/เซสชันตาย → ซ่อนแท็บจัดการ + ให้โหลดใหม่ตอน admin คนถัดไปเข้า
function hideAdminTab(){
  $('tab-btn-admin').classList.add('hidden');
  adminTabInited=false;
}
// [Codex review 2026-07-06 · P2] role ใน localStorage เชื่อได้แค่ "ตอนบันทึก" — คนแก้ค่าผ่าน devtools
//   ได้ (role:'admin') แล้วเห็นแท็บจัดการ (แม้ POST จริงจะโดน ADMIN_ACTIONS บล็อกอยู่แล้ว แต่ยังเห็น UI
//   + ยิง getProducts?include_inactive ซึ่งเป็น public GET ได้) → ต้อง reconcile กับ role ที่ server ยืนยันจริง
//   ทุกครั้งที่ checkToken ผ่าน (เงียบๆ ตอนเปิดแอป — ไม่ถ่วง UX เดิม)
function applyRoleFromAuth(auth){
  // !auth.role: กัน response ที่ไม่พก role มา (เช่น demo checkToken คืนแค่ {ok:true}) ไปทับค่าดีด้วย undefined
  if(!auth || !auth.ok || !auth.role || !CURRENT) return;
  CURRENT.role=auth.role; CURRENT.display_name=auth.display_name;
  saveSession(CURRENT);
  $('whoName').textContent=CURRENT.display_name;
  const wasVisible=!$('tab-btn-admin').classList.contains('hidden');
  $('tab-btn-admin').classList.toggle('hidden', CURRENT.role!=='admin');
  // แท็บจัดการกำลังเปิดอยู่แต่ role จริงไม่ใช่ admin (แก้ localStorage เอง) → เด้งกลับแท็บเบิก
  if(wasVisible && CURRENT.role!=='admin' && !$('tab-admin').classList.contains('hidden')) showTab('issue');
}

/* ===== Tabs ===== */
let receiveTabInited=false;
let expiryTabInited=false;
let stockTabInited=false;
let adminTabInited=false;   // [T-066]
function showTab(name){
  stopCam();   // กันกล้องค้างเปิดข้ามแท็บ (เบิก/รับเข้า ใช้กล้องร่วมกัน)
  ['issue','receive','stock','expiry','admin'].forEach(n=>{
    $('tab-'+n).classList.toggle('hidden', n!==name);
    const btn=$('tab-btn-'+n);
    btn.classList.toggle('active', n===name);
    btn.setAttribute('aria-selected', n===name ? 'true' : 'false');  // [T-025]
  });
  if(name==='issue'){ $('issueInput').focus(); }
  if(name==='receive'){
    if(!receiveTabInited){ receiveTabInited=true; initReceiveTab(); }
    renderLabelSample();   // [T-033] ตัวอย่างฉลากสด
  }
  if(name==='stock' && !stockTabInited){ stockTabInited=true; initStockTab(); }
  if(name==='expiry' && !expiryTabInited){ expiryTabInited=true; initExpiryTab(); }
  if(name==='admin' && !adminTabInited){ adminTabInited=true; initAdminTab(); }   // [T-066]
}

/* ===== เบิกจ่าย ===== */
// [T-015] unit_barcode = เลขล้วน (ADR-0003) → ดึงเฉพาะตัวเลข ตัดขยะ/prefix/suffix/Enter ที่เครื่องยิงหรือกล้องแถมมา
// คุมทุกทางเข้า (กล้อง/เครื่องยิง/พิมพ์มือ) เพราะทุกทางวิ่งผ่าน doIssue
function normalizeBarcode(raw){
  const s=String(raw==null?'':raw).trim();
  // [T-063] ฉลาก legacy format U-YYYYMMDD-NNNNNN (ก่อน ADR-0003) ต้อง match เป็น string ตรงตัว
  //   ห้ามดึงเฉพาะเลข — ไม่งั้น U-20260603-000019 → 20260603000019 ยิงไม่เจอ (ขัด ADR-0003 §ผลที่ตามมา)
  if(/^U-\d{8}-\d{6}$/i.test(s)) return s;
  const digits=s.replace(/\D/g,'');   // เก็บเฉพาะ 0-9
  return digits || s;                 // ถ้าไม่มีเลขเลย คืนค่าเดิม (กันพัง)
}
function doIssue(code){
  const input=$('issueInput');
  const bc=normalizeBarcode(code||input.value);
  if(!bc||busy) return;
  // [T-063] unit ใหม่ = เลข 8 หลักเป๊ะ (ADR-0003) — เลขล้วนที่ยาวผิด (เช่น vendor EAN 13 หลัก) เตือนทันที
  //   ไม่ต้องเสีย round-trip ไปให้ server ปฏิเสธ ; legacy U-... ผ่าน normalizeBarcode มาแบบไม่ใช่เลขล้วนอยู่แล้ว
  if(/^\d+$/.test(bc) && bc.length!==8){
    toast(tf(APP_TEXT.issue.badFormatTpl,{code:bc}),false); input.select(); return;
  }
  // [T-071] server ใช้เวลาหลายวินาที (ธรรมชาติ GAS+Sheet) — เปลี่ยน text ปุ่มให้รู้ว่ากำลังทำงาน ไม่ใช่ค้าง (pattern เดียวกับ recvBtnDone)
  busy=true; $('issueBtn').disabled=true; $('issueBtn').textContent=APP_TEXT.issue.savingBtn;
  const issueBtnDone=()=>{ busy=false; $('issueBtn').disabled=false; $('issueBtn').textContent=APP_TEXT.issue.submitBtn; };
  apiPost({action:'issueForUI', unit_barcode:bc, user:CURRENT.user_id})
    .then(res=>{
      issueBtnDone();
      if(!res||!res.ok){ toast(tf(APP_TEXT.issue.failTpl,{msg:(res&&res.error)||APP_TEXT.issue.failed}),false); input.select(); return; }
      toast(tf(APP_TEXT.issue.okTpl,{name:res.product_name||res.unit_barcode}));
      recent.unshift(Object.assign({at:Date.now()},res)); saveRecent();   // [review I2] จำเวลา + persist กัน refresh
      renderRecent(); input.value=''; input.focus();
    })
    .catch(e=>{ issueBtnDone(); toast(tf(APP_TEXT.issue.failTpl,{msg:tf(APP_TEXT.common.errorTpl,{msg:e.message})}),false); input.select(); });
}
function renderRecent(){
  if(!recent.length){ $('recent').innerHTML=`<div class="empty">${APP_TEXT.recent.empty}</div>`; return; }
  $('recent').innerHTML=recent.slice(0,10).map(r=>{
    // [review I2] ใช้เวลาที่เบิกจริง (r.at) — เดิมใช้เวลาตอน render ทุกแถวเลยโชว์เวลาเดียวกันหมด
    const tm=new Date(r.at||Date.now()).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'});
    return `<div class="item"><div class="top"><div><div class="name">${esc(r.product_name||r.unit_barcode)}</div><div class="meta">${esc(r.unit_barcode)} • ${APP_TEXT.recent.lotPrefix} ${esc(r.lot_no||'-')}</div></div><div class="muted">${tm}</div></div></div>`;
  }).join('');
}

/* ===== กล้องสแกน (ใช้ร่วมหลายแท็บ: เบิกจ่าย + รับเข้า) ===== */
let cam=null;
let camReaderId=null;   // จำว่าเปิดกล้องอยู่ที่ reader ตัวไหน (กดปุ่มเดิมซ้ำ = ปิด)
let activeCamCfg=null;  // [T-043] cfg ของกล้องที่เปิดอยู่ — ไว้คืนสถานะปุ่มตอน stopCam
// [T-062] generation token — cam.start() ยกเลิกกลางคันไม่ได้ (Promise.race แค่เลิกรอ ไม่ได้หยุดกล้อง)
//   ทุกครั้งที่เปิดใหม่/ปิด จะ ++camGen ถ้า start รอบเก่ามาเสร็จทีหลังแล้ว token ไม่ตรง = stale → ดับ stream ทิ้งทันที
//   (บั๊กเดิม: timeout 15 วิ หรือกดปิดตอนกล้องกำลังเปิด → กล้องเปิดติดทีหลังโดย cam=null ไปแล้ว = ไฟกล้องค้าง ปิดไม่ได้)
let camGen=0;
let torchOn=false;      // [T-062] สถานะไฟฉายของกล้องที่เปิดอยู่
// [T-042] config กล้องต่างกันต่อแท็บ (อย่ารวมเป็นค่าเดียว) — เหตุผล:
//   · แท็บเบิก = ยิง "ฉลากเราเอง" (มี QR+Code128) บน iPhone ต้องพึ่ง QR → กรอบจัตุรัส (T-015/ADR-0003)
//   · แท็บรับเข้า = ยิง "กล่องผู้ขาย" บาร์โค้ด 1D ทรงยาว (EAN/UPC/Code39/128) ไม่มี QR → กรอบแถบกว้าง
// formats เป็น "ฟังก์ชัน" เพราะ Html5QrcodeSupportedFormats มาจาก lib (อ่านตอนเรียก ไม่ใช่ตอน parse)
const SCAN_ISSUE = {
  // QR ก่อน (iOS+Android ส่อง QR ชัวร์) + Code128 (เผื่อฉลากเก่า/Android) — T-015
  formats: ()=>[Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
  // qrbox "จัตุรัส" ตามรูปทรง QR (เดิมผืนผ้า 280×140 ไม่พอดี) — ปรับตามขนาดจอ
  qrbox: (vw,vh)=>{ const m=Math.floor(Math.min(vw,vh)*0.72); return {width:m,height:m}; },
  btn: 'camBtnIssue',                          // [T-043] ปุ่มที่เปิดกล้องนี้ — ไว้สลับ label ตอนเปิด/ปิด
  torchBtn: 'torchBtnIssue',                   // [T-062] ปุ่มไฟฉายประจำ reader นี้
  labelOpen:  ()=>APP_TEXT.issue.camBtn,
  labelClose: ()=>APP_TEXT.issue.camBtnClose,
};
const SCAN_VENDOR = {
  // กล่องผู้ขายหลากแบบ → รับ 1D ที่พบบ่อย + QR เผื่อไว้ (เจ้าของเคาะ 2026-06-14: ไม่แน่ใจฟอร์แมต)
  formats: ()=>{ const F=Html5QrcodeSupportedFormats; return [F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39,F.QR_CODE]; },
  // qrbox "แถบนอน" ตามทรงบาร์โค้ด 1D — กว้าง 88% ของจอ × สูง ~42% ของความกว้าง (จูนต่อบนมือถือจริงได้)
  qrbox: (vw,vh)=>{ const w=Math.floor(vw*0.88); const h=Math.floor(Math.min(w*0.42, vh*0.6)); return {width:w,height:h}; },
  btn: 'camBtnRecv',
  torchBtn: 'torchBtnRecv',
  labelOpen:  ()=>APP_TEXT.receive.camBtn,
  labelClose: ()=>APP_TEXT.receive.camBtnClose,
};

// [T-043] สลับหน้าตาปุ่มกล้องตามสถานะ — เปิด = "✖ ปิดกล้อง" (+คลาส cam-active สีต่าง) / ปิด = label เดิม
function setCamBtn(cfg, open){
  const b=$(cfg.btn); if(!b) return;
  b.textContent = open ? cfg.labelClose() : cfg.labelOpen();
  b.classList.toggle('cam-active', open);
}

// เปิดกล้องที่ readerId ด้วย cfg (SCAN_ISSUE/SCAN_VENDOR); พบ barcode → onCode(rawText)
//   ⚠️ ไม่ normalize ที่นี่ — ให้ callback จัดการเอง (เบิกตัดเหลือเลขตาม ADR-0003 / รับเข้าส่งค่าดิบกัน vendor มีตัวอักษร)
function startCamScan(readerId, cfg, onCode){
  // [T-063] lib กล้องโหลดไม่สำเร็จ (เน็ตล่มตอนเปิดแอป) → toast บอกตรง ๆ แทนปล่อย ReferenceError
  //   (banner ตอน DOMContentLoaded แค่เตือน ไม่ได้กันปุ่ม)
  if(typeof Html5Qrcode==='undefined'){ toast(APP_TEXT.cam.libMissing,false); return; }
  // [T-043] toggle ให้ถูก: ต้องจำ reader ที่เปิดอยู่ "ก่อน" stopCam() เพราะ stopCam เคลียร์ camReaderId=null ทันที
  //   (บั๊กเดิม: เช็ค camReaderId หลัง stopCam → null เสมอ → กดปุ่มเดิมซ้ำกลายเป็นปิดแล้วเด้งเปิดใหม่)
  const wasOpen = camReaderId;
  if(cam){ stopCam(); }
  if(wasOpen === readerId) return;             // กดปุ่มเดิม = แค่ปิด ไม่เปิดซ้ำ
  $(readerId).classList.remove('hidden');
  // เปิด BarcodeDetector native ของเครื่อง (Android Chrome เร็ว/แม่นกว่า ZXing ; iOS ไม่มี → fallback ZXing เอง)
  const camCfg={verbose:false, experimentalFeatures:{useBarCodeDetectorIfSupported:true}};
  if(window.Html5QrcodeSupportedFormats){ camCfg.formatsToSupport=cfg.formats(); }
  // [T-062] เก็บ instance ใน const inst (ไม่พึ่ง global cam) — callback ของ start ต้องชี้ตัวเองได้แม้ cam ถูกเคลียร์ไปแล้ว
  const inst=new Html5Qrcode(readerId, camCfg);
  const myGen=++camGen;                         // token รอบนี้ — stopCam/เปิดรอบใหม่จะ ++ ทำให้รอบนี้ stale
  cam=inst;
  camReaderId=readerId;
  activeCamCfg=cfg;
  setCamBtn(cfg, true);                         // [T-043] ปุ่ม → "ปิดกล้อง"
  // [T-015] iPhone (iOS Safari ไม่มี BarcodeDetector → ตก ZXing) อ่านติด: วิดีโอ hi-res + โฟกัสต่อเนื่อง → ภาพคม
  // ⚠️ arg แรกของ cam.start() ต้องมี key เดียว (html5-qrcode บังคับ) — constraints ละเอียดวางใน config.videoConstraints
  const videoConstraints={ width:{ideal:1920}, height:{ideal:1080},
                           facingMode:{ideal:'environment'}, advanced:[{focusMode:'continuous'}] };
  // [review I5] บาง device cam.start() ค้าง (ไม่ resolve/reject) → ปุ่มค้างสถานะ "ปิดกล้อง" ตลอด
  //   Promise.race กับ timeout 15 วิ → เด้ง error + คืนสถานะปุ่ม (ถ้ากล้องมาทันก่อน timeout = ไม่กระทบ)
  // [T-062] fps 12→15 — เฟรมถี่ขึ้น จับติดง่ายขึ้นตอนมือสั่น (แลกแบตนิดหน่อย)
  // [T-063] one-shot จริง: stopCam() เป็น async — frame ถัดไปอาจยิง callback ซ้ำก่อนกล้องหยุดสนิท
  //   → callback แรกตั้ง consumed แล้วที่เหลือทิ้ง (กัน onCode ซ้ำ เช่น lookup รับเข้าเด้ง 2 รอบ)
  let consumed=false;
  const startP = inst.start({facingMode:'environment'},{fps:15,qrbox:cfg.qrbox,videoConstraints:videoConstraints},
    txt=>{ if(consumed) return; consumed=true; stopCam(); onCode(txt); },
    ()=>{});
  startP.then(()=>{
    // [T-062] start มาเสร็จ "หลัง" ถูกยกเลิก (timeout/กดปิด/สลับ reader) → ดับ stream ทิ้ง กันกล้องติดค้าง
    if(myGen!==camGen){ inst.stop().then(()=>inst.clear()).catch(()=>{}); return; }
    showTorchBtn(inst, cfg);                    // เปิดสำเร็จจริง → โชว์ปุ่มไฟฉายถ้าเครื่องรองรับ
  }).catch(()=>{});                             // error แจ้งผ่าน race ด้านล่างแล้ว — กัน unhandled rejection ซ้ำ
  const timeoutP = new Promise((_,rej)=>setTimeout(()=>rej(new Error(APP_TEXT.cam.timeout)),15000));
  Promise.race([startP, timeoutP])
    .catch(e=>{
      if(myGen!==camGen) return;                // ถูกปิดไปก่อนแล้ว (เช่นผู้ใช้กดปิดเอง) — ไม่ต้องเด้ง error ซ้ำ
      stopCam();                                // [T-043] เปิดไม่ได้ → คืนสถานะปุ่ม/reader
      // [T-062] แยกกรณีไม่ให้สิทธิ์กล้อง — บอกวิธีแก้ตรง ๆ ผู้ใช้หน้างานแก้เองได้
      //   เช็คจาก "ข้อความ" ไม่ใช่ e.name เพราะ html5-qrcode ห่อ error เป็น string เช่น
      //   "Error getting userMedia, error = NotAllowedError: Permission denied" (ทดสอบจริง 2026-07-05)
      const raw=(e && e.message) || String(e);
      const msg=/NotAllowedError|Permission denied/i.test(raw) ? APP_TEXT.cam.permissionDenied : raw;
      toast(tf(APP_TEXT.cam.openFailTpl,{msg}),false);
    });
}
function stopCam(){
  camGen++;   // [T-062] ตัด start รอบที่อาจยัง pending ให้ stale — มาเสร็จทีหลังจะดับตัวเองใน startP.then
  // [T-062] stop() ของ html5-qrcode "throw sync" ถ้ากล้องยังไม่ทัน start เสร็จ (ไม่ใช่ reject) → ต้อง try/catch
  //   ไม่งั้น stopCam ระเบิดกลางทาง ปุ่ม/reader ค้างสถานะเปิด — กรณีกล้องยัง pending ปล่อยให้ stale token ดับแทน
  if(cam){ const c=cam; cam=null; try{ c.stop().then(()=>c.clear()).catch(()=>{}); }catch(_){} }
  hideTorchBtns();
  if(activeCamCfg){ setCamBtn(activeCamCfg, false); activeCamCfg=null; }   // [T-043] ปุ่มกลับเป็น label เดิม
  if(camReaderId){ $(camReaderId).classList.add('hidden'); camReaderId=null; }
}
// [T-062] พับแอป/สลับแอปทั้งที่กล้องเปิด → ปิดทันที (กัน stream ค้างตอนกลับมา + ประหยัดแบต)
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) stopCam(); });

/* ===== [T-062] ไฟฉาย (torch) — แสงน้อยคือสาเหตุหลักของ "ยิงไม่ติด" หน้างาน ===== */
// โชว์ปุ่มเฉพาะเมื่อ track ที่กำลังวิ่งรองรับ torch (Android Chrome ส่วนใหญ่ได้ / iOS Safari ไม่ได้ → ไม่โชว์)
function showTorchBtn(inst, cfg){
  torchOn=false;
  const b=$(cfg.torchBtn); if(!b) return;
  let caps={};
  try{ caps=inst.getRunningTrackCapabilities()||{}; }catch(_){}
  if(!caps.torch) return;                       // เครื่องไม่รองรับ → ปุ่มซ่อนไว้ตามเดิม
  b.textContent=APP_TEXT.cam.torchOn;
  b.classList.remove('hidden');
}
function hideTorchBtns(){
  torchOn=false;
  [SCAN_ISSUE.torchBtn, SCAN_VENDOR.torchBtn].forEach(id=>{ const b=$(id); if(b) b.classList.add('hidden'); });
}
function toggleTorch(){
  if(!cam) return;
  const want=!torchOn;
  let p;
  try{ p=cam.applyVideoConstraints({advanced:[{torch:want}]}); }
  catch(_){ toast(APP_TEXT.cam.torchFail,false); return; }   // กัน throw sync แบบเดียวกับ stop()
  p.then(()=>{
      torchOn=want;
      const b=activeCamCfg && $(activeCamCfg.torchBtn);
      if(b) b.textContent=torchOn?APP_TEXT.cam.torchOff:APP_TEXT.cam.torchOn;
    })
    .catch(()=>toast(APP_TEXT.cam.torchFail,false));
}

// แท็บเบิกจ่าย: สแกน→ตัดเหลือเลข (ADR-0003)→ใส่กล่อง→กดยืนยัน (ไม่ตัดทันที กันยิงผิดตัด — T-013)
function toggleCam(){
  startCamScan('reader', SCAN_ISSUE, txt=>{
    const code=normalizeBarcode(txt);   // [T-015] ดึงเฉพาะตัวเลข กันขยะจากการสแกน
    const input=$('issueInput');
    input.value=code; input.focus();
    toast(tf(APP_TEXT.issue.scannedTpl,{code}));
  });
}
// แท็บรับเข้า: สแกน barcode กล่องผู้ขาย→ใส่ค่า "ดิบ" (vendor อาจมีตัวอักษร)→ค้นหาชนิดอัตโนมัติทันที (ลดแรงเสียดทาน)
function toggleCamRecv(){
  startCamScan('readerRecv', SCAN_VENDOR, code=>{
    $('recvVbcInput').value=code;
    toast(tf(APP_TEXT.receive.scannedTpl,{code}));
    scanVendorBarcode();
  });
}

/* ===== รับเข้า ===== */
let recvProducts=[];
let isNewProduct=false;
let lastReceive=null;   // เก็บผลรับเข้าล่าสุดไว้พิมพ์ฉลาก (T-008)

function initReceiveTab(){
  apiGet('getProducts')
    .then(res=>{
      recvProducts=(res&&res.ok)?res.products:[];
      renderProductDropdown(recvProducts);
    })
    .catch(e=>toast(tf(APP_TEXT.receive.loadProductsFailTpl,{msg:e.message}),false));
}

function renderProductDropdown(list){
  const sel=$('recvProductSel');
  // [T-075] combobox ใช้ list ชุดเดียวกับ select (select = ตัวเก็บค่าจริง / combo = หน้าบ้าน)
  comboItems = (list||[]).slice();
  comboPinned = [];   // [T-077] โหลดลิสต์ใหม่ทั้งชุด = ป้าย "ตรงบาร์โค้ด" ของรอบก่อนหมดความหมาย
  if(!list||!list.length){ sel.innerHTML=`<option value="">${APP_TEXT.receive.noProducts}</option>`; comboSyncText(); return; }
  sel.innerHTML=`<option value="">${APP_TEXT.receive.pickProduct}</option>`+
    list.map(p=>`<option value="${esc(p.product_id)}">${esc(p.name)} (${esc(p.unit_of_measure)})</option>`).join('');
  comboSyncText();   // เลือกไว้ก่อนหน้า (เช่นสแกน vendor barcode แล้ว) → ข้อความในช่องต้องตามมาด้วย
}

/* ===== [T-075] combobox เลือกชนิด — พิมพ์ค้นหา + เลือกจากลิสต์ ในช่องเดียว =====
   ทำไมไม่ใช้ <datalist> (ทางที่โค้ดสั้นกว่ามาก): ชื่อชนิดซ้ำกันได้จริงในชีต
   (Total Bilirubin = P0043/P0044/P0045) — datalist จับคู่ด้วย "ข้อความ" อย่างเดียว
   → แยกไม่ออกว่าหมายถึงตัวไหน = เสี่ยงรับเข้าผิดชนิดแบบเงียบ ๆ ซึ่งแย่กว่าเลื่อนหานาน

   ดีไซน์: <select id="recvProductSel"> เดิมยังอยู่ (ซ่อน) = ตัวเก็บ product_id จริง
   → doReceive / selectProduct / renderLabelSample / listener change ทำงานเหมือนเดิมทุกจุด
   combobox เป็นแค่ "หน้าบ้าน" ที่เขียนค่าลง select แล้ว dispatch change */
let comboItems = [];    // รายการชนิดที่ค้นได้ (sync กับ options ใน select)
let comboFiltered = [];
let comboActive = -1;   // index ใน comboFiltered ที่ไฮไลต์ด้วยคีย์บอร์ด (-1 = ยังไม่เลือก)
// pid ที่เลือกไว้ "ก่อนเริ่มพิมพ์" — ปิดลิสต์โดยไม่เลือกอะไร = คืนค่านี้กลับ
// (เผลอพิมพ์แล้วแตะที่อื่น ไม่ควรทำให้ชนิดที่เลือกไว้หายจนต้องเริ่มใหม่)
let comboLastPid = '';
// [T-077] product_id ที่สแกน vendor barcode เจอ "หลายชนิด" — ลอยบนสุด + มีป้าย แต่ยังค้นชนิดอื่นได้ครบ
//   (เดิมทับ comboItems ด้วยชุดที่สแกนเจอ → ค้นตัวอื่นไม่ได้จนกว่า reset และไม่มีอะไรบอกว่าถูกกรอง)
let comboPinned = [];

const _comboEl = () => ({ inp: $('recvProductInput'), list: $('recvProductList'), sel: $('recvProductSel'), clr: $('recvProductClear') });

// คำค้น → รายการคำ (ตัวพิมพ์เล็ก) · ใช้ร่วมกันระหว่างค้น (comboMatch) กับไฮไลต์ (comboHl) ให้ตรงกันเสมอ
const comboTokens = q => String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

// ไฮไลต์คำค้นแบบปลอดภัย: esc() ทีละท่อนแล้วค่อยประกบ <mark> (ห้าม esc ทีหลัง — tag จะโดน escape ไปด้วย)
// [T-078] หลายคำ ("bili 44") ไฮไลต์ครบทุกคำ — เดิมหาข้อความทั้งก้อน เลยไม่ไฮไลต์อะไรเลย
function comboHl(text, q){
  const s = String(text == null ? '' : text);
  const tokens = comboTokens(q);
  const low = s.toLowerCase();
  // ความยาวเปลี่ยนหลัง lower (อักษรพิเศษบางตัว) = ตำแหน่งเพี้ยน → ไม่ไฮไลต์ดีกว่าไฮไลต์ผิดที่
  if(!tokens.length || low.length !== s.length) return esc(s);
  const hit = new Array(s.length).fill(false);
  tokens.forEach(tk => {
    for(let i = low.indexOf(tk); i >= 0; i = low.indexOf(tk, i + 1)) hit.fill(true, i, i + tk.length);
  });
  let out = '';
  for(let i = 0; i < s.length; ){
    let j = i;
    while(j < s.length && hit[j] === hit[i]) j++;
    out += hit[i] ? '<mark>' + esc(s.slice(i, j)) + '</mark>' : esc(s.slice(i, j));
    i = j;
  }
  return out;
}

// ค้นจาก ชื่อ + รหัส + หน่วยนับ + barcode ผู้ขาย · หลายคำ = ต้องเจอครบทุกคำ (พิมพ์ "bili 45" ก็เจอ)
function comboMatch(list, q){
  const tokens = comboTokens(q);
  if(!tokens.length) return list.slice();
  return list.filter(p => {
    const hay = (String(p.name||'') + ' ' + String(p.product_id||'') + ' ' +
                 String(p.unit_of_measure||'') + ' ' + String(p.vendor_barcode||'')).toLowerCase();
    return tokens.every(tk => hay.indexOf(tk) >= 0);
  });
}

// [T-077] ผลค้นจากลิสต์เต็ม แต่ชนิดที่สแกนเจอ (comboPinned) ลอยขึ้นบนสุด
function comboFilter(q){
  const m = comboMatch(comboItems, q);
  if(!comboPinned.length) return m;
  const pinned = p => comboPinned.indexOf(p.product_id) >= 0;
  return m.filter(pinned).concat(m.filter(p => !pinned(p)));
}

// ข้อความที่ใช้กรอง: ช่องโชว์ชื่อที่เลือกไว้แล้ว = ยังไม่ได้ค้นอะไร → '' (เห็นทั้งหมด)
function comboQuery(){
  const { inp, sel } = _comboEl();
  return sel.value ? '' : inp.value.trim();
}

function comboRender(q){
  const { list } = _comboEl();
  if(!comboFiltered.length){
    list.innerHTML = `<div class="combo-empty">${esc(tf(APP_TEXT.receive.comboEmptyTpl, {q: String(q||'')}))}</div>`;
    return;
  }
  // รหัสโชว์เสมอ ไม่ใช่เฉพาะตอนค้น — เป็นตัวเดียวที่แยกชนิดชื่อซ้ำออกจากกันได้
  list.innerHTML = comboFiltered.map((p, i) => `
    <div class="combo-opt${i === comboActive ? ' active' : ''}" role="option" id="combo-opt-${i}"
         aria-selected="${i === comboActive}" data-idx="${i}" onclick="comboPick(${i})">
      <span class="co-name">${comboPinned.indexOf(p.product_id) >= 0 ? '<span class="co-pin">' + esc(APP_TEXT.receive.comboPinnedTag) + '</span> ' : ''}${comboHl(p.name, q)}${p.unit_of_measure ? ' <span class="co-id">(' + esc(p.unit_of_measure) + ')</span>' : ''}</span>
      <span class="co-id">${comboHl(p.product_id, q)}</span>
    </div>`).join('');
}

// วาดลิสต์ + เปิด (ใช้ร่วม comboOpen / comboInput)
function comboShow(q){
  const { inp, list, clr } = _comboEl();
  comboRender(q);
  list.classList.remove('hidden');
  inp.setAttribute('aria-expanded', 'true');
  clr.classList.toggle('hidden', !inp.value);
}

function comboOpen(){
  // ข้อความในช่อง = ชื่อที่เลือกไว้แล้ว → เปิดมาให้เห็นทั้งหมด (ไม่ใช่กรองเหลือตัวเดียว)
  const q = comboQuery();
  comboFiltered = comboFilter(q);
  comboActive = -1;
  comboShow(q);
}

function comboClose(){
  const { inp, list } = _comboEl();
  list.classList.add('hidden');
  inp.setAttribute('aria-expanded', 'false');
  inp.removeAttribute('aria-activedescendant');
  comboActive = -1;
}

// ★ invariant: ข้อความในช่องต้องตรงกับ product_id ที่เลือกอยู่เสมอ
//   กันสภาพ "พิมพ์ค้างไว้แต่ไม่ได้เลือก" ที่ทำให้เข้าใจผิดว่ากำลังรับเข้าชนิดที่พิมพ์
function comboSyncText(){
  const { inp, sel, clr } = _comboEl();
  const p = comboItems.find(x => x.product_id === sel.value);
  // หาใน comboItems ไม่เจอแต่ select มีค่า → ใช้ข้อความ option แทน (ห้ามปล่อยช่องว่างขณะที่ select มี pid)
  const opt = sel.value && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
  inp.value = p ? p.name + (p.unit_of_measure ? ' (' + p.unit_of_measure + ')' : '') : (opt ? opt.textContent : '');
  clr.classList.toggle('hidden', !inp.value);
}

// ปิดลิสต์โดยไม่ได้เลือกอะไร → คืน pid เดิม + ข้อความให้ตรงกัน
function comboRevert(){
  const { sel } = _comboEl();
  if(!sel.value && comboLastPid && comboItems.some(p => p.product_id === comboLastPid)) sel.value = comboLastPid;
  comboSyncText();
  renderLabelSample();
}

function comboPick(i){
  const p = comboFiltered[i];
  if(!p) return;
  const { sel } = _comboEl();
  sel.value = p.product_id;
  comboLastPid = p.product_id;
  hideNewProductForm();          // เลือกจากรายการ = ไม่ใช่ชนิดใหม่ (flow เดียวกับ selectProduct)
  comboSyncText();
  comboClose();
  renderLabelSample();           // [T-033] ชื่อบนตัวอย่างฉลากเปลี่ยนตาม
}

function comboClear(){
  const { inp, sel } = _comboEl();
  sel.value = '';
  comboLastPid = '';             // กดล้างเอง = ตั้งใจยกเลิกจริง ไม่ต้องคืนค่าเดิม
  comboPinned = [];              // [T-077] เริ่มใหม่ = ทิ้งป้าย "ตรงบาร์โค้ด" ด้วย
  inp.value = '';
  renderLabelSample();
  comboOpen();
  inp.focus();
}

function comboInput(){
  const { inp, sel } = _comboEl();
  if(sel.value) comboLastPid = sel.value;   // จำไว้ก่อน เผื่อผู้ใช้เปลี่ยนใจแล้วแตะออก
  // เริ่มพิมพ์ = ยกเลิกตัวที่เลือกไว้ทันที · ห้ามคาไว้เด็ดขาด ไม่งั้นข้อความที่เห็นกับชนิดที่จะรับเข้า
  // ไม่ตรงกัน = รับเข้าผิดชนิดแบบเงียบ ๆ (ปัญหาเดียวกับที่ทำให้ไม่ใช้ <datalist>)
  sel.value = '';
  const q = inp.value.trim();
  comboFiltered = comboFilter(q);
  comboActive = comboFiltered.length === 1 ? 0 : -1;   // เหลือตัวเดียว = พร้อมกด Enter ได้เลย
  comboShow(q);
  renderLabelSample();
}

function comboKey(e){
  const { list } = _comboEl();
  const open = !list.classList.contains('hidden');
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
    e.preventDefault();
    if(!open){ comboOpen(); return; }
    if(!comboFiltered.length) return;
    comboActive = e.key === 'ArrowDown'
      ? (comboActive + 1) % comboFiltered.length
      : (comboActive <= 0 ? comboFiltered.length - 1 : comboActive - 1);
    comboRender(comboQuery());
    const el = $('combo-opt-' + comboActive);
    if(el){ el.scrollIntoView({block:'nearest'}); _comboEl().inp.setAttribute('aria-activedescendant', el.id); }
  } else if(e.key === 'Enter'){
    if(open && comboActive >= 0){ e.preventDefault(); comboPick(comboActive); }
    else if(open && comboFiltered.length === 1){ e.preventDefault(); comboPick(0); }
  } else if(e.key === 'Escape'){
    if(open){ e.preventDefault(); comboClose(); comboRevert(); }
  }
}


// [T-063] token กัน stale response: ยิง vendor A แล้วตามด้วย B เร็ว ๆ — response A อาจกลับมาทีหลัง
//   แล้ว selectProduct ทับ B = เลือกชนิดผิดเงียบ ๆ → process เฉพาะ request ล่าสุด
let vendorLookupSeq=0;
function scanVendorBarcode(){
  const bc=$('recvVbcInput').value.trim();
  if(!bc) return;
  const seq=++vendorLookupSeq;
  apiGet('lookupByVendorBarcode', {vendor_barcode:bc})
    .then(res=>{
      if(seq!==vendorLookupSeq) return;   // มี request ใหม่กว่าแล้ว — ทิ้งผลรอบนี้
      if(!res||!res.ok){ toast(res.error||APP_TEXT.receive.searchFail,false); return; }
      $('recvVbcInput').value='';
      comboPinned=[];   // [T-077] ผลสแกนรอบใหม่ = ป้ายของรอบก่อนหมดความหมาย
      if(res.products.length===0){
        toast(APP_TEXT.receive.notFound,false);
        showNewProductForm(bc);
      } else if(res.products.length===1){
        selectProduct(res.products[0]);
        toast(tf(APP_TEXT.receive.foundTpl,{name:res.products[0].name}));
      } else {
        comboPinScan(res.products);
        toast(tf(APP_TEXT.receive.foundManyTpl,{n:res.products.length}));
      }
    })
    .catch(e=>{ if(seq!==vendorLookupSeq) return; toast(tf(APP_TEXT.receive.searchFailTpl,{msg:e.message}),false); });
}

// ชนิดที่ยังไม่อยู่ในลิสต์ (เช่นเครื่องอื่นเพิ่งสร้าง) → เติมทั้ง select และ comboItems คู่กันเสมอ
//   เติมแค่ select = comboSyncText หาชื่อไม่เจอ → ช่องว่างทั้งที่ select มี pid = ผิด invariant (T-076)
function recvEnsureProduct(prod){
  const sel=$('recvProductSel');
  if(![...sel.options].some(o=>o.value===prod.product_id)){
    const opt=document.createElement('option');
    opt.value=prod.product_id; opt.textContent=prod.name+' ('+prod.unit_of_measure+')';
    sel.appendChild(opt);
  }
  if(!comboItems.some(p=>p.product_id===prod.product_id)) comboItems.push(prod);
}

// [T-077] สแกนเจอหลายชนิด: ไม่เลือกให้ (เดาไม่ได้ว่าตัวไหน) แต่เปิดลิสต์ให้ชนิดที่ตรงลอยบนสุด
function comboPinScan(list){
  list.forEach(recvEnsureProduct);
  comboPinned=list.map(p=>p.product_id);
  $('recvProductSel').value=''; comboLastPid='';
  hideNewProductForm();
  comboSyncText();
  renderLabelSample();
  comboOpen();       // ไม่ focus ช่อง — กันคีย์บอร์ดมือถือเด้งบังลิสต์
}

function selectProduct(prod){
  recvEnsureProduct(prod);
  $('recvProductSel').value=prod.product_id;
  hideNewProductForm();
  comboSyncText();       // [T-075] สแกน vendor barcode เจอ → ช่องค้นหาต้องโชว์ชื่อที่เลือกด้วย
  renderLabelSample();   // [T-033]
}

function showNewProductForm(vbc){
  isNewProduct=true;
  $('newProductForm').classList.remove('hidden');
  if(vbc) $('newProductVbc').value=vbc;
  $('newProductName').focus();
}
function hideNewProductForm(){
  isNewProduct=false;
  $('newProductForm').classList.add('hidden');
}
function toggleNewProduct(){
  if($('newProductForm').classList.contains('hidden')){
    $('recvProductSel').value='';
    comboLastPid='';     // [T-075] สลับไปโหมด "สร้างชนิดใหม่" = ตั้งใจทิ้งของที่เลือกไว้
    comboSyncText();     // ล้างชื่อในช่องค้นหา ไม่ให้ค้างขัดกับโหมดใหม่
    comboClose();
    showNewProductForm($('recvVbcInput').value.trim());
  } else {
    hideNewProductForm();
  }
  renderLabelSample();   // [T-033] ชื่อบนตัวอย่างเปลี่ยนแหล่ง (dropdown ↔ ช่องชื่อใหม่)
}

// [review C3] เพดานรับเข้าต่อครั้ง — กัน qty หลุดนิ้ว (999999) ยิงไป server สร้าง barcode มหาศาลจนชน quota
//   ต้องตรงกับ RECV_QTY_MAX ฝั่ง backend (01_receive.gs) — backend คือด่านจริง ตรงนี้แค่ feedback เร็ว
const RECV_QTY_MAX = 500;
function doReceive(){
  if(busy) return;   // [review C1] กันเรียกซ้ำระหว่างรอ server (ปุ่ม disabled กันคลิกอยู่แล้ว — ชั้นนี้เผื่อทางเรียกอื่นในอนาคต)
  const expiry=$('recvExpiry').value.trim();
  const qty=Number($('recvQty').value);
  if(!expiry){ toast(APP_TEXT.receive.needExpiry,false); $('recvExpiry').focus(); return; }
  if(!qty||qty<1){ toast(APP_TEXT.receive.needQty,false); $('recvQty').focus(); return; }
  if(qty>RECV_QTY_MAX){ toast(tf(APP_TEXT.receive.qtyMaxTpl,{max:RECV_QTY_MAX}),false); $('recvQty').focus(); return; }

  const payload={lot_no:$('recvLotNo').value.trim(), expiry_date:expiry, qty, user:CURRENT.user_id};

  if(isNewProduct){
    const name=$('newProductName').value.trim();
    const uom=$('newProductUom').value.trim();
    if(!name){ toast(APP_TEXT.receive.needName,false); $('newProductName').focus(); return; }
    if(!uom){ toast(APP_TEXT.receive.needUom,false); $('newProductUom').focus(); return; }
    payload.new_product={name, unit_of_measure:uom, vendor_barcode:$('newProductVbc').value.trim()};
  } else {
    const pid=$('recvProductSel').value;
    if(!pid){
      // [T-075] แยก 2 เคสให้ผู้ใช้รู้ว่าต้องทำอะไรต่อ: พิมพ์ค้างอยู่ (ยังไม่ได้แตะเลือก) vs ยังไม่ได้กรอกเลย
      const typed=$('recvProductInput').value.trim();
      toast(typed?APP_TEXT.receive.needPickFromList:APP_TEXT.receive.needProduct,false);
      $('recvProductInput').focus();
      return;
    }
    payload.product_id=pid;
  }

  // [T-070] server ใช้เวลาหลายวินาที (ธรรมชาติ GAS+Sheet) — เปลี่ยน text ปุ่มให้รู้ว่ากำลังทำงาน ไม่ใช่ค้าง
  busy=true; $('recvBtn').disabled=true; $('recvBtn').textContent=APP_TEXT.receive.savingBtn;
  const recvBtnDone=()=>{ busy=false; $('recvBtn').disabled=false; $('recvBtn').textContent=APP_TEXT.receive.submitBtn; };
  apiPost(Object.assign({action:'receiveForUI'}, payload))
    .then(res=>{
      recvBtnDone();
      if(!res||!res.ok){ toast(res.error||APP_TEXT.receive.failed,false); return; }
      toast(tf(APP_TEXT.receive.okTpl,{n:res.unit_barcodes.length}));
      // เก็บข้อมูลฉลากฝั่ง client (ชื่อ/วันหมดอายุ/วันที่รับ/unit_barcode) — ครบไม่ต้องถาม server ซ้ำ
      // received: ใช้ stamp จาก server (T-031) — fallback วันที่เครื่องถ้า backend ยังเป็น version เก่า
      lastReceive={
        product_name: res.product_name||res.product_id,
        expiry:       payload.expiry_date,
        received:     String(res.received_at||todayLocalIso()).slice(0,10),
        lot_no:       payload.lot_no,
        lot_id:       res.lot_id,
        unit_barcodes:res.unit_barcodes,
      };
      renderReceiveResult(res);
    })
    .catch(e=>{ recvBtnDone(); toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false); });
}

function renderReceiveResult(res){
  $('recvResultBody').innerHTML=
    `<div class="item">
       <div class="name">${esc(res.product_name||res.product_id)}</div>
       <div class="meta">${tf(APP_TEXT.receive.resultMetaTpl,{lot:esc(res.lot_id), n:res.unit_barcodes.length, txn:esc(res.txn_id)})}</div>
     </div>
     <div style="margin-top:10px">
       <div class="muted" style="margin-bottom:4px">${APP_TEXT.receive.barcodeListHead}</div>
       <div class="monospace">${res.unit_barcodes.map(esc).join('<br>')}</div>
     </div>`;
  $('printBtn').textContent=tf(APP_TEXT.receive.printBtnTpl,{n:res.unit_barcodes.length});
  $('recvResult').classList.remove('hidden');
}

function resetReceive(){
  $('recvVbcInput').value=''; $('recvLotNo').value='';
  $('recvExpiry').value=''; $('recvQty').value='1';
  $('newProductName').value=''; $('newProductUom').value=''; $('newProductVbc').value='';
  hideNewProductForm();
  $('recvResult').classList.add('hidden');
  lastReceive=null;
  receiveTabInited=false; initReceiveTab();  // refresh dropdown (กรณีสร้างชนิดใหม่)
  $('recvVbcInput').focus();
}

/* ===== พิมพ์ฉลาก thermal (T-008) =====
   [T-033] เทมเพลต+core พิมพ์ทั้งหมดย้ายไป labels.js (single source ใช้ร่วม print-history.html)
   ที่นี่เหลือเฉพาะส่วนที่ผูกกับหน้าแอป: printLabels(lastReceive) + ตัวอย่างฉลากสด + ?labelpreview */
function printLabels(){
  if(!lastReceive || !lastReceive.unit_barcodes || !lastReceive.unit_barcodes.length){
    toast(APP_TEXT.print.noLabels,false); return;
  }
  printLabelItems(buildLabelItems(lastReceive));
}

/* ===== ตัวอย่างฉลากสดในแท็บรับเข้า (T-033) =====
   render จากเทมเพลตเดียวกับพิมพ์จริง (labels.js) → เห็นบนจอ = ที่ออกจากเครื่องพิมพ์
   อัปเดตตามที่กรอก: ชนิด/ชื่อใหม่/วันหมดอายุ/จำนวน · เลขตัวอย่าง 00000000 (เลขจริงออกตอนกดรับ) */
function renderLabelSample(){
  const box=$('labelSample');
  if(!box || typeof JsBarcode==='undefined') return;
  if(!document.getElementById('labelSampleCss')){
    const st=document.createElement('style');
    st.id='labelSampleCss';
    // .label/.lb-* ไม่ชน style อื่นบนจอ (style.css ใช้ชื่อนี้เฉพาะใน @media print — legacy T-008)
    // ตัด selector ครอบจักรวาล (*{...} กับ html,body{...}) ออก — กันไปรีเซ็ต style ทั้งแอป
    st.textContent=LABEL_CSS
      .replace('*{margin:0;padding:0;box-sizing:border-box;}','')
      .replace('html,body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}','')
      +'#labelSample{zoom:1.55;width:max-content;margin-top:4px;}'
      +'#labelSample .label{outline:0.3mm dashed #5a6470;}'
      +'#labelSample .label *{margin:0;padding:0;box-sizing:border-box;}';
    document.head.appendChild(st);
  }
  let name='';
  if(isNewProduct){ name=$('newProductName').value.trim(); }
  else {
    const sel=$('recvProductSel');
    const opt=sel.options[sel.selectedIndex];
    if(sel.value && opt) name=opt.textContent.replace(/\s*\([^)]*\)\s*$/,'');
  }
  const qty=Math.max(1, Number($('recvQty').value)||1);
  const items=buildLabelItems({
    product_name: name||'(ชื่อน้ำยา)',
    expiry:       $('recvExpiry').value.trim(),
    received:     todayLocalIso(),
    unit_barcodes:['00000000'].concat(Array(qty-1).fill('')).slice(0,qty),
  });
  box.innerHTML=buildLabelItem(items[0]);   // โชว์ดวงแรก (1/N)
}

/* ===== พรีวิวฉลากบนจอ (dev) — เปิด index.html?labelpreview=00000027,00000028 =====
   ใช้เทมเพลตเดียวกับพิมพ์จริง (buildLabelBody) → ที่เห็นบนจอ = ที่พิมพ์ออกมาเป๊ะ */
function initLabelPreview(){
  const q=new URLSearchParams(location.search);
  if(!q.has('labelpreview')) return false;
  const raw=q.get('labelpreview');
  const codes=(raw&&raw.trim())?raw.split(',').map(s=>s.trim()).filter(Boolean):['00000027'];
  const name=q.get('name')||'On call Advance Cleaner Premium';
  const expRaw=q.get('exp')||'2026-06-04';
  const recvRaw=q.get('recv')||todayLocalIso();   // [T-031] override ได้ด้วย ?recv=YYYY-MM-DD
  // [T-033] ใช้ buildLabelItems (labels.js) → ได้ seq n/N ตรงกับของจริง
  const items=buildLabelItems({product_name:name, expiry:expRaw, received:recvRaw, unit_barcodes:codes});
  $('login').classList.add('hidden'); $('app').classList.add('hidden');
  const st=document.createElement('style');
  st.textContent=LABEL_CSS+
    ';.pv-page{padding:28px;background:#3a3f47;min-height:100vh;font-family:"IBM Plex Sans",sans-serif;color:#eaecef;}'+
    '.pv-page h3{font-size:12px;font-weight:600;color:#9aa3ad;letter-spacing:.06em;text-transform:uppercase;margin:0 0 12px;}'+
    '.pv-real .label{outline:1px solid #f6465d;margin-bottom:10px;}'+
    '.pv-zoomwrap{zoom:8;width:max-content;}.pv-zoomwrap .label{outline:0.12mm solid #f6465d;margin-bottom:1.4mm;}';
  document.head.appendChild(st);
  const div=document.createElement('div');
  div.className='pv-page';
  div.innerHTML='<h3>Real size · 50 × 25 mm</h3><div class="pv-real">'+buildLabelBody(items)+'</div>'+
    '<h3 style="margin-top:34px">Zoom × 8</h3><div class="pv-zoomwrap">'+buildLabelBody(items)+'</div>';
  document.body.appendChild(div);
  return true;
}

/* ===== เช็คสต๊อก (T-016) — accordion รายชนิด → รายล็อต FEFO ===== */
let stockData=[];   // rows จาก stockByProduct

// [T-098] ลำดับตามใบ "รายการคงเหลือน้ำยาและวัสดุวิทยาศาสตร์การแพทย์" (มิ.ย. 2569) — { product_id: ลำดับในใบ }
// เจ้าของตรวจการจับคู่แล้ว · เพิ่มชนิดใหม่ที่มีในใบ = เติมบรรทัดที่นี่ · ไม่มีในนี้ = ต่อท้ายตามรหัส
const STOCK_FORM_NO={
  P0046:1,  P0025:2,  P0038:3,  P0039:4,  P0040:5,  P0041:6,  P0058:8,  P0054:9,  P0045:10, P0042:11,
  P0057:12, P0056:13, P0055:14, P0026:17, P0024:18, P0027:19, P0029:20, P0028:21, P0051:22, P0062:23,
  P0050:24, P0030:26, P0031:27, P0037:28, P0049:29, P0060:30, P0035:31, P0034:39, P0020:40, P0053:46,
  P0032:51, P0036:52, P0059:53, P0021:55, P0017:56, P0022:57, P0063:58, P0014:59, P0015:60, P0016:64,
  P0061:65, P0052:66, P0023:67,
};
function sortByFormNo(rows){   // sort คงลำดับเดิม (ตามรหัส) ให้ชนิดที่ไม่มีในใบ
  const no=r=>STOCK_FORM_NO[r.product_id]||9999;
  return rows.slice().sort((a,b)=>no(a)-no(b));
}

function initStockTab(){
  $('stockSummary').textContent=APP_TEXT.common.loading;
  $('stockList').innerHTML='';
  apiGet('stockByProduct')
    .then(res=>{
      if(!res||!res.ok){ $('stockSummary').textContent=(res&&res.error)||APP_TEXT.common.loadFail; return; }
      stockData=sortByFormNo(res.rows||[]);
      renderStock(res);
    })
    .catch(e=>{ $('stockSummary').textContent=tf(APP_TEXT.common.errorTpl,{msg:e.message}); });
}

function renderStock(res){
  $('stockSummary').innerHTML=tf(APP_TEXT.stock.summaryTpl,{total:res.total, kinds:stockData.length});
  if(!stockData.length){ $('stockList').innerHTML=`<div class="empty">${APP_TEXT.stock.empty}</div>`; return; }
  $('stockList').innerHTML=stockData.map(r=>{
    const nm=String(r.name||'');
    // [T-020] pid เข้า onclick (string ใน JS) → sanitize เหลือ [\w-] (HTML-escape อย่างเดียวไม่พอ เพราะ browser ถอด entity ก่อน parse JS)
    const pid=String(r.product_id||'').replace(/[^\w-]/g,'');
    return `<div class="item stock-row ${r.in_stock<=0?'zero':''}" data-name="${esc(nm.toLowerCase())}">
      <div class="top" onclick="toggleStockLots('${pid}')" role="button" tabindex="0" aria-expanded="false" aria-controls="lots-${pid}">
        <div><div class="name">${esc(nm)}</div><div class="meta">${esc(r.product_id)}</div></div>
        <div class="stock-qty"><b>${r.in_stock}</b> <span class="muted">${APP_TEXT.stock.unit}</span> <span class="chev" aria-hidden="true">▾</span></div>
      </div>
      <div class="lot-detail hidden" id="lots-${pid}"></div>
    </div>`;
  }).join('');
}

// กดที่ชนิด → ขยาย/ยุบ + โหลดรายล็อต (lazy, โหลดครั้งเดียว)
function toggleStockLots(pid){
  const box=$('lots-'+pid);
  const row=box.closest('.stock-row');
  const toggle=row.querySelector('.top');  // [T-025]
  if(!box.classList.contains('hidden')){
    box.classList.add('hidden'); row.classList.remove('open');
    if(toggle) toggle.setAttribute('aria-expanded','false');  // [T-025]
    return;
  }
  row.classList.add('open'); box.classList.remove('hidden');
  if(toggle) toggle.setAttribute('aria-expanded','true');  // [T-025]
  if(box.dataset.loaded){ return; }
  box.innerHTML=`<div class="muted" style="padding:6px 0">${APP_TEXT.stock.lotsLoading}</div>`;
  apiGet('stockByLot',{product_id:pid})
    .then(res=>{
      if(!res||!res.ok){ box.innerHTML=`<div class="muted">${APP_TEXT.stock.lotsLoadFail}</div>`; return; }
      box.dataset.loaded='1';
      box.innerHTML=renderLots(res.lots, res.warn_days);
    })
    .catch(e=>{ box.innerHTML=`<div class="muted">${tf(APP_TEXT.common.errorTpl,{msg:esc(e.message)})}</div>`; });
}

// days_left คำนวณฝั่ง client (UTC midnight กัน timezone — เหมือน backend SCHEMA §4.6)
function stockDaysLeft(ymd){
  if(!ymd) return null;
  const t=Date.parse(String(ymd)+'T00:00:00Z'); if(isNaN(t)) return null;
  const d=new Date(); const todayUTC=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  return Math.round((t-todayUTC)/86400000);
}

function renderLots(lots, warnDays){
  if(!lots||!lots.length) return `<div class="muted" style="padding:6px 0">${APP_TEXT.stock.noLots}</div>`;
  // [T-022] เกณฑ์เตือนมาจาก backend (Config.expiry_warn_days) จุดเดียวกับหน้าหมดอายุ
  // fallback 60 เฉพาะช่วง backend ยังเป็น version เก่าที่ไม่ส่ง warn_days
  const warn=(warnDays!=null&&warnDays!=='')?Number(warnDays):60;
  return `<div class="lot-head">${APP_TEXT.stock.lotsHead}</div>`+lots.map(l=>{
    const dl=stockDaysLeft(l.expiry_date);
    let tag='';
    if(dl!=null){
      if(dl<0)        tag=`<span class="badge expired">${tf(APP_TEXT.badge.expiredTpl,{n:Math.abs(dl)})}</span>`;
      else if(dl<=warn) tag=`<span class="badge warn">${tf(APP_TEXT.badge.warnTpl,{n:dl})}</span>`;
      else            tag=`<span class="muted">${tf(APP_TEXT.badge.leftTpl,{n:dl})}</span>`;
    }
    // [T-018] lot_id เข้า onclick → sanitize เหลือ [\w-] (เหตุผลเดียวกับ pid — T-020)
    const lid=String(l.lot_id||'').replace(/[^\w-]/g,'');
    return `<div class="lot-block">
      <div class="lot-line" onclick="toggleLotUnits('${lid}')" role="button" tabindex="0"
           aria-expanded="false" aria-controls="units-${lid}">
        <div><span class="lot-no">${esc(l.lot_no||l.lot_id)}</span>
          <span class="muted">${tf(APP_TEXT.stock.lotExpiryTpl,{exp:esc(l.expiry_date||'-')})}</span></div>
        <div class="lot-right"><b>${l.in_stock}</b> <span class="muted">${APP_TEXT.stock.unit}</span> ${tag}
          <span class="chev" aria-hidden="true">▾</span></div>
      </div>
      <div class="unit-detail hidden" id="units-${lid}"></div>
    </div>`;
  }).join('');
}

/* ===== รายชิ้นในล็อต (T-018) — drill-down ชั้นที่ 3: ล็อต → Unit + สถานะ ===== */
// กดที่ล็อต → ขยาย/ยุบ + โหลดรายชิ้น (lazy โหลดครั้งเดียว — pattern เดียวกับ toggleStockLots)
function toggleLotUnits(lid){
  const box=$('units-'+lid);
  if(!box) return;
  const block=box.closest('.lot-block');
  const line=block.querySelector('.lot-line');
  if(!box.classList.contains('hidden')){
    box.classList.add('hidden'); block.classList.remove('open');
    line.setAttribute('aria-expanded','false');
    return;
  }
  box.classList.remove('hidden'); block.classList.add('open');
  line.setAttribute('aria-expanded','true');
  if(box.dataset.loaded){ return; }
  box.innerHTML=`<div class="muted" style="padding:4px 0">${APP_TEXT.stock.unitsLoading}</div>`;
  apiGet('getUnitsByLot',{lot_id:lid})
    .then(res=>{
      if(!res||!res.ok){ box.innerHTML=`<div class="muted">${APP_TEXT.stock.unitsLoadFail}</div>`; return; }
      box.dataset.loaded='1';
      box.innerHTML=renderUnits(res.units);
    })
    .catch(e=>{ box.innerHTML=`<div class="muted">${tf(APP_TEXT.common.errorTpl,{msg:esc(e.message)})}</div>`; });
}

function renderUnits(units){
  if(!units||!units.length) return `<div class="muted" style="padding:4px 0">${APP_TEXT.stock.noUnits}</div>`;
  return units.map(u=>{
    const inStock=u.status==='in_stock';
    // [T-066] unit ที่ถูก void (ADR-0005) — ขีดฆ่าเหมือน issued แต่ป้ายบอกว่า "ยกเลิกแล้ว"
    let right;
    if(inStock) right=`<span class="unit-ok">${APP_TEXT.stock.unitInStock}</span>`;
    else if(u.status==='void') right=`<span class="badge expired">${APP_TEXT.stock.unitVoid}</span>`;
    else right=`<span class="muted">${tf(APP_TEXT.stock.unitIssuedTpl,
          {user:esc(u.issued_by||'-'), date:esc((u.issued_at||'').substring(0,10)||'-')})}</span>`;
    return `<div class="unit-line ${inStock?'':'issued'}"><span class="bc">${esc(u.unit_barcode)}</span>${right}</div>`;
  }).join('');
}

// ค้นหาชนิด (กรองฝั่ง client จากที่โหลดมาแล้ว)
function filterStock(){
  const q=$('stockSearch').value.trim().toLowerCase();
  document.querySelectorAll('#stockList .stock-row').forEach(row=>{
    const nm=row.getAttribute('data-name')||'';
    row.classList.toggle('hidden', q!=='' && nm.indexOf(q)<0);
  });
}

/* ===== ใกล้หมดอายุ (FEFO — T-009) ===== */
function initExpiryTab(){
  $('expirySummary').textContent=APP_TEXT.common.loading;
  $('expiryList').innerHTML='';
  apiGet('expiringLots')
    .then(res=>{
      if(!res||!res.ok){ $('expirySummary').textContent=(res&&res.error)||APP_TEXT.common.loadFail; return; }
      renderExpiry(res);
    })
    .catch(e=>{ $('expirySummary').textContent=tf(APP_TEXT.common.errorTpl,{msg:e.message}); });
}
function renderExpiry(res){
  $('expirySummary').innerHTML=
    tf(APP_TEXT.expiry.summaryTpl,{warn:res.warn_days, expired:res.expired_count, warnCount:res.warn_count});
  if(!res.rows.length){
    $('expiryList').innerHTML=`<div class="empty">${tf(APP_TEXT.expiry.emptyTpl,{warn:res.warn_days})}</div>`;
    return;
  }
  $('expiryList').innerHTML=res.rows.map(r=>{
    const badge = r.level==='expired'
      ? `<span class="badge expired">${tf(APP_TEXT.badge.expiredTpl,{n:Math.abs(r.days_left)})}</span>`
      : `<span class="badge warn">${tf(APP_TEXT.badge.warnTpl,{n:r.days_left})}</span>`;
    return `<div class="item ${r.level}"><div class="top">
      <div><div class="name">${esc(r.product_name)}</div>
      <div class="meta">${tf(APP_TEXT.expiry.metaTpl,{lot:esc(r.lot_no||r.lot_id), exp:esc(r.expiry_date), n:r.in_stock})}</div></div>
      ${badge}</div></div>`;
  }).join('');
}

/* ===== [T-066 · ADR-0005] แท็บจัดการ (admin เท่านั้น) =====
   ปุ่มแท็บถูกซ่อน/โชว์ตาม role ใน enterApp — เกราะจริงคือ ADMIN_ACTIONS เช็ค role ฝั่ง server
   ทุก destructive action ผ่านกล่องยืนยัน 2 ชั้น (#admConfirm) + เหตุผลบังคับสำหรับ void/unissue */
let adminProducts=[];
let admPending=null;   // {type:'void'|'unissue'|'toggleActive'|'delete', payload} — รายการที่รอกดยืนยัน

function initAdminTab(){
  adminCancelConfirm();
  $('admProductForm').classList.add('hidden');
  apiGet('getProducts',{include_inactive:'1'})
    .then(res=>{
      adminProducts=(res&&res.ok)?res.products:[];
      renderAdminProductSel();
    })
    .catch(e=>toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false));
}

function renderAdminProductSel(){
  const sel=$('admProductSel');
  if(!adminProducts.length){ sel.innerHTML=`<option value="">${APP_TEXT.admin.noProducts}</option>`; return; }
  sel.innerHTML=`<option value="">${APP_TEXT.admin.pickProduct}</option>`+
    adminProducts.map(p=>`<option value="${esc(p.product_id)}">${esc(p.name)}${p.is_active===false?' '+APP_TEXT.admin.inactiveSuffix:''}</option>`).join('');
}

function onAdminProductChange(){
  adminCancelConfirm();
  const p=adminProducts.find(x=>x.product_id===$('admProductSel').value);
  $('admProductForm').classList.toggle('hidden', !p);
  if(!p) return;
  $('admName').value=p.name||'';
  $('admUom').value=p.unit_of_measure||'';
  $('admVbc').value=p.vendor_barcode||'';
  $('admToggleActiveBtn').textContent = p.is_active===false ? APP_TEXT.admin.activateBtn : APP_TEXT.admin.deactivateBtn;
  $('admPurgeReason').value='';   // [T-073] เหตุผลผูกกับชนิดที่เลือก — เปลี่ยนชนิดต้องพิมพ์ใหม่ กัน reason ค้างจากตัวก่อน
}

// แก้ Product = ไม่ destructive → ไม่ต้องผ่านกล่องยืนยัน (validate แล้วยิงเลย)
function admSaveProduct(){
  const pid=$('admProductSel').value;
  if(!pid||busy) return;
  const name=$('admName').value.trim();
  const uom=$('admUom').value.trim();
  if(!name){ toast(APP_TEXT.admin.needName,false); $('admName').focus(); return; }
  if(!uom){ toast(APP_TEXT.admin.needUom,false); $('admUom').focus(); return; }
  busy=true; $('admSaveBtn').disabled=true;
  apiPost({action:'updateProduct', product_id:pid, name, unit_of_measure:uom, vendor_barcode:$('admVbc').value.trim()})
    .then(res=>{
      busy=false; $('admSaveBtn').disabled=false;
      if(!res||!res.ok){ toast(tf(APP_TEXT.admin.failTpl,{msg:(res&&res.error)||APP_TEXT.common.loadFail}),false); return; }
      toast(APP_TEXT.admin.saveOk);
      admRefreshAfterChange();
    })
    .catch(e=>{ busy=false; $('admSaveBtn').disabled=false; toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false); });
}

// เปิดกล่องยืนยัน 2 ชั้น — html ต้องผ่าน esc() มาแล้วจาก caller (ค่าใน tpl มี <b> ที่ตั้งใจ)
function admAsk(type, html, payload){
  admPending={type, payload};
  $('admConfirmText').innerHTML=html;
  $('admConfirm').classList.remove('hidden');
  $('admConfirm').scrollIntoView({block:'nearest'});
}
function adminCancelConfirm(){
  admPending=null;
  const box=$('admConfirm');
  if(box) box.classList.add('hidden');
}

function admToggleActive(){
  const p=adminProducts.find(x=>x.product_id===$('admProductSel').value);
  if(!p) return;
  const activate = p.is_active===false;
  const tpl = activate ? APP_TEXT.admin.confirmActivateTpl : APP_TEXT.admin.confirmDeactivateTpl;
  admAsk('toggleActive', tf(tpl,{name:esc(p.name)}), {product_id:p.product_id, is_active:activate});
}

// ลบถาวร: step 1 = dry-run ที่ server (มี Lot → blocked) / step 2 = ยืนยันแล้วยิง confirm:'DELETE'
function admDeleteProduct(){
  const p=adminProducts.find(x=>x.product_id===$('admProductSel').value);
  if(!p||busy) return;
  busy=true; $('admDeleteBtn').disabled=true;
  apiPost({action:'deleteProductAdmin', product_id:p.product_id})
    .then(res=>{
      busy=false; $('admDeleteBtn').disabled=false;
      if(!res||!res.ok){ toast(tf(APP_TEXT.admin.failTpl,{msg:(res&&res.error)||APP_TEXT.common.loadFail}),false); return; }
      const blockedMsg=res.blocked && res.blocked[p.product_id];
      if(blockedMsg){ toast(tf(APP_TEXT.admin.deleteBlockedTpl,{msg:blockedMsg}),false); return; }
      if(!res.will_delete || res.will_delete.indexOf(p.product_id)<0){
        toast(tf(APP_TEXT.admin.failTpl,{msg:res.note||APP_TEXT.common.loadFail}),false); return;
      }
      admAsk('delete', tf(APP_TEXT.admin.confirmDeleteTpl,{name:esc(p.name)}), {product_id:p.product_id, confirm:'DELETE', _name:p.name});
    })
    .catch(e=>{ busy=false; $('admDeleteBtn').disabled=false; toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false); });
}

// [T-073] ล้างทั้งชนิด: step 1 = dry-run ที่ server (เคยเบิก → server ปฏิเสธพร้อมบอกจำนวน)
//   step 2 = ยืนยันแล้วยิง confirm:'PURGE' · เหตุผลบังคับตั้งแต่ step 1 (จะได้ไม่เสีย round-trip ฟรี)
function admPurgeProduct(){
  const p=adminProducts.find(x=>x.product_id===$('admProductSel').value);
  if(!p||busy) return;
  const reason=$('admPurgeReason').value.trim();
  if(!reason){ toast(APP_TEXT.admin.purgeNeedReason,false); $('admPurgeReason').focus(); return; }
  busy=true; $('admPurgeBtn').disabled=true;
  apiPost({action:'purgeProduct', product_id:p.product_id, reason})
    .then(res=>{
      busy=false; $('admPurgeBtn').disabled=false;
      if(!res||!res.ok){ toast(tf(APP_TEXT.admin.failTpl,{msg:(res&&res.error)||APP_TEXT.common.loadFail}),false); return; }
      const c=res.counts||{};
      // ไม่มีล็อต/กล่องเลย → ปุ่มลบถาวรเดิมทำงานได้ ไม่ต้องใช้ทางที่แรงกว่า
      if(!c.lots && !c.units){ toast(APP_TEXT.admin.purgeNothing,false); return; }
      admAsk('purge', tf(APP_TEXT.admin.confirmPurgeTpl,{
        name:esc(p.name), lots:c.lots, units:c.units, inStock:c.in_stock, voided:c.void, reason:esc(reason),
        // [T-079] สถานะอื่น (แก้ชีตมือ) ก็โดนลบด้วย → ต้องบอกให้ครบ ไม่ลบเงียบ
        otherPart:c.other ? tf(APP_TEXT.admin.purgeOtherTpl,{n:c.other}) : ''
      }), {product_id:p.product_id, reason, confirm:'PURGE', _name:p.name});
    })
    .catch(e=>{ busy=false; $('admPurgeBtn').disabled=false; toast(tf(APP_TEXT.common.errorTpl,{msg:e.message}),false); });
}

// void/unissue: validate barcode (reuse normalizeBarcode + กติกา 8 หลัก ADR-0003) + เหตุผลบังคับ → กล่องยืนยัน
function admUnitAction(type, bcInputId, reasonInputId, confirmTpl){
  const bc=normalizeBarcode($(bcInputId).value);
  const reason=$(reasonInputId).value.trim();
  if(!bc){ toast(APP_TEXT.admin.needBarcode,false); $(bcInputId).focus(); return; }
  if(/^\d+$/.test(bc) && bc.length!==8){ toast(tf(APP_TEXT.issue.badFormatTpl,{code:bc}),false); $(bcInputId).select(); return; }
  if(!reason){ toast(APP_TEXT.admin.needReason,false); $(reasonInputId).focus(); return; }
  admAsk(type, tf(confirmTpl,{code:esc(bc), reason:esc(reason)}), {unit_barcode:bc, reason});
}
function admVoid(){ admUnitAction('void','admVoidBc','admVoidReason',APP_TEXT.admin.confirmVoidTpl); }
function admUnissue(){ admUnitAction('unissue','admUnissueBc','admUnissueReason',APP_TEXT.admin.confirmUnissueTpl); }

// กดยืนยันในกล่อง → ยิง API จริงตามชนิดรายการที่ค้างอยู่
function admConfirmYes(){
  if(!admPending||busy) return;
  const {type, payload}=admPending;
  const btn=$('admConfirmYesBtn');
  busy=true; btn.disabled=true;
  const done=()=>{ busy=false; btn.disabled=false; };
  const fail=msg=>{ done(); toast(tf(APP_TEXT.admin.failTpl,{msg}),false); };
  let req;
  if(type==='void')         req=apiPost({action:'voidUnit', unit_barcode:payload.unit_barcode, reason:payload.reason, user:CURRENT.user_id});
  else if(type==='unissue') req=apiPost({action:'unissueUnit', unit_barcode:payload.unit_barcode, reason:payload.reason, user:CURRENT.user_id});
  else if(type==='toggleActive') req=apiPost({action:'setProductActive', product_id:payload.product_id, is_active:payload.is_active});
  else if(type==='delete')  req=apiPost({action:'deleteProductAdmin', product_id:payload.product_id, confirm:payload.confirm});
  else if(type==='purge')   req=apiPost({action:'purgeProduct', product_id:payload.product_id, reason:payload.reason, confirm:payload.confirm, user:CURRENT.user_id});
  else { done(); return; }
  req.then(res=>{
      done();
      // [T-079] purge ค้างครึ่งทาง = ข้อมูลเปลี่ยนไปแล้วบางส่วน → ปิดกล่อง + โหลดลิสต์ใหม่ให้เห็นของที่เหลือจริง
      if(res && res.partial){ toast(res.error,false); adminCancelConfirm(); admRefreshAfterChange(); return; }
      if(!res||!res.ok){ toast(tf(APP_TEXT.admin.failTpl,{msg:(res&&res.error)||APP_TEXT.common.loadFail}),false); return; }
      if(type==='void'){ toast(tf(APP_TEXT.admin.voidOkTpl,{code:payload.unit_barcode})); $('admVoidBc').value=''; $('admVoidReason').value=''; }
      if(type==='unissue'){ toast(tf(APP_TEXT.admin.unissueOkTpl,{code:payload.unit_barcode})); $('admUnissueBc').value=''; $('admUnissueReason').value=''; }
      if(type==='toggleActive'){ toast(payload.is_active?APP_TEXT.admin.toggleOkOn:APP_TEXT.admin.toggleOkOff); }
      if(type==='purge'){
        // ยิงจริงแล้ว server ยัง block ได้ (มีคนเบิกแทรกระหว่างยืนยัน — เช็คใน lock เดียวกับตอนลบ)
        if(res.dryRun){ toast(tf(APP_TEXT.admin.failTpl,{msg:res.note||APP_TEXT.common.loadFail}),false); adminCancelConfirm(); return; }
        const c=res.counts||{};
        toast(tf(APP_TEXT.admin.purgeOkTpl,{name:payload._name||payload.product_id, lots:c.lots, units:c.units}));
        $('admPurgeReason').value='';
      }
      if(type==='delete'){
        // ลบจริงต้องสำเร็จจริง — server คืน deleted รายชื่อ (blocked ระหว่าง dry-run กับยิงจริงเกิดได้ถ้ามีคนรับเข้าแทรก)
        if(!res.deleted || res.deleted.indexOf(payload.product_id)<0){
          const msg=(res.blocked&&res.blocked[payload.product_id])||res.note||APP_TEXT.common.loadFail;
          toast(tf(APP_TEXT.admin.deleteBlockedTpl,{msg}),false); adminCancelConfirm(); return;
        }
        toast(tf(APP_TEXT.admin.deleteOkTpl,{name:payload._name||payload.product_id}));
      }
      // server ตอบ ok แต่มี warning = partial failure (เช่น เปลี่ยนสถานะแล้วแต่ log Transaction ไม่เข้า)
      if(res.warning) toast(res.warning,false);
      adminCancelConfirm();
      admRefreshAfterChange();
    })
    .catch(e=>fail(e.message));
}

// หลังแก้/ลบ/void/unissue สำเร็จ — โหลดลิสต์แอดมินใหม่ + ให้แท็บอื่นที่ cache ไว้โหลดใหม่ครั้งถัดไป
function admRefreshAfterChange(){
  receiveTabInited=false;   // dropdown ชนิดในหน้ารับเข้า
  stockTabInited=false;     // ยอดสต๊อก/รายชิ้น
  expiryTabInited=false;    // ล็อตใกล้หมดอายุ (void เปลี่ยนยอด in_stock ได้)
  initAdminTab();
}

/* ===== Init ===== */
$('issueInput').addEventListener('keydown', e=>{ if(e.key==='Enter') doIssue(); });
$('pinInput').addEventListener('keydown', e=>{ if(e.key==='Enter') doLogin(); });
$('recvVbcInput').addEventListener('keydown', e=>{ if(e.key==='Enter') scanVendorBarcode(); });
// [T-033] ตัวอย่างฉลากสด — อัปเดตทุกครั้งที่ข้อมูลบนฉลากเปลี่ยน (ชนิด/ชื่อใหม่/วันหมดอายุ/จำนวน)
// [T-075] combobox events — ผูกที่นี่แทน inline onclick เพื่อคุม focus/blur ครบทาง
$('recvProductInput').addEventListener('input', comboInput);
$('recvProductInput').addEventListener('keydown', comboKey);
$('recvProductInput').addEventListener('focus', comboOpen);
$('recvProductInput').addEventListener('click', comboOpen);
// mousedown บนลิสต์ต้องไม่ทำให้ input blur — ไม่งั้นลิสต์ปิดก่อน click จะทำงาน (แตะบนมือถือก็วิ่งผ่านทางนี้)
$('recvProductList').addEventListener('mousedown', e=>e.preventDefault());
$('recvProductClear').addEventListener('mousedown', e=>e.preventDefault());
// คลิกที่อื่น = ปิดลิสต์ + คืนข้อความให้ตรงกับชนิดที่เลือกจริง (กันข้อความค้างที่ยังไม่ได้เลือก)
document.addEventListener('click', e=>{
  const box=$('recvProductCombo');
  if(box && !box.contains(e.target) && !$('recvProductList').classList.contains('hidden')){
    comboClose(); comboRevert();
  }
});

['recvProductSel','recvExpiry','recvQty','newProductName'].forEach(id=>{
  $(id).addEventListener('input', renderLabelSample);
  $(id).addEventListener('change', renderLabelSample);
});

document.addEventListener('DOMContentLoaded', ()=>{
  applyAppText();

  // [T-024] เช็กตอนเปิดแอปว่า lib ภายนอกจาก CDN โหลดครบหรือไม่
  if(typeof Html5Qrcode==='undefined' || typeof JsBarcode==='undefined' || typeof qrcode==='undefined'){
    const banner=document.createElement('div');
    banner.textContent='⚠️ เน็ตมีปัญหา ฟีเจอร์กล้อง/พิมพ์ใช้ไม่ได้ (Library โหลดไม่ครบ)';
    banner.style.cssText='background:var(--dan);color:#fff;padding:10px;text-align:center;font-size:14px;font-weight:bold;z-index:9999;position:relative;';
    document.body.prepend(banner);
  }

  if(initLabelPreview()) return;   // โหมดพรีวิวฉลาก (?labelpreview=...) — ข้าม login/loadUsers
  const saved=loadSession();
  // [T-014] session ต้องมี token (ของเก่าก่อน T-014 ไม่มี → ให้ login ใหม่ครั้งเดียว)
  // เข้าแอปทันทีแบบ optimistic แล้วเช็ค token เงียบๆ เบื้องหลัง — ไม่ถ่วงการยิงสต๊อก
  // ถ้าตายจริง apiPost จะ forceRelogin เอง
  if(saved && saved.token){
    CURRENT=saved; enterApp();
    apiPost({action:'checkToken'}).then(applyRoleFromAuth).catch(()=>{});
  } else if(saved){ clearSession(); }
  loadUsers();
});
