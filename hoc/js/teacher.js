// Trang giáo viên: chấm bài, học viên, mã tham gia, bài học.
import * as api from './api.js';
import { $, $$, esc, rich, corrected, fmtDate, toLocalInput, fromLocalInput, toast, errMsg, PACKAGES, pkgLabel, STAGES, KIND, CRITERIA, avgScore, STATUS, lessonState } from './util.js';
import { promptHTML } from './render.js';
import { S, setView, loading, feedbackHTML } from './app.js';
import { renderEditor } from './editor.js';
import { RUBRIC } from './rubric.js';

export async function teacherRoute(p) {
  if (!p.length) return queue();
  if (p[0] === 'sub' && p[1]) return grade(p[1]);
  if (p[0] === 'students') return students();
  if (p[0] === 'codes') return codes();
  if (p[0] === 'lessons') return lessons();
  if (p[0] === 'lesson' && p[1]) return renderEditor(p[1]);
  location.hash = '#/t';
}

// ---------------- Bài cần chấm ----------------
async function queue() {
  loading();
  const subs = await api.listAllSubs({ status: ['submitted', 'reviewed'] });
  const waiting = subs.filter((s) => s.status === 'submitted');
  const done = subs.filter((s) => s.status === 'reviewed').sort((a, b) => new Date(b.feedback?.released_at || 0) - new Date(a.feedback?.released_at || 0));
  const row = (s) => `<tr><td><a href="#/t/sub/${s.id}">${esc(s.profiles?.full_name || s.profiles?.email || '')}</a><br><span class="small muted">${esc(s.profiles?.cohort || '')} ${esc(pkgLabel(s.profiles?.package))} · ${esc(s.profiles?.goal || '')}</span></td>
    <td>${esc(s.task_label)}</td><td>${s.task.toUpperCase()}</td><td>${s.word_count}</td><td>${fmtDate(s.submitted_at)}</td>
    <td>${s.status === 'reviewed' ? (avgScore(s.feedback) ?? '') : (s.feedback ? '<span class="st draft">Đang chấm dở</span>' : '')}</td></tr>`;
  setView(`<h1>Bài cần chấm</h1>
    <div class="stats"><div class="stat"><b>${waiting.length}</b><span>chờ chấm</span></div><div class="stat"><b>${done.length}</b><span>đã chấm</span></div></div>
    <h2>Chờ chấm (cũ nhất lên đầu)</h2>
    ${waiting.length ? `<div class="tbl"><table><tr><th>Học viên</th><th>Bài</th><th>Task</th><th>Số từ</th><th>Nộp lúc</th><th></th></tr>${waiting.map(row).join('')}</table></div>` : '<p class="muted">Không có bài nào đang chờ.</p>'}
    <h2>Đã chấm gần đây</h2>
    ${done.length ? `<div class="tbl"><table><tr><th>Học viên</th><th>Bài</th><th>Task</th><th>Số từ</th><th>Nộp lúc</th><th>Điểm</th></tr>${done.slice(0, 30).map(row).join('')}</table></div>` : '<p class="muted">Chưa có.</p>'}`);
}

