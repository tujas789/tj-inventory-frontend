/* app-text.js — APP_TEXT + t()/tf()/segs()/fmtExpiry()/applyAppText() (แตกจาก index.html — T-030) */
/* ============================================================
   APP_TEXT — รวมข้อความ UI ทั้งหมดไว้จุดเดียว
   ============================================================ */
const APP_TEXT = {
  app: {
    title: 'TJ Inventory',
    brand: '🫧 TJ Inventory',
  },
  login: {
    subtitle:        'เลือกชื่อ แล้วใส่ PIN เพื่อเข้าใช้งาน',
    userLabel:       'ชื่อผู้ใช้',
    pinLabel:        'PIN',
    pinPlaceholder:  '••••',
    loginBtn:        'เข้าใช้งาน',
    loadingUsers:    'กำลังโหลด...',
    noUsers:         '— ไม่มีผู้ใช้ในระบบ —',
    pickUser:        'เลือกชื่อก่อน',
    enterPin:        'ใส่ PIN ก่อน',
    failed:          'เข้าไม่ได้',
    loadUsersFailTpl:'โหลดรายชื่อไม่ได้: {msg}',
    sessionExpired:  'เซสชันหมดอายุ — กรุณา login ใหม่',   // [T-014]
  },
  header: { logout: 'ออก' },
  issue: {
    title:       '🫗 ยิง barcode ตัดสต๊อก',
    placeholder: 'ยิง / พิมพ์ unit_barcode แล้ว Enter',
    submitBtn:   'ตัดสต๊อก (Enter)',
    savingBtn:   '⏳ กำลังตัด…',   // [T-071] แทนที่ text ปุ่มระหว่างรอ server (คู่กับ receive.savingBtn)
    camBtn:      '📸 ใช้กล้อง',
    camBtnClose: '✖ ปิดกล้อง',
    okTpl:       '✅ ตัดสต๊อก: {name}',
    scannedTpl:  '📸 สแกนได้: {code} — กด “ตัดสต๊อก” เพื่อยืนยัน',
    failed:      'เบิกไม่สำเร็จ',
    failTpl:     '❌ {msg}',
    badFormatTpl:'❌ {code} ไม่ใช่ unit_barcode (ต้องเป็นเลข 8 หลัก) — นี่อาจเป็น barcode กล่องผู้ขาย',   // [T-063]
  },
  recent: {
    title:     '🕘 เบิกล่าสุด (เซสชันนี้)',
    empty:     'ยังไม่มีการเบิก',
    lotPrefix: 'Lot',
  },
  cam: {
    openFailTpl:      'เปิดกล้องไม่ได้: {msg}',
    timeout:          'เปิดกล้องไม่สำเร็จใน 15 วินาที — ลองใหม่หรือตรวจสิทธิ์กล้อง',
    permissionDenied: 'แอปยังไม่ได้รับอนุญาตให้ใช้กล้อง — เปิดสิทธิ์กล้องในตั้งค่าเบราว์เซอร์ แล้วลองใหม่',
    torchOn:   '🔦 เปิดไฟฉาย',
    torchOff:  '🔦 ปิดไฟฉาย',
    torchFail: 'เปิดไฟฉายไม่ได้บนเครื่องนี้',
    libMissing:'กล้องใช้ไม่ได้ — Library โหลดไม่สำเร็จ ลองรีเฟรชหน้าใหม่ (เช็คเน็ตก่อน)',   // [T-063]
  },
  common: {
    errorTpl: 'ผิดพลาด: {msg}',
    loading:  'กำลังโหลด...',
    loadFail: 'โหลดไม่สำเร็จ',
    showMoreTpl: 'ดูเพิ่มอีก {n} รายการ',   // [T-091] ปุ่มใต้รายการยาว (show-more.js)
    // [T-074] ข้อความตอน fetch หมดเวลา — แยก 2 แบบตามความปลอดภัยของการกดซ้ำ (ดู REPEAT_UNSAFE ใน api.js)
    timeoutTpl:       'หมดเวลารอ {sec} วินาที (เน็ตช้า/หลุด) — ลองใหม่อีกครั้งได้',
    timeoutUnsafeTpl: 'หมดเวลารอ {sec} วินาที — ⚠️ อย่าเพิ่งกดซ้ำ! ระบบอาจบันทึกไปแล้ว กรุณาเช็คหน้าสต๊อกก่อน',
  },
  tabs: {
    issue:   'เบิก',
    receive: 'รับเข้า',
    stock:   'สต๊อก',
    expiry:  'หมดอายุ',
    admin:   'จัดการ',   // [T-066] โชว์เฉพาะ role=admin
  },
  // badge อายุล็อต — ใช้ร่วมแท็บสต๊อก + หมดอายุ (T-022: เกณฑ์มาจาก Config จุดเดียว)
  badge: {
    expiredTpl: 'หมดอายุแล้ว {n} วัน',
    warnTpl:    'เหลือ {n} วัน',
    leftTpl:    'เหลือ {n} วัน',
  },
  receive: {
    productTitle:       '🧴 เลือกชนิดน้ำยา',
    vbcLabel:           'ยิง barcode กล่อง (ค้นหาชนิดอัตโนมัติ)',
    vbcPlaceholder:     'ยิง / พิมพ์ barcode กล่อง แล้ว Enter',
    camBtn:             '📸 ใช้กล้องมือถือ',
    camBtnClose:        '✖ ปิดกล้อง',
    scannedTpl:         '📸 สแกนได้: {code} — กำลังค้นหาชนิด...',
    pickLabel:          'หรือเลือกจากรายการ',
    // [T-075] combobox — พิมพ์ค้นหา + เลือกจากลิสต์ ในช่องเดียว
    comboPlaceholder:   'ค้นหาชื่อหรือรหัส',
    comboClearAria:     'ล้างการเลือก',
    comboEmptyTpl:      'ไม่พบ "{q}" — ถ้าเป็นของใหม่ กด ➕ สร้างชนิดใหม่ ด้านล่าง',
    comboPinnedTag:     '📦 ตรงบาร์โค้ด',     // [T-077] ป้ายชนิดที่สแกนเจอ (ลอยบนสุดของลิสต์)
    loadingProducts:    '— กำลังโหลด... —',
    noProducts:         '— ยังไม่มีชนิดน้ำยา —',
    pickProduct:        '— เลือกชนิด —',
    loadProductsFailTpl:'โหลดชนิดน้ำยาไม่ได้: {msg}',
    newProductBtn:      '➕ สร้างชนิดใหม่',
    newProductHead:     'ชนิดใหม่ — กรอกข้อมูลด้านล่าง',
    nameLabel:          'ชื่อน้ำยา *',
    namePlaceholder:    'เช่น น้ำยาล้างคราบ A',
    uomLabel:           'หน่วยนับ *',
    uomPlaceholder:     'เช่น ขวด / แกลลอน / ลัง',
    newVbcLabel:        'barcode กล่อง (vendor) — ถ้ามี',
    newVbcPlaceholder:  'barcode ข้างกล่องจากผู้ขาย (optional)',
    lotTitle:           '🏷️ รายละเอียดล็อต',
    lotNoLabel:         'เลขล็อต (ข้างกล่อง) — ถ้ามี',
    lotNoPlaceholder:   'เช่น LOT-2026-A',
    expiryLabel:        'วันหมดอายุ *',
    qtyLabel:           'จำนวนที่รับเข้า *',
    submitBtn:          '🧺 รับเข้า',
    searchFail:         'ค้นหาไม่ได้',
    searchFailTpl:      'ค้นหาไม่ได้: {msg}',
    notFound:           'ไม่พบชนิดนี้ — กรุณากรอกชนิดใหม่',
    foundTpl:           'พบ: {name}',
    foundManyTpl:       'พบ {n} ชนิด — กรุณาเลือก',
    needExpiry:         'กรุณาระบุวันหมดอายุ',
    needQty:            'กรุณาระบุจำนวน ≥ 1',
    qtyMaxTpl:          'รับได้สูงสุด {max} ชิ้นต่อครั้ง — ถ้ามากกว่านี้ให้แบ่งรับหลายรอบ',
    needName:           'กรุณาใส่ชื่อน้ำยา',
    needUom:            'กรุณาใส่หน่วยนับ',
    needProduct:        'กรุณาเลือกชนิดน้ำยา',
    needPickFromList:   'ยังไม่ได้เลือกชนิด — แตะเลือกจากรายการที่ค้นเจอก่อน (พิมพ์อย่างเดียวยังไม่นับ)',
    failed:             'รับเข้าไม่สำเร็จ',
    savingBtn:          '⏳ กำลังบันทึก… (ใช้เวลาหลายวินาที)',   // [T-070] แทนที่ text ปุ่มระหว่างรอ server
    okTpl:              '✅ รับเข้า {n} ชิ้น สำเร็จ',
    resultTitle:        '✅ รับเข้าสำเร็จ',
    resultMetaTpl:      'Lot {lot} · รับเข้า {n} ชิ้น · txn {txn}',
    barcodeListHead:    'unit_barcode ที่สร้าง:',
    printBtn:           '🖨️ พิมพ์ฉลาก',
    printBtnTpl:        '🖨️ พิมพ์ฉลาก {n} ดวง',
    sampleLabel:        'ตัวอย่างฉลาก (อัปเดตตามที่กรอก)',   // [T-033]
    historyLink:        '🕘 ประวัติการปริ้น ↗',               // [T-033]
    nextBtn:            '🔄 รับเข้าชุดถัดไป',
  },
  print: {
    noLabels:   'ไม่มีฉลากให้พิมพ์',
    libMissing: 'โหลดตัวสร้าง barcode ไม่ได้ (เช็กเน็ต)',
    qrMissing:  'โหลดตัว QR ไม่ได้ (เช็กเน็ต) — ยังไม่พิมพ์ เพราะฉลากจะขาด QR',
    failTpl:    'พิมพ์ไม่สำเร็จ: {msg}',
  },
  // [T-033] หน้าประวัติการปริ้น (print-history.html — ใช้ APP_TEXT ร่วมกัน)
  printq: {
    title:      '🕘 ประวัติการปริ้น',
    refreshBtn: '🔄 รีเฟรช',
    summaryTpl: 'ทั้งหมด <b>{n}</b> รายการ (โหลดล่าสุด {shown})',
    empty:      'ยังไม่มีประวัติ — รับเข้าจากแอปหลักแล้วรายการจะมาอยู่ที่นี่',
    metaTpl:    'รับ {recv} · Lot {lot} · {n} ดวง · โดย {user}',
    reprintBtn: '🖨️ พิมพ์ซ้ำ',
    loadFail:   'โหลดรายการไม่ได้',
    backLink:   '← กลับหน้าแอป',
  },
  stock: {
    title:             '🫙 สต๊อกคงเหลือ',
    refreshBtn:        '🔄 รีเฟรช',
    searchPlaceholder: '🔍 ค้นหาชนิดน้ำยา...',
    summaryTpl:        'รวม <b>{total}</b> ชิ้น ใน <b>{kinds}</b> ชนิด',
    empty:             'ยังไม่มีสต๊อกในระบบ',
    unit:              'ชิ้น',
    lotsLoading:       'กำลังโหลดรายล็อต...',
    lotsLoadFail:      'โหลดรายล็อตไม่ได้',
    lotsHead:          'เรียงตามวันหมดอายุ · กดล็อตเพื่อดูรายชิ้น',
    noLots:            '— ไม่มีล็อต —',
    lotExpiryTpl:      'หมดอายุ {exp}',
    unitsLoading:      'กำลังโหลดรายชิ้น...',
    unitsLoadFail:     'โหลดรายชิ้นไม่ได้',
    noUnits:           '— ไม่มีชิ้นในล็อตนี้ —',
    unitInStock:       '✔ ในสต๊อก',
    unitIssuedTpl:     'เบิกแล้ว · {user} · {date}',
    unitVoid:          'ยกเลิกแล้ว',   // [T-066] unit ที่ถูก void (ADR-0005)
  },
  // [T-066 · ADR-0005] แท็บจัดการ (admin เท่านั้น)
  admin: {
    productTitle:       '🧴 จัดการชนิดน้ำยา',
    refreshBtn:         '🔄 รีเฟรช',
    pickLabel:          'เลือกชนิดที่จะจัดการ',
    loading:            '— กำลังโหลด... —',
    pickProduct:        '— เลือกชนิด —',
    noProducts:         '— ยังไม่มีชนิดน้ำยา —',
    inactiveSuffix:     '(ปิดใช้งานอยู่)',
    nameLabel:          'ชื่อน้ำยา *',
    uomLabel:           'หน่วยนับ *',
    vbcLabel:           'barcode กล่อง (vendor) — ถ้ามี',
    saveBtn:            '💾 บันทึกการแก้ไข',
    saveOk:             '✅ บันทึกการแก้ไขแล้ว',
    deactivateBtn:      '🚫 ปิดใช้งาน',
    activateBtn:        '✅ เปิดใช้งาน',
    riskHead:           'สถานะและการลบ',
    deleteBtn:          '🗑️ ลบถาวร',
    purgeBtn:           '🧹 ล้างทั้งหมด',
    purgeReasonLabel:   'เหตุผลที่ล้างทั้งหมด * (บันทึกลงประวัติ)',
    purgeReasonPh:      'เช่น คีย์ผิดตั้งแต่ต้น / สร้างชนิดซ้ำ',
    purgeNeedReason:    'ต้องระบุเหตุผลก่อนล้างทั้งหมด — จะถูกบันทึกลงประวัติ',
    purgeNothing:       'ชนิดนี้ไม่มีล็อต/กล่องเลย — ใช้ปุ่ม 🗑️ ลบถาวร ได้เลย',
    needName:           'กรุณาใส่ชื่อน้ำยา',
    needUom:            'กรุณาใส่หน่วยนับ',
    needBarcode:        'ใส่ unit_barcode ก่อน',
    needReason:         'ต้องระบุเหตุผล — จะถูกบันทึกลงประวัติ',
    voidTitle:          '🚮 ยกเลิกกล่องรับเข้าผิด',
    voidHint:           'ตัดกล่องที่รับเข้าผิด/ซ้ำออกจากสต๊อก — กล่องที่ถูกเบิกแล้วต้อง "คืนสต๊อก" ก่อน',
    voidBtn:            '🚮 ยกเลิกกล่องนี้',
    unissueTitle:       '↩️ คืนสต๊อก (ยกเลิกการเบิก)',
    unissueHint:        'เบิกผิดตัว — คืนกล่องกลับเข้าสต๊อก (ประวัติการเบิกเดิมยังอยู่ในระบบ)',
    unissueBtn:         '↩️ คืนสต๊อกกล่องนี้',
    unitLabel:          'unit_barcode *',
    unitPlaceholder:    'ยิง / พิมพ์ unit_barcode',
    reasonLabel:        'เหตุผล * (บันทึกลงประวัติ)',
    reasonPlaceholder:  'เช่น รับเข้าซ้ำ / คีย์ผิดชนิด',
    confirmHead:        'ยืนยันการทำรายการ',
    confirmBtn:         '✔ ยืนยัน',
    cancelBtn:          'ยกเลิก',
    confirmVoidTpl:     'ยกเลิกกล่อง <b>{code}</b> ออกจากสต๊อก<br>เหตุผล: {reason}',
    confirmUnissueTpl:  'คืนกล่อง <b>{code}</b> กลับเข้าสต๊อก<br>เหตุผล: {reason}',
    confirmDeactivateTpl:'ปิดใช้งาน <b>{name}</b> — จะหายจากหน้ารับเข้า/สต๊อก (เปิดกลับได้ทีหลัง)',
    confirmActivateTpl: 'เปิดใช้งาน <b>{name}</b> กลับมาใช้ตามปกติ',
    confirmDeleteTpl:   '⚠️ ลบ <b>{name}</b> ถาวร — กู้คืนไม่ได้',
    confirmPurgeTpl:    '⚠️ ล้าง <b>{name}</b> ทั้งหมด — <b>กู้คืนไม่ได้</b><br>'+
                        'จะลบ: ล็อต <b>{lots}</b> · กล่อง <b>{units}</b> (อยู่ในสต๊อก {inStock} · ยกเลิกแล้ว {voided}{otherPart})<br>'+
                        'เหตุผล: {reason}<br><span class="muted">ฉลากที่ปริ้นไปแล้วของชนิดนี้จะยิงไม่เจอ — ทิ้งได้เลย</span>',
    purgeOtherTpl:      ' · <b>สถานะอื่น {n}</b>',   // [T-079] ต่อท้ายใน confirmPurgeTpl เฉพาะตอนมี
    purgeOkTpl:         '✅ ล้าง {name} แล้ว (ล็อต {lots} · กล่อง {units})',
    voidOkTpl:          '✅ ยกเลิกกล่อง {code} แล้ว',
    unissueOkTpl:       '✅ คืนสต๊อก {code} แล้ว',
    toggleOkOn:         '✅ เปิดใช้งานแล้ว',
    toggleOkOff:        '✅ ปิดใช้งานแล้ว',
    deleteOkTpl:        '✅ ลบ {name} ถาวรแล้ว',
    deleteBlockedTpl:   'ลบไม่ได้: {msg}',
    failTpl:            '❌ {msg}',
  },
  expiry: {
    title:      '⏳ ล็อตใกล้หมดอายุ',
    refreshBtn: '🔄 รีเฟรช',
    summaryTpl: 'เกณฑ์เตือน ≤ <b>{warn}</b> วัน · 🔴 หมดอายุแล้ว <b>{expired}</b> · 🟡 ใกล้หมด <b>{warnCount}</b>',
    emptyTpl:   '🎉 ไม่มีล็อตใกล้หมดอายุ (ภายใน {warn} วัน)',
    metaTpl:    'Lot {lot} · หมดอายุ {exp} · คงเหลือ {n} ชิ้น',
    shortMetaTpl: 'Lot {lot} · {exp} · {n} ชิ้น',   // dashboard
  },
};

