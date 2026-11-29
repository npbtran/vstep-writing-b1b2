// Trình soạn bài học cho giáo viên: sửa thông tin bài và từng khối nội dung, không cần viết mã.
import * as api from './api.js';
import { $, $$, esc, toLocalInput, fromLocalInput, toast, errMsg, STAGES, KIND } from './util.js';
import { blockHTML, bindBlocks } from './render.js';
import { setView, loading } from './app.js';

const TYPES = {
  text: 'Đoạn giải thích', tip: 'Ô lưu ý', write: 'Đề luyện viết', prompt: 'Đề bài (chỉ đọc)', model: 'Bài mẫu',
  frames: 'Mẫu câu', checklist: 'Bảng tự kiểm tra', quiz: 'Câu hỏi trắc nghiệm', list: 'Danh sách',
  toolkit: 'Thẻ ngữ pháp/từ vựng', plan: 'Dàn ý dạng bài', compare: 'Bảng so sánh', order: 'Sắp xếp thứ tự', reveal: 'Viết lại (bấm xem gợi ý)', rubric: 'Bảng tiêu chí',
};
const SIMPLE = ['text', 'tip', 'write', 'model', 'frames', 'checklist', 'quiz'];
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

// Câu hỏi: "Câu hỏi | lựa chọn | *lựa chọn đúng | lựa chọn || giải thích"
const quizToText = (items) => (items || []).map((q) => `${q.s} | ${q.o.map((o, j) => (j === q.a ? '*' : '') + o).join(' | ')}${q.why ? ` || ${q.why}` : ''}`).join('\n');
const textToQuiz = (t) => lines(t).map((l) => {
  const [main, why] = l.split('||').map((x) => x.trim());
  const [s, ...opts] = main.split('|').map((x) => x.trim());
  let a = opts.findIndex((o) => o.startsWith('*')); if (a < 0) a = 0;
  return { s, o: opts.map((o) => o.replace(/^\*/, '')), a, ...(why ? { why } : {}) };
});

