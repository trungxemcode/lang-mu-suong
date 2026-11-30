# Làng Mù Co

Game suy luận xã hội cho 5–16 người, chạy trên GitHub Pages với Firebase Realtime Database.

## Chơi

Admin đăng nhập bằng link email, nhập tên hiển thị và đặt mật khẩu rồi tạo phòng. Gửi link mời và mật khẩu cho bạn bè qua kênh riêng. Bạn bè nhập tên hiển thị và mật khẩu để vào phòng. Admin có thể kick người chơi, rời tab để trở lại sau hoặc đóng phòng ngay.

Phòng hết hiệu lực sau 1 giờ kể từ tín hiệu hiện diện cuối của admin. Quy tắc Firebase áp dụng mốc hết hạn ở máy chủ. Khi có trình duyệt đang theo dõi hoặc mở lại link, trình duyệt xóa bản ghi đã hết hạn. Bản web tĩnh không có tiến trình chạy theo lịch khi mọi tab đều đóng.

## Cấu hình

- Firebase Authentication bật Anonymous và Email link. Thêm tên miền GitHub Pages vào Authorized domains.
- Trong Realtime Database, đặt `adminAccess` thành chuỗi email duy nhất được chỉ định. Chỉ thay đổi bằng Firebase Console. Quy tắc yêu cầu email đã xác minh và đúng tài khoản mới có quyền admin. Không đưa email admin vào file cấu hình web.
- Áp dụng `database.rules.json`. Không dùng test mode. Điền cấu hình Firebase Web vào `docs/firebase-config.js`.
- GitHub Pages xuất bản từ `main` và thư mục `/docs`.

Chạy `npm test` bằng Node.js 24 để kiểm tra logic ván đấu, mật khẩu, giới hạn chỗ và thời hạn phòng.

## Đội hình sân làng

Chủ phòng chọn bốn vai kỹ năng theo thứ tự. Số Người Mộng Du luôn bằng số
vai Ánh Sáng có kỹ năng. Mỗi Người Mộng Du bốc độc lập một thẻ giả từ các
vai Ánh Sáng có kỹ năng đã được chia trong ván. Nhiều người có thể bốc cùng
một thẻ và giữ thẻ đó suốt ván.

Phòng 12 người có bốn vai Ánh Sáng có kỹ năng, bốn Người Mộng Du, hai
Bóng Tối và hai Trung lập. Phòng 13–16 người lặp một hoặc hai vai Ánh Sáng
đã chọn. Phòng 5–6 người có một Bóng Tối, phòng 7–14 người có hai và phòng
15–16 người có ba.

Ba vai Trung lập là Sát Nhân, Kẻ Trộm Vai và Pháp Sư. Người chơi chọn mục
tiêu trực tiếp trên bản đồ. Lượt di chuyển của bản thân hiện màu trắng,
còn khách đến nhà được hiển thị ẩn danh.

## Xử lý đêm

Người Khóa Cửa hành động trước. Các lượt ban đêm được chiếu riêng cho
từng người. Tối đa hai Bóng Tối có thể đi hạ sát, mỗi người chọn một mục tiêu hoặc dùng kỹ năng riêng. Khi chỉ còn một Bóng Tối, người đó có thể làm cả hai và hạ sát tối đa một mục tiêu. Pháp Sư được phép sai
một lần và sẽ bị loại nếu đoán sai lần thứ hai.

Hiệu ứng mang dữ liệu kín được gửi riêng cho tài khoản có quyền nhìn thấy.
Hết replay, cả phòng nhận nhật ký sáng, danh tính được công bố và kết quả
Snitch. Người có báo cáo điều tra hoặc cảnh báo riêng nhận thông báo cá nhân.

Khi bấm bắt đầu, người chơi nhận riêng một thẻ vai tiếng Việt gồm phe, nhiệm vụ
và điều kiện thắng. Pha chuẩn bị 30 giây tự động chuyển sang Đêm 1. Trong thời
gian chuẩn bị chưa mở chọn kỹ năng hay chat phe. Giờ chuẩn bị độc lập với thời
gian chọn kỹ năng ban đêm do admin cấu hình.
