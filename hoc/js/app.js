// Ứng dụng học: đăng nhập, lộ trình, bài học, viết bài, xem phản hồi.
import * as api from './api.js';
import { $, $$, esc, rich, corrected, countWords, fmtDate, fmtSecs, toast, errMsg, pkgLabel, STAGES, KIND, CRITERIA, avgScore, STATUS } from './util.js';
import { blockHTML, bindBlocks, promptHTML } from './render.js';
import { SITE_NAME, TEACHER_NAME, CONTACT_EMAIL, LANDING_URL } from './config.js';
import { teacherRoute } from './teacher.js';

export const S = { session: null, user: null, profile: null, lessons: [], progress: new Set(), reviewsLeft: 0, recovery: false };
const view = () => $('#view');
const isTeacher = () => S.profile?.role === 'teacher';
const expired = () => !isTeacher() && S.profile?.expires_at && new Date(S.profile.expires_at) < new Date();

export function setView(html) { view().innerHTML = html; window.scrollTo(0, 0); }
export function loading() { setView('<div class="loading"><span class="spinner"></span> Đang tải…</div>'); }

// ---------------- Khởi động ----------------
async function boot() {
  if (!api.configured) {
    setView(`<div class="card narrow"><h2>Chưa kết nối máy chủ</h2><p>Mở tệp <code>js/config.js</code> và điền địa chỉ, khoá Supabase theo hướng dẫn trong <code>HUONG-DAN.md</code>.</p></div>`);
    return;
  }
  api.onAuth(async (event, session) => {
    if (event === 'PASSWORD_RECOVERY') { S.recovery = true; S.session = session; renderRecovery(); return; }
    if (event === 'SIGNED_OUT') { Object.assign(S, { session: null, user: null, profile: null }); renderNav(); route(); }
  });
  try { S.session = await api.getSession(); } catch (e) { toast(errMsg(e), 'err'); }
  if (S.recovery) return;
  await afterLogin();
  window.addEventListener('hashchange', route);
}

async function afterLogin() {
  S.user = S.session?.user || null;
  if (S.user) {
    try {
      S.profile = await api.getMyProfile(S.user.id);
      if (S.profile && !isTeacher()) {
        const [prog, left] = await Promise.all([api.listProgress(S.user.id), api.reviewsLeft()]);
        S.progress = new Set(prog.map((p) => p.lesson_id));
        S.reviewsLeft = left;
      }
    } catch (e) { toast(errMsg(e), 'err'); }
  }
  renderNav();
  route();
}

export function renderNav() {
  const nav = $('#nav'), box = $('#userbox');
  if (!S.profile) { nav.innerHTML = ''; box.innerHTML = `<a class="btn small ghost" href="${LANDING_URL}">Trang giới thiệu</a>`; return; }
  const items = isTeacher()
    ? [['#/t', 'Bài cần chấm'], ['#/t/students', 'Học viên'], ['#/t/codes', 'Mã tham gia'], ['#/t/lessons', 'Bài học'], ['#/path', 'Xem lộ trình']]
    : [['#/', 'Tổng quan'], ['#/path', 'Lộ trình'], ['#/my', 'Bài viết của tôi'], ['#/account', 'Tài khoản']];
  nav.innerHTML = `<div class="nav-inner">${items.map(([h, t]) => `<a href="${h}" data-h="${h}">${t}</a>`).join('')}</div>`;
  box.innerHTML = `<span class="who">${esc(S.profile.full_name || S.user.email)}</span><button class="btn small ghost" id="logout">Đăng xuất</button>`;
  $('#logout').onclick = async () => { await api.signOut(); location.hash = '#/'; };
  markNav();
}
function markNav() {
  const h = location.hash || '#/';
  $$('#nav a').forEach((a) => a.classList.toggle('active', h === a.dataset.h || (a.dataset.h !== '#/' && a.dataset.h !== '#/t' && h.startsWith(a.dataset.h))));
}

