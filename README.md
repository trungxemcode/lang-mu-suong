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

Chủ phòng chọn bốn vai kỹ năng theo thứ tự tại màn hình tạo phòng. Đội hình
12 người có bốn vai kỹ năng Ánh Sáng, bốn Người Mộng Du mang các vai đó làm
vỏ bọc, hai Bóng Tối và hai Trung lập. Ghế dư là Dân Làng. Với nhóm nhỏ,
game lấy các vai đầu danh sách và giảm theo từng cặp để vẫn giữ số vai kỹ năng
Ánh Sáng bằng số Người Mộng Du. Phòng 5–7 người dùng một Bóng Tối và chỉ thêm
một Trung lập khi có 7 người.

Có thể chọn mục tiêu ngay trên nhà hoặc trong danh sách kỹ năng. Lượt di
chuyển hiện màu trắng trên máy của người di chuyển và theo màu ghế trên máy
chủ nhà bị ghé. Các ngoại lệ ẩn thân của từng vai vẫn áp dụng.

## Xử lý đêm

Người chơi có 30 giây để đổi lựa chọn. Chủ phòng khóa lệnh, chạy 5 tầng
(tại chỗ, bẫy rồi chặn cửa, giám sát, kỹ năng chính, hạ sát) và phát replay
riêng theo 4 nhịp trong 6,5 giây. Hòa phiếu hạ sát thì Bóng Tối bỏ lượt.
Hai vai Police và Trapper chọn chéo nhau sẽ triệt tiêu. Sorcerer bị loại khi
đoán sai lần thứ ba.

Hiệu ứng mang dữ liệu kín được gửi riêng cho tài khoản có quyền nhìn thấy.
Hết replay, cả phòng nhận nhật ký sáng, danh tính được công bố và kết quả
Snitch. Người có báo cáo điều tra hoặc cảnh báo riêng nhận thông báo cá nhân.

Khi bấm bắt đầu, người chơi nhận riêng một thẻ vai tiếng Việt gồm phe, nhiệm vụ
và điều kiện thắng. Pha chuẩn bị 30 giây tự động chuyển sang Đêm 1. Trong thời
gian chuẩn bị chưa mở chọn kỹ năng hay chat phe. Giờ chuẩn bị độc lập với thời
gian chọn kỹ năng ban đêm do admin cấu hình.
