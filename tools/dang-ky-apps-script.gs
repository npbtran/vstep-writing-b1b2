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
 * 6. Chép URL ứng dụng web (đuôi /exec), dán vào REG_ENDPOINT trong index.html.
 */

var CONFIG = {
  TEACHER_EMAIL: 'anita.baotran@gmail.com',
  SENDER_NAME: 'VSTEP Writing Lab – TS. Nguyễn Phương Bảo Trân',
  // Cô tự điền 3 dòng này:
  BANK_NAME: 'ĐIỀN TÊN NGÂN HÀNG',
  BANK_ACCOUNT: 'ĐIỀN SỐ TÀI KHOẢN',
  BANK_HOLDER: 'ĐIỀN TÊN CHỦ TÀI KHOẢN',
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
    h += '<p>Đây là đề để cô chấm thử miễn phí:</p>' + TRIAL_PROMPT_HTML +
      '<p><b>Cách nộp bài:</b> viết trong 20 phút, không dùng từ điển hay công cụ dịch, rồi <b>trả lời thư này</b> và dán bài viết vào nội dung thư. ' +
      'Cô sẽ chấm theo 4 tiêu chí VSTEP (Hoàn thành nhiệm vụ, Tổ chức bài, Từ vựng, Ngữ pháp) và gửi nhận xét trong 3 ngày làm việc.</p>';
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
