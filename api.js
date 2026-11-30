/* api.js — helpers กลาง ($ esc) + state + API layer (ADR-0002) + demo dispatcher (แตกจาก index.html — T-030) */
/* ============================================================ */
const $ = id => document.getElementById(id);
// [T-020] escape ทุกค่าจากผู้ใช้/ชีตก่อนฉีดเข้า innerHTML (ชื่อสินค้า/ล็อต = input คน → กัน XSS)
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let CURRENT = null;
// [review I2] ประวัติเบิกของเซสชัน — เก็บ sessionStorage กันหายตอน refresh มือถือ (เกิดบ่อย)
//   sessionStorage ไม่ใช่ localStorage: ปิดแท็บ = ล้าง (เป็นแค่ประวัติชั่วคราว ไม่ใช่ log จริง — log จริงอยู่ Transaction)
const recent = (function(){ try{ return JSON.parse(sessionStorage.getItem('tj_recent'))||[]; }catch(e){ return []; } })();
function saveRecent(){ try{ sessionStorage.setItem('tj_recent', JSON.stringify(recent.slice(0,10))); }catch(e){} }
let busy = false;

/* ============================================================
   API LAYER — frontend แยกจาก Apps Script (ADR-0002)
   ★ ไฟล์นี้เปิดตรงๆ (file://) หรือ host ก็ได้ แล้ว fetch ไป Apps Script เป็น API
   เหตุผลที่ไม่ใช้ HtmlService + google.script.run: HtmlService เสิร์ฟใน sandbox
   iframe → สั่งพิมพ์ฉลาก @page ไม่ทำงาน (หมุน 90°) — ดู JOURNAL 2026-06-03

   ▼▼▼ วาง URL /exec จริงตรงนี้ (Apps Script → Deploy → Web app → /exec) ▼▼▼ */
const API_URL = 'https://script.google.com/macros/s/AKfycbxpmNPzFf3s4CGMdXlEUpk_b0L6tkYxEg8sSYl7TR5yVCT16w5yCH2CXDPogF-DpjJZ/exec';
/* ▲▲▲ ────────────────────────────────────────────────────────── ▲▲▲
   โหมดเดโม: เติม ?demo ท้าย URL ตอนเปิดไฟล์ → ใช้ข้อมูลตัวอย่างใน memory (ไม่ยิง server)
   ============================================================ */
const IS_DEMO = /[?&]demo(=|&|$)/.test(location.search) || /PASTE_EXEC_URL/.test(API_URL);

/* [T-086 · ADR-0007] Supabase — ทุก action วิ่งผ่าน public.api(action, params) ทางเดียว
   anon key เปิดเผยได้โดยออกแบบ: ตารางอยู่ schema app (ไม่เปิดทาง REST) + RLS + grant แค่ฟังก์ชัน api
   ▼▼▼ วาง Project URL + anon key จริง (Supabase → Project Settings → API) ▼▼▼ */
const SUPABASE_URL = 'https://qqsejcikxztmndvwcypl.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_c7ZfeWbRoW-9g3AIzIj1sg_iXJcufhF';   // publishable key (ไม่ใช่ JWT) — ส่งเป็น Bearer ได้ ทดสอบ 2026-11-30
/* ▲▲▲ ────────────────────────────────────────────────────────── ▲▲▲
   backend ที่ผู้ใช้จริงใช้ = BACKEND_DEFAULT · วัน cutover (T-089) แก้บรรทัดนี้บรรทัดเดียวเป็น 'supabase'
   ?backend=supabase / ?backend=gas ท้าย URL = ลองอีกฝั่งบนเครื่องตัวเองโดยไม่กระทบคนอื่น */
const BACKEND_DEFAULT = 'supabase';
const BACKEND = (location.search.match(/[?&]backend=(gas|supabase)(&|$)/) || [])[1] || BACKEND_DEFAULT;

