-- Chạy ngay sau 01_schema.sql.
-- Cấp quyền gọi hàm và dùng sequence cho người dùng đã đăng nhập
-- (cần khi dự án tạo với tùy chọn "Grant API access to new tables automatically" đang tắt).
grant execute on all functions in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