async function route() {
  markNav();
  if (S.recovery) return;
  if (!S.profile) return renderAuth();
  const h = (location.hash || '#/').slice(1);
  const parts = h.split('/').filter(Boolean);
  try {
    if (parts[0] === 't') { if (!isTeacher()) { location.hash = '#/'; return; } return await teacherRoute(parts.slice(1)); }
    if (parts[0] === 'path') return await renderPath();
    if (parts[0] === 'lesson' && parts[1]) return await renderLesson(parts[1]);
    if (parts[0] === 'my') return await renderMySubs();
    if (parts[0] === 'sub' && parts[1]) return await renderSub(parts[1]);
    if (parts[0] === 'account') return renderAccount();
    if (isTeacher()) { location.hash = '#/t'; return; }
    return await renderDashboard();
  } catch (e) {
    console.error(e);
    setView(`<div class="card narrow"><h2>Có lỗi</h2><p>${esc(errMsg(e))}</p><p><a href="#/">Về trang chính</a></p></div>`);
  }
}

// ---------------- Đăng nhập / đăng ký ----------------
function renderAuth() {
  const code = new URLSearchParams(location.search).get('code') || '';
  setView(`<div class="auth">
    <div class="auth-intro">
      <p class="eyebrow">${esc(SITE_NAME)}</p>
      <h1>Luyện viết VSTEP B1–B2</h1>
      <p>Trang học dành cho học viên đã đăng ký khóa học của ${esc(TEACHER_NAME)}. Bạn cần <b>mã tham gia</b> do giảng viên gửi để tạo tài khoản.</p>
      <p class="small muted">Chưa có mã? <a href="${LANDING_URL}#register">Đăng ký khóa học</a> hoặc liên hệ <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
    </div>
    <div class="card auth-card">
      <div class="tabs"><button class="tab ${code ? '' : 'on'}" data-tab="in">Đăng nhập</button><button class="tab ${code ? 'on' : ''}" data-tab="up">Tạo tài khoản bằng mã</button></div>
      <form id="f-in" class="form" ${code ? 'hidden' : ''}>
        <label>Email<input type="email" name="email" required autocomplete="email"></label>
        <label>Mật khẩu<input type="password" name="pw" required autocomplete="current-password"></label>
        <button class="btn red">Đăng nhập</button>
        <button type="button" class="linkbtn" id="forgot">Quên mật khẩu?</button>
      </form>
      <form id="f-code" class="form" ${code ? '' : 'hidden'}>
        <label>Mã tham gia<input name="code" required value="${esc(code)}" placeholder="VW-XXXX-XXXX" autocapitalize="characters"></label>
        <button class="btn dark">Kiểm tra mã</button>
      </form>
      <form id="f-up" class="form" hidden>
        <p class="okbox" id="pkg-info"></p>
        <label>Họ và tên<input name="name" required maxlength="120" autocomplete="name"></label>
        <label>Email<input type="email" name="email" required autocomplete="email"></label>
        <label>Mật khẩu (ít nhất 8 ký tự)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>
        <label>Mục tiêu của bạn<select name="goal"><option value="B1">B1 (Bậc 3)</option><option value="B2">B2 (Bậc 4)</option></select></label>
        <button class="btn red">Tạo tài khoản</button>
      </form>
    </div></div>`);
  const fin = $('#f-in'), fcode = $('#f-code'), fup = $('#f-up');
  $$('.tab').forEach((t) => t.onclick = () => {
    $$('.tab').forEach((x) => x.classList.toggle('on', x === t));
    fin.hidden = t.dataset.tab !== 'in'; fcode.hidden = t.dataset.tab !== 'up'; fup.hidden = true;
  });
  fin.onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    try { const r = await api.signIn(f.email.value.trim(), f.pw.value); S.session = r.session; await afterLogin(); }
    catch (err) { toast(errMsg(err), 'err'); }
  };
  $('#forgot').onclick = async () => {
    const email = fin.email.value.trim() || prompt('Nhập email đã dùng để đăng ký:');
    if (!email) return;
    try { await api.sendReset(email); toast('Đã gửi email đặt lại mật khẩu (nếu email có tài khoản). Nếu không nhận được, hãy nhắn giảng viên.'); }
    catch (err) { toast(errMsg(err), 'err'); }
  };
  let theCode = '';
  fcode.onsubmit = async (e) => {
    e.preventDefault();
    theCode = e.target.code.value.trim().toUpperCase();
    try {
      const r = await api.checkCode(theCode);
      if (!r?.ok) { toast('Mã không hợp lệ, đã hết hạn hoặc đã dùng hết lượt.', 'err'); return; }
      $('#pkg-info').innerHTML = r.role === 'teacher' ? 'Mã hợp lệ: <b>tài khoản giáo viên</b>.' : `Mã hợp lệ · Gói học: <b>${esc(pkgLabel(r.package))}</b>`;
      fcode.hidden = true; fup.hidden = false; fup.name.focus();
    } catch (err) { toast(errMsg(err), 'err'); }
  };
  fup.onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    try {
      const r = await api.signUp({ email: f.email.value.trim(), password: f.pw.value, fullName: f.name.value.trim(), code: theCode, goal: f.goal.value });
      if (!r.session) { toast('Đã tạo tài khoản. Hãy mở email để xác nhận rồi đăng nhập.'); return; }
      S.session = r.session; history.replaceState(null, '', location.pathname + '#/');
      await afterLogin(); toast('Chào mừng bạn đến với khóa học!');
    } catch (err) { toast(errMsg(err), 'err'); }
  };
}

