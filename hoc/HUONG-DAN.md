# Hướng dẫn cài đặt và sử dụng trang học VSTEP Writing B1–B2

Trang học nằm tại `https://npbtran.github.io/vstep-writing-b1b2/hoc/`, gồm hai phần:
- **Giao diện** (thư mục `hoc/` trên GitHub, miễn phí qua GitHub Pages).
- **Máy chủ Supabase** (gói Free): đăng nhập, cơ sở dữ liệu, phân quyền. **Nội dung bài học nằm trong Supabase, không nằm trên GitHub**, nên người ngoài không xem được tài liệu trả phí.

Cài đặt lần đầu mất khoảng 30 phút.

---

## Cấu trúc thư mục

```
hoc/index.html                 Trang học (một trang duy nhất)
hoc/css/app.css                Giao diện
hoc/js/config.js               ← CHỈ SỬA TỆP NÀY (địa chỉ + khoá Supabase)
hoc/js/*.js                    Mã nguồn
hoc/supabase/01_schema.sql     Tạo bảng, phân quyền, mã tham gia theo gói
hoc/supabase/01b_grants.sql    Cấp quyền gọi hàm (chạy ngay sau 01_schema.sql)
hoc/supabase/03_teacher_code.sql  Tạo mã đăng ký tài khoản giáo viên
hoc/tools/seed-lib.js          Bộ sinh 25 bài khởi đầu từ dữ liệu FL012H (chỉ có mã)
02_seed.sql (tệp riêng, KHÔNG đưa lên GitHub)  25 bài học khởi đầu
```

## Bước 1 — Tạo dự án Supabase mới

1. Vào https://supabase.com, đăng nhập (cùng tài khoản đã dùng cho trang IELTS Speaking).
2. **New project**: tên `vstep-writing`, tạo mật khẩu cơ sở dữ liệu (lưu lại), Region **Southeast Asia (Singapore)**, gói **Free**.
   - Gói Free cho tối đa **2 dự án đang chạy**. Dự án IELTS Speaking là dự án thứ nhất, VSTEP Writing là dự án thứ hai.
3. Đợi 1–2 phút cho dự án khởi tạo.

## Bước 2 — Tạo cơ sở dữ liệu và nạp bài học

Trong Supabase → **SQL Editor** → **New query**, lần lượt dán toàn bộ nội dung và bấm **Run**:
1. `supabase/01_schema.sql` (tạo bảng và phân quyền).
   Sau đó chạy tiếp `supabase/01b_grants.sql` (cấp quyền gọi hàm).
2. `02_seed.sql` (25 bài học khởi đầu, đã ở trạng thái "Đang hiện"). Tệp này lớn, dán hết rồi Run một lần. Chạy lại nhiều lần cũng không sao: bài trùng mã sẽ được cập nhật.

## Bước 3 — Kết nối trang học với Supabase

1. Supabase → **Project Settings → API** (hoặc **Data API / API Keys**), chép **Project URL** và khoá **anon / publishable** (KHÔNG dùng khoá `service_role` hay `secret`).
2. Trên GitHub, mở `hoc/js/config.js` → bấm biểu tượng bút chì (Edit) → dán hai giá trị vào `SUPABASE_URL` và `SUPABASE_ANON_KEY` → **Commit changes**.
   (Hoặc gửi hai giá trị này cho Claude để điền giúp.)

## Bước 4 — Cài đặt đăng nhập

Supabase → **Authentication**:
1. **Sign In / Providers → Email**: tắt **Confirm email** (việc kiểm soát người vào học do mã tham gia đảm nhận; email xác nhận mặc định của Supabase hay bị chậm hoặc vào thư rác).
2. **URL Configuration**: **Site URL** và **Redirect URLs** đều là `https://npbtran.github.io/vstep-writing-b1b2/hoc/`
3. (Không bắt buộc) **Emails → SMTP Settings**: dùng Gmail với App Password để học viên tự lấy lại mật khẩu. Nếu chưa cài, cô đặt lại mật khẩu cho học viên ở trang **Học viên**.

## Bước 5 — Tạo tài khoản giáo viên

1. SQL Editor → mở `supabase/03_teacher_code.sql`, đổi `DOI-MA-NAY-2026` thành mã bí mật của cô → **Run**.
2. Mở trang học → **Tạo tài khoản bằng mã** → nhập mã đó → điền tên, email, mật khẩu.
3. Cô vào thẳng trang **Bài cần chấm**. Mã giáo viên chỉ dùng được 1 lần.

---

## Sử dụng hằng ngày

### Khi có học viên chuyển khoản
**Mã tham gia** → chọn **Gói** (thời hạn và số lượt chấm tự điền theo gói, sửa được) → ghi chú tên học viên → **Tạo mã** → **Sao chép tin nhắn mẫu** → gửi cho học viên qua email.

| Gói | Thời hạn học | Lượt chấm |
|---|---|---|
| Tự học | 4 tháng | 0 (tự chấm bằng bảng kiểm tra) |
| Có chấm chữa | 4 tháng | 10 |
| Cấp tốc 3 tuần | 1 tháng | 6 |
| Kèm 1-1 | 3 tháng | 20 |
| Nhóm nhỏ 1-5 | 2 tháng | 12 |
| Chấm thử miễn phí | 1 tháng | 1 |

Cho cả nhóm: tạo một mã với **Số người dùng được mã** = số học viên, điền **Lớp/đợt** (ví dụ `W-B1-01`).

### Chấm bài
**Bài cần chấm** → bấm tên học viên → nhập điểm 4 tiêu chí (thang 10, bước 0,5; bên dưới mỗi ô có mô tả mức B1 hoặc B2 theo mục tiêu của học viên) → chữa bài:
- Bôi đen chỗ sai → **Sửa lỗi** → gõ cách đúng. Trên trang học viên, chỗ sai hiện gạch đỏ, chỗ sửa hiện chữ xanh.
- **Thêm ghi chú** để chèn lời giải thích ngắn.
- **Lưu nháp** để chấm tiếp sau; **Gửi cho học viên** khi xong. Học viên chỉ thấy phản hồi sau khi cô bấm gửi.

### Học viên
Bấm tên học viên để đổi gói, cộng thêm lượt chấm, gia hạn, khóa tài khoản hoặc đặt lại mật khẩu.

### Sửa và thêm bài học
**Bài học** → bấm tên bài (hoặc **+ Bài mới**). Mỗi bài gồm các khối: đoạn giải thích, ô lưu ý, đề luyện viết, bài mẫu, mẫu câu, bảng tự kiểm tra, câu hỏi trắc nghiệm. Bấm **Xem trước** rồi **Lưu bài**. Đặt **Trạng thái = Nháp** để soạn trước, **Đang hiện** để mở cho học viên, hoặc hẹn giờ bằng ô **Hiện từ lúc**.

Câu hỏi trắc nghiệm viết mỗi dòng một câu, đánh dấu `*` trước đáp án đúng:
```
She ___ to school every day. | go | *goes | going || Chủ ngữ số ít nên dùng goes
```

## Lưu ý về dự án Supabase gói Free
Dự án gói Free bị tạm dừng nếu 7 ngày không có ai dùng. Khi có học viên học đều thì không sao. Nếu bị tạm dừng, vào Supabase bấm **Restore project**.
