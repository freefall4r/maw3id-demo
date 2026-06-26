/* ===========================================================
   موعِد · Maw3id — owner dashboard
   =========================================================== */
(function () {
  const view    = document.getElementById('view');
  const statsEl = document.getElementById('stats');
  const tabsEl  = document.getElementById('tabs');

  document.getElementById('sName').textContent = M.SALON.name;
  document.getElementById('mark').textContent = M.SALON.name.replace('صالون', '').trim().charAt(0) || 'ن';
  document.getElementById('sToday').textContent = M.longDate(M.todayStr());
  document.title = `لوحة التحكم · ${M.SALON.name}`;

  let tab = 'today';
  let selDate = M.todayStr();

  const STATUS_AR = { confirmed: 'مؤكّد', done: 'تمّت', noshow: 'لم تحضر', cancelled: 'ملغى' };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  /* ---------- icons ---------- */
  const I = {
    wa:   '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/></svg>',
    check:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>',
    x:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    cal:  '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>',
  };

  /* ---------- stats ---------- */
  function renderStats() {
    const today = M.todayStr();
    const all = M.appointments().filter((a) => a.date === today && a.status !== 'cancelled');
    const upcoming = all.filter((a) => a.status === 'confirmed' && toMin(a.time) >= nowMin() - 30).length;
    const noshow = all.filter((a) => a.status === 'noshow').length;
    const finished = all.filter((a) => a.status === 'done' || a.status === 'noshow').length;
    const rate = finished ? Math.round((noshow / finished) * 100) : 0;
    const revenue = all.filter((a) => a.status !== 'noshow')
      .reduce((s, a) => s + (M.service(a.serviceId)?.price || 0), 0);

    const cards = [
      { k: 'مواعيد اليوم', v: all.length, glyph: 'cal' },
      { k: 'قادمة اليوم', v: upcoming, glyph: 'spark' },
      { k: 'نسبة الغياب', v: `${rate}<small>٪</small>`, glyph: 'face' },
      { k: 'دخل اليوم المتوقع', v: `${revenue}<small> د.أ</small>`, accent: true, glyph: 'star' },
    ];
    statsEl.innerHTML = cards.map((c) => `
      <div class="stat ${c.accent ? 'accent' : ''}">
        <div class="k">${c.k}</div>
        <div class="v">${c.v}</div>
      </div>`).join('');
  }

  /* ---------- today / day view ---------- */
  function renderToday() {
    const isToday = selDate === M.todayStr();
    const list = M.appointments()
      .filter((a) => a.date === selDate && a.status !== 'cancelled')
      .sort((a, b) => toMin(a.time) - toMin(b.time));

    view.innerHTML = `
      <div class="daynav">
        <button id="prevDay">›</button>
        <button id="nextDay">‹</button>
        <span class="lbl">${M.longDate(selDate)}</span>
        ${isToday ? '<span class="today-pill">اليوم</span>' : `<button class="btn ghost sm" id="goToday" style="padding:6px 12px">اليوم</button>`}
      </div>
      <div class="appts">
        ${list.length ? list.map(renderAppt).join('') : emptyState('لا مواعيد في هذا اليوم')}
      </div>`;

    document.getElementById('prevDay').onclick = () => { selDate = shiftDate(selDate, -1); renderToday(); };
    document.getElementById('nextDay').onclick = () => { selDate = shiftDate(selDate, 1); renderToday(); };
    const gt = document.getElementById('goToday'); if (gt) gt.onclick = () => { selDate = M.todayStr(); renderToday(); };
    bindApptActions();
  }

  function renderAppt(a) {
    const svc = M.service(a.serviceId), stf = M.staff(a.staffId);
    const past = a.date < M.todayStr() || (a.date === M.todayStr() && toMin(a.time) < nowMin());
    const showActions = a.status === 'confirmed';
    return `
      <div class="appt ${past && a.status === 'confirmed' ? 'past' : ''}" data-id="${a.id}">
        <div class="time">${M.time12(a.time)}</div>
        <div class="who2">
          <span class="av" style="background:hsl(${stf.hue} 46% 52%); width:40px;height:40px;font-size:16px">${a.clientName.charAt(0)}</span>
          <div>
            <div class="nm">${a.clientName}</div>
            <div class="mt">${svc.name} · ${stf.name}</div>
          </div>
        </div>
        <div class="svc"><span class="tag ${a.status}">${STATUS_AR[a.status]}</span></div>
        <div class="acts">
          <button class="iconbtn wa" data-act="wa" title="تذكير واتساب">${I.wa}</button>
          ${showActions ? `
            <button class="iconbtn done" data-act="done" title="حضرت">${I.check}</button>
            <button class="iconbtn no" data-act="noshow" title="لم تحضر">${I.x}</button>` : ''}
        </div>
      </div>`;
  }

  function bindApptActions() {
    view.querySelectorAll('.appt').forEach((row) => {
      const id = row.dataset.id;
      row.querySelectorAll('.iconbtn').forEach((b) => b.onclick = () => {
        const act = b.dataset.act;
        if (act === 'wa') return sendReminder(id);
        if (act === 'done') M.setStatus(id, 'done');
        if (act === 'noshow') M.setStatus(id, 'noshow');
        refresh();
      });
    });
  }

  /* the WhatsApp reminder — from the salon's OWN number, in Arabic, two-way */
  function sendReminder(id) {
    const a = M.appointments().find((x) => x.id === id);
    if (!a) return;
    const svc = M.service(a.serviceId), stf = M.staff(a.staffId);
    const msg = encodeURIComponent(
      `مرحباً ${a.clientName} 🌸\nتذكير بموعدك في ${M.SALON.name}:\n${svc.name} مع ${stf.name}\n${M.longDate(a.date)} الساعة ${M.time12(a.time)}\n\nلتعديل الموعد ردّي على هذه الرسالة. نراكِ قريباً 💕`
    );
    window.open(`https://wa.me/${M.intl(a.clientPhone)}?text=${msg}`, '_blank', 'noopener');
  }

  /* ---------- week view ---------- */
  function renderWeek() {
    const base = new Date();
    const days = [];
    for (let i = 0; i < 7; i++) { const d = new Date(base); d.setDate(base.getDate() + i); days.push(d); }
    const today = M.todayStr();
    view.innerHTML = `<div class="week">${days.map((d) => {
      const ds = M.dateStr(d);
      const items = M.appointments().filter((a) => a.date === ds && a.status !== 'cancelled')
        .sort((a, b) => toMin(a.time) - toMin(b.time));
      return `
        <div class="wday">
          <div class="h ${ds === today ? 'today' : ''}">
            <div class="dn">${M.DAYS_S[d.getDay()]}</div>
            <div class="dd">${d.getDate()}</div>
          </div>
          ${items.slice(0, 4).map((a) => `<div class="wpill"><b>${M.time12(a.time).replace(' ص', '').replace(' م', '')}</b> ${a.clientName.split(' ')[0]}</div>`).join('')}
          ${items.length > 4 ? `<div class="wcount">+${items.length - 4} أخرى</div>` : ''}
          ${items.length === 0 ? '<div class="wcount">—</div>' : ''}
        </div>`;
    }).join('')}</div>`;
  }

  /* ---------- clients view ---------- */
  function renderClients() {
    const map = {};
    M.appointments().forEach((a) => {
      if (a.status === 'cancelled') return;
      const key = a.clientPhone || a.clientName;
      if (!map[key]) map[key] = { name: a.clientName, phone: a.clientPhone, visits: 0, last: a.date, lastSvc: a.serviceId };
      map[key].visits++;
      if (a.date >= map[key].last) { map[key].last = a.date; map[key].lastSvc = a.serviceId; }
    });
    const clients = Object.values(map).sort((a, b) => b.visits - a.visits);
    view.innerHTML = clients.length ? `<div class="clients">${clients.map((c, i) => `
      <div class="client">
        <span class="av" style="background:hsl(${(i * 47) % 360} 42% 52%); width:42px;height:42px">${c.name.charAt(0)}</span>
        <div>
          <div class="nm">${c.name}</div>
          <div class="mt">${c.visits} ${c.visits === 1 ? 'زيارة' : 'زيارات'} · آخرها ${M.service(c.lastSvc)?.name || ''}</div>
        </div>
        <span class="spacer"></span>
        <a class="iconbtn wa" href="https://wa.me/${M.intl(c.phone)}" target="_blank" rel="noopener" title="مراسلة">${I.wa}</a>
      </div>`).join('')}</div>` : emptyState('لا عميلات بعد');
  }

  function emptyState(msg) {
    return `<div class="empty">${I.cal}<div>${msg}</div></div>`;
  }

  /* ---------- add-appointment modal ---------- */
  const overlay = document.getElementById('overlay');
  const mService = document.getElementById('mService');
  const mStaff = document.getElementById('mStaff');
  const mDate = document.getElementById('mDate');
  const mTime = document.getElementById('mTime');

  function openModal() {
    mService.innerHTML = M.SERVICES.map((s) => `<option value="${s.id}">${s.name} · ${M.jod(s.price)}</option>`).join('');
    mDate.value = selDate;
    document.getElementById('mName').value = '';
    document.getElementById('mPhone').value = '';
    fillStaff(); fillTimes();
    overlay.classList.add('on');
  }
  function closeModal() { overlay.classList.remove('on'); }

  function fillStaff() {
    const pool = M.staffFor(mService.value);
    mStaff.innerHTML = pool.map((s) => `<option value="${s.id}">${s.name} — ${s.role}</option>`).join('');
  }
  function fillTimes() {
    const slots = M.slots(mDate.value, mService.value, mStaff.value);
    const open = slots.filter((s) => s.available);
    mTime.innerHTML = open.length
      ? open.map((s) => `<option value="${s.time}">${M.time12(s.time)}</option>`).join('')
      : '<option value="">لا أوقات متاحة</option>';
  }

  mService.onchange = () => { fillStaff(); fillTimes(); };
  mStaff.onchange = fillTimes;
  mDate.onchange = fillTimes;

  document.getElementById('addBtn').onclick = openModal;
  document.getElementById('mCancel').onclick = closeModal;
  overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };
  document.getElementById('mSave').onclick = () => {
    const name = document.getElementById('mName').value.trim();
    const phone = document.getElementById('mPhone').value.trim();
    if (!name || !mTime.value) { return; }
    M.add({
      date: mDate.value, time: mTime.value,
      serviceId: mService.value, staffId: mStaff.value,
      clientName: name, clientPhone: phone, status: 'confirmed',
    });
    closeModal();
    if (tab !== 'today') { tab = 'today'; syncTabs(); }
    selDate = mDate.value;
    refresh();
  };

  /* ---------- tabs / refresh ---------- */
  function syncTabs() {
    tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.t === tab));
  }
  tabsEl.querySelectorAll('.tab').forEach((t) => t.onclick = () => { tab = t.dataset.t; syncTabs(); refresh(); });

  function refresh() {
    renderStats();
    if (tab === 'today') renderToday();
    if (tab === 'week') renderWeek();
    if (tab === 'clients') renderClients();
  }

  refresh();
})();
