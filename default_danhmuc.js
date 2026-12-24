/**
 * default_danhmuc.js
 * Danh mục đơn vị và nhân sự lãnh đạo phụ trách nhận việc (Dữ liệu nền tảng fallback)
 */

const DEFAULT_LANH_DAO_DON_VI = [
  {"don_vi_display": "Phòng Kỹ thuật Đầu tư", "don_vi_id": 2, "lanh_dao": [{"id": 36, "name": "Lê Công Tú"}, {"id": 10, "name": "Nguyễn Thanh Tùng"}]},
  {"don_vi_display": "Trung tâm Hạ tầng", "don_vi_id": 163, "lanh_dao": [{"id": 521, "name": "Trần Nam - Giám đốc"}, {"id": 638, "name": "Phan Anh Tuấn - Phó Giám đốc"}, {"id": 598, "name": "Nguyễn Mạnh Cường - Tổ 1"}, {"id": 21, "name": "Nguyễn Văn Huy - DLG-TKY"}, {"id": 23, "name": "Thái Hồng Lương - Phó Giám Đốc"}, {"id": 13, "name": "Nguyễn Văn Hải - Tổ 2"}, {"id": 218, "name": "Hồ Trung Chính - VIH2-NLC"}, {"id": 42, "name": "Trần Nam Sơn - TCG"}, {"id": 1425, "name": "Nguyễn Bảo Trung - DCU-YTH"}, {"id": 627, "name": "Lê Đăng Vĩnh - OMC"}, {"id": 104, "name": "Lang Kim Thanh - QCU-QPG"}, {"id": 17, "name": "Nguyễn Ngọc Tân - QLU"}, {"id": 37, "name": "Trần Đức Trọng - VIH1-NDN"}, {"id": 132, "name": "Nguyễn Chí Sáng - ASN-CCG"}, {"id": 30, "name": "Lô Huy Quang - TDG"}, {"id": 1328, "name": "Chế Đình Phác - NGD"}, {"id": 650, "name": "Trần Bảo Lâm - KSN"}, {"id": 645, "name": "Nguyễn Xuân Thương - QHP"}]},
  {"don_vi_display": "Trung tâm Kinh doanh Giải pháp", "don_vi_id": 191, "lanh_dao": [{"id": 12, "name": "Nguyễn Trần Phương"}]},
  {"don_vi_display": "Trung tâm Chăm sóc Khách hàng", "don_vi_id": 189, "lanh_dao": [{"id": 1375, "name": "Lê Thái Hà"}, {"id": 1130, "name": "Trần Thị Thúy"}, {"id": 1111, "name": "Tôn Trung Anh"}]},
  {"don_vi_display": "TTVT Anh Sơn", "don_vi_id": 9, "lanh_dao": [{"id": 350, "name": "Chu Xuân Sơn"}]},
  {"don_vi_display": "TTVT Cửa Lò", "don_vi_id": 10, "lanh_dao": []},
  {"don_vi_display": "TTVT Con Cuông", "don_vi_id": 7, "lanh_dao": [{"id": 220, "name": "Bùi Tiến Lâm"}]},
  {"don_vi_display": "TTVT Diễn Châu", "don_vi_id": 11, "lanh_dao": [{"id": 29, "name": "Tào Văn Hùng"}, {"id": 176, "name": "Trần Nguyên Sơn"}]},
  {"don_vi_display": "TTVT Đô Lương", "don_vi_id": 12, "lanh_dao": [{"id": 371, "name": "Phan Bùi Dương"}, {"id": 492, "name": "Dương Thanh Đức"}]},
  {"don_vi_display": "TTVT Hưng Nguyên", "don_vi_id": 13, "lanh_dao": []},
  {"don_vi_display": "TTVT Kỳ Sơn", "don_vi_id": 14, "lanh_dao": [{"id": 292, "name": "Trần Lương Hiền"}, {"id": 282, "name": "Nguyễn Quang Trung"}]},
  {"don_vi_display": "TTVT Nam Đàn", "don_vi_id": 15, "lanh_dao": [{"id": 138, "name": "Trần Minh Hải"}, {"id": 224, "name": "Trần Thái Đức"}]},
  {"don_vi_display": "TTVT Nghi Lộc", "don_vi_id": 16, "lanh_dao": [{"id": 794, "name": "Trần Ngọc Minh"}, {"id": 33, "name": "Nguyễn Đức Sơn"}]},
  {"don_vi_display": "TTVT Quế Phong", "don_vi_id": 20, "lanh_dao": [{"id": 139, "name": "Nguyễn Anh Thư"}, {"id": 94, "name": "Lê Văn Dũng"}]},
  {"don_vi_display": "TTVT Quỳ Châu", "don_vi_id": 17, "lanh_dao": [{"id": 780, "name": "Trần Thọ Đạo"}, {"id": 779, "name": "Thái Đình Nguyên"}]},
  {"don_vi_display": "TTVT Quỳ Hợp", "don_vi_id": 18, "lanh_dao": [{"id": 747, "name": "Hoàng Văn Sơn"}, {"id": 34, "name": "Võ Thái Ngọc Trung"}]},
  {"don_vi_display": "TTVT Tân Kỳ", "don_vi_id": 22, "lanh_dao": [{"id": 360, "name": "Dương Quang Thanh"}]},
  {"don_vi_display": "TTVT Thái Hòa Nghĩa Đàn", "don_vi_id": 23, "lanh_dao": [{"id": 98, "name": "Nguyễn Hải Chung"}, {"id": 368, "name": "Lê Tiến Dũng"}]},
  {"don_vi_display": "TTVT Thanh Chương", "don_vi_id": 21, "lanh_dao": [{"id": 301, "name": "Lưu Trung Hiếu"}, {"id": 419, "name": "Nguyễn Hữu Đang"}]},
  {"don_vi_display": "TTVT Tương Dương", "don_vi_id": 25, "lanh_dao": [{"id": 490, "name": "Lê Mạnh Hà"}, {"id": 668, "name": "Nguyễn Ngọc Nam"}]},
  {"don_vi_display": "TTVT Quỳnh Lưu", "don_vi_id": 19, "lanh_dao": [{"id": 25, "name": "Nguyễn Tiến Khoa"}, {"id": 153, "name": "Hồ Sỹ Anh Tuấn"}, {"id": 276, "name": "Nguyễn Sỹ Hiếu"}, {"id": 379, "name": "Hoàng Minh Đại"}]},
  {"don_vi_display": "TTVT Vinh 1", "don_vi_id": 5, "lanh_dao": [{"id": 96, "name": "Lê Quang Hùng"}, {"id": 306, "name": "Nguyễn Thế Anh"}]},
  {"don_vi_display": "TTVT Vinh 2", "don_vi_id": 8, "lanh_dao": [{"id": 263, "name": "Lưu Văn Hạnh"}, {"id": 192, "name": "Chu Văn Tâm"}, {"id": 88, "name": "Trần Văn Căn"}, {"id": 418, "name": "Nguyễn Trọng Sen"}]},
  {"don_vi_display": "TTVT Yên Thành", "don_vi_id": 24, "lanh_dao": [{"id": 662, "name": "Nguyễn Huy Hoàng"}, {"id": 659, "name": "Nguyễn Sỹ Oanh"}]},
  {"don_vi_display": "VNPT Anh Sơn", "don_vi_id": 172, "lanh_dao": [{"id": 981, "name": "Trần Cao Cường"}]},
  {"don_vi_display": "VNPT Con Cuông", "don_vi_id": 173, "lanh_dao": [{"id": 840, "name": "Hà Ngọc Phú"}]},
  {"don_vi_display": "VNPT Diễn Châu", "don_vi_id": 184, "lanh_dao": [{"id": 1017, "name": "Nguyễn Thế Hoàng"}, {"id": 1090, "name": "Nguyễn Thùy Linh"}]},
  {"don_vi_display": "VNPT Đô Lương", "don_vi_id": 171, "lanh_dao": [{"id": 811, "name": "Hoàng Thế Phương"}, {"id": 867, "name": "Nguyễn Hữu Thắng"}]},
  {"don_vi_display": "VNPT Nghĩa Đàn", "don_vi_id": 167, "lanh_dao": [{"id": 763, "name": "Nguyễn Anh Tú"}]},
  {"don_vi_display": "VNPT Nghi Lộc", "don_vi_id": 183, "lanh_dao": [{"id": 95, "name": "Nguyễn Văn Chiến"}, {"id": 351, "name": "Hoàng Anh Thắng"}]},
  {"don_vi_display": "VNPT Yên Thành", "don_vi_id": 166, "lanh_dao": [{"id": 182, "name": "Nguyễn Công Thắng"}, {"id": 723, "name": "Trần Thị Giang"}]},
  {"don_vi_display": "VNPT Nam Đàn", "don_vi_id": 179, "lanh_dao": [{"id": 71, "name": "Trần Đức Anh"}, {"id": 1056, "name": "Nguyễn Xuân Hồng"}]},
  {"don_vi_display": "VNPT Thanh Chương", "don_vi_id": 181, "lanh_dao": [{"id": 1000, "name": "Nguyễn Xuân Thịnh"}, {"id": 730, "name": "Trần Quang Phương"}]},
  {"don_vi_display": "VNPT Tân Kỳ", "don_vi_id": 182, "lanh_dao": [{"id": 1014, "name": "Trần Quốc Thành"}]},
  {"don_vi_display": "VNPT Quỳnh Lưu", "don_vi_id": 185, "lanh_dao": [{"id": 1091, "name": "Đậu Hải Dương"}, {"id": 84, "name": "Nguyễn Khắc Tiến"}]},
  {"don_vi_display": "VNPT Vinh 2", "don_vi_id": 177, "lanh_dao": [{"id": 263, "name": "Lưu Văn Hạnh"}]},
  {"don_vi_display": "VNPT Vinh 1", "don_vi_id": 165, "lanh_dao": [{"id": 141, "name": "Nguyễn Đăng Đồng"}]},
  {"don_vi_display": "VNPT Quỳ Hợp", "don_vi_id": 168, "lanh_dao": [{"id": 367, "name": "Hoàng Văn Hoa"}]},
  {"don_vi_display": "VNPT Kỳ Sơn", "don_vi_id": 175, "lanh_dao": [{"id": 150, "name": "Trần Xuân Toàn"}]},
  {"don_vi_display": "VNPT Quế Phong", "don_vi_id": 170, "lanh_dao": [{"id": 219, "name": "Nguyễn Thế Anh"}]},
  {"don_vi_display": "VNPT Tương Dương", "don_vi_id": 174, "lanh_dao": [{"id": 865, "name": "Thái Bá Hộ"}]},
  {"don_vi_display": "VNPT Quỳ Châu", "don_vi_id": 169, "lanh_dao": [{"id": 291, "name": "Phan Xuân Bảy"}]}
];

