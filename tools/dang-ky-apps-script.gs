/**
 * VSTEP Writing Lab – Nhận đăng ký từ trang chủ, lưu vào Google Sheet,
 * gửi email xác nhận cho học viên và email báo cho giảng viên.
 *
 * Cài đặt (khoảng 5 phút, xem README trong thư mục tools):
 * 1. Tạo Google Sheet mới tên "Đăng ký VSTEP Writing Lab".
 * 2. Tiện ích mở rộng → Apps Script → xoá mã mẫu, dán toàn bộ tệp này.
 * 3. Điền thông tin chuyển khoản trong CONFIG bên dưới → Lưu.
 * 4. Chọn hàm guiThu → Chạy → cấp quyền (gửi thư thử về chính cô).
 * 5. Triển khai → Tùy chọn triển khai mới → Ứng dụng web
 *    (Thực thi với tư cách: Tôi · Người có quyền truy cập: Bất kỳ ai) → Triển khai.
 * 6. Chép URL ứng dụng web (đuôi /exec), dán vào REG_ENDPOINT trong dang-ky.js và cham-thu.html.
 */

var CONFIG = {
  TEACHER_EMAIL: 'npbtran@ctu.edu.vn',
  SENDER_NAME: 'VSTEP Writing Lab – TS. Nguyễn Phương Bảo Trân',
  // Số tài khoản: điền trực tiếp trong Apps Script, không lưu lên GitHub
  BANK_NAME: 'OCB',
  BANK_ACCOUNT: 'ĐIỀN SỐ TÀI KHOẢN',
  BANK_HOLDER: 'Nguyễn Phương Bảo Trân',
  OFFER_END: new Date('2026-12-31T23:59:59+07:00'),
  SITE: 'https://npbtran.github.io/vstep-writing-b1b2/',
  SHEET_NAME: 'Đăng ký'
};

// Học phí: [giá ưu đãi đến 31/12/2026, giá từ 01/01/2027]
var PRICES = {
  'Gói Tự học': ['590.000đ', '790.000đ'],
  'Gói Có chấm chữa': ['1.190.000đ', '1.490.000đ'],
  'Gói Cấp tốc 3 tuần': ['1.490.000đ', '1.890.000đ'],
  'Kèm 1-1': ['400.000đ/buổi, hoặc 3.600.000đ cho gói 10 buổi', '400.000đ/buổi, hoặc 3.600.000đ cho gói 10 buổi'],
  'Nhóm nhỏ 1-5': ['1.800.000đ/học viên (nhóm từ 2 người đăng ký cùng: 1.620.000đ/người)', '1.800.000đ/học viên (nhóm từ 2 người đăng ký cùng: 1.620.000đ/người)']
};

var TRIAL_PROMPT_HTML =
  '<div style="border:1px solid #E2DDD0;border-radius:8px;padding:14px;background:#F7F5EF">' +
  '<p><b>Đề Task 1 (khoảng 120 từ, 20 phút)</b></p>' +
  '<p><i>Your English-speaking friend, Alex, is going to visit your city for a week next month and has asked you for some advice. ' +
  'Write a letter to Alex. In your letter:<br>• suggest where Alex should stay<br>• recommend some places to visit and food to try<br>' +
  '• tell Alex what to bring for the weather at that time of year</i></p>' +
  '<p>Bắt đầu bằng <i>Dear Alex,</i> và không cần ghi địa chỉ.</p></div>';

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return json_({ ok: true }); // máy spam
  if (p.type === 'baiviet') return nhanBai_(p);
  var email = String(p.email || '').trim();
  var name = String(p.fullname || '').trim().slice(0, 100);
  var mode = String(p.mode || '').trim();
  var goal = String(p.goal || '').trim();
  var exam = String(p.examdate || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return json_({ ok: false, error: 'invalid' });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet_().appendRow([new Date(), name, email, goal, mode, exam, 'Mới', '']);
  } finally {
    lock.releaseLock();
  }

  var studentStatus = 'Đã gửi';
  try {
    MailApp.sendEmail({
      to: email,
      replyTo: CONFIG.TEACHER_EMAIL,
      name: CONFIG.SENDER_NAME,
      subject: studentSubject_(mode),
      htmlBody: studentBody_(name, email, goal, mode, exam)
    });
  } catch (err) {
    studentStatus = 'LỖI gửi thư: ' + err;
  }

  MailApp.sendEmail({
    to: CONFIG.TEACHER_EMAIL,
    replyTo: email,
    name: 'VSTEP Writing Lab – Thông báo',
    subject: '[Đăng ký mới] ' + mode + ' – ' + name,
    htmlBody: '<p><b>' + esc_(name) + '</b> vừa đăng ký.</p><ul>' +
      '<li>Email: ' + esc_(email) + '</li><li>Mục tiêu: ' + esc_(goal) + '</li>' +
      '<li>Đăng ký: ' + esc_(mode) + '</li><li>Ngày thi dự kiến: ' + esc_(exam || 'chưa rõ') + '</li>' +
      '<li>Thư xác nhận cho học viên: ' + esc_(studentStatus) + '</li></ul>' +
      '<p>Bấm Trả lời để viết thẳng cho học viên. Danh sách đầy đủ ở Google Sheet "' + esc_(SpreadsheetApp.getActiveSpreadsheet().getName()) + '".</p>'
  });

  return json_({ ok: true });
}