function fieldsHTML(b, i) {
  const f = (name, label, val, rows = 0, extra = '') => `<label>${label}${rows ? `<textarea data-f="${name}" rows="${rows}" ${extra}>${esc(val ?? '')}</textarea>` : `<input data-f="${name}" value="${esc(val ?? '')}" ${extra}>`}</label>`;
  switch (b.type) {
    case 'text': case 'tip': return f('md', 'Nội dung (dòng trống = đoạn mới; "- " = gạch đầu dòng; **đậm**)', b.md, 6);
    case 'model': return `<div class="grid3">${f('title', 'Tiêu đề', b.title)}<label>Mức<select data-f="level">${['B1', 'B2', ''].map((x) => `<option ${b.level === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>${f('text', 'Bài mẫu', b.text, 10)}${f('notes', 'Ghi chú (không bắt buộc)', b.notes, 2)}`;
    case 'frames': case 'list': return `${f('title', 'Tiêu đề', b.title)}${f('items', 'Mỗi dòng một mục', (b.items || []).join('\n'), 6)}`;
    case 'checklist': return `<div class="grid3">${f('title', 'Tiêu đề', b.title)}<label>Task<select data-f="task"><option value="t1" ${b.task === 't1' ? 'selected' : ''}>Task 1</option><option value="t2" ${b.task === 't2' ? 'selected' : ''}>Task 2</option></select></label></div>${f('items', 'Mỗi dòng một câu tự kiểm tra', (b.items || []).join('\n'), 6)}`;
    case 'quiz': return `${f('title', 'Tiêu đề', b.title)}${f('qtext', 'Mỗi dòng một câu: <code>Câu hỏi | lựa chọn | *đáp án đúng | lựa chọn || giải thích</code>', quizToText(b.items), 8)}`;
    case 'write': case 'prompt': { const p = b.prompt || {}; return `<div class="grid3">${f('title', 'Tên đề', b.title)}
        <label>Task<select data-f="task"><option value="t1" ${b.task === 't1' ? 'selected' : ''}>Task 1 – thư</option><option value="t2" ${b.task === 't2' ? 'selected' : ''}>Task 2 – bài luận</option></select></label>
        ${f('min', 'Số từ tối thiểu', b.min, 0, 'type="number" min="0"')}${f('minutes', 'Số phút', b.minutes, 0, 'type="number" min="0"')}${f('key', 'Mã đề (không trùng trong bài)', b.key)}</div>
        ${f('intro', 'Câu dẫn (ví dụ: You have received an email from…)', p.intro, 2)}${f('letter', 'Thư/đoạn trích trong đề', p.letter, 4)}
        ${f('ptask', 'Yêu cầu', p.task, 2)}${f('points', 'Các ý bắt buộc (mỗi dòng một ý)', (p.points || []).join('\n'), 4)}${f('footer', 'Dòng cuối (ví dụ: You should write at least 120 words.)', p.footer)}`; }
    default: return `<label>Khối nâng cao: sửa dạng JSON (cẩn thận giữ đúng dấu ngoặc)<textarea data-f="json" rows="10" class="mono">${esc(JSON.stringify(b, null, 2))}</textarea></label>`;
  }
}

function readBlock(el, old) {
  const v = (n) => el.querySelector(`[data-f="${n}"]`)?.value ?? '';
  switch (old.type) {
    case 'text': case 'tip': return { type: old.type, md: v('md') };
    case 'model': return { type: 'model', title: v('title'), level: v('level'), text: v('text'), ...(v('notes') ? { notes: v('notes') } : {}) };
    case 'frames': case 'list': return { type: old.type, title: v('title'), items: lines(v('items')) };
    case 'checklist': return { type: 'checklist', title: v('title'), task: v('task'), items: lines(v('items')) };
    case 'quiz': return { type: 'quiz', title: v('title'), items: textToQuiz(v('qtext')) };
    case 'write': case 'prompt': return { type: old.type, key: v('key') || `w${Date.now().toString(36)}`, task: v('task'), title: v('title'), min: Number(v('min')) || 0, minutes: Number(v('minutes')) || 0,
      prompt: { intro: v('intro'), letter: v('letter'), task: v('ptask'), points: lines(v('points')), footer: v('footer') } };
    default: { const j = JSON.parse(v('json')); if (!j.type) throw new Error('Khối JSON thiếu "type"'); return j; }
  }
}

const NEW = {
  text: { type: 'text', md: '' }, tip: { type: 'tip', md: '' }, model: { type: 'model', title: 'Bài mẫu', level: 'B2', text: '' },
  frames: { type: 'frames', title: 'Mẫu câu hữu ích', items: [] }, checklist: { type: 'checklist', title: 'Tự kiểm tra trước khi nộp', task: 't1', items: [] },
  quiz: { type: 'quiz', title: 'Luyện tập', items: [] },
  write: { type: 'write', task: 't1', title: 'Đề mới', min: 120, minutes: 20, prompt: { footer: 'You should write at least 120 words.' } },
};

export async function renderEditor(id) {
  loading();
  let l = id === 'new' ? { title: '', summary: '', stage: 1, sort: 99, kind: 'lesson', task: null, level: 'B1-B2', status: 'draft', publish_at: null, content: { blocks: [] } } : await api.getLesson(id);
  if (!l) { setView('<p>Không tìm thấy bài.</p>'); return; }
  let blocks = structuredClone(l.content?.blocks || []);

  const draw = () => {
    setView(`<p class="crumb"><a href="#/t/lessons">Bài học</a></p>
      <h1>${id === 'new' ? 'Bài mới' : 'Sửa bài'}</h1>
      <form class="card form" id="f-meta"><div class="grid3">
        <label>Tên bài<input name="title" required value="${esc(l.title)}"></label>
        <label>Chặng<select name="stage">${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${String(l.stage) === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
        <label>Thứ tự trong chặng<input type="number" name="sort" value="${l.sort}"></label>
        <label>Loại<select name="kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${l.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Task<select name="task"><option value="">—</option>${[['t1', 'Task 1'], ['t2', 'Task 2'], ['both', 'Task 1 + 2']].map(([k, v]) => `<option value="${k}" ${l.task === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Trạng thái<select name="status">${[['draft', 'Nháp (học viên chưa thấy)'], ['published', 'Đang hiện'], ['unpublished', 'Gỡ xuống']].map(([k, v]) => `<option value="${k}" ${l.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Hiện từ lúc (để trống = ngay)<input type="datetime-local" name="publish_at" value="${toLocalInput(l.publish_at)}"></label>
      </div><label>Mô tả ngắn<input name="summary" value="${esc(l.summary)}"></label></form>
      <h2>Nội dung</h2>
      <div id="blocks">${blocks.map((b, i) => `<div class="card bedit" data-i="${i}">
        <div class="row between"><b>${i + 1}. ${TYPES[b.type] || b.type}</b><span class="row">
          <button type="button" class="icon" data-up title="Lên">▲</button><button type="button" class="icon" data-down title="Xuống">▼</button><button type="button" class="icon bad" data-del title="Xóa">✕</button></span></div>
        ${fieldsHTML(b, i)}</div>`).join('') || '<p class="muted">Chưa có khối nào. Thêm khối bên dưới.</p>'}</div>
      <div class="card"><b>Thêm khối:</b> <span class="row wrap">${SIMPLE.map((t) => `<button type="button" class="btn small ghost" data-add="${t}">+ ${TYPES[t]}</button>`).join('')}</span></div>
      <div class="row wrap sticky-actions"><button class="btn dark" id="preview">Xem trước</button><button class="btn red" id="save">Lưu bài</button>
        ${id !== 'new' ? '<button class="btn ghost" id="del">Xóa bài</button>' : ''}</div>
      <div id="pv"></div>`);
    bind();
  };

  const collect = () => {
    const out = [];
    $$('.bedit').forEach((el) => out.push(readBlock(el, blocks[Number(el.dataset.i)])));
    return out;
  };
  const sync = () => { try { blocks = collect(); return true; } catch (e) { toast('Lỗi trong khối JSON: ' + e.message, 'err'); return false; } };
  const meta = () => { const f = $('#f-meta'); Object.assign(l, { title: f.title.value.trim(), summary: f.summary.value.trim(), stage: Number(f.stage.value), sort: Number(f.sort.value) || 0, kind: f.kind.value, task: f.task.value || null, status: f.status.value, publish_at: fromLocalInput(f.publish_at.value) }); };

  function bind() {
    $$('.bedit').forEach((el) => {
      const i = Number(el.dataset.i);
      el.querySelector('[data-up]').onclick = () => { if (!sync() || i === 0) return; meta(); [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]]; draw(); };
      el.querySelector('[data-down]').onclick = () => { if (!sync() || i === blocks.length - 1) return; meta(); [blocks[i + 1], blocks[i]] = [blocks[i], blocks[i + 1]]; draw(); };
      el.querySelector('[data-del]').onclick = () => { if (!confirm('Xóa khối này?') || !sync()) return; meta(); blocks.splice(i, 1); draw(); };
    });
    $$('[data-add]').forEach((b) => b.onclick = () => { if (!sync()) return; meta(); const nb = structuredClone(NEW[b.dataset.add]); if (nb.type === 'write') nb.key = `w${Date.now().toString(36)}`; blocks.push(nb); draw(); $$('.bedit').at(-1)?.scrollIntoView({ behavior: 'smooth' }); });
    $('#preview').onclick = () => { if (!sync()) return; const pv = $('#pv'); pv.innerHTML = `<div class="card preview"><h2>Xem trước</h2>${blocks.map((b) => blockHTML(b)).join('')}</div>`; bindBlocks(pv); pv.scrollIntoView({ behavior: 'smooth' }); };
    $('#save').onclick = async () => {
      if (!sync()) return; meta();
      if (!l.title) { toast('Cần nhập tên bài.', 'err'); return; }
      const keys = blocks.filter((b) => b.type === 'write').map((b) => b.key);
      if (new Set(keys).size !== keys.length) { toast('Hai đề luyện viết đang trùng "Mã đề". Hãy đổi một mã.', 'err'); return; }
      try { const saved = await api.saveLesson({ ...l, content: { blocks } }); toast('Đã lưu bài.'); if (id === 'new') location.hash = `#/t/lesson/${saved.id}`; else { l = saved; } }
      catch (e) { toast(errMsg(e), 'err'); }
    };
    const del = $('#del');
    if (del) del.onclick = async () => { if (!confirm('Xóa hẳn bài này? Bài viết của học viên vẫn được giữ.')) return; try { await api.deleteLesson(l.id); toast('Đã xóa bài.'); location.hash = '#/t/lessons'; } catch (e) { toast(errMsg(e), 'err'); } };
  }
  draw();
}
