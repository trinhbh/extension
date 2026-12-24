# Hướng Dẫn Cài Đặt & Sử Dụng Chrome Extension "Tiện ích ob CSKH VNPT Nghệ An"

Extension được phát triển theo tiêu chuẩn **Manifest V3** an toàn nhất của Google Chrome, hỗ trợ tự động thu thập thông tin thuê bao từ trang OneBSS và đóng gói gửi PAN sang hệ thống VNPT Nghệ An.

---

## 1. Cách Cài Đặt Vào Trình Duyệt (Chrome / Cốc Cốc / Edge)

1. Mở trình duyệt Chrome (hoặc Edge / Cốc Cốc) và truy cập vào đường dẫn:
   ```text
   chrome://extensions/
   ```
2. Bật công tắc **"Chế độ dành cho nhà phát triển" (Developer mode)** ở góc trên bên phải màn hình.
3. Bấm vào nút **"Tải tiện ích đã giải nén" (Load unpacked)** ở góc trên bên trái.
4. Chọn thư mục dự án:
   ```text
   D:\python\Extension PAN
   ```
5. Tiện ích **"Tiện ích ob CSKH VNPT Nghệ An"** sẽ xuất hiện trên thanh công cụ của trình duyệt. Bạn nên bấm vào biểu tượng "Mảnh ghép" trên thanh công cụ và ghim (Pin 📌) extension để tiện sử dụng.

---

## 2. Hướng Dẫn Cấu Hình & Tùy Biến Mẫu Nội Dung

Bấm vào biểu tượng của Extension trên thanh công cụ:
* **Tab "Mẫu nội dung" (MỚI)**:
  - Chọn 1 trong 4 loại PAN cần chỉnh sửa câu từ:
    + `1. Gửi PAN xử lý`
    + `2. Gửi PAN lắp đặt mới`
    + `3. Gửi PAN KPSLL`
    + `4. Chọn danh sách (outbound-auto)`
  - Tự do thay đổi văn phong theo ý muốn. Bạn có thể sử dụng các biến giữ chỗ:
    `{MA_TB}`, `{TEN_TB}`, `{DIACHI_LD}`, `{DIENTHOAI_KH}`, `{LOAIHINH_TB}`, `{TO_KT_QL}`, `{TENPHONG}`, `{THOI_GIAN}`, `{DANH_SACH_CHON}`
  - Bấm **"Lưu mẫu này"** (hoặc bấm **"Khôi phục mặc định"** để lấy lại mẫu gốc).
* **Tab "Token & API"**:
  - Dán Bearer Token vào ô nhập và bấm **"Lưu cấu hình"**.
* **Tab "Đăng nhập"**:
  - Nhập Tên đăng nhập / Mã nhân viên và Mật khẩu để nhận mã xác thực OTP.

---

## 3. Hướng Dẫn Sử Dụng Trên OneBSS

1. Truy cập vào trang OneBSS:
   - `https://onebss.vnpt.vn/#/cskh/DanhSachKSTB5NgayKLL`
   - Hoặc `https://onebss.vnpt.vn/#/cskh/DSKhachHangKS`
   - Hoặc `https://onebss.vnpt.vn/#/search/SearchGeneral`
2. Ở góc dưới bên phải màn hình, bạn sẽ thấy một **Nút tròn màu xanh (Trợ lý PAN)**.
3. Bấm vào nút tròn để mở bảng điều khiển:
   - **Click vào bất kỳ dòng nào trong bảng dữ liệu OneBSS**, toàn bộ nội dung mẫu sẽ tự động được điền thông tin của thuê bao đó.
   - Chọn loại PAN tương ứng (`1. Gửi PAN xử lý`, `2. Gửi PAN lắp đặt mới`, `3. Gửi PAN KPSLL`).
4. **Các nút thao tác**:
   - **"📋 Sao chép nội dung"**: Bấm 1 click là copy toàn bộ nội dung vào bộ nhớ tạm (Clipboard) để dán sang Zalo/Telegram.
   - **"🔄 Đặt lại mẫu"**: Nếu bạn lỡ tay xóa hoặc sửa nhầm text, bấm nút này để tự động điền lại mẫu chuẩn ban đầu.

---

## 4. Hướng Dẫn Sử Dụng Trên Trang outbound-auto.vnpt.vn (Loại 4. Chọn danh sách)

1. Khi bạn truy cập vào trang `http://outbound-auto.vnpt.vn/`:
   - Tiện ích tự động nhận diện và chuyển sang **"4. Chọn danh sách"**.