function doGet() {
  return ContentService.createTextOutput('VSTEP Writing Lab – form đăng ký đang hoạt động.');
}

function studentSubject_(mode) {
  if (mode.indexOf('Chấm thử') === 0) return 'VSTEP Writing Lab – Đề chấm thử miễn phí của bạn';
  return 'VSTEP Writing Lab – Xác nhận đăng ký ' + mode + ' và hướng dẫn chuyển khoản';
}

function studentBody_(name, email, goal, mode, exam) {
  var h = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1B2A41;max-width:600px">' +
    '<p>Chào ' + esc_(name) + ',</p>' +
    '<p>Cô đã nhận đăng ký của bạn tại VSTEP Writing Lab:</p>' +
    '<ul><li>Đăng ký: <b>' + esc_(mode) + '</b></li><li>Mục tiêu: ' + esc_(goal) + '</li>' +
    '<li>Ngày thi dự kiến: ' + esc_(exam || 'chưa rõ') + '</li></ul>';

  if (mode.indexOf('Chấm thử') === 0) {
    var link = CONFIG.SITE + 'cham-thu.html?n=' + encodeURIComponent(name) + '&e=' + encodeURIComponent(email) + '&g=' + encodeURIComponent(goal);
    h += '<p><b>Bài chấm thử:</b> 1 bài Task 1 (viết thư, khoảng 120 từ), viết trong <b>20 phút</b> ngay trên trang, như phòng thi. Đề chỉ hiện khi bạn bấm Bắt đầu, và đồng hồ không dừng khi đã bắt đầu.</p>' +
      '<p><a href="' + link + '" style="display:inline-block;background:#B3361F;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Vào trang viết bài</a></p>' +
      '<p style="color:#7A2414">Bạn không dùng từ điển, công cụ dịch hay AI nhé. Bài viết bằng AI sẽ bị nhận ra và không còn giá trị chẩn đoán: cô cần đúng bài của bạn mới chỉ ra được bạn đang mất điểm ở đâu.</p>' +
      '<p>Cô sẽ chấm theo 4 tiêu chí VSTEP (Hoàn thành nhiệm vụ, Tổ chức bài, Từ vựng, Ngữ pháp) và gửi nhận xét trong 3 ngày làm việc sau khi nhận bài.</p>';
  } else {
    var pr = PRICES[mode] || ['', ''];
    var price = new Date() <= CONFIG.OFFER_END ? pr[0] : pr[1];
    var after = /Kèm|Nhóm|Cấp tốc/.test(mode)
      ? 'lịch học và link phòng Zoom'
      : 'mã kích hoạt để vào học tại ' + CONFIG.SITE + 'hoc/';
    h += '<p><b>Học phí:</b> ' + esc_(price) + '</p>' +
      '<p><b>Thông tin chuyển khoản</b></p><ul>' +
      '<li>Ngân hàng: ' + esc_(CONFIG.BANK_NAME) + '</li>' +
      '<li>Số tài khoản: <b>' + esc_(CONFIG.BANK_ACCOUNT) + '</b></li>' +
      '<li>Chủ tài khoản: ' + esc_(CONFIG.BANK_HOLDER) + '</li>' +
      '<li>Nội dung chuyển khoản: <b>VSTEP ' + esc_(name) + '</b></li></ul>' +
      '<p>Chuyển khoản xong, bạn trả lời thư này kèm ảnh chụp biên lai. Trong 24 giờ cô sẽ gửi ' + esc_(after) + ' về địa chỉ ' + esc_(email) + '.</p>';
    if (/Kèm|Nhóm/.test(mode)) {
      h += '<p>Trước buổi đầu tiên, bạn sẽ viết 1 bài đầu vào để cô xếp lộ trình và xếp nhóm cùng trình độ.</p>';
    }
  }
  h += '<p>Có câu hỏi gì, bạn cứ trả lời thư này.</p>' +
    '<p>Thân mến,<br>TS. Nguyễn Phương Bảo Trân<br>Chuyên gia chấm thi VSTEP · VSTEP Writing Lab<br>' +
    '<a href="' + CONFIG.SITE + '">' + CONFIG.SITE + '</a></p></div>';
  return h;
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_NAME);
    sh.appendRow(['Thời gian', 'Họ tên', 'Email', 'Mục tiêu', 'Đăng ký', 'Ngày thi dự kiến', 'Trạng thái', 'Ghi chú']);
    sh.setFrozenRows(1);
    sh.getRange('1:1').setFontWeight('bold');
  }
  return sh;
}