function renderRecovery() {
  setView(`<div class="card narrow"><h2>Đặt mật khẩu mới</h2><form id="f-rec" class="form">
    <label>Mật khẩu mới (ít nhất 8 ký tự)<input type="password" name="pw" minlength="8" required></label>
    <button class="btn red">Lưu mật khẩu</button></form></div>`);
  $('#f-rec').onsubmit = async (e) => {
    e.preventDefault();
    try { await api.updatePassword(e.target.pw.value); S.recovery = false; toast('Đã đổi mật khẩu.'); history.replaceState(null, '', location.pathname + '#/'); await afterLogin(); }
    catch (err) { toast(errMsg(err), 'err'); }
  };
}

// ---------------- Học viên ----------------
async function ensureLessons() { S.lessons = await api.listLessons(); return S.lessons; }

function expiredBox() {
  return `<div class="card warn">Quyền học của bạn đã hết hạn ngày ${fmtDate(S.profile.expires_at, false)}. Bài viết và phản hồi cũ vẫn xem được. Để gia hạn, liên hệ <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</div>`;
}

async function renderDashboard() {
  loading();
  const [lessons, subs] = await Promise.all([ensureLessons(), api.listMySubs(S.user.id)]);
  const p = S.profile;
  const core = lessons.filter((l) => l.stage <= 4);
  const next = core.find((l) => !S.progress.has(l.id));
  const newFb = subs.filter((s) => s.feedback?.released && !s.feedback.seen_at);
  const stageBars = [1, 2, 3, 4].map((st) => {
    const ls = core.filter((l) => l.stage === st); const done = ls.filter((l) => S.progress.has(l.id)).length;
    const pct = ls.length ? Math.round((done / ls.length) * 100) : 0;
    return `<div class="stagebar"><div class="row between"><span>${STAGES[st].name}</span><span class="small muted">${done}/${ls.length}</span></div><div class="bar"><span style="width:${pct}%"></span></div></div>`;
  }).join('');
  setView(`
    ${expired() ? expiredBox() : ''}
    <div class="hello"><div><p class="eyebrow">Xin chào</p><h1>${esc(p.full_name || 'bạn')}</h1>
      <p class="muted">Mục tiêu <b>${esc(p.goal)}</b> · Gói <b>${esc(pkgLabel(p.package))}</b>${p.expires_at ? ` · học đến ${fmtDate(p.expires_at, false)}` : ''}</p></div>
      <div class="stat-big"><b>${S.reviewsLeft}</b><span>lượt chấm bài còn lại</span></div></div>
    ${newFb.length ? `<div class="card okbox"><b>Bạn có ${newFb.length} bài mới được chấm.</b> ${newFb.slice(0, 3).map((s) => `<a href="#/sub/${s.id}">${esc(s.task_label)}</a>`).join(' · ')}</div>` : ''}
    <div class="grid2">
      <div class="card"><h2>Tiến độ</h2>${stageBars}
        ${next ? `<a class="btn red" href="#/lesson/${next.id}">Học tiếp: ${esc(next.title)}</a>` : '<p>Bạn đã hoàn thành lộ trình. Hãy luyện thêm ở Ngân hàng đề.</p>'}</div>
      <div class="card"><h2>Bài viết gần đây</h2>
        ${subs.length ? `<ul class="plain">${subs.slice(0, 5).map((s) => `<li><a href="#/sub/${s.id}">${esc(s.task_label || 'Bài viết')}</a> <span class="st ${s.status}">${STATUS[s.status]}</span></li>`).join('')}</ul><a href="#/my">Xem tất cả</a>` : '<p class="muted">Chưa có bài viết nào. Bắt đầu với bài viết đầu vào ở Chặng 1.</p>'}</div>
    </div>
    <div class="card tip"><b>Cách học hiệu quả:</b> mỗi tuần học 1–2 bài trong lộ trình, viết ít nhất 1 bài có bấm giờ, đọc kỹ phản hồi rồi viết lại câu bị sửa. ${S.reviewsLeft ? 'Hãy dùng lượt chấm cho những bài bạn đã tự soát lỗi kỹ.' : 'Gói của bạn không có lượt chấm: hãy tự chấm bằng bảng kiểm tra cuối mỗi bài.'}</div>`);
}