// GET = อ่าน (action + params ผ่าน query) | POST = เขียน (JSON body)
// ★ ไม่ตั้ง Content-Type เอง → body กลายเป็น text/plain → เป็น "simple request" → ไม่มี CORS preflight
//   (เคล็ดลับนี้คือกุญแจให้ fetch คุย Apps Script ได้โดยไม่ติด CORS — ดู BactBud)
// [review C2] server ตอบไม่ใช่ 2xx (500/502 = หน้า HTML error) → r.json() throw message งงๆ
//   เช็ค r.ok ก่อน → error บอกชัดว่า server พัง ไม่ใช่ข้อมูลพัง
const _httpOk = r => { if(!r.ok) throw new Error('เซิร์ฟเวอร์ขัดข้อง (HTTP '+r.status+')'); return r.json(); };

/* [T-074] timeout — หนี้จาก T-071: เดิม fetch ไม่มีเพดานเวลา · เน็ตค้าง (มือถือหลุด wifi กลางคัน)
   = promise ไม่ resolve ตลอดกาล → busy ค้าง true ปุ่มค้าง "กำลัง…" ถาวร แก้ได้ทางเดียวคือ refresh

   ค่าที่ตั้ง (อิงตัวเลขจริงจาก BENCHMARK-t070 ไม่ใช่เดา):
     GET  30 วิ — read จริง cold 6.6 วิ / warm 3.6 วิ → เผื่อ 4-8 เท่า
     POST 60 วิ — write จริง 8.4 วิ + backend รอ LockService ได้ถึง 30 วิ (tryLock 30000)
                  ตัดที่ 45 วิจะฆ่า request ที่ "กำลังรอคิว lock อยู่ดีๆ" ทั้งที่อีกแป๊บเดียวจะสำเร็จ
   ⚠️ ตั้งสั้นกว่านี้ = อันตรายกว่าค้าง เพราะ timeout ไม่ได้ยกเลิกงานฝั่ง server —
      server ยังเขียนต่อจนจบ แต่ผู้ใช้เห็นว่า "ไม่สำเร็จ" (false negative) */
const API_TIMEOUT_GET = 30000;
const API_TIMEOUT_POST = 60000;

/* action ที่ "ยิงซ้ำแล้วเกิดของซ้ำจริง" — ต้องเตือนไม่ให้กดซ้ำมั่วตอน timeout
   ที่เหลือ (issue/void/unissue/purge/updateProduct/setProductActive) ยิงซ้ำปลอดภัยโดยธรรมชาติ:
   รอบสองจะชนสถานะที่เปลี่ยนไปแล้วแล้ว error เอง (เช่น "กล่องนี้ถูกเบิกไปแล้ว") ไม่เกิดของซ้ำ */
const REPEAT_UNSAFE = { receive:1, receiveForUI:1, createLot:1, createProduct:1 };

// fetch + เพดานเวลา · AbortError → ข้อความที่บอก "ต้องทำอะไรต่อ" ไม่ใช่แค่ "ล้มเหลว"
function _fetchTimeout(url, opts, ms, action){
  // AbortController มีทุกเบราว์เซอร์ที่ระบบรองรับ (iOS 12.2+/Chrome 66+) — ไม่มีก็ยังทำงานได้แค่ไม่มี timeout
  if(typeof AbortController==='undefined') return fetch(url, opts).then(_httpOk);
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(), ms);
  return fetch(url, Object.assign({signal:ac.signal}, opts||{}))
    .then(_httpOk)
    .catch(e=>{
      if(e && e.name==='AbortError'){
        const sec=Math.max(1, Math.round(ms/1000));   // กันปัดลงเหลือ 0 ตอนตั้งค่าสั้นๆ (เช่นตอนเทส)
        // ข้อความมีที่เดียวคือ APP_TEXT.common (app-text.js โหลดก่อน api.js เสมอ — tf ก็มาจากไฟล์นั้น)
        throw new Error(tf(REPEAT_UNSAFE[action] ? APP_TEXT.common.timeoutUnsafeTpl : APP_TEXT.common.timeoutTpl, {sec}));
      }
      throw e;
    })
    .then(res=>{ clearTimeout(timer); return res; }, e=>{ clearTimeout(timer); throw e; });
}