async function grade(id) {
  loading();
  const s = await api.getSub(id);
  if (!s) { setView('<p>Không tìm thấy bài.</p>'); return; }
  const f = s.feedback || {};
  const p = s.prompt || {};
  const goal = s.profiles?.goal || 'B1';
  const lv = goal === 'B2' ? 'b2' : 'b1';
  setView(`<p class="crumb"><a href="#/t">Bài cần chấm</a></p>
    <h1>${esc(s.profiles?.full_name || '')} · ${esc(s.task_label)}</h1>
    <p class="muted">${esc(s.profiles?.email || '')} · Mục tiêu ${esc(goal)} · ${s.word_count} từ${s.seconds_spent >= 60 ? ` · ${Math.round(s.seconds_spent / 60)} phút` : ''} · nộp ${fmtDate(s.submitted_at)} · <span class="st ${s.status}">${STATUS[s.status]}</span></p>
    <div class="grade">
      <div>
        <details class="card"><summary><b>Đề bài</b></summary>${p.prompt ? promptHTML({ ...p, task: s.task }) : ''}</details>
        <section class="card"><h2>Bài của học viên</h2>${s.student_note ? `<p class="okbox small"><b>Học viên nhắn:</b> ${esc(s.student_note)}</p>` : ''}<div class="essay">${esc(s.body)}</div></section>
      </div>
      <form class="card form" id="f-grade">
        <h2>Chấm theo 4 tiêu chí (thang 10)</h2>
        ${CRITERIA.map((c) => { const r = RUBRIC[c.id]?.[s.task]; return `<div class="crit">
          <div class="row between"><b>${c.vi}</b><input type="number" name="${c.id}" min="0" max="10" step="0.5" value="${f[c.id] ?? ''}" class="num"></div>
          ${r ? `<p class="small muted">${goal}: ${esc(r[lv])}</p>` : ''}
          <textarea name="${c.id}_comment" rows="2" placeholder="Nhận xét ${c.vi.toLowerCase()} (không bắt buộc)">${esc(f[`${c.id}_comment`] || '')}</textarea></div>`; }).join('')}
        <p class="avg">Điểm trung bình: <b id="avg">–</b></p>
        <h3>Bài chữa</h3>
        <p class="small muted">Bôi đen chỗ sai rồi bấm <b>Sửa lỗi</b>. Cú pháp: <code>{{sai|đúng}}</code>, <code>{{|thêm}}</code>, <code>{{bỏ|}}</code>, <code>{{!ghi chú}}</code>.</p>
        <div class="row wrap"><button type="button" class="btn small" data-mark>Sửa lỗi</button><button type="button" class="btn small ghost" data-note>Thêm ghi chú</button><button type="button" class="btn small ghost" data-reset>Chép lại bài gốc</button></div>
        <textarea name="corrected" rows="14" class="mono">${esc(f.corrected || s.body)}</textarea>
        <details><summary class="small">Xem trước bài chữa</summary><div class="essay corrected" id="prev"></div></details>
        <label>Điểm mạnh<textarea name="strengths" rows="3">${esc(f.strengths || '')}</textarea></label>
        <label>Cần cải thiện (gợi ý bài tập tiếp theo)<textarea name="improvements" rows="3">${esc(f.improvements || '')}</textarea></label>
        <div class="row wrap"><button class="btn dark" data-act="save">Lưu nháp</button><button class="btn red" data-act="release">${f.released ? 'Cập nhật phản hồi' : 'Gửi cho học viên'}</button></div>
      </form>
    </div>`);
  const form = $('#f-grade'), ta = form.corrected, prev = $('#prev');
  const upd = () => { const v = {}; CRITERIA.forEach((c) => (v[c.id] = form[c.id].value)); $('#avg').textContent = avgScore(v) ?? '–'; prev.innerHTML = corrected(ta.value); };
  form.addEventListener('input', upd); upd();
  const wrap = (fn) => { const a = ta.selectionStart, b = ta.selectionEnd; const sel = ta.value.slice(a, b); const rep = fn(sel); if (rep == null) return; ta.setRangeText(rep, a, b, 'end'); ta.focus(); upd(); };
  form.querySelector('[data-mark]').onclick = () => wrap((sel) => { const fix = prompt(sel ? `Sửa "${sel}" thành (để trống = bỏ):` : 'Chèn thêm từ:', sel); return fix === null ? null : `{{${sel}|${fix}}}`; });
  form.querySelector('[data-note]').onclick = () => wrap((sel) => { const n = prompt('Ghi chú:'); return n ? `${sel}{{!${n}}}` : null; });
  form.querySelector('[data-reset]').onclick = () => { if (confirm('Chép lại bài gốc? Các chỗ đã chữa sẽ mất.')) { ta.value = s.body; upd(); } };
  let act = 'save';
  $$('[data-act]', form).forEach((b) => b.onclick = () => (act = b.dataset.act));
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fields = { corrected: ta.value, strengths: form.strengths.value, improvements: form.improvements.value };
    for (const c of CRITERIA) { const v = form[c.id].value; fields[c.id] = v === '' ? null : Number(v); fields[`${c.id}_comment`] = form[`${c.id}_comment`].value; }
    if (act === 'release' && CRITERIA.some((c) => fields[c.id] === null)) { toast('Cần nhập đủ điểm 4 tiêu chí trước khi gửi.', 'err'); return; }
    try { await api.saveFeedback(s.id, S.user.id, fields, act === 'release'); toast(act === 'release' ? 'Đã gửi phản hồi cho học viên.' : 'Đã lưu nháp.'); if (act === 'release') location.hash = '#/t'; }
    catch (err) { toast(errMsg(err), 'err'); }
  };
}

