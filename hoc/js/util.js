// Tiện ích dùng chung
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Văn bản đơn giản → HTML an toàn. Dòng trống = đoạn mới; "- " = gạch đầu dòng; **đậm**; *nghiêng*.
export function rich(text) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n');
  let html = '', list = false, para = [];
  const inline = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
  const flush = () => { if (para.length) { html += `<p>${para.map(inline).join('<br>')}</p>`; para = []; } };
  const close = () => { if (list) { html += '</ul>'; list = false; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\s*[-•]\s+/.test(line)) { flush(); if (!list) { html += '<ul>'; list = true; } html += `<li>${inline(line.replace(/^\s*[-•]\s+/, ''))}</li>`; }
    else if (!line.trim()) { flush(); close(); }
    else { close(); para.push(line); }
  }
  flush(); close();
  return html;
}

// Bài chữa: {{sai|đúng}} → gạch đỏ + chữ xanh; {{|thêm}} = thêm từ; {{bỏ|}} = bỏ từ; {{!ghi chú}} = ghi chú.
export function corrected(text) {
  const parts = String(text ?? '').split(/(\{\{[^{}]*\}\})/g);
  return parts.map((p) => {
    const m = p.match(/^\{\{([^{}]*)\}\}$/);
    if (!m) return esc(p);
    const inner = m[1];
    if (inner.startsWith('!')) return `<span class="cnote">${esc(inner.slice(1))}</span>`;
    const [bad, good = ''] = inner.split('|');
    return `${bad ? `<del>${esc(bad)}</del>` : ''}${good ? `<ins>${esc(good)}</ins>` : ''}`;
  }).join('');
}

export function countWords(t) {
  const m = String(t || '').trim().match(/[A-Za-zÀ-ỹ0-9]+(?:['’-][A-Za-zÀ-ỹ0-9]+)*/g);
  return m ? m.length : 0;
}

const VN = 'vi-VN';
export function fmtDate(d, withTime = true) {
  if (!d) return '';
  const dt = new Date(d);
  return withTime
    ? dt.toLocaleString(VN, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : dt.toLocaleDateString(VN, { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function toLocalInput(d) {
  if (!d) return '';
  const dt = new Date(d);
  return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
export function fmtSecs(s) {
  const neg = s < 0; s = Math.abs(Math.round(s));
  return `${neg ? '+' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = `toast ${type}`; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.classList.add('hide'), 3500);
  setTimeout(() => t.remove(), 4000);
}

export function errMsg(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e);
  const map = [
    [/INVALID_JOIN_CODE|Database error saving new user/i, 'Mã tham gia không hợp lệ, đã hết hạn hoặc đã hết lượt dùng.'],
    [/Invalid login credentials/i, 'Email hoặc mật khẩu không đúng.'],
    [/Email not confirmed/i, 'Email chưa được xác nhận. Hãy mở hộp thư và bấm vào liên kết xác nhận.'],
    [/User already registered|already been registered/i, 'Email này đã có tài khoản. Hãy đăng nhập.'],
    [/Password should be at least|PASSWORD_TOO_SHORT/i, 'Mật khẩu cần ít nhất 8 ký tự.'],
    [/rate limit|too many/i, 'Thao tác quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.'],
    [/NOT_ALLOWED|row-level security|permission denied/i, 'Bạn không có quyền thực hiện thao tác này (hoặc quyền học đã hết hạn).'],
    [/Failed to fetch|NetworkError/i, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'],
  ];
  for (const [re, vi] of map) if (re.test(m)) return vi;
  return m;
}

export const PACKAGES = {
  self:      { label: 'Tự học',        months: 4, quota: 0 },
  feedback:  { label: 'Có chấm chữa',  months: 4, quota: 10 },
  intensive: { label: 'Cấp tốc 3 tuần', months: 1, quota: 6 },
  tutor:     { label: 'Kèm 1-1',       months: 3, quota: 20 },
  group:     { label: 'Nhóm nhỏ 1-5',  months: 2, quota: 12 },
  trial:     { label: 'Chấm thử miễn phí', months: 1, quota: 1 },
};
export const pkgLabel = (p) => (PACKAGES[p] || {}).label || p;

export const STAGES = {
  1: { name: 'Chặng 1 · Câu và đoạn', short: 'Câu và đoạn' },
  2: { name: 'Chặng 2 · Task 1 – Viết thư', short: 'Task 1' },
  3: { name: 'Chặng 3 · Task 2 – Bài luận', short: 'Task 2' },
  4: { name: 'Chặng 4 · Thi thử', short: 'Thi thử' },
  5: { name: 'Ngân hàng đề', short: 'Ngân hàng đề' },
};
export const KIND = { lesson: 'Bài học', practice: 'Luyện viết', mock: 'Thi thử' };

export const CRITERIA = [
  { id: 'tf', vi: 'Hoàn thành yêu cầu', en: 'Task Fulfillment' },
  { id: 'oc', vi: 'Tổ chức bài viết', en: 'Organization' },
  { id: 'vl', vi: 'Từ vựng', en: 'Vocabulary' },
  { id: 'ga', vi: 'Ngữ pháp', en: 'Grammar' },
];
export function avgScore(fb) {
  const v = CRITERIA.map((c) => fb?.[c.id]).filter((x) => x !== null && x !== undefined && x !== '').map(Number);
  if (v.length < 4) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / 4) * 2) / 2;
}
export const STATUS = { saved: 'Đã lưu (tự luyện)', submitted: 'Chờ chấm', reviewed: 'Đã chấm' };

export function lessonState(l) {
  if (l.status === 'draft') return { key: 'draft', label: 'Nháp' };
  if (l.status === 'unpublished') return { key: 'unpublished', label: 'Đã gỡ' };
  if (l.publish_at && new Date(l.publish_at) > new Date()) return { key: 'scheduled', label: 'Đã lên lịch' };
  return { key: 'published', label: 'Đang hiện' };
}
export function one(x) { return Array.isArray(x) ? (x[0] || null) : (x || null); }
export function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
