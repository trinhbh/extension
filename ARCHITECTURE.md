# Kiến Trúc & Ngữ Cảnh Dự Án: Tiện ích ob CSKH VNPT Nghệ An (Chrome Extension MV3)

## 1. Tổng quan & Cấu trúc thư mục
- **Tên Extension:** `Tiện ích ob CSKH VNPT Nghệ An` (Manifest V3, hiện tại `v1.0.4`).
- **GitHub Repo riêng:** `https://github.com/trinhbh/extension` (nhánh `main`).
- **Thư mục cài đặt chuẩn cho người dùng cuối:** `D:\tien_ich` (cập nhật bằng `D:\tien_ich\cap_nhat_nhanh.bat`).
- **Các file chính:**
  - `manifest.json`: Khai báo MV3, `host_permissions` (`onebss.vnpt.vn`, `outbound-auto.vnpt.vn`, `vnptnghean.com.vn`, `10.42.30.96:8000`, `crosssellccos.vnpt.vn`, GitHub/Google Drive).
  - `background.js`: Service worker xử lý xác thực VNPT Nghệ An, gửi PAN, gọi API nội bộ CSKH (`10.42.30.96:8000`), điều hướng tab (`OPEN_SEARCH_GENERAL`, `OPEN_CROSS_SELL`, `OPEN_CSKH_OTHER_SCRIPTS`, `FOCUS_OR_OPEN_CSKH`), kiểm tra cập nhật từ `version.json`.
  - `content.js` & `content.css`: Floating Widget (kéo thả 8 hướng, co giãn kích thước lưu ở `pan_widget_rect`).
  - `inject.js`: Chạy ở Main World của trang web để bắt gói tin OneBSS (`ONEBSS_SUBSCRIBERS_LOADED`), bắt JWT `vnptnghean.com.vn` (`VNPT_TOKEN_CAPTURED`), và kích hoạt nút `Khảo sát` (`ONEBSS_OPEN_KHAO_SAT`).
  - `popup.html`, `popup.js`, `popup.css`, `auth_service.js`: Giao diện popup đăng nhập OTP, cấu hình Token/API/URL CSKH, tùy biến 4 mẫu nội dung PAN, bật/tắt widget theo trang.
  - `default_danhmuc.js`: Danh mục đơn vị nhận việc, lãnh đạo phê duyệt và 36 mã đánh giá KHL (`KT1`..`TD3`).
  - `test_extension.js`: Bộ kiểm thử tự động 14 nhóm (`node test_extension.js`).

---

## 2. Kết nối với Backend CSKH (`http://10.42.30.96:8000`)
Mặc định gọi qua `pan_cskh_url` (lưu trong `chrome.storage.local`, mặc định `http://10.42.30.96:8000`), sử dụng `credentials: "include"` để mang theo cookie `access_token` của server CSKH (không gửi kèm Bearer Token của `vnptnghean.com.vn`).

### 2.1. `GET /api/khao-sat/assigned`
- **Query params:**
  - `nguoi_goi`: Username người gọi (VD: `trinhbh.nan`). Nếu truyền rỗng (`""`) thì trả về **tất cả** bản ghi trong ngày.
  - `ngay_giao`: Ngày giao định dạng `YYYY-MM-DD`.
- **Nguồn dữ liệu:** Gộp 2 bảng `khao_sat` (hiển thị nhãn **`Lắp mới`**, khóa `HDTB_ID`) và `khao_sat_bh` (hiển thị nhãn **`Báo hỏng`**, khóa `BAOHONG_ID`).
- **Các trường Extension đang đọc từ mỗi item trong `data`:**
  - `id`, `source_table` (`"khao_sat"` | `"khao_sat_bh"`)
  - `ma_tb`, `ten_tb` (`TEN_TB`), `so_dt`, `so_dt2`
  - `ngay_giao`, `ngay_ht` (`NGAY_HT`, dùng tính hiệu lực `48h - (sysdate - ngay_ht)` và sắp xếp tăng dần giữ nhóm cùng `SO_DT`)
  - `nguoi_goi` (`NGUOI_GOI`)
  - `trang_thai` (map từ `KET_QUA`: `NULL`/rỗng $\rightarrow$ `"Chưa gọi"`, `'HL'`, `'KHL'`, `'KTC'`, `'KTM'`, `'LOI'`)
  - `ghi_chu` (`GHI_CHU`)
  - `chuyenmang` (`CHUYENMANG`: khác `""` và khác `"0"` $\rightarrow$ tô màu hồng + nhãn đỏ **`🔀 Đối thủ`**)
  - `tram_vt` (`TRAM_VT`), `loaihinh_tb` (`LOAIHINH_TB`), `tocdo` (`TOCDO`), `ten_dt` (`TEN_DT`), `diachi_ld` (`DIACHI_LD`)
  - `other_campaigns` (`OTHER_CAMPAIGNS`): Mảng tên các cuộc khảo sát khác còn hiệu lực của SĐT $\rightarrow$ hiện nút **`📋 OB kịch bản khác (N)`**.

### 2.2. `POST /api/khao-sat/update-status`
- **Body JSON:**
  ```json
  {
    "id": 123,
    "source_table": "khao_sat",
    "nguoi_goi": "trinhbh.nan",
    "trang_thai": "HL",
    "so_dt_da_goi": "0912345678",
    "ghi_chu": "Nội dung ghi chú"
  }
  ```
- **Bộ mã `KET_QUA` Extension gửi lên:** `"Chưa gọi"`, `"HL"`, `"KHL"`, `"KTC"`, `"KTM"`, `"LOI"` (`LOI` hiển thị nhãn **`Hẹn gọi lại`**).

---

## 3. Các tích hợp nhanh trên Tab `DS Phân công OB` (`onebss.vnpt.vn/#/cskh/DSKhachHangKS`)
1. **Nhấn SĐT / Dòng thuê bao:**
   - Gọi EyeBeam (`eyebeam:{phone}`) nếu checkbox **📞 Gọi EyeBeam** đang bật + copy vào Clipboard.
   - Dán SĐT vào ô lọc **"Điện thoại khách hàng"** trên bảng OneBSS, nhấn `Enter`, đợi dòng khớp hiện ra rồi gửi `ONEBSS_OPEN_KHAO_SAT` sang `inject.js` để bấm nút **Khảo sát** (`.business_chart-pie-36`).
   - Lưu dòng đang chọn (`activeSurveyRow`), đánh dấu **`✅ Đang chọn`** và tự động `scrollIntoView` khi mở lại form.
2. **Nút `🔍 Tra cứu TH`:** Mở `https://onebss.vnpt.vn/#/search/SearchGeneral`, điền `ma_tb` vào ô **Mã thanh toán** và nhấn `Enter`.
3. **Nút `⚡ Cross Sell`:** Mở `http://crosssellccos.vnpt.vn/Views/KhachHang/ThongTinKhachHang.aspx`, điền SĐT (bỏ `0`/`84` đầu), nhấn `Enter`/`>>`, chờ form nạp xong rồi bấm **`Up Sell - CrossSell`**.
4. **Nút `📋 OB kịch bản khác (N)`:** Mở `http://10.42.30.96:8000/employee/tasks?phone={so_dt}&popup=1`.

---

## 4. Kiểm thử & Phát hành
- **Chạy test tự động:** `node test_extension.js` (toàn bộ 14 nhóm kiểm thử).
- **Đóng gói `.crx` & Đẩy Git:** `temp\day_len_git.bat` (nhớ giữ `Extension PAN/` trong `.gitignore` của repo cha `D:\python\CSKH` nếu đặt làm thư mục con).