// ---------------- Học viên ----------------
async function students() {
  loading();
  const [list, counts] = await Promise.all([api.listStudents(), api.countSubsByStudent()]);
  setView(`<h1>Học viên</h1><p class="muted">${list.length} học viên. Bấm vào tên để sửa gói, lượt chấm, hạn học hoặc đặt lại mật khẩu.</p>
    <div class="tbl"><table><tr><th>Học viên</th><th>Gói</th><th>Mục tiêu</th><th>Lượt chấm</th><th>Bài lưu</th><th>Hết hạn</th><th>Trạng thái</th></tr>
    ${list.map((p) => { const c = counts[p.id] || { saved: 0, submitted: 0, reviewed: 0 }; const used = c.submitted + c.reviewed; const exp = p.expires_at && new Date(p.expires_at) < new Date();
      return `<tr><td><button class="linkbtn" data-edit="${p.id}">${esc(p.full_name || '(chưa có tên)')}</button><br><span class="small muted">${esc(p.email || '')} ${p.cohort ? '· ' + esc(p.cohort) : ''}</span></td>
      <td>${esc(pkgLabel(p.package))}</td><td>${esc(p.goal)}</td><td>${used}/${p.review_quota}</td><td>${c.saved}</td>
      <td class="${exp ? 'bad' : ''}">${p.expires_at ? fmtDate(p.expires_at, false) : 'Không giới hạn'}</td><td>${p.active ? 'Đang học' : '<span class="bad">Đã khóa</span>'}</td></tr>`; }).join('')}</table></div>
    <dialog id="dlg"></dialog>`);
  $$('[data-edit]').forEach((b) => b.onclick = () => editStudent(list.find((x) => x.id === b.dataset.edit)));
}

