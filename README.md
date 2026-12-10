# Làng Mù Sương & Bộ Sưu Tập Boardgame 3D

Bộ 5 trò chơi nhiều người chơi chạy trên GitHub Pages với Firebase Realtime Database (và chế độ chơi thử với Bot AI):

- **`docs/index.html` — Làng Mù Sương (Feign):** Suy luận xã hội ẩn vai cho 5–16 người chơi.
- **`docs/liars.html` — Quán Rượu Nói Dối (Liar's Bar 3D):** Đấu trí bàn rượu 3D cho 2–4 người chơi.
- **`docs/uno.html` — UNO Quốc Tế (3D POV):** Luật chuẩn Mattel cho 2–10 người chơi.
- **`docs/monopoly.html` — Cờ Tỷ Phú 3D (Business Tour):** Bàn cờ đảo nổi 3D cho 2–6 người chơi.
- **`docs/ludo.html` — Cờ Cá Ngựa 3D:** Luật chặn đường & đá quân đúng số xúc xắc cho 2–4 người chơi, kèm Camera 3D tự động zoom cận cảnh.

## Chơi

Admin đăng nhập bằng link email, nhập tên hiển thị và đặt mật khẩu rồi tạo phòng. Gửi link mời và mật khẩu cho bạn bè qua kênh riêng. Bạn bè nhập tên hiển thị và mật khẩu để vào phòng. Admin có thể kick người chơi, rời tab để trở lại sau hoặc đóng phòng ngay.

Phòng hết hiệu lực sau 1 giờ kể từ tín hiệu hiện diện cuối của admin. Quy tắc Firebase áp dụng mốc hết hạn ở máy chủ. Khi có trình duyệt đang theo dõi hoặc mở lại link, trình duyệt xóa bản ghi đã hết hạn. Bản web tĩnh không có tiến trình chạy theo lịch khi mọi tab đều đóng.

## Cấu hình

- Firebase Authentication bật Anonymous và Email link. Thêm tên miền GitHub Pages vào Authorized domains.
- Trong Realtime Database, đặt `adminAccess` thành chuỗi email duy nhất được chỉ định. Chỉ thay đổi bằng Firebase Console. Quy tắc yêu cầu email đã xác minh và đúng tài khoản mới có quyền admin. Không đưa email admin vào file cấu hình web.
- Áp dụng `database.rules.json`. Không dùng test mode. Điền cấu hình Firebase Web vào `docs/firebase-config.js`.
- GitHub Pages xuất bản từ `main` và thư mục `/docs`.

Chạy `npm test` bằng Node.js 24 để kiểm tra logic ván đấu, mật khẩu, giới hạn chỗ và thời hạn phòng.

## Đội hình & Vai trò chuẩn Feign

- **Phe Innocent (Dân Làng):** Doctor (Bác Sĩ), Insane (Người Điên), Snitch (Kẻ Chỉ Điểm) luôn thuộc Innocent. Các vai kép như Police (Cảnh Sát), Lookout (Người Quan Sát), Investigator (Điều Tra Viên), Tracker (Người Theo Dõi), Trapper (Thợ Bẫy), Provoker (Kẻ Khiêu Khích) có thể xuất hiện ở cả phe Innocent hoặc Imposter.
- **Phe Imposter (Kẻ Mạo Danh):** Cleaner (Người Dọn Dẹp), Blamer (Kẻ Đổ Tội) cùng các vai kép. Toàn phe Imposter có **1 lượt hạ sát chung** mỗi đêm; khi chỉ còn 1 Imposter, người đó được vừa hạ sát vừa dùng kỹ năng riêng.
- **Phe Neutral (Trung Lập):** Tối đa **1 Neutral mỗi ván** (0 hoặc 1 tùy chẵn/lẻ số người chơi sau khi chia Imposter): Survivor (Người Sống Sót), Serial Killer (Sát Nhân Hàng Loạt), Thief (Kẻ Trộm), Sorcerer (Pháp Sư), Haunter (Hồn Ma).
- **Không trùng vai chức năng thật:** Mỗi vai chức năng thật trong ván (trên toàn bộ Innocent, Imposter và Neutral) chỉ xuất hiện **tối đa 1 người duy nhất** (ví dụ: không thể có Police Innocent và Police Imposter cùng tồn tại trong 1 ván). Riêng **Insane (Người Điên)** có thể bốc trùng vai giả với nhau.
- **Insane (Người Điên):** Số lượng Insane luôn bằng đúng **một nửa tổng phe Innocent** (bằng số dân có chức năng thật: ví dụ 12 dân gồm 6 dân thường + 6 Insane, phòng 12 người gồm 5 dân thật + 5 Insane + 2 Imposter + 0 Neutral). Mỗi Insane bốc độc lập một thẻ Innocent đang có trong ván (nên có thể trùng nhau, ví dụ 2 Police điên và 1 Police thường), tự thấy mình đi làm nhiệm vụ như vai đó nhưng thực tế **không rời khỏi nhà** — không để lại dấu chân cho Tracker, không bị Lookout phát hiện và kết quả nhận về bị trộn ngẫu nhiên.

## Xử lý đêm & Bỏ phiếu ban ngày

- Police khóa cửa hành động trước. Các lượt ban đêm được diễn hoạt riêng cho từng người theo 4 bước: khóa cửa → kỹ năng tại chỗ & bẫy/theo dõi → kỹ năng chính → dọn dẹp & hạ sát.
- Investigator trả về **2 vai có thể xảy ra** (có tính dấu của Blamer).
- Sorcerer đoán đúng vai để giáng sét xuyên bảo vệ; đoán sai sẽ bị phản sét loại ngay lập tức.
- Snitch (1 lần) và Provoker (tối đa 2 lần) được hoàn lượt nếu mục tiêu chết ngay trong đêm đó.
- Serial Killer hành động mỗi đêm, vượt qua khóa cửa Police, bẫy Trapper và không bị Lookout/Tracker phát hiện.
- Ban ngày, người chơi chỉ bị trục xuất khi đạt **quá nửa đa số** (`⌊số người còn sống / 2⌋ + 1`). Vai của người đã bị loại được công bố công khai trên bản đồ (trừ khi bị Cleaner che).