2. **Khối Checklist động**:
   - Được nạp tự động từ tham số `"checklist_items"` trong file `version.json` (Google Drive hoặc Web Server).
   - Quản trị viên có thể tùy ý sửa đổi, thêm bớt các mục trong `version.json` mà người dùng không cần cài lại code:
     ```json
     "checklist_items": [
       "1. chọn 1",
       "2. chọn 2",
       "3. chọn 3"
     ]
     ```
3. Bạn tích chọn các mục mong muốn:
   - Hệ thống tự động tạo chuỗi nối nhau bằng dấu `_` và xuống hàng sau mỗi lựa chọn:
     ```text
     1. chọn 1_
     2. chọn 2_
     4. chọn 4
     ```
   - Chuỗi này lập tức được điền vào ô nội dung giúp văn bản thông thoáng, dễ nhìn.
4. Bấm **"📋 Sao chép nội dung"** để sao chép kết quả vào bộ nhớ tạm.

---

## 5. Hướng Dẫn Chủ Động Bật / Tắt Tiện Ích (Theo Từng Trang Web)

* **Trên các trang đã chỉ định (`onebss.vnpt.vn`, `outbound-auto.vnpt.vn`)**:
  - Tiện ích **tự động hiển thị** và chọn sẵn loại PAN tương ứng (Loại 3 cho `DanhSachKSTB5NgayKLL`, Loại 4 cho `outbound-auto`, Loại 1 cho OneBSS).
  - Khi không muốn icon chiếm chỗ: Bấm nút **✕** màu đỏ ở góc widget để tắt nhanh.
* **Trên các trang web bất kỳ khác (URL bất kỳ)**:
  - Icon trợ lý **mặc định ẩn** để không làm vướng màn hình khi làm việc thông thường.
  - Khi cần sử dụng: Bấm vào biểu tượng Extension trên thanh công cụ $\rightarrow$ Gạt công tắc góc trên sang **BẬT (ON)**.
  - Trợ lý sẽ xuất hiện ngay trên trang hiện tại với **đầy đủ 4 loại PAN (1, 2, 3, 4)** (mặc định Loại 1) để người dùng tự do lựa chọn.

---

## 6. Cơ Chế Cảnh Báo Phiên Bản Mới & Cập Nhật Chủ Động

Tiện ích được tích hợp sẵn cơ chế kiểm tra và cập nhật phiên bản:
* **Kiểm tra tự động**:
  - Tiện ích tự động kiểm tra phiên bản mới định kỳ và mỗi khi khởi động trình duyệt bằng cách đọc file metadata `version.json` (hoặc `updates.xml`).
  - Khi có phiên bản mới, **thanh cảnh báo màu cam nổi bật** sẽ hiển thị ngay trên bảng điều khiển nổi OneBSS và bên trong giao diện Popup của tiện ích kèm theo số phiên bản mới và changelog.
* **Chủ động cập nhật**:
  - Người dùng chỉ cần bấm nút **"Cập nhật ngay"** trên thanh cảnh báo hoặc trong Popup.
  - Tiện ích sẽ gọi cơ chế tự động ngầm của Chrome (`chrome.runtime.requestUpdateCheck`) để Chrome tự động tải bản `.crx` mới và ghi đè phiên bản mới ngầm, sau đó tự khởi động lại tiện ích mà **hoàn toàn không mở tab hay tải file `.zip` thủ công**.
* **Đóng gói file .crx để kích hoạt cập nhật ngầm 100%**:
  - Chạy file `pack_extension.bat` trong thư mục tiện ích (hoặc vào `chrome://extensions/` bấm **"Đóng gói tiện ích"**) để tạo file `Extension_PAN.crx`.
  - Cài đặt tiện ích bằng file `.crx` này vào Chrome. Khi có bản cập nhật mới, Chrome sẽ tự động cập nhật ngầm 100% khi bấm nút.
* **Kiểm tra thủ công**:
  - Bấm vào biểu tượng Extension -> Click vào nút link **"Kiểm tra cập nhật"** ở chân trang Popup để kiểm tra phiên bản mới bất kỳ lúc nào.
* **Cấu hình đường dẫn máy chủ kiểm tra cập nhật**:
  - Trong Popup -> Tab **"Token & API"** -> Nhập đường dẫn link JSON chứa thông tin phiên bản mới vào ô **"URL kiểm tra phiên bản mới"** (mặc định trỏ về máy chủ nội bộ hoặc Google Drive).