// [T-086] Supabase: POST {action, params} ไป rpc/api · ต้องมี Content-Type json (PostgREST ไม่รับ text/plain)
//   = มี CORS preflight ต่างจาก Apps Script — Supabase ตอบ preflight ให้เอง
function _supabaseApi(action, params, ms){
  return _fetchTimeout(SUPABASE_URL+'/rest/v1/rpc/api', {method:'POST',
    headers:{'Content-Type':'application/json', apikey:SUPABASE_ANON_KEY, Authorization:'Bearer '+SUPABASE_ANON_KEY},
    body:JSON.stringify({action, params})}, ms, action);
}

function apiGet(action, params){
  if(IS_DEMO) return DEMO.call(action, params||{});
  if(BACKEND==='supabase') return _supabaseApi(action, params||{}, API_TIMEOUT_GET);
  const q=new URLSearchParams(Object.assign({action}, params||{}));
  return _fetchTimeout(API_URL+'?'+q.toString(), null, API_TIMEOUT_GET, action);
}
function apiPost(payload){
  if(IS_DEMO) return DEMO.call(payload.action, payload);
  // [T-014] แนบ session token อัตโนมัติ + token ตาย (auth:false) → เด้งกลับหน้า login จุดเดียว
  if(CURRENT && CURRENT.token && !payload.token) payload.token = CURRENT.token;
  // Supabase รับ {action, params} แยกกัน · payload ของ app.js เป็นก้อนแบน {action, ...ฟิลด์} → แยก action ออก
  let req;
  if(BACKEND==='supabase'){ const {action, ...params} = payload; req = _supabaseApi(action, params, API_TIMEOUT_POST); }
  else req = _fetchTimeout(API_URL, {method:'POST', body:JSON.stringify(payload)}, API_TIMEOUT_POST, payload.action);
  return req.then(res=>{ if(res && res.auth===false) forceRelogin(); return res; });
}

/* ===== DEMO dispatcher (ทำงานเมื่อ IS_DEMO) — ข้อมูลตัวอย่างปลอมใน memory =====
   คืนค่าเป็น Promise เหมือน fetch จริง → call site ใช้ .then()/.catch() ได้เหมือนกัน */