function editStudent(p) {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog" class="form" id="f-st"><h2>${esc(p.full_name || p.email)}</h2>
    <label>Gói<select name="package">${Object.entries(PACKAGES).map(([k, v]) => `<option value="${k}" ${p.package === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
    <label>Tổng lượt chấm<input type="number" name="quota" min="0" value="${p.review_quota}"></label>
    <label>Học đến ngày<input type="date" name="exp" value="${p.expires_at ? toLocalInput(p.expires_at).slice(0, 10) : ''}"></label>
    <label>Lớp/đợt<input name="cohort" value="${esc(p.cohort || '')}"></label>
    <label class="inline"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Cho phép học</label>
    <div class="row wrap"><button class="btn dark" value="save">Lưu</button><button class="btn ghost" value="pw" type="button" id="pw">Đặt lại mật khẩu</button><button class="btn ghost" value="cancel" formnovalidate>Đóng</button></div></form>`;
  dlg.showModal();
  $('#pw').onclick = async () => {
    const pw = prompt('Mật khẩu mới cho học viên (ít nhất 8 ký tự):'); if (!pw) return;
    try { await api.setStudentPassword(p.id, pw); toast('Đã đặt lại mật khẩu. Hãy gửi mật khẩu mới cho học viên.'); } catch (e) { toast(errMsg(e), 'err'); }
  };
  $('#f-st').onsubmit = async (e) => {
    if (e.submitter?.value !== 'save') return;
    e.preventDefault(); const f = e.target;
    try {
      await api.updateStudent(p.id, { package: f.package.value, review_quota: Number(f.quota.value), expires_at: f.exp.value ? new Date(f.exp.value + 'T23:59:00').toISOString() : null, cohort: f.cohort.value.trim() || null, active: f.active.checked });
      dlg.close(); toast('Đã lưu.'); students();
    } catch (err) { toast(errMsg(err), 'err'); }
  };
}

// ---------------- Mã tham gia ----------------
async function codes() {
  loading();
  const list = await api.listCodes();
  const base = location.origin + location.pathname;
  setView(`<h1>Mã tham gia</h1>
    <form class="card form" id="f-code"><h2>Tạo mã mới</h2>
      <p class="small muted">Sau khi học viên chuyển khoản, tạo mã theo gói đã mua và gửi liên kết mời qua email hoặc Zalo. Mã chỉ hiện một lần.</p>
      <div class="grid3">
        <label>Gói<select name="package">${Object.entries(PACKAGES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <label>Thời hạn học (tháng)<input type="number" name="months" min="0" max="36" value="${PACKAGES.self.months}"></label>
        <label>Số lượt chấm<input type="number" name="quota" min="0" value="${PACKAGES.self.quota}"></label>
        <label>Ghi chú (tên học viên, mã đơn…)<input name="label" maxlength="120"></label>
        <label>Lớp/đợt<input name="cohort" placeholder="ví dụ W-B1-01"></label>
        <label>Số người dùng được mã<input type="number" name="uses" min="1" max="500" value="1"></label>
        <label>Mã hết hạn ngày (không bắt buộc)<input type="date" name="exp"></label>
      </div>
      <button class="btn red">Tạo mã</button>
      <div id="newcode"></div>
    </form>
    <h2>Mã đã tạo</h2>
    ${list.length ? `<div class="tbl"><table><tr><th>Mã (đuôi)</th><th>Gói</th><th>Ghi chú</th><th>Lớp</th><th>Đã dùng</th><th>Hết hạn mã</th><th></th></tr>
    ${list.map((c) => `<tr class="${c.revoked ? 'muted' : ''}"><td>…${esc(c.code_hint)}</td><td>${esc(pkgLabel(c.package))}<br><span class="small muted">${c.access_months || '∞'} tháng · ${c.review_quota} lượt chấm</span></td><td>${esc(c.label)}</td><td>${esc(c.cohort || '')}</td>
      <td>${c.used_count}/${c.max_uses}</td><td>${c.expires_at ? fmtDate(c.expires_at, false) : ''}</td>
      <td><button class="btn small ghost" data-rev="${c.id}" data-v="${c.revoked ? 0 : 1}">${c.revoked ? 'Mở lại' : 'Thu hồi'}</button></td></tr>`).join('')}</table></div>` : '<p class="muted">Chưa có mã nào.</p>'}`);
  const f = $('#f-code');
  f.package.onchange = () => { const d = PACKAGES[f.package.value]; f.months.value = d.months; f.quota.value = d.quota; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const code = await api.createCode({ package: f.package.value, months: Number(f.months.value), quota: Number(f.quota.value), label: f.label.value.trim(), cohort: f.cohort.value.trim(), maxUses: Number(f.uses.value), expiresAt: f.exp.value ? new Date(f.exp.value + 'T23:59:00').toISOString() : null });
      const link = `${base}?code=${encodeURIComponent(code)}`;
      $('#newcode').innerHTML = `<div class="okbox"><p>Mã mới: <b class="code">${esc(code)}</b> (chỉ hiện lần này)</p><p class="small">Liên kết mời: <code>${esc(link)}</code></p>
        <div class="row wrap"><button type="button" class="btn small" id="cp1">Sao chép mã</button><button type="button" class="btn small" id="cp2">Sao chép liên kết mời</button><button type="button" class="btn small ghost" id="cp3">Sao chép tin nhắn mẫu</button></div></div>`;
      const msg = `Chào bạn, cảm ơn bạn đã đăng ký khóa VSTEP Writing (${pkgLabel(f.package.value)}).\nBạn mở liên kết sau để tạo tài khoản học: ${link}\nMã tham gia: ${code}\nChúc bạn học tốt!`;
      const cp = (t) => navigator.clipboard.writeText(t).then(() => toast('Đã sao chép.'));
      $('#cp1').onclick = () => cp(code); $('#cp2').onclick = () => cp(link); $('#cp3').onclick = () => cp(msg);
      f.label.value = '';
    } catch (err) { toast(errMsg(err), 'err'); }
  };
  $$('[data-rev]').forEach((b) => b.onclick = async () => { try { await api.setCodeRevoked(b.dataset.rev, b.dataset.v === '1'); codes(); } catch (e) { toast(errMsg(e), 'err'); } });
}

// ---------------- Bài học ----------------
async function lessons() {
  loading();
  const list = await api.listLessons();
  const by = {}; for (const l of list) (by[l.stage] ||= []).push(l);
  setView(`<div class="row between"><h1>Bài học</h1><a class="btn red" href="#/t/lesson/new">+ Bài mới</a></div>
    <p class="muted">Bài ở trạng thái <b>Đang hiện</b> mới xuất hiện với học viên. Bấm tên bài để sửa nội dung.</p>
    ${Object.keys(by).sort().map((st) => `<h2>${esc(STAGES[st]?.name || st)}</h2><div class="tbl"><table><tr><th>#</th><th>Bài</th><th>Loại</th><th>Trạng thái</th><th>Cập nhật</th><th></th></tr>
      ${by[st].map((l) => { const s = lessonState(l); return `<tr><td>${l.sort}</td><td><a href="#/t/lesson/${l.id}">${esc(l.title)}</a></td><td>${KIND[l.kind] || ''}</td><td><span class="st ${s.key}">${s.label}</span></td><td>${fmtDate(l.updated_at, false)}</td><td><a href="#/lesson/${l.id}">Xem</a></td></tr>`; }).join('')}</table></div>`).join('')}`);
}
