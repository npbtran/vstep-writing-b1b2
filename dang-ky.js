/* Địa chỉ Web App của Google Apps Script (xem tools/dang-ky-apps-script.gs).
   Để trống thì học viên được mời gửi đăng ký qua Gmail (thư soạn sẵn). */
var REG_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxxzo9rRH-OT2_PIkuVL-c6XWDStyJl-XuMOWltC9N7r1jTfIqaIj9Z6RLfND2Un4fJ/exec';
var TEACHER_EMAIL = 'npbtran@ctu.edu.vn';
var TRIAL_PROMPT = '<p><b>Đề Task 1 (khoảng 120 từ, 20 phút)</b></p><p style="font-style:italic">Your English-speaking friend, Alex, is going to visit your city for a week next month and has asked you for some advice. Write a letter to Alex. In your letter:<br>• suggest where Alex should stay<br>• recommend some places to visit and food to try<br>• tell Alex what to bring for the weather at that time of year</p><p style="font-size:14px;color:#4A5568">Bắt đầu bằng <i>Dear Alex,</i> và không cần ghi địa chỉ.</p>';

document.querySelectorAll('[data-pick]').forEach(function (a) {
  a.addEventListener('click', function () { document.getElementById('modeSel').value = a.dataset.pick; });
});

function esc(t){ return String(t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }

function regText(d){
  return 'Họ tên: ' + d.fullname + '\nEmail: ' + d.email + '\nMục tiêu: ' + d.goal + '\nĐăng ký: ' + d.mode + '\nNgày thi dự kiến: ' + (d.examdate || 'chưa rõ');
}
function regSubject(d){ return 'VSTEP Writing – ' + d.mode; }
function gmailHref(d){
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(TEACHER_EMAIL) + '&su=' + encodeURIComponent(regSubject(d)) + '&body=' + encodeURIComponent(regText(d));
}
function mailtoHref(d){
  return 'mailto:' + TEACHER_EMAIL + '?subject=' + encodeURIComponent(regSubject(d)) + '&body=' + encodeURIComponent(regText(d));
}
function copyReg(){
  var t = window._regText || '';
  var ok = function(){ var b = document.getElementById('copyBtn'); if (b) b.textContent = 'Đã sao chép ✓'; };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function(){ prompt('Sao chép nội dung này:', t); });
  else prompt('Sao chép nội dung này:', t);
}

function showDone(d, sent){
  var trial = d.mode.indexOf('Chấm thử') === 0;
  var h = '<h3 style="font-size:24px;margin-bottom:10px">Cảm ơn ' + esc(d.fullname) + (sent ? ', cô đã nhận đăng ký!' : '!') + '</h3>';
  if (sent) {
    h += '<p style="margin-bottom:14px">Email xác nhận vừa được gửi tới <b>' + esc(d.email) + '</b>. Nếu sau 5 phút chưa thấy, bạn xem thêm mục <b>Thư rác</b> hoặc <b>Quảng cáo</b>.</p>';
  } else {
    window._regText = regText(d);
    h += '<p style="margin-bottom:14px"><b>Còn 1 bước:</b> bấm nút bên dưới, Gmail sẽ mở thư đã soạn sẵn, bạn chỉ cần bấm <b>Gửi</b>. Cô sẽ trả lời về <b>' + esc(d.email) + '</b> trong 24 giờ.</p>'
       + '<p style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:10px"><a class="btn red" target="_blank" rel="noopener" href="' + gmailHref(d) + '">Mở Gmail để gửi</a>'
       + '<button type="button" id="copyBtn" class="btn" style="font:inherit;font-weight:600;cursor:pointer;background:#fff" onclick="copyReg()">Sao chép thông tin</button></p>'
       + '<p style="font-size:14px;color:#4A5568;margin-bottom:14px">Không dùng Gmail? Bấm <b>Sao chép thông tin</b> rồi gửi tới <b>' + TEACHER_EMAIL + '</b> từ hộp thư của bạn, hoặc <a href="' + mailtoHref(d) + '">mở ứng dụng email trên máy</a>.</p>';
  }
  if (trial) {
    h += '<div style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:12px">' + TRIAL_PROMPT + '</div>'
       + '<p style="font-size:15px">Viết xong, bạn <b>trả lời email xác nhận</b> (hoặc gửi tới ' + TEACHER_EMAIL + ') và dán bài viết vào thư. Bài được chấm theo 4 tiêu chí VSTEP và gửi lại trong 3 ngày làm việc.</p>';
  } else {
    h += '<p style="font-size:15px"><b>Các bước tiếp theo:</b> (1) chuyển khoản theo hướng dẫn trong email; (2) cô xác nhận và gửi '
       + (/Kèm|Nhóm|Cấp tốc/.test(d.mode) ? 'lịch học và link Zoom' : 'mã kích hoạt để vào học tại mục <a href="hoc/">Vào học</a>')
       + ' trong 24 giờ.</p>';
  }
  var form = document.getElementById('regForm'), box = document.getElementById('regDone');
  form.style.display = 'none'; box.innerHTML = h; box.style.display = 'block';
  box.scrollIntoView({behavior:'smooth', block:'center'});
}

document.getElementById('regForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var f = e.target, btn = document.getElementById('regBtn'), err = document.getElementById('regErr');
  if (f.website.value) return; // chặn máy spam
  var d = { fullname: f.fullname.value.trim(), email: f.email.value.trim(), goal: f.goal.value, mode: f.mode.value, examdate: f.examdate.value, page: location.href };
  err.style.display = 'none';
  if (!REG_ENDPOINT) { showDone(d, false); return; }
  btn.disabled = true; btn.textContent = 'Đang gửi…';
  fetch(REG_ENDPOINT, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(d) })
    .then(function(){ showDone(d, true); })
    .catch(function(){ showDone(d, false); });
});