const DEFAULT_FORM_OPTIONS = {
  "quy_trinh": [
    {
      "id": 820,
      "name": "Xử lý đứt S1/S2"
    },
    {
      "id": 821,
      "name": "Bổ sung hạ tầng S1/S2"
    },
    {
      "id": 831,
      "name": "Xử lý Suy Hao"
    },
    {
      "id": 832,
      "name": "Chuẩn hóa OLT-S1-S2"
    },
    {
      "id": 883,
      "name": "Chỉnh trang ngoại vi (Cáp/Cột/Tủ Hộp)"
    },
    {
      "id": 884,
      "name": "Phản ánh nóng - TTVT/VNPT KV"
    }
  ],
  "vi_tri": [
    "Hạ tầng",
    "Hỗ trợ KHDN",
    "Hỗ trợ kỹ thuật/Kinh doanh",
    "Kỹ thuật địa bàn",
    "Tổng hợp"
  ],
  "cong_viec": [
    {
      "id": 1,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt bổ sung thiết bị, thay thế thiết bị viễn thông"
    },
    {
      "id": 14,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Thực hiện B2A tại nhà khách hàng"
    },
    {
      "id": 16,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Duy tu bảo dưỡng tủ/ hộp của mạng ODN (có đăng ký tác động sự cố trên OneBSS)"
    },
    {
      "id": 18,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Tập huấn, hướng dẫn sử dụng dịch vụ CNTT tại địa điểm của KH"
    },
    {
      "id": 19,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Tiếp nhận và xử lý các yêu cầu của KH ở mức độ 1"
    },
    {
      "id": 20,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Thực hiện B2A, thu cước"
    },
    {
      "id": 21,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Xác minh các dịch vụ CNTT rời mạng"
    },
    {
      "id": 22,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Gia hạn các HĐ dịch vụ CNTT hiện hữu"
    },
    {
      "id": 23,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt/ thay thế thiết bị nguồn điện (tủ nguồn DC, máy phát điện, Accu)"
    },
    {
      "id": 24,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt/ thay thế thiết bị phụ trợ (quạt thông gió, cắt lọc sét, ATS, bộ điều khiển, giám sát, tủ phối nguồn AC)"
    },
    {
      "id": 25,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt thay thế phần tử trong thiết bị VT (các loại card của thiết bị VT)"
    },
    {
      "id": 26,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Kiểm tra cảnh báo ngoài, hệ thống nguồn điện (AC/DC), chạy thử máy nổ, phụ trợ, vệ sinh công nghiệp nhà trạm"
    },
    {
      "id": 27,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng cột Anten"
    },
    {
      "id": 28,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng Outdoor (các công việc dưới cột Anten, bên ngoài nhà trạm)"
    },
    {
      "id": 29,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng Indoor (các công việc trong nhà trạm)"
    },
    {
      "id": 30,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Tuần tra, duy tu bảo dưỡng cột, tuyến cáp trục (mạng cáp truyền dẫn)"
    },
    {
      "id": 31,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Tuần tra, duy tu bảo dưỡng cột, tuyến cáp ODN (mạng ngoại vi)"
    },
    {
      "id": 32,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Kiểm tra, duy tu bảo dưỡng tủ/hộp đến S2 mạng ODN (mạng ngoại vi)"
    },
    {
      "id": 33,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý cáp trục"
    },
    {
      "id": 34,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý sự cố về hệ thống phụ trợ (điều hòa, quạt gió, cắt lọc sét, bộ điều khiển giám sát)"
    },
    {
      "id": 35,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý sự cố về nguồn điện (tủ nguồn DC, máy phát điện, accu)"
    },
    {
      "id": 36,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý sự cố về thiết bị VT-CNTT"
    },
    {
      "id": 37,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Công việc khác"
    },
    {
      "id": 38,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Công việc khác"
    },
    {
      "id": 39,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Công việc khác"
    },
    {
      "id": 40,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Công việc khác"
    },
    {
      "id": 41,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Xử lý suy hao (TB gần ngưỡng, chưa xuất phiếu chủ động trên OneBSS) (lần 1)"
    },
    {
      "id": 44,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Đấu nối cổng PON/ tuyến cáp ODN mới để phát triển dịch vụ"
    },
    {
      "id": 45,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Tối ưu hàn nối quay đầu cáp, dịch chuyển tủ/hộp mạng ngoại vi để mở rộng năng lực và nâng cao chất lượng"
    },
    {
      "id": 46,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Khảo sát triển khai hạ tầng (mạng quang, mạng LAN, …) trong khu vực/ tòa nhà của KH"
    },
    {
      "id": 47,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Thi công lắp đặt mạng quang thuê bao, mạng LAN trong khu vực/ tòa nhà của KH"
    },
    {
      "id": 48,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý cáp ODN (có nhập đăng ký sự cố trên OneBSS)"
    },
    {
      "id": 49,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Xử lý PA khách hàng di động"
    },
    {
      "id": 51,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Lập danh sách thuê  bao rời mạng cần thu hồi thiết bị"
    },
    {
      "id": 52,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Nhận bàn giao thiết bị thu hồi từ NVKT, nhập kho trên phần mềm và ký số"
    },
    {
      "id": 53,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Báo cáo số liệu thu hồi thiết bị"
    },
    {
      "id": 54,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Gửi vật tư, thiết bị cho ĐHTT/đơn vị khác"
    },
    {
      "id": 55,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Báo cáo nhu cầu tạm ứng tiền"
    },
    {
      "id": 56,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Báo cáo kiểm kê tài sản cố định"
    },
    {
      "id": 57,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Báo cáo kiểm kê Công cụ dụng cụ"
    },
    {
      "id": 58,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Theo dõi TSCĐ, thiết bị được lắp mới, điều chuyển"
    },
    {
      "id": 59,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Hồ sơ thanh lý vật tư, CCDC, tài sản"
    },
    {
      "id": 60,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Kiểm kê công nợ"
    },
    {
      "id": 61,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Đối soát STB xuất dùng trong tháng"
    },
    {
      "id": 62,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Đối soát số thiết bị Mesh, Camera lắp đặt trong tháng"
    },
    {
      "id": 63,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Đối soát điện nước dùng chung với đối tác"
    },
    {
      "id": 64,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Đăng ký nhu cầu vật tư thường xuyên"
    },
    {
      "id": 65,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Cấp phát , chuyển kho vật tư cho NLĐ"
    },
    {
      "id": 66,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Quyết toán vật tư"
    },
    {
      "id": 67,
      "nhom_nhan_vien": "Tổng hợp",
      "name": "Đối soát vật tư với NLĐ, với kế toán VTT"
    },
    {
      "id": 68,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Xử lý phản ánh nóng <=4h (không hoãn/hẹn)"
    },
    {
      "id": 70,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt/thay thế thiết bị phụ trợ - điều hoà nhiệt độ"
    },
    {
      "id": 71,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Lắp đặt thay thế phần tử trong thiết bị nguồn điện, phụ trợ (Rectifier, đk tủ nguồn, automat)"
    },
    {
      "id": 72,
      "nhom_nhan_vien": "Hỗ trợ KHDN",
      "name": "Phối hợp test Upcode, kiểm tra chất lượng các dịch vụ. Khi thực hiện xử lý lựa chọn đúng dịch vụ CNTT đến lựa chọn tên góii"
    },
    {
      "id": 73,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Chuẩn hoá OLT-SP1-SP2"
    },
    {
      "id": 76,
      "nhom_nhan_vien": "Hỗ trợ kỹ thuật/Kinh doanh",
      "name": "Công việc khác"
    },
    {
      "id": 77,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Trực HNTH (Phiên chính thức)"
    },
    {
      "id": 78,
      "nhom_nhan_vien": "Kỹ thuật địa bàn",
      "name": "Trực HNTH (Phiên test)"
    },
    {
      "id": 79,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng Outdoor (các công việc trên cột Anten)"
    },
    {
      "id": 80,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng Máy phát điện"
    },
    {
      "id": 81,
      "nhom_nhan_vien": "Hạ tầng",
      "name": "Bảo dưỡng Điều Hòa"
    }
  ],
  "danh_gia_khl": [
    { "value": "KT1", "label": "Lắp đặt/sửa chữa dịch vụ không đúng hẹn. Tự ý sửa lịch hẹn" },
    { "value": "KT2", "label": "Thời gian lắp đặt/sửa chữa dịch vụ lâu" },
    { "value": "KT3", "label": "Chưa được lắp đặt/sửa chữa dịch vụ" },
    { "value": "KT4", "label": "Đã lắp đặt/sửa chữa nhưng chưa sử dụng được dịch vụ" },
    { "value": "KT5", "label": "Lắp đặt thiết bị, dây mạng... không gọn gàng, thẩm mỹ" },
    { "value": "KT6", "label": "Thái độ phục vụ của nhân viên lắp đặt/sửa chữa kỹ thuật chưa tốt" },
    { "value": "KT7", "label": "Khôi phục liên lạc chậm (theo yêu cầu/nợ cước)" },
    { "value": "KT8", "label": "Chất lượng dịch vụ không tốt (Mạng chập chờn, không ổn định, tốc độ chậm..., âm thanh hình ảnh kém: Rớt cuộc gọi, không nhắn tin được...)" },
    { "value": "KT9", "label": "Chất lượng thiết bị không tốt (Setup box, modem phải khởi động lại, khởi động lâu, chất lượng kém, hay bị hỏng: Modem thường xuyên phải khởi động lại, hay hỏng, sóng yếu...)" },
    { "value": "KT10", "label": "Độ phủ dịch vụ không rộng (không có sóng, không có 3G/4G: Cáp Internet không triển khai được ở một số điểm)" },
    { "value": "KT11", "label": "Chất lượng dịch vụ MyTV không tốt (giật, vỡ hình, dừng hình, không tua lại được, không xem được video...) được VNPT TTP kiểm tra, sửa chữa, xử lý tại VNPT TTP, không có phiếu chuyển tới VNPT Net hoặc VNPT Media" },
    { "value": "KT12", "label": "Khác (Ghi rõ lý do)" },
    { "value": "NET1", "label": "Khó vào các trang web quốc tế; Khó vào Facebook, Youtube, Google; Chơi game bị lag" },
    { "value": "NET2", "label": "Các trường hợp lắp đặt, sửa chữa VNPT TTP có chuyển phiếu tới VNPT Net kiểm tra chất lượng dịch vụ, xử lý" },
    { "value": "NET3", "label": "Khác (Ghi rõ lý do)" },
    { "value": "MEDIA1", "label": "Phản ánh về tiện ích, nội dung dịch vụ MyTV (ít kênh, không có các kênh hấp dẫn, kho phim, kho nhạc không phong phú, ít cập nhật, một số kênh thiếu các tiện ích như tua lại, xem lại, xem phụ đề...)" },
    { "value": "MEDIA2", "label": "Các trường hợp lắp đặt, sửa chữa dịch vụ MyTV VNPT TTP có chuyển phiếu tới VNPT Media kiểm tra chất lượng dịch vụ, xử lý" },
    { "value": "MEDIA3", "label": "Khác (Ghi rõ lý do)" },
    { "value": "KD1", "label": "Thái độ phục vụ/nghiệp vụ/tư vấn của nhân viên bán hàng trực tiếp, điểm giao dịch chưa tốt" },
    { "value": "KD2", "label": "Thái độ phục vụ/nghiệp vụ/tư vấn của nhân viên thu cước, quản lý CSKH chưa tốt" },
    { "value": "KD3", "label": "Thái độ phục vụ/nghiệp vụ/tư vấn của nhân viên kinh doanh trên các trang mạng xã hội (facebook, website, bán hàng online...) chưa tốt" },
    { "value": "KD4", "label": "Giá cước cao/chưa cạnh tranh với đối thủ. Gói cước không đa dạng (ít gói)" },
    { "value": "KD7", "label": "Hóa đơn, Tính cước không rõ ràng, Tính cước sai" },
    { "value": "KD8", "label": "Hình thức thu cước chưa đa dạng, thanh toán cước chưa thuận lợi" },
    { "value": "KD9", "label": "Ít khuyến mại (hoặc khuyến mại không hấp dẫn)" },
    { "value": "KD10", "label": "Chương trình CSKH ít" },
    { "value": "KD11", "label": "Thời gian ký hợp đồng, đăng ký dịch vụ lâu, phức tạp" },
    { "value": "KD13", "label": "Xử lý khiếu nại lâu, không thuyết phục (công đoạn do kinh doanh xử lý)" },
    { "value": "KD15", "label": "Nhập thiếu, sai thông tin khách hàng lắp đặt mới: số điện thoại liên hệ, hình thức thanh toán..." },
    { "value": "KD16", "label": "Chưa trả hóa đơn lắp đặt, hợp đồng" },
    { "value": "KD17", "label": "Khách hàng chưa được thông báo nhắc nợ đã bị cắt dịch vụ" },
    { "value": "KD18", "label": "Khác (Kinh doanh) Ghi rõ lý do" },
    { "value": "TD1", "label": "Thái độ phục vụ/tư vấn. Bán hàng, giải quyết khiếu nại qua tổng đài chưa tốt" },
    { "value": "TD2", "label": "Chưa thực hiện đúng quy trình/nghiệp vụ về tiếp nhận, tiền xử lý báo hỏng" },
    { "value": "TD4", "label": "Khó liên lạc với tổng đài hỗ trợ (để báo hỏng, tư vấn, khiếu nại...)" },
    { "value": "TD3", "label": "Nhập thiếu sai thông tin khách hàng báo hỏng: tên, địa chỉ, số điện thoại liên hệ, hình thức thanh toán, lịch hẹn..." }
  ]
};

if (typeof window !== "undefined") {
  window.__PAN_DEFAULT_DANHMUC = DEFAULT_LANH_DAO_DON_VI;
  window.__PAN_DEFAULT_FORM_OPTIONS = DEFAULT_FORM_OPTIONS;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DEFAULT_LANH_DAO_DON_VI, DEFAULT_FORM_OPTIONS };
}
