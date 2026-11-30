# Làng Mù Sương trên GitHub Pages

Game suy luận xã hội 5–12 người. GitHub Pages phục vụ web tĩnh. Firebase Authentication cấp phiên ẩn danh cho từng người chơi. Firebase Realtime Database gửi trạng thái phòng theo thời gian thực. Bạn bè mở link bằng Safari hoặc Chrome và dùng biệt danh.

## Kết nối Firebase

1. Tạo dự án riêng trên Firebase ở gói Spark. Thêm ứng dụng Web và bật Authentication → Sign-in method → Anonymous.
2. Tạo Realtime Database ở chế độ Locked. Trong thẻ Rules, dán nội dung `database.rules.json` rồi Publish. Có thể triển khai từ dòng lệnh bằng `firebase deploy --only database --project ID-DU-AN`.
3. Điền cấu hình Web từ Firebase Project settings vào `docs/firebase-config.js`, gồm URL chính xác của Realtime Database. Dùng đúng cấu hình Web công khai của dự án. Tài khoản dịch vụ và khóa bí mật không dùng trong web.

## Mở link chơi

1. Đẩy mã vào một repo GitHub dành cho game. Vào Settings → Pages, chọn Deploy from a branch, nhánh `main` và thư mục `/docs`.
2. Chờ GitHub Pages báo địa chỉ đã hoạt động. Mở địa chỉ đó trên điện thoại, nhập tên, chọn **Tạo phòng** rồi bấm **Sao chép lời mời**. Bạn bè dùng link hoặc nhập mã 6 ký tự.
3. Chủ phòng giữ tab hoạt động để xử lý lượt chơi. Có thể thảo luận bằng cuộc gọi nhóm Discord, Zalo hoặc Messenger và dùng chat chữ trong game. Nếu trình duyệt treo tab của chủ phòng, ván chờ đến khi chủ phòng mở lại. Tải lại trang bằng cùng trình duyệt và cùng phiên ẩn danh để tiếp tục.

## Vòng đời phòng

- Chủ phòng bấm **Rời phòng** để đóng phòng ngay. Sau ván, có 5 phút để xem kết quả hoặc mở ván mới.
- Phòng hết hạn sau 2 giờ kể từ thao tác hợp lệ gần nhất. Nếu vẫn có người kết nối hoặc có ai mở lại lời mời, trình duyệt sẽ yêu cầu Firebase xóa phòng đã hết hạn.
- Khi mọi thiết bị đã đóng tab, bản web tĩnh không có tiến trình chạy nền để xóa đúng giờ. Phòng hết hạn bị từ chối khi truy cập lại. Muốn đảm bảo xóa vật lý đúng lịch cho cả phòng không được mở lại, cần một tiến trình dọn định kỳ bên ngoài trình duyệt.
- Firebase giới hạn người chơi chỉ đọc vai riêng và trạng thái công khai của phòng. Máy chủ phòng chạy trong trình duyệt của chủ phòng, vì vậy chủ phòng có thể xem dữ liệu bí mật của ván. Nên dùng cho nhóm tin nhau.

`npm test` kiểm tra logic phòng bằng Node.js 24. Các kiểm thử này không cần kết nối Firebase.
