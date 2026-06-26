/* ===========================================================
   موعِد · Maw3id — client booking flow
   =========================================================== */
(function () {
  const stage   = document.getElementById('stage');
  const stepsEl = document.getElementById('steps');
  const footnav = document.getElementById('footnav');
  const backBtn = document.getElementById('backBtn');
  const nextBtn = document.getElementById('nextBtn');
  const sumLine = document.getElementById('sumLine');

  document.getElementById('salonName').textContent = M.SALON.name;
  document.getElementById('salonArea').textContent = M.SALON.area;
  document.getElementById('salonMark').textContent = M.SALON.name.replace('صالون', '').trim().charAt(0) || 'ن';
  document.title = `احجزي موعدك · ${M.SALON.name}`;

  const STEP_LABELS = ['الخدمة', 'الخبيرة', 'الموعد', 'بياناتك'];
  const state = { step: 0, serviceId: null, staffId: null, date: M.todayStr(), time: null, name: '', phone: '' };

  /* ---------- progress bar ---------- */
  function renderSteps() {
    stepsEl.innerHTML = STEP_LABELS.map((lab, i) => {
      const cls = i < state.step ? 'done' : i === state.step ? 'on' : '';
      return `<div class="st ${cls}"><div class="bar"><i></i></div><div class="lab">${lab}</div></div>`;
    }).join('');
  }

  /* ---------- step validity ---------- */
  function valid() {
    if (state.step === 0) return !!state.serviceId;
    if (state.step === 1) return !!state.staffId;
    if (state.step === 2) return !!state.time;
    if (state.step === 3) return state.name.trim().length > 1 && M.intl(state.phone).length >= 11;
    return false;
  }

  function syncFoot() {
    nextBtn.disabled = !valid();
    nextBtn.textContent = state.step === 3 ? 'تأكيد الحجز ✓' : 'التالي ←';
    backBtn.style.visibility = state.step === 0 ? 'hidden' : 'visible';
    const svc = M.service(state.serviceId);
    if (svc) sumLine.innerHTML = `<b>${svc.name}</b> · <span class="pz">${M.jod(svc.price)}</span>`;
    else sumLine.textContent = 'اختاري خدمة للبدء';
  }

  /* ---------- renderers ---------- */
  function render() {
    renderSteps();
    footnav.hidden = false;
    if (state.step === 0) renderService();
    if (state.step === 1) renderStaff();
    if (state.step === 2) renderWhen();
    if (state.step === 3) renderDetails();
    syncFoot();
  }

  function renderService() {
    stage.innerHTML = `
      <div class="stepwrap">
        <h2 class="step-title">أي خدمة تودّين؟</h2>
        <p class="step-sub">اختاري الخدمة وسنعرض لكِ الخبيرات والأوقات المتاحة.</p>
        <div class="opt-grid">
          ${M.SERVICES.map((s) => `
            <button class="opt ${state.serviceId === s.id ? 'sel' : ''}" data-id="${s.id}">
              <span class="ic">${M.glyph(s.glyph, 22)}</span>
              <span class="body"><span class="nm">${s.name}</span><span class="mt">${s.dur} دقيقة</span></span>
              <span class="price">${M.jod(s.price)}</span>
            </button>`).join('')}
        </div>
      </div>`;
    stage.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      state.serviceId = b.dataset.id;
      // reset downstream choices that may no longer be valid
      const ok = M.staffFor(state.serviceId).some((s) => s.id === state.staffId);
      if (!ok) state.staffId = null;
      state.time = null;
      render();
    });
  }

  function renderStaff() {
    const pool = M.staffFor(state.serviceId);
    stage.innerHTML = `
      <div class="stepwrap">
        <h2 class="step-title">مع مَن تحبّين؟</h2>
        <p class="step-sub">اختاري الخبيرة، أو دعينا نختار أول متاحة.</p>
        <div class="opt-grid">
          <button class="opt ${state.staffId === 'any' ? 'sel' : ''}" data-id="any">
            <span class="ic">${M.glyph('spark', 22)}</span>
            <span class="body"><span class="nm">أي خبيرة متاحة</span><span class="mt">أسرع موعد ممكن</span></span>
          </button>
          ${pool.map((s) => `
            <button class="opt ${state.staffId === s.id ? 'sel' : ''}" data-id="${s.id}">
              <span class="av" style="background:hsl(${s.hue} 46% 52%)">${s.name.charAt(0)}</span>
              <span class="body"><span class="nm">${s.name}</span><span class="mt">${s.role}</span></span>
            </button>`).join('')}
        </div>
      </div>`;
    stage.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      state.staffId = b.dataset.id;
      state.time = null;
      render();
    });
  }

  function renderWhen() {
    // 14-day date strip
    const days = [];
    const base = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(base); d.setDate(base.getDate() + i);
      days.push(d);
    }
    const staffId = state.staffId === 'any' ? null : state.staffId;
    const slots = M.slots(state.date, state.serviceId, staffId);
    const anyOpen = slots.some((s) => s.available);

    stage.innerHTML = `
      <div class="stepwrap">
        <h2 class="step-title">اختاري اليوم والوقت</h2>
        <p class="step-sub">المواعيد بتوقيت الصالون · ${M.SALON.open}:00 – ${M.SALON.close}:00</p>
        <div class="datestrip">
          ${days.map((d) => {
            const ds = M.dateStr(d);
            return `<div class="day ${state.date === ds ? 'sel' : ''}" data-d="${ds}">
              <div class="dn">${M.DAYS_S[d.getDay()]}</div>
              <div class="dd">${d.getDate()}</div>
              <div class="dm">${M.MONTHS[d.getMonth()].split(' ')[0]}</div>
            </div>`;
          }).join('')}
        </div>
        <div class="slot-grid">
          ${anyOpen ? slots.map((s) => `
            <button class="slot ${!s.available ? 'off' : ''} ${state.time === s.time ? 'sel' : ''}" data-t="${s.time}" ${!s.available ? 'disabled' : ''}>
              ${M.time12(s.time)}
            </button>`).join('')
            : '<div class="slot-empty" style="grid-column:1/-1">لا مواعيد متاحة في هذا اليوم — جرّبي يوماً آخر.</div>'}
        </div>
      </div>`;

    stage.querySelectorAll('.day').forEach((b) => b.onclick = () => {
      state.date = b.dataset.d; state.time = null; render();
    });
    stage.querySelectorAll('.slot:not(.off)').forEach((b) => b.onclick = () => {
      state.time = b.dataset.t; render();
    });
  }

  function renderDetails() {
    const svc = M.service(state.serviceId);
    const stf = state.staffId === 'any' ? { name: 'أول خبيرة متاحة' } : M.staff(state.staffId);
    stage.innerHTML = `
      <div class="stepwrap">
        <h2 class="step-title">آخر خطوة — بياناتك</h2>
        <p class="step-sub">سنرسل لكِ تأكيداً وتذكيراً على الواتساب.</p>
        <div class="recap">
          <div class="rl"><span>الخدمة</span><span>${svc.name}</span></div>
          <div class="rl"><span>الخبيرة</span><span>${stf.name}</span></div>
          <div class="rl"><span>الموعد</span><span>${M.longDate(state.date)} · ${M.time12(state.time)}</span></div>
          <div class="rl total"><span>المجموع</span><span>${M.jod(svc.price)}</span></div>
        </div>
        <div class="field">
          <label>الاسم</label>
          <input id="fName" type="text" placeholder="اسمك الكريم" value="${state.name}" autocomplete="name" />
        </div>
        <div class="field">
          <label>رقم الواتساب</label>
          <input id="fPhone" type="tel" inputmode="tel" placeholder="07X XXX XXXX" value="${state.phone}" autocomplete="tel" dir="ltr" style="text-align:right" />
        </div>
      </div>`;
    const nm = document.getElementById('fName');
    const ph = document.getElementById('fPhone');
    nm.oninput = () => { state.name = nm.value; syncFoot(); };
    ph.oninput = () => { state.phone = ph.value; syncFoot(); };
  }

  /* ---------- confirmation ---------- */
  function confirmBooking() {
    const appt = M.add({
      date: state.date, time: state.time,
      serviceId: state.serviceId,
      staffId: state.staffId === 'any' ? autoStaff() : state.staffId,
      clientName: state.name.trim(), clientPhone: state.phone.trim(),
      status: 'confirmed',
    });
    const svc = M.service(appt.serviceId);
    const stf = M.staff(appt.staffId);
    footnav.hidden = true;
    stepsEl.innerHTML = '';
    const waMsg = encodeURIComponent(
      `مرحباً ${M.SALON.name} 🌸 أكّدت حجزي:\n${svc.name} مع ${stf.name}\n${M.longDate(appt.date)} الساعة ${M.time12(appt.time)}`
    );
    stage.innerHTML = `
      <div class="confirm">
        <div class="seal">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
        </div>
        <h2>تم تأكيد حجزك!</h2>
        <p class="ptag">نراكِ في ${M.SALON.name} 🌸</p>
        <div class="ticket recap">
          <div class="rl"><span>الخدمة</span><span>${svc.name}</span></div>
          <div class="rl"><span>الخبيرة</span><span>${stf.name}</span></div>
          <div class="rl"><span>الموعد</span><span>${M.longDate(appt.date)} · ${M.time12(appt.time)}</span></div>
          <div class="rl"><span>الاسم</span><span>${appt.clientName}</span></div>
          <div class="rl total"><span>المجموع</span><span>${M.jod(svc.price)}</span></div>
        </div>
        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:24px">
          <a class="btn wa" href="https://wa.me/${M.intl(M.SALON.phone)}?text=${waMsg}" target="_blank" rel="noopener">
            ${waIcon()} تأكيد عبر واتساب
          </a>
          <a class="btn ghost" href="booking.html">حجز موعد آخر</a>
        </div>
        <p class="muted" style="font-size:12.5px; margin-top:22px">سيظهر هذا الحجز الآن في لوحة تحكم الصالون مباشرةً.</p>
        <p style="margin-top:6px"><a class="gold-text" style="font-weight:700; font-size:13.5px" href="dashboard.html">شاهدي لوحة التحكم ←</a></p>
      </div>`;
  }

  function autoStaff() {
    const staffId = null;
    const pool = M.staffFor(state.serviceId);
    // pick first staff with this slot free
    const booked = M.appointments().filter((a) => a.date === state.date && (a.status === 'confirmed' || a.status === 'done'));
    const found = pool.find((stf) => !booked.some((a) => a.staffId === stf.id && a.time === state.time));
    return (found || pool[0]).id;
  }

  function waIcon() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/></svg>';
  }

  /* ---------- nav ---------- */
  nextBtn.onclick = () => {
    if (!valid()) return;
    if (state.step === 3) { confirmBooking(); return; }
    state.step++;
    render();
  };
  backBtn.onclick = () => { if (state.step > 0) { state.step--; render(); } };

  render();
})();