function t(path){ return path.split('.').reduce((o,k)=>(o&&o[k]!==undefined)?o[k]:undefined, APP_TEXT); }
function tf(tpl, vars){ return String(tpl).replace(/\{(\w+)\}/g,(_,k)=>vars[k]!==undefined?vars[k]:'{'+k+'}'); }
/* [T-100] บรรทัดรายละเอียดที่ท่อนไม่ขาดกลาง — caller ส่งค่าที่ esc() แล้ว */
function segs(tpl, vars){ return tf(tpl, vars).split(' · ').map(s=>'<span class="seg">'+s+'</span>').join(' · '); }
/** แปลง 'YYYY-MM-DD' → 'DD/MM/YY' (ฉลาก + ทุกวันที่บนจอ) */
function fmtExpiry(d){
  const p=String(d||'').split('-');
  if(p.length!==3) return d||'';
  return p[2]+'/'+p[1]+'/'+p[0].slice(2);
}
function applyAppText(){
  document.querySelectorAll('[data-text]').forEach(el=>{ const v=t(el.getAttribute('data-text')); if(typeof v==='string') el.textContent=v; });
  document.querySelectorAll('[data-text-placeholder]').forEach(el=>{ const v=t(el.getAttribute('data-text-placeholder')); if(typeof v==='string') el.placeholder=v; });
  // [T-075] ปุ่มไอคอนที่ไม่มีข้อความในตัว — ชื่อสำหรับ screen reader ต้องมาจาก APP_TEXT ที่เดียวเหมือนกัน
  document.querySelectorAll('[data-text-aria]').forEach(el=>{ const v=t(el.getAttribute('data-text-aria')); if(typeof v==='string') el.setAttribute('aria-label',v); });
  if(APP_TEXT.app.title) document.title=APP_TEXT.app.title;
}