async function renderPath() {
  loading();
  const lessons = await ensureLessons();
  const by = {};
  for (const l of lessons) (by[l.stage] ||= []).push(l);
  setView(`<h1>Lộ trình học</h1>
    ${isTeacher() ? '<p class="okbox">Cô đang xem lộ trình như học viên (gồm cả bài nháp, có nhãn trạng thái).</p>' : ''}
    ${expired() ? expiredBox() : ''}
    ${Object.keys(by).sort().map((st) => `<section class="stage"><h2>${esc(STAGES[st]?.name || 'Chặng ' + st)}</h2>
      <div class="lessons">${by[st].map((l) => `<a class="lcard ${S.progress.has(l.id) ? 'done' : ''}" href="#/lesson/${l.id}">
        <span class="kind ${l.kind}">${KIND[l.kind] || ''}${l.task ? ` · ${l.task === 'both' ? 'Task 1 + 2' : l.task.toUpperCase()}` : ''}</span>
        <b>${esc(l.title)}</b><span class="small muted">${esc(l.summary)}</span>
        ${isTeacher() && l.status !== 'published' ? `<span class="st draft">${l.status === 'draft' ? 'Nháp' : 'Đã gỡ'}</span>` : ''}
        ${S.progress.has(l.id) ? '<span class="tick">✓ Đã học</span>' : ''}</a>`).join('')}</div></section>`).join('') || '<p>Chưa có bài học nào được mở.</p>'}`);
}

// ---------- Bài học + khối viết ----------
const draftKey = (lessonId, key) => `vw:${S.user.id}:${lessonId}:${key}`;
const loadDraft = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const saveLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bộ nhớ đầy */ } };