function esc_(t) {
  return String(t).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Chạy hàm này một lần để cấp quyền và xem thử 2 email mẫu (gửi về chính cô). */
function guiThu() {
  doPost({ parameter: { fullname: 'Học viên thử', email: CONFIG.TEACHER_EMAIL, goal: 'B1', mode: 'Gói Có chấm chữa', examdate: '' } });
  doPost({ parameter: { fullname: 'Học viên thử', email: CONFIG.TEACHER_EMAIL, goal: 'B2', mode: 'Chấm thử miễn phí 1 bài', examdate: '' } });
}

/** Nhận bài viết chấm thử từ trang cham-thu.html */
function nhanBai_(p) {
  var email = String(p.email || '').trim();
  var name = String(p.fullname || '').trim().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return json_({ ok: false, error: 'invalid' });
  var essay = String(p.essay || '').slice(0, 8000);
  var words = Number(p.words) || 0, mins = Math.round((Number(p.secs) || 0) / 6) / 10;
  var paste = Number(p.paste) || 0, big = Number(p.bigInserts) || 0, leaves = Number(p.tabLeaves) || 0;
  var flags = [];
  if (paste) flags.push('cố dán ' + paste + ' lần');
  if (big) flags.push('chèn khối chữ lớn ' + big + ' lần');
  if (leaves > 2) flags.push('rời trang ' + leaves + ' lần');
  if (words >= 100 && mins < 6) flags.push('viết rất nhanh');
  var check = flags.length ? 'Cần xem lại: ' + flags.join(', ') : 'Bình thường';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Bài chấm thử');
    if (!sh) { sh = ss.insertSheet('Bài chấm thử'); sh.appendRow(['Thời gian nộp', 'Họ tên', 'Email', 'Mục tiêu', 'Đề', 'Số từ', 'Thời gian viết (phút)', 'Lần cố dán', 'Lần rời trang', 'Kiểm tra nhanh', 'Bài viết', 'Đã chấm']); sh.setFrozenRows(1); sh.getRange('1:1').setFontWeight('bold'); }
    sh.appendRow([new Date(), name, email, String(p.goal || ''), String(p.prompt || ''), words, mins, paste, leaves, check, essay, '']);
  } finally { lock.releaseLock(); }
  MailApp.sendEmail({ to: CONFIG.TEACHER_EMAIL, replyTo: email, name: 'VSTEP Writing Lab – Thông báo',
    subject: '[Bài chấm thử] ' + name + ' – ' + words + ' từ',
    htmlBody: '<p><b>' + esc_(name) + '</b> (' + esc_(email) + ', mục tiêu ' + esc_(p.goal || '') + ') vừa nộp bài chấm thử, đề ' + esc_(p.prompt || '') + '.</p>' +
      '<p>Số từ: ' + words + ' · Thời gian viết: ' + mins + ' phút · <b>' + esc_(check) + '</b></p>' +
      '<div style="white-space:pre-wrap;border:1px solid #E2DDD0;border-radius:8px;padding:14px;background:#F7F5EF;font-family:Georgia,serif">' + esc_(essay) + '</div>' +
      '<p>Bấm Trả lời để gửi nhận xét thẳng cho học viên.</p>' });
  MailApp.sendEmail({ to: email, replyTo: CONFIG.TEACHER_EMAIL, name: CONFIG.SENDER_NAME,
    subject: 'VSTEP Writing Lab – Cô đã nhận bài chấm thử của bạn',
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1B2A41"><p>Chào ' + esc_(name) + ',</p>' +
      '<p>Cô đã nhận bài viết của bạn (' + words + ' từ, viết trong ' + mins + ' phút). Nhận xét theo 4 tiêu chí VSTEP sẽ được gửi về email này trong 3 ngày làm việc.</p>' +
      '<p>Thân mến,<br>TS. Nguyễn Phương Bảo Trân<br>Chuyên gia chấm thi VSTEP · VSTEP Writing Lab</p></div>' });
  return json_({ ok: true });
}
