/* ===========================================================
   موعِد · Maw3id — shared data layer
   No backend. State lives in localStorage so a booking made on
   the client page appears live in the owner dashboard.
   Seeded with a demo salon ("صالون نور") so screens look alive.
   =========================================================== */

window.M = (function () {
  const KEY = 'maw3id_v1';

  /* — the demo salon — */
  const SALON = {
    name: 'صالون نور',
    nameEn: 'Salon Noor',
    tagline: 'جمالكِ على موعد',
    area: 'عبدون · عمّان',
    phone: '0791234567',          // the salon's OWN number (reminders come from here)
    open: 10,                      // 24h
    close: 20,
    step: 30,                      // minutes grid
  };

  /* — services — id, name, price (JOD), duration (min), glyph — */
  const SERVICES = [
    { id: 'cut',     name: 'قصّ وتصفيف',        price: 15, dur: 45,  glyph: 'cut' },
    { id: 'color',   name: 'صبغة وتلوين',       price: 45, dur: 120, glyph: 'drop' },
    { id: 'blow',    name: 'استشوار',           price: 12, dur: 45,  glyph: 'wind' },
    { id: 'keratin', name: 'كيراتين وبروتين',   price: 80, dur: 150, glyph: 'spark' },
    { id: 'makeup',  name: 'مكياج',             price: 35, dur: 60,  glyph: 'star' },
    { id: 'mani',    name: 'مانيكير',           price: 12, dur: 45,  glyph: 'hand' },
    { id: 'pedi',    name: 'باديكير',           price: 15, dur: 45,  glyph: 'leaf' },
    { id: 'facial',  name: 'تنظيف بشرة',        price: 25, dur: 60,  glyph: 'face' },
  ];

  /* — staff — skills map to service ids; hue colors the monogram — */
  const STAFF = [
    { id: 'noor',  name: 'نور',  role: 'مصفِّفة شعر',  skills: ['cut', 'blow', 'keratin'], hue: 338 },
    { id: 'lina',  name: 'لينا', role: 'خبيرة ألوان',  skills: ['color', 'blow', 'cut'],   hue: 286 },
    { id: 'rahaf', name: 'رهف',  role: 'عناية وأظافر', skills: ['mani', 'pedi', 'facial'], hue: 28  },
    { id: 'salma', name: 'سلمى', role: 'خبيرة مكياج',  skills: ['makeup', 'facial'],       hue: 200 },
  ];

  /* ---------- helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');

  function dateStr(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function todayStr() { return dateStr(new Date()); }

  const DAYS  = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const DAYS_S = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  // Levantine month names (what Jordanians actually use)
  const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
                  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

  function parseDate(str) { const [y, m, d] = str.split('-').map(Number); return new Date(y, m - 1, d); }

  function longDate(str) {
    const d = parseDate(str);
    return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }

  function time12(t) {
    let [h, m] = t.split(':').map(Number);
    const mer = h < 12 ? 'ص' : 'م';
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${pad(m)} ${mer}`;
  }

  function addMin(t, mins) {
    let [h, m] = t.split(':').map(Number);
    const total = h * 60 + m + mins;
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  }
  function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }

  function jod(n) { return `${n} د.أ`; }

  function service(id) { return SERVICES.find((s) => s.id === id); }
  function staff(id)   { return STAFF.find((s) => s.id === id); }
  function staffFor(serviceId) { return STAFF.filter((s) => s.skills.includes(serviceId)); }

  function intl(phone) {
    let p = (phone || '').replace(/\D/g, '');
    if (p.startsWith('00')) p = p.slice(2);
    if (p.startsWith('0')) p = '962' + p.slice(1);
    if (!p.startsWith('962')) p = '962' + p;
    return p;
  }

  /* ---------- store ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const seeded = { appointments: seed() };
    save(seeded);
    return seeded;
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function getState() { return load(); }
  function appointments() { return load().appointments; }

  function add(appt) {
    const st = load();
    appt.id = 'a' + (Date.now().toString(36)) + Math.floor(performance.now()).toString(36);
    appt.createdAt = new Date().toISOString();
    appt.status = appt.status || 'confirmed';
    st.appointments.push(appt);
    save(st);
    return appt;
  }
  function setStatus(id, status) {
    const st = load();
    const a = st.appointments.find((x) => x.id === id);
    if (a) { a.status = status; save(st); }
    return a;
  }
  function remove(id) {
    const st = load();
    st.appointments = st.appointments.filter((x) => x.id !== id);
    save(st);
  }

  /* available start times for a date + service (+ optional staff) */
  function slots(date, serviceId, staffId) {
    const svc = service(serviceId);
    if (!svc) return [];
    const pool = staffId ? [staff(staffId)] : staffFor(serviceId);
    const booked = appointments().filter(
      (a) => a.date === date && (a.status === 'confirmed' || a.status === 'done')
    );
    const out = [];
    const last = SALON.close * 60 - svc.dur;
    for (let m = SALON.open * 60; m <= last; m += SALON.step) {
      const start = m, end = m + svc.dur;
      const t = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      // a staff member is free if no booked appt of theirs overlaps [start,end)
      const free = pool.some((stf) => {
        if (!stf) return false;
        return !booked.some((a) => {
          if (a.staffId !== stf.id) return false;
          const bs = toMin(a.time), be = bs + (service(a.serviceId)?.dur || 30);
          return start < be && bs < end;
        });
      });
      out.push({ time: t, available: free });
    }
    return out;
  }

  /* ---------- seed: realistic "today" so the dashboard is alive ---------- */
  function seed() {
    const today = todayStr();
    const t = (h, m) => `${pad(h)}:${pad(m)}`;
    const nowH = new Date().getHours();
    const list = [
      { name: 'ريم خالد',   phone: '0791112233', s: 'color',   st: 'lina',  h: 10, m: 0  },
      { name: 'دارين سامي', phone: '0792223344', s: 'cut',     st: 'noor',  h: 11, m: 0  },
      { name: 'هلا منصور',  phone: '0793334455', s: 'mani',    st: 'rahaf', h: 11, m: 30 },
      { name: 'تالا عماد',  phone: '0794445566', s: 'makeup',  st: 'salma', h: 13, m: 0  },
      { name: 'لين فادي',   phone: '0795556677', s: 'blow',    st: 'noor',  h: 14, m: 30 },
      { name: 'جنى ربيع',   phone: '0796667788', s: 'facial',  st: 'rahaf', h: 16, m: 0  },
      { name: 'سيرين وليد', phone: '0797778899', s: 'keratin', st: 'noor',  h: 17, m: 0  },
      { name: 'مايا نزار',  phone: '0798889900', s: 'cut',     st: 'lina',  h: 18, m: 30 },
    ];
    // a couple for tomorrow too
    const tmrw = new Date(); tmrw.setDate(tmrw.getDate() + 1);
    const tomorrow = dateStr(tmrw);
    const future = [
      { name: 'ديما عوني',  phone: '0790001122', s: 'color',  st: 'lina',  h: 12, m: 0 },
      { name: 'رزان سمير',  phone: '0790112233', s: 'pedi',   st: 'rahaf', h: 15, m: 0 },
    ];

    let i = 0;
    const mk = (o, date, status) => ({
      id: 'seed' + (i++), date, time: t(o.h, o.m), serviceId: o.s, staffId: o.st,
      clientName: o.name, clientPhone: o.phone, status, createdAt: today + 'T08:00:00',
    });

    return [
      ...list.map((o) => {
        let status = 'confirmed';
        if (o.h < nowH - 1) status = (o.name === 'هلا منصور') ? 'noshow' : 'done';
        return mk(o, today, status);
      }),
      ...future.map((o) => mk(o, tomorrow, 'confirmed')),
    ];
  }

  /* inline SVG glyphs (line style, currentColor) */
  const GLYPHS = {
    cut:   '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="8.5" y1="8" x2="21" y2="20"/><line x1="8.5" y1="16" x2="21" y2="4"/>',
    drop:  '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
    wind:  '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h8a2.5 2.5 0 1 1-2.5 2.5"/>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    star:  '<path d="M12 3l2.6 5.6L21 9.3l-4.5 4.2L17.8 21 12 17.6 6.2 21l1.3-7.5L3 9.3l6.4-.7z"/>',
    hand:  '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V6a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2.2L4.5 13a1.6 1.6 0 0 1 2.6-1.8L8 12"/>',
    leaf:  '<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19c3-3 6-5 10-7"/>',
    face:  '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/>',
  };
  function glyph(id, size) {
    size = size || 22;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[id] || GLYPHS.star}</svg>`;
  }

  return {
    SALON, SERVICES, STAFF,
    todayStr, dateStr, longDate, time12, addMin, jod, intl,
    DAYS, DAYS_S, MONTHS, parseDate,
    service, staff, staffFor, slots,
    getState, appointments, add, setStatus, remove,
    glyph,
  };
})();