async function renderLesson(id) {
  loading();
  const [lesson, subs] = await Promise.all([api.getLesson(id), isTeacher() ? [] : api.listMySubs(S.user.id)]);
  if (!lesson) { setView('<div class="card narrow"><p>Không tìm thấy bài học, hoặc bài chưa được mở.</p><a href="#/path">Về lộ trình</a></div>'); return; }
  if (!S.lessons.length) await ensureLessons();
  const blocks = lesson.content?.blocks || [];
  const mySubs = subs.filter((s) => s.lesson_id === lesson.id);
  const writeHTML = (b) => {
    const prev = mySubs.filter((s) => s.prompt?.key === b.key);
    return `<section class="blk write" data-key="${esc(b.key)}">
      <h3>${esc(b.title || 'Luyện viết')}</h3>${promptHTML(b)}
      ${prev.length ? `<p class="small">Bài đã làm: ${prev.map((s) => `<a href="#/sub/${s.id}">${fmtDate(s.updated_at, false)} · ${STATUS[s.status]}</a>`).join(' · ')}</p>` : ''}
      ${isTeacher() ? '' : `<div class="wbox" hidden></div><button class="btn dark" data-start>${loadDraft(draftKey(lesson.id, b.key)).body ? 'Viết tiếp bản nháp' : 'Bắt đầu viết'}</button>`}
    </section>`;
  };
  const idx = S.lessons.findIndex((l) => l.id === lesson.id);
  const nextL = S.lessons[idx + 1];
  setView(`<p class="crumb"><a href="#/path">Lộ trình</a> › ${esc(STAGES[lesson.stage]?.short || '')}</p>
    <h1>${esc(lesson.title)}</h1>${lesson.summary ? `<p class="lead">${esc(lesson.summary)}</p>` : ''}
    ${expired() ? expiredBox() : ''}
    <div class="lesson">${blocks.map((b) => blockHTML(b, { writeHTML })).join('')}</div>
    <div class="lesson-end">
      ${isTeacher() ? `<a class="btn" href="#/t/lesson/${lesson.id}">Sửa bài này</a>` : `<label class="donechk"><input type="checkbox" id="done" ${S.progress.has(lesson.id) ? 'checked' : ''}> Tôi đã học xong bài này</label>`}
      ${nextL ? `<a class="btn red" href="#/lesson/${nextL.id}">Bài tiếp: ${esc(nextL.title)} →</a>` : ''}
    </div>`);
  bindBlocks(view());
  const done = $('#done');
  if (done) done.onchange = async () => {
    try { await api.setDone(S.user.id, lesson.id, done.checked); done.checked ? S.progress.add(lesson.id) : S.progress.delete(lesson.id); toast(done.checked ? 'Đã đánh dấu hoàn thành.' : 'Đã bỏ đánh dấu.'); }
    catch (e) { done.checked = !done.checked; toast(errMsg(e), 'err'); }
  };
  $$('.blk.write').forEach((sec) => {
    const b = blocks.find((x) => x.type === 'write' && x.key === sec.dataset.key);
    const btn = sec.querySelector('[data-start]');
    if (btn) btn.onclick = () => { btn.remove(); openWriter(sec.querySelector('.wbox'), lesson, b); };
  });
}

function openWriter(box, lesson, b) {
  const k = draftKey(lesson.id, b.key);
  const d = loadDraft(k);
  let secs = d.secs || 0, timer = null, subId = d.subId || null;
  const limit = (b.minutes || 0) * 60;
  box.hidden = false;
  box.innerHTML = `<div class="wtools"><span class="timer" title="Thời gian còn lại">${limit ? fmtSecs(limit - secs) : fmtSecs(secs)}</span>
      <button class="btn small ghost" data-pause>Tạm dừng</button>
      <span class="wc"><b>0</b> / ${b.min || 0} từ</span></div>
    <textarea class="essay-in" spellcheck="false" placeholder="Viết bài của bạn ở đây…">${esc(d.body || '')}</textarea>
    <p class="small muted">Bản nháp tự lưu trên máy này. Tắt kiểm tra chính tả để luyện như thi thật.</p>
    <div class="row wrap">
      <button class="btn dark" data-save>Lưu bài</button>
      ${S.reviewsLeft > 0 ? `<button class="btn red" data-submit>Nộp để giảng viên chấm (còn ${S.reviewsLeft} lượt)</button>` : '<span class="small muted">Gói của bạn đã hết lượt chấm: hãy lưu bài và tự chấm bằng bảng kiểm tra.</span>'}
    </div>`;
  const ta = box.querySelector('textarea'), tEl = box.querySelector('.timer'), wc = box.querySelector('.wc b'), pause = box.querySelector('[data-pause]');
  const upd = () => {
    const n = countWords(ta.value); wc.textContent = n; wc.parentElement.classList.toggle('ok', n >= (b.min || 0));
    saveLocal(k, { body: ta.value, secs, subId });
  };
  const tick = () => { secs++; tEl.textContent = limit ? fmtSecs(limit - secs) : fmtSecs(secs); tEl.classList.toggle('over', limit && secs > limit); tEl.classList.toggle('near', limit && secs > limit - 300 && secs <= limit); if (secs % 15 === 0) upd(); };
  const start = () => { if (!timer) { timer = setInterval(tick, 1000); pause.textContent = 'Tạm dừng'; } };
  const stop = () => { clearInterval(timer); timer = null; pause.textContent = 'Tiếp tục'; };
  pause.onclick = () => (timer ? stop() : start());
  ta.addEventListener('input', upd);
  ta.addEventListener('paste', () => toast('Lưu ý: hãy tự viết, không dán bài từ nguồn khác hoặc từ công cụ AI.', 'warn'));
  upd(); start(); ta.focus();
  window.addEventListener('hashchange', () => clearInterval(timer), { once: true });

  const save = async () => {
    const body = ta.value.trim();
    if (!body) { toast('Bài viết đang trống.', 'err'); return null; }
    const row = await api.saveDraft({ id: subId, userId: S.user.id, lessonId: lesson.id, task: b.task, taskLabel: `${lesson.title} – ${b.title || ''}`.trim(),
      prompt: { key: b.key, task: b.task, min: b.min, minutes: b.minutes, title: b.title, prompt: b.prompt }, body, wordCount: countWords(body), seconds: secs });
    subId = row.id; saveLocal(k, { body: ta.value, secs, subId });
    return row;
  };
  box.querySelector('[data-save]').onclick = async () => {
    try { if (await save()) toast('Đã lưu bài vào "Bài viết của tôi".'); }
    catch (e) { if (/row-level|not found|0 rows|JSON object requested/i.test(e.message || '')) { subId = null; try { await save(); toast('Đã lưu thành bài mới.'); return; } catch (e2) { e = e2; } } toast(errMsg(e), 'err'); }
  };
  const sub = box.querySelector('[data-submit]');
  if (sub) sub.onclick = async () => {
    const n = countWords(ta.value);
    if (n < (b.min || 0) && !confirm(`Bài mới có ${n} từ, chưa đủ ${b.min} từ theo yêu cầu. Vẫn nộp?`)) return;
    const note = prompt('Bạn muốn giảng viên chú ý điều gì? (có thể để trống)', '');
    if (note === null) return;
    try {
      stop();
      const row = await save(); if (!row) return;
      const r = await api.submitForReview(row.id, note);
      const msg = { ok: 'Đã nộp bài. Giảng viên sẽ chấm và phản hồi sớm.', no_quota: 'Bạn đã hết lượt chấm.', expired: 'Quyền học đã hết hạn.', already: 'Bài này đã được nộp trước đó.', too_short: 'Bài quá ngắn để chấm.' }[r] || r;
      if (r === 'ok') { localStorage.removeItem(k); S.reviewsLeft = Math.max(0, S.reviewsLeft - 1); toast(msg); location.hash = `#/sub/${row.id}`; }
      else toast(msg, 'err');
    } catch (e) { toast(errMsg(e), 'err'); }
  };
}