const DEMO = (function(){
  const today = new Date();
  const pad = n => String(n).padStart(2,'0');
  const pad6 = n => String(n).padStart(6,'0');
  const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const addDays = n => { const d=new Date(today); d.setDate(d.getDate()+n); return ymd(d); };
  const daysBetween = (a,b)=> Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);

  const users = [
    {user_id:'admin',   display_name:'ผู้ดูแลระบบ (เดโม)', role:'admin'},
    {user_id:'somchai', display_name:'สมชาย คลัง (เดโม)',  role:'staff'},
  ];
  const products = [
    {product_id:'P0001', name:'น้ำยาล้างคราบ A', vendor_barcode:'8850123456789', unit_of_measure:'ขวด', is_active:true},
    {product_id:'P0002', name:'น้ำยาเคลือบเงา B', vendor_barcode:'8850987654321', unit_of_measure:'แกลลอน', is_active:true},
    // [T-066] ชนิดไม่มี Lot — ไว้ทดสอบ "ลบถาวร" ในแท็บจัดการ (สองตัวบนมี lot → โดน blocked)
    {product_id:'P0003', name:'น้ำยาทดสอบ C (ยังไม่มีล็อต)', vendor_barcode:'', unit_of_measure:'ถัง', is_active:true},
  ];
  const lots = [
    {lot_id:'L000012', product_id:'P0001', lot_no:'LOT-2026-A', expiry_date:addDays(10)},   // ใกล้หมด
    {lot_id:'L000005', product_id:'P0002', lot_no:'LOT-2025-X', expiry_date:addDays(-13)},  // หมดอายุแล้ว
    {lot_id:'L000020', product_id:'P0001', lot_no:'LOT-2027-B', expiry_date:addDays(300)},  // ยังอีกนาน (ไม่เตือน)
  ];
  const units = [];
  const seed = (lot_id, product_id, n, start) => {
    for(let i=0;i<n;i++){ units.push({unit_barcode:String(start+i).padStart(8,'0'), lot_id, product_id, status:'in_stock'}); }
  };
  seed('L000012','P0001',5,1); seed('L000005','P0002',4,101); seed('L000020','P0001',8,201);
  let seqUnit=900, seqTxn=50, seqProd=2, seqLot=20;
  const nameOf  = pid => (products.find(p=>p.product_id===pid)||{}).name || pid;
  const lotNoOf = lid => (lots.find(l=>l.lot_id===lid)||{}).lot_no || lid;

  // [T-033] ประวัติการปริ้นตัวอย่าง (ลองพิมพ์ซ้ำได้)
  const printJobs=[
    {job_id:'PJ000001', lot_id:'L000012', product_id:'P0001', qty:3,
     unit_barcodes:['00000001','00000002','00000003'],
     received_at:ymd(today)+' 09:00', created_by:'somchai'},
    {job_id:'PJ000002', lot_id:'L000020', product_id:'P0001', qty:2,
     unit_barcodes:['00000201','00000202'],
     received_at:addDays(-1)+' 15:00', created_by:'somchai'},
  ];
  let seqJob=2;

  const handlers = {
    getUsers(){ return {ok:true, users:users.map(u=>({...u}))}; },
    verifyPin(p){
      const u=users.find(x=>x.user_id===(p&&p.user_id));   // เดโม: PIN อะไรก็ได้
      return u ? {ok:true, user_id:u.user_id, display_name:u.display_name, role:u.role,
                  token:'DEMO-TOKEN', expires:Date.now()+86400000}   // [T-014] ให้ flow เหมือนจริง
               : {ok:false, error:'ไม่พบผู้ใช้ (เดโม)'};
    },
    checkToken(){ return {ok:true}; },   // [T-014]
    logout(){ return {ok:true}; },       // [T-014]
    // [T-066] include_inactive='1' → คืนทุกชนิดพร้อม is_active (แท็บจัดการ) / ปกติกรองเฉพาะ active (เหมือน backend)
    getProducts(p){
      const all=(p&&p.include_inactive==='1');
      const list=products.filter(x=>all||x.is_active!==false);
      return {ok:true, products:list.map(x=>{ const o={...x}; if(!all) delete o.is_active; return o; })};
    },
    lookupByVendorBarcode(p){
      const found=products.filter(x=>x.is_active!==false && x.vendor_barcode===String(p.vendor_barcode).trim());
      return {ok:true, products:found.map(x=>({...x}))};
    },
    receiveForUI(p){
      let pid=p.product_id, pname;
      if(!pid){
        if(!p.new_product||!p.new_product.name) return {ok:false,error:'กรุณาเลือกชนิด (เดโม)'};
        pid='P'+String(++seqProd).padStart(4,'0');
        products.push({product_id:pid, name:p.new_product.name, vendor_barcode:p.new_product.vendor_barcode||'', unit_of_measure:p.new_product.unit_of_measure||'', is_active:true});
        pname=p.new_product.name;
      } else pname=nameOf(pid);
      const lid='L'+String(++seqLot).padStart(6,'0');
      lots.push({lot_id:lid, product_id:pid, lot_no:p.lot_no||'', expiry_date:p.expiry_date});
      const codes=[];
      for(let i=0;i<Number(p.qty);i++){ const c=String(++seqUnit).padStart(8,'0');
        units.push({unit_barcode:c, lot_id:lid, product_id:pid, status:'in_stock'}); codes.push(c); }
      // [T-033] รับเข้า = บันทึกประวัติการปริ้นอัตโนมัติ (เหมือน backend จริง)
      const now=new Date();
      const recvAt=ymd(today)+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
      const jid='PJ'+String(++seqJob).padStart(6,'0');
      printJobs.push({job_id:jid, lot_id:lid, product_id:pid, qty:codes.length, unit_barcodes:codes.slice(),
        received_at:recvAt, created_by:p.user||'demo'});
      return {ok:true, product_id:pid, product_name:pname, lot_id:lid, unit_barcodes:codes,
        txn_id:'T'+String(++seqTxn).padStart(8,'0'), received_at:recvAt+':00+07:00', print_job_id:jid};
    },
    listPrintJobs(){   // [T-033] ประวัติใหม่→เก่า + join ชื่อ/วันหมดอายุเหมือน backend
      const expOf=lid=>(lots.find(l=>l.lot_id===lid)||{}).expiry_date||'';
      const jobs=printJobs.map(j=>({...j, unit_barcodes:j.unit_barcodes.slice(), product_name:nameOf(j.product_id), lot_no:lotNoOf(j.lot_id), expiry_date:expOf(j.lot_id)}))
        .sort((a,b)=>a.received_at>b.received_at?-1:1);
      return {ok:true, jobs:jobs.slice(0,50), total:jobs.length};
    },
    getRecentTransactions(){   // [T-088] dashboard ?demo — ครบทุก type ที่ server เขียนจริง
      const ago = m => new Date(Date.now()-m*60000).toISOString();
      const row = (m, type, pid, bc, qty, user) => ({txn_id:'T'+String(++seqTxn).padStart(8,'0'), type,
        unit_barcode:bc, product_id:pid, product_name:nameOf(pid), qty, user, timestamp:ago(m)});
      return {ok:true, transactions:[
        row(3,'issue','P0001','00000001',1,'somchai'),
        row(40,'unissue','P0001','00000002',1,'admin'),
        row(95,'void','P0002','00000101',1,'admin'),
        row(180,'receive','P0001','',8,'somchai'),
      ]};
    },
    issueForUI(p){
      const u=units.find(x=>x.unit_barcode===String(p.unit_barcode).trim());
      if(!u) return {ok:false,error:'ไม่พบ barcode นี้ (เดโม)'};
      if(u.status!=='in_stock') return {ok:false,error:'ถูกเบิกไปแล้ว (เดโม)'};
      u.status='issued';
      return {ok:true, unit_barcode:u.unit_barcode, product_id:u.product_id, product_name:nameOf(u.product_id), lot_id:u.lot_id, lot_no:lotNoOf(u.lot_id), txn_id:'T-DEMO'};
    },
    stockByProduct(){
      const counts={}; let total=0;
      units.forEach(u=>{ if(u.status==='in_stock'){ counts[u.product_id]=(counts[u.product_id]||0)+1; total++; } });
      // [T-066] กรอง inactive เหมือน backend (04_stock.gs)
      const rows=products.filter(p=>p.is_active!==false).map(p=>({product_id:p.product_id, name:p.name, in_stock:counts[p.product_id]||0}));
      return {ok:true, rows, total};
    },
    stockByLot(p){
      const pid=String(p.product_id);
      const counts={};
      units.forEach(u=>{ if(u.product_id===pid && u.status==='in_stock') counts[u.lot_id]=(counts[u.lot_id]||0)+1; });
      const ls=lots.filter(l=>l.product_id===pid).map(l=>({lot_id:l.lot_id, lot_no:l.lot_no, expiry_date:l.expiry_date, in_stock:counts[l.lot_id]||0}));
      ls.sort((a,b)=>(a.expiry_date||'')<(b.expiry_date||'')?-1:1);   // FEFO
      return {ok:true, product_id:pid, warn_days:60, lots:ls, total:ls.reduce((s,l)=>s+l.in_stock,0)};  // [T-022] เดโม = Config default
    },
    getUnitsByLot(p){   // [T-018] รายชิ้นในล็อต (เดโม: ชิ้นที่เบิกแล้วใส่ user/วันที่จำลอง)
      const lid=String(p.lot_id);
      const us=units.filter(u=>u.lot_id===lid).map(u=>({
        unit_barcode:u.unit_barcode, status:u.status, received_at:'',
        issued_at:u.status==='issued'?ymd(today)+' 09:00':'',
        issued_by:u.status==='issued'?'demo':'',
      }));
      us.sort((a,b)=> a.status!==b.status ? (a.status==='in_stock'?-1:1) : (a.unit_barcode<b.unit_barcode?-1:1));
      return {ok:true, lot_id:lid, in_stock:us.filter(u=>u.status==='in_stock').length, units:us};
    },
    // ===== [T-066 · ADR-0005] แท็บจัดการ (admin) — จำลอง validation เดียวกับ 13_admin.gs =====
    updateProduct(p){
      const prod=products.find(x=>x.product_id===String(p.product_id));
      if(!prod) return {ok:false, error:'ไม่พบชนิดน้ำยา (เดโม)'};
      if(!String(p.name||'').trim()) return {ok:false, error:'ชื่อชนิดน้ำยาห้ามว่าง'};
      if(!String(p.unit_of_measure||'').trim()) return {ok:false, error:'หน่วยนับห้ามว่าง'};
      prod.name=String(p.name).trim(); prod.unit_of_measure=String(p.unit_of_measure).trim();
      prod.vendor_barcode=String(p.vendor_barcode||'').trim();
      return {ok:true, product_id:prod.product_id};
    },
    setProductActive(p){
      const prod=products.find(x=>x.product_id===String(p.product_id));
      if(!prod) return {ok:false, error:'ไม่พบชนิดน้ำยา (เดโม)'};
      const active=(p.is_active===true||String(p.is_active).toUpperCase()==='TRUE');
      // [Codex review 2026-07-06 · P2] จำลอง guard เดียวกับ backend — ปิดใช้งานไม่ได้ถ้ายังมี Unit in_stock
      if(!active){
        const inStock=units.filter(u=>u.product_id===prod.product_id && u.status==='in_stock').length;
        if(inStock>0) return {ok:false, error:'ยังมีของเหลืออยู่ '+inStock+' ชิ้นในสต๊อก — เบิก/ย้ายให้หมดก่อนถึงจะปิดใช้งานได้'};
      }
      prod.is_active=active;
      return {ok:true, product_id:prod.product_id, is_active:prod.is_active};
    },
    deleteProductAdmin(p){
      const pid=String(p.product_id);
      const dryRun=(p.confirm!=='DELETE');
      const report={ok:true, dryRun, deleted:[], blocked:{}, notFound:[]};
      const idx=products.findIndex(x=>x.product_id===pid);
      if(idx<0){ report.notFound.push(pid); return report; }
      const lotCount=lots.filter(l=>l.product_id===pid).length;
      if(lotCount){ report.blocked[pid]='มี Lot ผูกอยู่ '+lotCount+' รายการ — ลบไม่ได้ (ใช้ is_active=FALSE แทน)'; return report; }
      if(dryRun){ report.will_delete=[pid]; } else { products.splice(idx,1); report.deleted.push(pid); }
      return report;
    },
    // [T-073] จำลอง purgeProduct ให้ครบ guard เดียวกับ backend — ใช้ verify UI ได้โดยไม่แตะข้อมูลจริง
    purgeProduct(p){
      const pid=String(p.product_id||'').trim();
      const dryRun=(p.confirm!=='PURGE');
      const prod=products.find(x=>x.product_id===pid);
      if(!pid) return {ok:false, error:'ไม่ระบุ product_id'};
      if(!dryRun && !String(p.reason||'').trim()) return {ok:false, error:'ต้องระบุเหตุผล — จะถูกบันทึกลงประวัติ (Transaction)'};
      if(!prod) return {ok:false, error:'ไม่พบชนิดนี้ในระบบ: '+pid};
      const myLots=lots.filter(l=>l.product_id===pid);
      const lotIds=myLots.map(l=>l.lot_id).filter(Boolean);   // [T-076] lot_id ว่างห้ามจับคู่ (backend เดียวกัน)
      const myUnits=units.filter(u=>u.product_id===pid || lotIds.indexOf(u.lot_id)>=0);
      const counts={lots:myLots.length, units:myUnits.length,
        in_stock:myUnits.filter(u=>u.status==='in_stock').length,
        issued:myUnits.filter(u=>u.status==='issued').length,
        void:myUnits.filter(u=>u.status==='void').length};
      counts.other=counts.units-counts.in_stock-counts.issued-counts.void;   // [T-079]
      if(counts.issued>0) return {ok:false, error:'ชนิดนี้เคยถูกเบิกไปแล้ว '+counts.issued+' กล่อง — ลบไม่ได้ (ประวัติการเบิกต้องอยู่ครบ) · ใช้ "ปิดใช้งาน" แทน'};
      if(dryRun) return {ok:true, dryRun:true, product_id:pid, name:prod.name, counts};
      for(let i=units.length-1;i>=0;i--) if(myUnits.indexOf(units[i])>=0) units.splice(i,1);
      for(let i=lots.length-1;i>=0;i--) if(myLots.indexOf(lots[i])>=0) lots.splice(i,1);
      products.splice(products.indexOf(prod),1);
      return {ok:true, dryRun:false, product_id:pid, name:prod.name, counts, txn_id:'T'+String(++seqTxn).padStart(8,'0')};
    },
    voidUnit(p){
      if(!String(p.reason||'').trim()) return {ok:false, error:'ต้องระบุเหตุผล — จะถูกบันทึกลงประวัติ (Transaction)'};
      const u=units.find(x=>x.unit_barcode===String(p.unit_barcode).trim());
      if(!u) return {ok:false, error:'ไม่พบ barcode นี้ในระบบ: '+p.unit_barcode};
      if(u.status!=='in_stock') return {ok:false, error:u.status==='issued'
        ? 'กล่องนี้ถูกเบิกไปแล้ว — ต้อง "คืนสต๊อก" ก่อนถึงจะยกเลิกได้'
        : 'กล่องนี้ถูกยกเลิกไปแล้ว (status='+u.status+')'};
      u.status='void';
      return {ok:true, unit_barcode:u.unit_barcode, product_id:u.product_id, lot_id:u.lot_id, txn_id:'T'+String(++seqTxn).padStart(8,'0')};
    },
    unissueUnit(p){
      if(!String(p.reason||'').trim()) return {ok:false, error:'ต้องระบุเหตุผล — จะถูกบันทึกลงประวัติ (Transaction)'};
      const u=units.find(x=>x.unit_barcode===String(p.unit_barcode).trim());
      if(!u) return {ok:false, error:'ไม่พบ barcode นี้ในระบบ: '+p.unit_barcode};
      if(u.status!=='issued') return {ok:false, error:u.status==='in_stock'
        ? 'กล่องนี้ยังไม่ถูกเบิก — ไม่มีอะไรให้คืน'
        : 'กล่องนี้ถูกยกเลิกไปแล้ว (status='+u.status+') คืนไม่ได้'};
      u.status='in_stock';
      return {ok:true, unit_barcode:u.unit_barcode, product_id:u.product_id, lot_id:u.lot_id, txn_id:'T'+String(++seqTxn).padStart(8,'0')};
    },
    expiringLots(p){
      const warn=(p&&p.warn_days!=null&&p.warn_days!=='')?Number(p.warn_days):60;
      const todayStr=ymd(today);
      const counts={}; units.forEach(u=>{ if(u.status==='in_stock') counts[u.lot_id]=(counts[u.lot_id]||0)+1; });
      const rows=[]; let ec=0,wc=0;
      lots.forEach(l=>{
        const inStock=counts[l.lot_id]||0; if(inStock<=0) return;
        const dl=daysBetween(todayStr, l.expiry_date); if(dl>warn) return;
        const level=dl<0?'expired':'warn'; if(level==='expired')ec++; else wc++;
        rows.push({lot_id:l.lot_id, lot_no:l.lot_no, product_id:l.product_id, product_name:nameOf(l.product_id), expiry_date:l.expiry_date, in_stock:inStock, days_left:dl, level});
      });
      rows.sort((a,b)=>a.days_left-b.days_left);
      return {ok:true, today:todayStr, warn_days:warn, rows, expired_count:ec, warn_count:wc};
    },
  };

  // ป้ายมุมจอบอกว่าอยู่โหมดเดโม (กันสับสนกับของจริง)
  if(IS_DEMO){
    document.addEventListener('DOMContentLoaded', ()=>{
      const tag=document.createElement('div');
      tag.textContent='🧪 โหมดทดลอง — ข้อมูลตัวอย่าง (ยิงเบิกลอง U-DEMO-000001)';
      tag.style.cssText='position:fixed;left:8px;bottom:8px;z-index:200;background:#f6465d;color:#fff;font-size:11px;font-weight:700;padding:5px 11px;border-radius:999px;opacity:.92;box-shadow:0 2px 8px rgba(0,0,0,.4)';
      document.body.appendChild(tag);
    });
  }

  return { call(action, params){
    return new Promise((resolve,reject)=>{
      setTimeout(()=>{                       // จำลอง latency เล็กน้อย
        const h=handlers[action];
        if(!h){ reject(new Error('demo: ไม่รู้จัก action '+action)); return; }
        try{ resolve(h(params||{})); }catch(e){ reject(e); }
      }, 150);
    });
  }};
})();