// ---------- Bài viết và phản hồi ----------
async function renderMySubs() {
  loading();
  const subs = await api.listMySubs(S.user.id);
  setView(`<h1>Bài viết của tôi</h1><p class="muted">Còn <b>${S.reviewsLeft}</b> lượt chấm. Bài "Đã lưu" là bài tự luyện, có thể mở lại để nộp chấm.</p>
    ${subs.length ? `<div class="tbl"><table><tr><th>Bài</th><th>Số từ</th><th>Trạng thái</th><th>Điểm</th><th>Cập nhật</th></tr>
    ${subs.map((s) => { const av = s.feedback?.released ? avgScore(s.feedback) : null; return `<tr><td><a href="#/sub/${s.id}">${esc(s.task_label || 'Bài viết')}</a></td><td>${s.word_count}</td>
      <td><span class="st ${s.status}">${STATUS[s.status]}</span>${s.feedback?.released && !s.feedback.seen_at ? ' <span class="badge">Mới</span>' : ''}</td><td>${av ?? ''}</td><td>${fmtDate(s.updated_at)}</td></tr>`; }).join('')}</table></div>`
      : '<p>Chưa có bài viết nào.</p>'}`);
}

export function feedbackHTML(s) {
  const f = s.feedback;
  if (!f || (!f.released && !isTeacher())) return s.status === 'submitted' ? '<div class="card tip">Bài đang chờ giảng viên chấm.</div>' : '';
  const av = avgScore(f);
  return `<section class="card fb"><h2>Phản hồi của giảng viên ${f.released ? '' : '<span class="st draft">Chưa gửi</span>'}</h2>
    <div class="scores">${CRITERIA.map((c) => `<div class="score"><b>${f[c.id] ?? '–'}</b><span>${c.vi}</span></div>`).join('')}<div class="score total"><b>${av ?? '–'}</b><span>Điểm luyện tập (/10)</span></div></div>
    ${CRITERIA.filter((c) => f[`${c.id}_comment`]).map((c) => `<p><b>${c.vi}:</b> ${esc(f[`${c.id}_comment`])}</p>`).join('')}
    ${f.corrected ? `<h3>Bài chữa</h3><p class="small muted"><del>gạch đỏ</del> là phần cần bỏ hoặc sửa, <ins>chữ xanh</ins> là cách viết đúng.</p><div class="essay corrected">${corrected(f.corrected)}</div>` : ''}
    ${f.strengths ? `<h3>Điểm mạnh</h3>${rich(f.strengths)}` : ''}
    ${f.improvements ? `<h3>Cần cải thiện</h3>${rich(f.improvements)}` : ''}
    <p class="small muted">Điểm luyện tập theo tiêu chí VSTEP, không phải kết quả thi chính thức.</p></section>`;
}

async function renderSub(id) {
  loading();
  const s = await api.getSub(id);
  if (!s) { setView('<div class="card narrow"><p>Không tìm thấy bài viết.</p></div>'); return; }
  const p = s.prompt || {};
  setView(`<p class="crumb"><a href="#/my">Bài viết của tôi</a></p>
    <h1>${esc(s.task_label || 'Bài viết')}</h1>
    <p class="muted"><span class="st ${s.status}">${STATUS[s.status]}</span> · ${s.word_count} từ${s.seconds_spent >= 60 ? ` · ${Math.round(s.seconds_spent / 60)} phút` : ''} · ${fmtDate(s.submitted_at || s.updated_at)}</p>
    ${feedbackHTML(s)}
    <details class="card" ${s.feedback?.released ? '' : 'open'}><summary><b>Đề bài</b></summary>${p.prompt ? promptHTML({ ...p, task: s.task }) : ''}</details>
    <section class="card"><h2>Bài của bạn</h2><div class="essay">${esc(s.body)}</div>${s.student_note ? `<p class="small"><b>Ghi chú gửi giảng viên:</b> ${esc(s.student_note)}</p>` : ''}</section>
    ${s.status === 'saved' && s.lesson_id ? `<div class="row wrap"><a class="btn dark" href="#/lesson/${s.lesson_id}">Mở lại bài học để viết tiếp hoặc nộp</a><button class="btn ghost" id="del">Xóa bài này</button></div>` : ''}`);
  if (s.feedback?.released && !s.feedback.seen_at) api.markSeen(s.feedback.id);
  const del = $('#del');
  if (del) del.onclick = async () => { if (!confirm('Xóa bài đã lưu này?')) return; try { await api.deleteSubmission(s.id); toast('Đã xóa.'); location.hash = '#/my'; } catch (e) { toast(errMsg(e), 'err'); } };
}

function renderAccount() {
  const p = S.profile;
  setView(`<h1>Tài khoản</h1><div class="grid2">
    <form class="card form" id="f-prof"><h2>Thông tin</h2>
      <label>Họ và tên<input name="name" value="${esc(p.full_name)}" required maxlength="120"></label>
      <label>Mục tiêu<select name="goal"><option ${p.goal === 'B1' ? 'selected' : ''}>B1</option><option ${p.goal === 'B2' ? 'selected' : ''}>B2</option></select></label>
      <p class="small muted">Email: ${esc(p.email)} · Gói: ${esc(pkgLabel(p.package))}${p.expires_at ? ` · Hết hạn ${fmtDate(p.expires_at, false)}` : ''}</p>
      <button class="btn dark">Lưu</button></form>
    <form class="card form" id="f-pw"><h2>Đổi mật khẩu</h2>
      <label>Mật khẩu mới (ít nhất 8 ký tự)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>
      <button class="btn dark">Đổi mật khẩu</button></form></div>`);
  $('#f-prof').onsubmit = async (e) => {
    e.preventDefault();
    try { await api.updateMyProfile(e.target.name.value, e.target.goal.value); S.profile = await api.getMyProfile(S.user.id); renderNav(); toast('Đã lưu.'); } catch (err) { toast(errMsg(err), 'err'); }
  };
  $('#f-pw').onsubmit = async (e) => {
    e.preventDefault();
    try { await api.updatePassword(e.target.pw.value); e.target.reset(); toast('Đã đổi mật khẩu.'); } catch (err) { toast(errMsg(err), 'err'); }
  };
}

boot();
