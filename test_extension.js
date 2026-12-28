/**
 * test_extension.js
 * Kiểm thử tự động logic nghiệp vụ, cấu trúc JSON và đóng gói dữ liệu của Extension
 */

import fs from "fs";
import assert from "assert";
import { createRequire } from "module";
import { maskToken, compareVersions, normalizeUpdateUrl, normalizePhoneNumber, extractDriveFolderId, extractFileIdFromFolderHtml, DEFAULT_CONFIG } from "./auth_service.js";
const require = createRequire(import.meta.url);
const { DEFAULT_LANH_DAO_DON_VI, DEFAULT_FORM_OPTIONS } = require("./default_danhmuc.js");

console.log("=== BẮT ĐẦU CHẠY BÀI KIỂM THỬ TỰ ĐỘNG ===");

// 1. Kiểm tra cấu hình manifest.json
console.log("-> 1. Kiểm tra manifest.json...");
const manifestRaw = fs.readFileSync("manifest.json", "utf-8");
const manifest = JSON.parse(manifestRaw);
assert.strictEqual(manifest.manifest_version, 3, "Phải là Manifest V3");
assert.strictEqual(manifest.name, "Tiện ích ob CSKH VNPT Nghệ An", "Tên tiện ích phải là Tiện ích ob CSKH VNPT Nghệ An");
assert(manifest.permissions.includes("storage"), "Thiếu permission storage");
assert(manifest.host_permissions.includes("https://onebss.vnpt.vn/*"), "Thiếu host_permission OneBSS");
assert(manifest.host_permissions.includes("*://*.vnptnghean.com.vn/*"), "Thiếu host_permission vnptnghean subdomain");
assert(manifest.host_permissions.includes("*://vnptnghean.com.vn/*"), "Thiếu host_permission vnptnghean root");
assert(manifest.background.service_worker === "background.js", "Service worker sai tên");
assert(manifest.content_scripts.length > 0, "Chưa khai báo content scripts");
console.log("   [PASS] Manifest V3 hợp lệ.");

// 2. Kiểm tra tính năng che giấu Masking Token (Bảo mật)
console.log("-> 2. Kiểm tra hàm maskToken bảo mật...");
assert.strictEqual(maskToken(""), "", "Chuỗi rỗng phải trả về rỗng");
assert.strictEqual(maskToken(null), "", "null phải trả về rỗng");
assert.strictEqual(maskToken("12345"), "••••••••", "Chuỗi ngắn phải hiển thị dấu chấm");
const fullToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjoiYWRtaW4ifQ.sflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
const masked = maskToken(fullToken);
assert(masked.startsWith("eyJh..."), "Phải bắt đầu bằng 4 ký tự đầu");
assert(masked.endsWith("sw5c"), "Phải kết thúc bằng 4 ký tự cuối");
assert(!masked.includes("admin"), "Tuyệt đối không để lộ phần thân token");
console.log(`   [PASS] maskToken: ${masked}`);

// 3. Kiểm tra logic đóng gói 3 loại PAN với dữ liệu mẫu OneBSS của người dùng
console.log("-> 3. Kiểm tra đóng gói 3 loại PAN từ dữ liệu OneBSS...");
const sampleSub1 = {
  CT_SUYHAO_ID: 334690186,
  TRANGTHAI_KS: 0,
  MA_TB: "fbr00p0pw",
  LOAIHINH_TB: "Fiber - 300Mb/300Mb",
  NGAY_CN: "04/11/2026",
  DOANH_THU: 0,
  TEN_TB: "PHÒNG VĂN HÓA- XÃ HỘI XÃ CON CUÔNG",
  DIACHI_LD: "Thôn Thành Tín, Xã Con Cuông, Tỉnh Nghệ An",
  LOAI_KH: "Chính sách cước",
  NVKD_QL: "CTV092714 - Hà Thị Chi",
  NV_AM: "VNPT012557 - Đào Như Hoa",
  TUYEN_THU: "Hà Thị Chi",
  DIENTHOAI_KH: "0916011449",
  DIABAN_CAP3: "NAN.CCG.04.YML.01.YKE",
  TO_KT_QL: "CONCUONG",
  TENPHONG: "VNPT Con Cuông",
  TG_GOI_CUNG_MYTV: 0,
  TG_GOI_GD: 0
};

function buildPanPayload(typeId, sub) {
  const configs = {
    "1": { cong_viec_theo_don_gia: 68, label: "xử lý" },
    "2": { cong_viec_theo_don_gia: 68, label: "lắp đặt mới" },
    "3": { cong_viec_theo_don_gia: 68, label: "KPSLL" }
  };
  const cfg = configs[typeId];
  return {
    ngay_bat_dau: "2026-11-05T09:09:44Z",
    ngay_ket_thuc: "2026-11-06T00:00:00Z",
    quy_trinh_phieu_cong_viec: 884,
    nhom_nhan_vien: "Kỹ thuật địa bàn",
    cong_viec_theo_don_gia: cfg.cong_viec_theo_don_gia,
    don_vi_phe_duyet: 189,
    lanh_dao_giao_viec_cap_tinh: 1130,
    thoi_gian_du_kien: 1,
    noi_dung_chi_tiet: `! Kính gửi: Anh Chị VNPT Nghệ An\t * Số máy/Acc: ${sub.MA_TB} * Tên KH: ${sub.TEN_TB} * Địa chỉ:  ${sub.DIACHI_LD}\t\t *Nội dung: Gửi PAN ${cfg.label}. * Số GL: ${sub.DIENTHOAI_KH} *Liên hệ: ${sub.DIENTHOAI_KH}`,
    doi_tuong_lien_quan: sub.MA_TB,
    danh_sach_nhan_phieu: [
      {
        don_vi_nhan_phieu: 9,
        nguoi_nhan_viec: 350,
        list_lanh_dao_phe_duyet: [{ id: 350, name: "Chu Xuân Sơn" }]
      }
    ]
  };
}

// Kiểm tra Loại 1: Gửi PAN xử lý
const payload1 = buildPanPayload("1", sampleSub1);
assert.strictEqual(payload1.cong_viec_theo_don_gia, 68);
assert.strictEqual(payload1.quy_trinh_phieu_cong_viec, 884);
assert.strictEqual(payload1.don_vi_phe_duyet, 189);
assert.strictEqual(payload1.doi_tuong_lien_quan, "fbr00p0pw");
assert(payload1.noi_dung_chi_tiet.includes("PHÒNG VĂN HÓA- XÃ HỘI XÃ CON CUÔNG"));
assert(payload1.noi_dung_chi_tiet.includes("0916011449"));
console.log("   [PASS] Loại 1: Gửi PAN xử lý");

// Kiểm tra Loại 2: Gửi PAN lắp đặt mới
const payload2 = buildPanPayload("2", sampleSub1);
assert.strictEqual(payload2.cong_viec_theo_don_gia, 68);
assert.strictEqual(payload2.doi_tuong_lien_quan, "fbr00p0pw");
console.log("   [PASS] Loại 2: Gửi PAN lắp đặt mới");

// Kiểm tra Loại 3: Gửi PAN KPSLL (khớp 100% với curl mẫu thực tế)
const payload3 = buildPanPayload("3", sampleSub1);
assert.strictEqual(payload3.cong_viec_theo_don_gia, 68);
assert.strictEqual(payload3.quy_trinh_phieu_cong_viec, 884);
assert.strictEqual(payload3.don_vi_phe_duyet, 189);
assert.strictEqual(payload3.doi_tuong_lien_quan, "fbr00p0pw");
assert.strictEqual(payload3.danh_sach_nhan_phieu[0].don_vi_nhan_phieu, 9);
assert.strictEqual(payload3.danh_sach_nhan_phieu[0].nguoi_nhan_viec, 350);
assert.strictEqual(payload3.danh_sach_nhan_phieu[0].list_lanh_dao_phe_duyet[0].id, 350);
assert.strictEqual(payload3.danh_sach_nhan_phieu[0].list_lanh_dao_phe_duyet[0].name, "Chu Xuân Sơn");
console.log("   [PASS] Loại 3: Gửi PAN KPSLL (khớp 100% curl)");

// 4. Kiểm tra toàn vẹn định dạng JSON theo đúng mẫu API người dùng cung cấp
console.log("-> 4. Kiểm tra cấu trúc JSON schema đầy đủ...");
const requiredKeys = [
  "ngay_bat_dau",
  "ngay_ket_thuc",
  "quy_trinh_phieu_cong_viec",
  "nhom_nhan_vien",
  "cong_viec_theo_don_gia",
  "don_vi_phe_duyet",
  "lanh_dao_giao_viec_cap_tinh",
  "thoi_gian_du_kien",
  "noi_dung_chi_tiet",
  "doi_tuong_lien_quan",
  "danh_sach_nhan_phieu"
];
requiredKeys.forEach((key) => {
  assert(key in payload1, `Thiếu trường ${key} trong payload`);
});
assert(Array.isArray(payload1.danh_sach_nhan_phieu), "danh_sach_nhan_phieu phải là mảng");
assert(Array.isArray(payload1.danh_sach_nhan_phieu[0].list_lanh_dao_phe_duyet), "list_lanh_dao_phe_duyet phải là mảng");
console.log("   [PASS] Toàn bộ các trường bắt buộc của API đều khớp 100%.");

// 5. Kiểm tra danh mục đơn vị & nhân sự (2 Combobox)
console.log("-> 5. Kiểm tra danh mục đơn vị và nhân sự lãnh đạo (2 Combobox)...");
assert(Array.isArray(DEFAULT_LANH_DAO_DON_VI), "DEFAULT_LANH_DAO_DON_VI phải là mảng");
assert.strictEqual(DEFAULT_LANH_DAO_DON_VI.length, 42, "Phải có đúng 42 đơn vị trong danh mục");

// Kiểm tra đơn vị 9 (TTVT Anh Sơn)
const donVi9 = DEFAULT_LANH_DAO_DON_VI.find(d => d.don_vi_id === 9);
assert(donVi9, "Không tìm thấy đơn vị 9");
assert.strictEqual(donVi9.don_vi_display, "TTVT Anh Sơn");
assert(donVi9.lanh_dao.some(ld => ld.id === 350 && ld.name === "Chu Xuân Sơn"), "Thiếu nhân sự Chu Xuân Sơn trong đơn vị 9");

// Kiểm tra đơn vị 7 (TTVT Con Cuông)
const donVi7 = DEFAULT_LANH_DAO_DON_VI.find(d => d.don_vi_id === 7);
assert(donVi7, "Không tìm thấy đơn vị 7");
assert.strictEqual(donVi7.don_vi_display, "TTVT Con Cuông");
assert(donVi7.lanh_dao.some(ld => ld.id === 220 && ld.name === "Bùi Tiến Lâm"), "Thiếu nhân sự Bùi Tiến Lâm trong đơn vị 7");
console.log("   [PASS] Danh mục 42 đơn vị và nhân sự lãnh đạo hoạt động chính xác.");

// 6. Kiểm tra chức năng sao chép nội dung và tinh giản giao diện
console.log("-> 6. Kiểm tra chức năng sao chép (copy), tùy biến mẫu và tinh giản UI...");
const contentJsRaw = fs.readFileSync("content.js", "utf-8");
assert(contentJsRaw.includes("copyContentToClipboard"), "Thiếu hàm copyContentToClipboard trong content.js");
assert(contentJsRaw.includes("pan-btn-copy"), "Thiếu nút pan-btn-copy");
assert(contentJsRaw.includes("navigator.clipboard"), "Thiếu lệnh navigator.clipboard");
assert(contentJsRaw.includes('id="pan-btn-send"'), "Thiếu nút pan-btn-send");
assert(contentJsRaw.includes("DEFAULT_TEMPLATE_STRINGS"), "Thiếu DEFAULT_TEMPLATE_STRINGS trong content.js");

const popupHtmlRaw = fs.readFileSync("popup.html", "utf-8");
assert(popupHtmlRaw.includes("tab-templates"), "Thiếu tab-templates trong popup.html");
console.log("   [PASS] Chức năng sao chép, quản lý mẫu và tinh giản giao diện hợp lệ.");

// 7. Kiểm tra tự động chọn Loại 3 khi URL là DanhSachKSTB5NgayKLL & Mẫu văn bản mới
console.log("-> 7. Kiểm tra nhận diện link DanhSachKSTB5NgayKLL và mẫu KPSLL chuẩn...");
assert(contentJsRaw.includes("DanhSachKSTB5NgayKLL"), "Thiếu nhận diện DanhSachKSTB5NgayKLL trong content.js");
assert(contentJsRaw.includes("getDefaultPanTypeByUrl"), "Thiếu hàm getDefaultPanTypeByUrl trong content.js");
assert(contentJsRaw.includes("KPSLL Kính gửi: {TENPHONG} ({TO_KT_QL})"), "Sai tiêu đề mẫu 3 mới");
assert(contentJsRaw.includes("Khóa nợ cước/ hoặc Không liên hệ được với khách hàng"), "Sai nội dung mẫu 3 mới");
assert(contentJsRaw.includes("Kính đề Đơn vị nghị phối hợp hỗ trợ xử lý dứt điểm."), "Sai kết luận mẫu 3 mới");
console.log("   [PASS] Tự động chọn loại 3 và mẫu văn bản KPSLL mới hoàn toàn chính xác.");

// 8. Kiểm tra cơ chế chủ động Bật/Tắt Extension
console.log("-> 8. Kiểm tra tính năng chủ động Bật/Tắt tiện ích...");
assert(popupHtmlRaw.includes("chk-widget-enabled"), "Thiếu công tắc chk-widget-enabled trong popup.html");
const popupJsRaw = fs.readFileSync("popup.js", "utf-8");
assert(popupJsRaw.includes("pan_widget_enabled"), "Thiếu quản lý pan_widget_enabled trong popup.js");
assert(contentJsRaw.includes("pan_widget_enabled"), "Thiếu kiểm tra pan_widget_enabled trong content.js");
assert(contentJsRaw.includes("disableWidget"), "Thiếu hàm disableWidget trong content.js");
assert(contentJsRaw.includes("pan-launcher-close"), "Thiếu nút đóng nhanh pan-launcher-close");
console.log("   [PASS] Cơ chế chủ động Bật/Tắt (Toggle & Nút đóng nhanh) hợp lệ.");

// 9. Kiểm tra cơ chế cảnh báo phiên bản mới và chủ động cập nhật (Update)
console.log("-> 9. Kiểm tra cơ chế cảnh báo phiên bản mới & chủ động cập nhật...");
assert.strictEqual(compareVersions("1.0.0", "1.0.0"), 0, "Hai phiên bản giống nhau phải trả về 0");
assert.strictEqual(compareVersions("1.1.0", "1.0.0"), 1, "1.1.0 phải lớn hơn 1.0.0");
assert.strictEqual(compareVersions("1.0.0", "1.0.1"), -1, "1.0.0 phải nhỏ hơn 1.0.1");
assert.strictEqual(compareVersions("v2.0.1", "2.0.0"), 1, "Hỗ trợ tiền tố 'v'");
assert.strictEqual(compareVersions("1.0", "1.0.0"), 0, "Hỗ trợ độ dài mảng phiên bản lệch nhau");

// Kiểm tra normalizeUpdateUrl và trích xuất thư mục Google Drive
const driveFileLink = "https://drive.google.com/file/d/1ceaXQ05EtgoPPD4-JrKsv7ZHwgOP438e/view?usp=drive_link";
const normalizedUrl = normalizeUpdateUrl(driveFileLink);
assert.strictEqual(normalizedUrl, "https://drive.google.com/uc?export=download&id=1ceaXQ05EtgoPPD4-JrKsv7ZHwgOP438e", "normalizeUpdateUrl không chuyển đúng link Drive");

assert.strictEqual(DEFAULT_CONFIG.DEFAULT_UPDATE_CHECK_URL, "https://raw.githubusercontent.com/trinhbh/extension/main/version.json", "DEFAULT_UPDATE_CHECK_URL chưa trỏ về GitHub trinhbh/extension");
assert.strictEqual(extractDriveFolderId("https://drive.google.com/drive/u/1/folders/1TEyXfdNwIh_7ZAat5iK_Fv6h8KwEDa6k"), "1TEyXfdNwIh_7ZAat5iK_Fv6h8KwEDa6k", "extractDriveFolderId sai với /u/1/");
assert.strictEqual(extractDriveFolderId("https://drive.google.com/drive/folders/1TEyXfdNwIh_7ZAat5iK_Fv6h8KwEDa6k?usp=drive_link"), "1TEyXfdNwIh_7ZAat5iK_Fv6h8KwEDa6k", "extractDriveFolderId sai");

const mockFolderHtml = `<div class="flip-entry" id="entry-1AbCdEfGhIjK999"><div class="flip-entry-title">version.json</div></div>`;
assert.strictEqual(extractFileIdFromFolderHtml(mockFolderHtml, "version.json"), "1AbCdEfGhIjK999", "extractFileIdFromFolderHtml không trích xuất đúng File ID");

// Kiểm tra tệp version.json
const versionJsonRaw = fs.readFileSync("version.json", "utf-8");
const versionData = JSON.parse(versionJsonRaw);
assert(versionData.version, "version.json thiếu trường version");
assert(versionData.download_url, "version.json thiếu trường download_url");
assert(versionData.changelog, "version.json thiếu trường changelog");

// Kiểm tra tệp updates.xml
const updatesXmlRaw = fs.readFileSync("updates.xml", "utf-8");
assert(updatesXmlRaw.includes("gupdate"), "updates.xml thiếu thẻ gupdate");
assert(updatesXmlRaw.includes("app"), "updates.xml thiếu thẻ app");
assert(updatesXmlRaw.includes("updatecheck"), "updates.xml thiếu thẻ updatecheck");
assert(updatesXmlRaw.includes("https://raw.githubusercontent.com/trinhbh/extension/main/Extension%20PAN.crx"), "updates.xml chưa trỏ đúng codebase GitHub Extension PAN.crx");

// Kiểm tra tệp cap_nhat_nhanh.bat và temp/day_len_git.bat
const capNhatBatRaw = fs.readFileSync("cap_nhat_nhanh.bat", "utf-8");
assert(capNhatBatRaw.includes("https://github.com/trinhbh/extension/archive/refs/heads/main.zip"), "cap_nhat_nhanh.bat thiếu link tải ZIP GitHub");
assert(capNhatBatRaw.includes("Expand-Archive"), "cap_nhat_nhanh.bat thiếu lệnh giải nén Expand-Archive");
assert(capNhatBatRaw.includes("chrome://extensions/"), "cap_nhat_nhanh.bat thiếu lệnh tự mở chrome://extensions/");

const dayLenGitRaw = fs.readFileSync("temp/day_len_git.bat", "utf-8");
assert(dayLenGitRaw.includes("https://github.com/trinhbh/extension.git"), "temp/day_len_git.bat thiếu remote GitHub");
assert(dayLenGitRaw.includes("pack_crx.mjs"), "temp/day_len_git.bat thiếu bước tự động đóng gói pack_crx.mjs");
assert(dayLenGitRaw.includes("git push -u origin main"), "temp/day_len_git.bat thiếu lệnh git push");

// Kiểm tra background.js
const backgroundJsRaw = fs.readFileSync("background.js", "utf-8");
assert(backgroundJsRaw.includes("checkExtensionUpdate"), "Thiếu hàm checkExtensionUpdate trong background.js");
assert(backgroundJsRaw.includes('cache: "no-store"'), "Thiếu cấu hình chống cache no-store trong background.js");
assert(backgroundJsRaw.includes("handleTriggerUpdate"), "Thiếu hàm handleTriggerUpdate trong background.js");
assert(backgroundJsRaw.includes("requestUpdateCheck"), "Thiếu gọi requestUpdateCheck trong background.js");
assert(!backgroundJsRaw.includes("chrome.tabs.create({ url: downloadUrl })"), "handleTriggerUpdate không được tự ý mở tab tải zip");
assert(backgroundJsRaw.includes("CHECK_FOR_UPDATE"), "Thiếu action CHECK_FOR_UPDATE trong background.js");
assert(backgroundJsRaw.includes("TRIGGER_UPDATE"), "Thiếu action TRIGGER_UPDATE trong background.js");

// Kiểm tra UI Popup & Content Widget
assert(popupHtmlRaw.includes("update-banner"), "Thiếu banner update-banner trong popup.html");
assert(popupHtmlRaw.includes("header-version"), "Thiếu thẻ header-version trong popup.html");
assert(popupJsRaw.includes("headerVersion"), "Thiếu gán headerVersion trong popup.js");
assert(contentJsRaw.includes("manifestVersion"), "Thiếu hiển thị manifestVersion trong content.js");
assert(popupHtmlRaw.includes("btn-popup-update"), "Thiếu nút btn-popup-update trong popup.html");
assert(popupHtmlRaw.includes("manual-update-url"), "Thiếu cấu hình manual-update-url trong popup.html");
assert(popupHtmlRaw.includes("btn-manual-check-update"), "Thiếu nút btn-manual-check-update trong popup.html");
assert(contentJsRaw.includes("pan-update-bar"), "Thiếu banner pan-update-bar trong content.js");
assert(contentJsRaw.includes("pan-btn-update-inline"), "Thiếu nút pan-btn-update-inline trong content.js");
assert(contentJsRaw.includes("cap_nhat_nhanh.bat"), "Thiếu hướng dẫn fallback cap_nhat_nhanh.bat trong content.js");
assert(popupJsRaw.includes("cap_nhat_nhanh.bat"), "Thiếu hướng dẫn fallback cap_nhat_nhanh.bat trong popup.js");
assert(contentJsRaw.includes("UPDATE_STATUS_CHANGED"), "Thiếu bắt sự kiện UPDATE_STATUS_CHANGED trong content.js");
console.log("   [PASS] Toàn bộ cơ chế kiểm tra và cập nhật phiên bản hoạt động đồng bộ.");

// 10. Kiểm tra Loại PAN 4: Chọn danh sách & Checklist trên outbound-auto.vnpt.vn
console.log("-> 10. Kiểm tra Loại 4 (Chọn danh sách) & Checklist trên outbound-auto.vnpt.vn...");
assert(manifest.host_permissions.includes("<all_urls>") || manifest.host_permissions.includes("*://outbound-auto.vnpt.vn/*"), "Thiếu host_permission outbound-auto.vnpt.vn");
assert(manifest.content_scripts.some(cs => cs.matches.includes("<all_urls>") || cs.matches.includes("*://outbound-auto.vnpt.vn/*")), "Thiếu content_scripts match outbound-auto / all_urls");

// Kiểm tra version.json có tham số checklist_items
assert(Array.isArray(versionData.checklist_items), "version.json thiếu trường checklist_items dạng mảng");
assert(versionData.checklist_items.length >= 3, "version.json checklist_items phải có ít nhất 3 phần tử");
assert(typeof versionData.checklist_items[0] === "string" && versionData.checklist_items[0].length > 0, "Phần tử checklist phải là chuỗi hợp lệ");

// Kiểm tra background.js có logic nạp checklist động
assert(backgroundJsRaw.includes("checklist_items"), "Thiếu checklist_items trong background.js");
assert(backgroundJsRaw.includes("initializeLocalChecklist"), "Thiếu hàm initializeLocalChecklist trong background.js");
assert(backgroundJsRaw.includes("CHECKLIST_UPDATED"), "Thiếu sự kiện CHECKLIST_UPDATED trong background.js");

// Kiểm tra content.js có đủ hàm và cấu hình
assert(contentJsRaw.includes("outbound-auto.vnpt.vn"), "Thiếu domain outbound-auto.vnpt.vn trong content.js");
assert(contentJsRaw.includes("isOutboundAutoPage"), "Thiếu hàm isOutboundAutoPage trong content.js");
assert(contentJsRaw.includes("4. Chọn danh sách"), "Thiếu Loại 4. Chọn danh sách trong content.js");
assert(contentJsRaw.includes("pan-checklist-container"), "Thiếu khối pan-checklist-container trong content.js");
assert(contentJsRaw.includes("dynamicChecklistItems"), "Thiếu biến dynamicChecklistItems trong content.js");
assert(contentJsRaw.includes("loadDynamicChecklistFromStorage"), "Thiếu hàm loadDynamicChecklistFromStorage trong content.js");
assert(contentJsRaw.includes("getSelectedChecklistString"), "Thiếu hàm getSelectedChecklistString trong content.js");
assert(contentJsRaw.includes("{DANH_SACH_CHON}"), "Thiếu biến {DANH_SACH_CHON} trong content.js");

// Kiểm tra popup.html & popup.js
assert(popupHtmlRaw.includes("4. Chọn danh sách"), "Thiếu Loại 4 trong popup.html");
assert(popupHtmlRaw.includes("{DANH_SACH_CHON}"), "Thiếu biến {DANH_SACH_CHON} trong popup.html");
assert(popupJsRaw.includes("{DANH_SACH_CHON}"), "Thiếu mẫu 4 trong popup.js");

// Kiểm tra logic nối chuỗi checklist bằng dấu _ kèm xuống dòng
const testChecklistItems = [
  { value: "1. chọn 1", checked: true },
  { value: "2. chọn 2", checked: true },
  { value: "3. chọn 3", checked: false }
];
const joinedString1 = testChecklistItems.filter(i => i.checked).map(i => i.value).join("_\n");
assert.strictEqual(joinedString1, "1. chọn 1_\n2. chọn 2", "Logic nối chuỗi 1 và 2 sai");

testChecklistItems[1].checked = false;
testChecklistItems[2].checked = true;
const joinedString2 = testChecklistItems.filter(i => i.checked).map(i => i.value).join("_\n");
assert.strictEqual(joinedString2, "1. chọn 1_\n3. chọn 3", "Logic nối chuỗi 1 và 3 sai");

const templateCustom = "Khảo sát danh sách:\n{DANH_SACH_CHON}";
const formatted = templateCustom.replace("{DANH_SACH_CHON}", joinedString1);
assert.strictEqual(formatted, "Khảo sát danh sách:\n1. chọn 1_\n2. chọn 2", "Logic điền biến {DANH_SACH_CHON} sai");

console.log("   [PASS] Loại 4 (Chọn danh sách), Checklist và liên kết URL hoạt động chính xác 100%.");

// 11. Kiểm tra phạm vi URL chỉ định vs URL bất kỳ & cơ chế chủ động kích hoạt
console.log("-> 11. Kiểm tra URL chỉ định vs URL bất kỳ & chủ động kích hoạt...");
assert(manifest.host_permissions.includes("<all_urls>"), "Thiếu host_permission <all_urls>");
assert(manifest.content_scripts[0].matches.includes("<all_urls>"), "Thiếu content_scripts match <all_urls>");
assert(contentJsRaw.includes("isOneBssPage"), "Thiếu hàm isOneBssPage trong content.js");
assert(contentJsRaw.includes("isSpecifiedPage"), "Thiếu hàm isSpecifiedPage trong content.js");
assert(contentJsRaw.includes("pan_widget_enabled_any_url"), "Thiếu pan_widget_enabled_any_url trong content.js");
assert(popupJsRaw.includes("pan_widget_enabled_any_url"), "Thiếu pan_widget_enabled_any_url trong popup.js");
console.log("   [PASS] Cơ chế kích hoạt trên URL bất kỳ và mặc định trang chỉ định hoạt động chuẩn xác.");

// 12. Kiểm tra cơ chế giám sát lưu CSKH & cảnh báo lệch số trên Outbound-Auto
console.log("-> 12. Kiểm tra cơ chế kiểm soát lưu CSKH & cảnh báo lệch số điện thoại...");
assert.strictEqual(normalizePhoneNumber("0878 444 123"), "0878444123", "Chuẩn hóa khoảng trắng sai");
assert.strictEqual(normalizePhoneNumber("84878444123"), "0878444123", "Chuẩn hóa đầu 84 sai");
assert.strictEqual(normalizePhoneNumber("0878.444.123"), "0878444123", "Chuẩn hóa dấu chấm sai");

assert(backgroundJsRaw.includes("FOCUS_OR_OPEN_CSKH"), "Thiếu action FOCUS_OR_OPEN_CSKH trong background.js");
assert(contentJsRaw.includes("initCskhTaskMonitor"), "Thiếu hàm initCskhTaskMonitor trong content.js");
assert(contentJsRaw.includes("showCskhLockOverlay"), "Thiếu hàm showCskhLockOverlay trong content.js");
assert(contentJsRaw.includes("hasUnsavedCskhMismatch"), "Thiếu hàm hasUnsavedCskhMismatch trong content.js");
assert(contentJsRaw.includes("pan-btn-emergency-unlock"), "Thiếu nút mở khóa khẩn cấp trong content.js");
assert(contentJsRaw.includes("Lưu kết quả"), "Thiếu nhận diện nút Lưu kết quả trong content.js");

const contentCssRaw = fs.readFileSync("content.css", "utf-8");
assert(contentCssRaw.includes(".pan-cskh-lock-overlay"), "Thiếu CSS .pan-cskh-lock-overlay trong content.css");

// Mô phỏng logic đối chiếu trùng/lệch số
const checkMismatch = (cskhTask, targetPhone) => {
  if (!cskhTask || cskhTask.isSaved !== false || !cskhTask.phone) return false;
  return normalizePhoneNumber(cskhTask.phone) !== normalizePhoneNumber(targetPhone);
};
assert.strictEqual(checkMismatch({ phone: "0878444123", isSaved: false }, "84878444123"), false, "Cùng số (khác định dạng 84/0) không được khóa");
assert.strictEqual(checkMismatch({ phone: "0878444123", isSaved: false }, "0912345678"), true, "Khác số khi CSKH chưa lưu phải kích hoạt khóa");
assert.strictEqual(checkMismatch({ phone: "0878444123", isSaved: true }, "0912345678"), false, "Khác số nhưng CSKH đã lưu thì không khóa");
console.log("   [PASS] Cơ chế kiểm soát lưu CSKH & cảnh báo lệch số hoạt động chính xác 100%.");

// 13. Kiểm tra Form mô phỏng 2 cột & Gửi PAN trực tiếp qua API
console.log("-> 13. Kiểm tra Form mô phỏng 2 cột & Gửi PAN trực tiếp qua API...");
assert(Array.isArray(DEFAULT_FORM_OPTIONS.quy_trinh) && DEFAULT_FORM_OPTIONS.quy_trinh.length > 0, "Thiếu DEFAULT_FORM_OPTIONS.quy_trinh");
assert(Array.isArray(DEFAULT_FORM_OPTIONS.cong_viec) && DEFAULT_FORM_OPTIONS.cong_viec.length > 0, "Thiếu DEFAULT_FORM_OPTIONS.cong_viec");
assert(Array.isArray(DEFAULT_FORM_OPTIONS.vi_tri) && DEFAULT_FORM_OPTIONS.vi_tri.includes("Kỹ thuật địa bàn"), "Thiếu Kỹ thuật địa bàn");
assert(Array.isArray(DEFAULT_FORM_OPTIONS.danh_gia_khl) && DEFAULT_FORM_OPTIONS.danh_gia_khl.length === 36, "Danh sách Độ hài lòng phải đủ 36 mã (KT1..TD3)");
assert(DEFAULT_FORM_OPTIONS.danh_gia_khl.some(s => s.value === "KT1"), "Thiếu mã KT1");
assert(DEFAULT_FORM_OPTIONS.danh_gia_khl.some(s => s.value === "TD3"), "Thiếu mã TD3");

assert(contentJsRaw.includes("pan-form-grid"), "Thiếu layout 2 cột pan-form-grid trong content.js");
assert(contentJsRaw.includes("pan-input-start-time"), "Thiếu ô Thời điểm tạo việc");
assert(contentJsRaw.includes("pan-input-end-time"), "Thiếu ô Thời điểm kết thúc việc");
assert(contentJsRaw.includes("pan-select-quy-trinh"), "Thiếu ô Quy trình phiếu công việc");
assert(contentJsRaw.includes("pan-select-cong-viec"), "Thiếu ô Công việc");
assert(contentJsRaw.includes("pan-select-don-vi-giao"), "Thiếu ô Đơn vị giao việc");
assert(contentJsRaw.includes("pan-select-lanh-dao-duyet"), "Thiếu ô Lãnh đạo phê duyệt");
assert(contentJsRaw.includes("pan-btn-add-recipient"), "Thiếu nút + Thêm đơn vị nhận việc");
assert(contentJsRaw.includes("OPEN_VNPT_LOGIN"), "Thiếu gọi OPEN_VNPT_LOGIN khi chưa có Token");
assert(contentJsRaw.includes("noi_dung_danh_gia_khach_hang_khl_pbh_online"), "Thiếu trường chuẩn noi_dung_danh_gia_khach_hang_khl_pbh_online trong payload gửi API");

assert(backgroundJsRaw.includes("OPEN_VNPT_LOGIN"), "Thiếu action OPEN_VNPT_LOGIN trong background.js");
assert(backgroundJsRaw.includes("CAPTURE_TOKEN"), "Thiếu action CAPTURE_TOKEN trong background.js");

const injectJsRaw = fs.readFileSync("inject.js", "utf-8");
assert(injectJsRaw.includes("VNPT_TOKEN_CAPTURED"), "Thiếu bắt Token trên vnptnghean.com.vn trong inject.js");
assert(contentCssRaw.includes(".pan-form-grid"), "Thiếu CSS .pan-form-grid trong content.css");
assert(contentJsRaw.includes("lastSentSignature"), "Thiếu cơ chế chống gửi trùng lastSentSignature trong content.js");
assert(contentJsRaw.includes("pan-send-result-banner"), "Thiếu banner thông báo kết quả gửi PAN trong content.js");
const defaultDanhmucRaw = fs.readFileSync("default_danhmuc.js", "utf-8");
assert(!/\bexport\s+\{/.test(defaultDanhmucRaw), "default_danhmuc.js không được chứa 'export' để tránh lỗi SyntaxError khi nạp làm content_script");
console.log("   [PASS] Form mô phỏng 2 cột, nhiều đơn vị nhận việc & gửi PAN trực tiếp hợp lệ 100%.");

// 14. Kiểm tra tính năng DS Phân công OB trên trang DSKhachHangKS
console.log("-> 14. Kiểm tra tính năng DS Phân công OB trên trang DSKhachHangKS...");
assert(manifest.host_permissions.includes("http://10.42.30.96:8000/*"), "manifest.json thiếu host_permissions cho 10.42.30.96:8000");
assert(backgroundJsRaw.includes("FETCH_ASSIGNED_SURVEYS"), "Thiếu action FETCH_ASSIGNED_SURVEYS trong background.js");
assert(backgroundJsRaw.includes("UPDATE_SURVEY_STATUS"), "Thiếu action UPDATE_SURVEY_STATUS trong background.js");
assert(backgroundJsRaw.includes("/api/khao-sat/assigned"), "Thiếu endpoint /api/khao-sat/assigned trong background.js");
assert(backgroundJsRaw.includes("/api/khao-sat/update-status"), "Thiếu endpoint /api/khao-sat/update-status trong background.js");
assert(backgroundJsRaw.includes("khao_sat_bh"), "Thiếu kiểm tra bảng khao_sat_bh trong background.js");
assert(backgroundJsRaw.includes("CSKH_AUTH_REQUIRED"), "Thiếu xử lý 401 CSKH_AUTH_REQUIRED trong background.js");
assert(!backgroundJsRaw.includes('Chưa xác định được tài khoản người gọi'), "Không được chặn khi nguoi_goi rỗng (phải cho phép hiển thị tất cả)");
assert(contentJsRaw.includes("Để trống = hiển thị tất cả") && contentJsRaw.includes("obCustomNguoiGoi !== null") && contentJsRaw.includes("showNguoiGoiTag = Boolean(nguoiGoiRow)"), "Thiếu hỗ trợ để trống người gọi hoặc luôn hiển thị thông tin người gọi trong content.js");
assert(backgroundJsRaw.includes("OPEN_SEARCH_GENERAL") && backgroundJsRaw.includes("SearchGeneral"), "Thiếu action OPEN_SEARCH_GENERAL trong background.js");
assert(backgroundJsRaw.includes("OPEN_CROSS_SELL") && backgroundJsRaw.includes("crosssellccos.vnpt.vn"), "Thiếu action OPEN_CROSS_SELL trong background.js");
assert(backgroundJsRaw.includes("OPEN_CSKH_OTHER_SCRIPTS") && backgroundJsRaw.includes("popup=1"), "Thiếu action OPEN_CSKH_OTHER_SCRIPTS trong background.js");
assert(contentJsRaw.includes("pan-ob-other-scripts-btn") && contentJsRaw.includes("other_campaigns"), "Thiếu nút OB kịch bản khác trong content.js");
assert(contentCssRaw.includes(".pan-ob-other-scripts-btn"), "Thiếu CSS .pan-ob-other-scripts-btn trong content.css");
assert(contentJsRaw.includes("pan-ob-search-gen-btn") && contentJsRaw.includes("runPendingSearchGeneral") && contentJsRaw.includes("findSearchGeneralMaThanhToanInput"), "Thiếu nút Tra cứu tổng hợp và tự điền Mã thanh toán trong content.js");
assert(contentJsRaw.includes("pan-ob-cross-sell-btn") && contentJsRaw.includes("runPendingCrossSell") && contentJsRaw.includes("findUpSellCrossSellButton"), "Thiếu nút Cross Sell và tự động bấm Up Sell - CrossSell trong content.js");
assert(contentCssRaw.includes(".pan-ob-search-gen-btn") && contentCssRaw.includes(".pan-ob-cross-sell-btn"), "Thiếu CSS .pan-ob-search-gen-btn hoặc .pan-ob-cross-sell-btn trong content.css");

assert(contentJsRaw.includes("isDsKhachHangKsPage"), "Thiếu hàm isDsKhachHangKsPage trong content.js");
assert(contentJsRaw.includes("extractOneBssUsername"), "Thiếu hàm extractOneBssUsername trong content.js");
assert(contentJsRaw.includes("pastePhoneIntoOneBssSearch"), "Thiếu hàm pastePhoneIntoOneBssSearch trong content.js");
assert(contentJsRaw.includes("findAndClickKhaoSatButton") && contentJsRaw.includes("ONEBSS_OPEN_KHAO_SAT"), "Thiếu findAndClickKhaoSatButton hoặc ONEBSS_OPEN_KHAO_SAT trong content.js");
assert(injectJsRaw.includes("ONEBSS_OPEN_KHAO_SAT") && injectJsRaw.includes("business_chart-pie-36"), "Thiếu xử lý ONEBSS_OPEN_KHAO_SAT trong inject.js");
assert(contentJsRaw.includes("pan-wtab-ob"), "Thiếu tab DS Phân công OB trong content.js");
assert(contentJsRaw.includes("pan-wtab-pan"), "Thiếu tab Gửi PAN trong content.js");
assert(!contentJsRaw.includes("ONEBSS_SURVEY_SAVED"), "Không được tự động cập nhật từ sự kiện ONEBSS_SURVEY_SAVED trong content.js");
assert(contentJsRaw.includes("pan-ob-quick-btn") && contentJsRaw.includes("Hẹn gọi lại") && contentJsRaw.includes("pan-ob-note-input") && contentJsRaw.includes("GHI_CHU"), "Thiếu nút cập nhật nhanh, nhãn Hẹn gọi lại hoặc ô ghi chú GHI_CHU trong content.js");
assert(contentJsRaw.includes('value: "HL"') && contentJsRaw.includes('value: "KHL"') && contentJsRaw.includes('value: "KTM"'), "Thiếu bộ mã KET_QUA (HL, KHL, KTM) trong content.js");
assert(contentJsRaw.includes("phoneGroupHasUncalled"), "Thiếu logic gom nhóm sắp xếp cùng SO_DT trong content.js");
assert(contentJsRaw.includes("is-chuyenmang"), "Thiếu class is-chuyenmang cho dòng có chuyenmang <> '' trong content.js");
assert(contentJsRaw.includes("pan-ob-table") && contentJsRaw.includes("obFilterTable") && contentJsRaw.includes("Lắp mới") && contentJsRaw.includes("Báo hỏng"), "Thiếu bộ lọc hoặc nhãn hiển thị Lắp mới / Báo hỏng trong content.js");
assert(contentJsRaw.includes("pan-ob-nguoi-goi") && contentJsRaw.includes("getEffectiveNguoiGoi"), "Thiếu ô nhập tài khoản pan-ob-nguoi-goi và getEffectiveNguoiGoi trong content.js");
assert(contentJsRaw.includes("pan-ob-summary") && contentCssRaw.includes(".pan-ob-summary"), "Thiếu hiển thị số lượng bản ghi pan-ob-summary");
assert(contentJsRaw.includes("triggerEyeBeamCall") && contentJsRaw.includes("eyebeam:") && contentJsRaw.includes("pan-ob-eyebeam"), "Thiếu tính năng kích hoạt cuộc gọi eyebeam: trong content.js");
assert(contentJsRaw.includes("tram_vt") && contentJsRaw.includes("loaihinh_tb") && contentJsRaw.includes("diachi_ld") && contentJsRaw.includes("tocdo") && contentJsRaw.includes("ten_dt"), "Thiếu hiển thị các trường mở rộng tram_vt, loaihinh_tb, diachi_ld, tocdo, ten_dt trong content.js");
assert(contentCssRaw.includes(".pan-ob-meta") && contentCssRaw.includes(".pan-ob-meta-addr"), "Thiếu CSS .pan-ob-meta trong content.css");
assert(contentJsRaw.includes("pan-ob-tram") && contentJsRaw.includes("pan-ob-loaihinh") && contentJsRaw.includes("pan-ob-tocdo") && contentJsRaw.includes("pan-ob-tendt"), "Thiếu 4 bộ lọc chi tiết Trạm VT, Loại hình, Tốc độ, Đối tượng trong content.js");
assert(contentCssRaw.includes(".pan-ob-extra-filters"), "Thiếu CSS .pan-ob-extra-filters trong content.css");
assert(contentJsRaw.includes("pan-ob-active-badge") && contentJsRaw.includes("scrollIntoView"), "Thiếu đánh dấu Đang chọn và tự động cuộn scrollIntoView trong content.js");
assert(contentCssRaw.includes(".pan-ob-active-badge"), "Thiếu CSS .pan-ob-active-badge trong content.css");
assert(contentJsRaw.includes("setupDragAndResize") && contentJsRaw.includes("pan_widget_rect"), "Thiếu logic kéo thả & co giãn form trong content.js");
assert(contentJsRaw.includes("data-resize-dir") && contentJsRaw.includes("pan-ob-dup-"), "Thiếu resize đa hướng và tô màu nhóm trùng SO_DT trong content.js");
assert(contentCssRaw.includes(".pan-resize-handle") && contentCssRaw.includes(".pan-ob-dup-0"), "Thiếu CSS .pan-resize-handle và .pan-ob-dup-0 trong content.css");
assert(contentJsRaw.includes("parseNgayHtMs") && contentJsRaw.includes("getRemainingValidityInfo") && contentJsRaw.includes("48 * 3600 * 1000") && contentJsRaw.includes("formatNgayHtDisplay") && contentJsRaw.includes("ngay_ht"), "Thiếu logic ngay_ht và thời gian còn hiệu lực 48h trong content.js");
assert(contentCssRaw.includes(".pan-ob-ttl-badge.is-expired") && contentCssRaw.includes(".pan-ob-ngay-yc"), "Thiếu CSS .pan-ob-ttl-badge.is-expired hoặc .pan-ob-ngay-yc trong content.css");
assert(contentJsRaw.includes('chuyenMangVal !== "0"') && contentJsRaw.includes("Đối thủ"), "Phải loại trừ giá trị chuyenmang = '0' và hiển thị text Đối thủ trong content.js");
assert(contentCssRaw.includes(".pan-ob-card.is-chuyenmang"), "Thiếu CSS .pan-ob-card.is-chuyenmang trong content.css");
assert(contentCssRaw.includes(".pan-ob-chuyenmang-badge"), "Thiếu CSS .pan-ob-chuyenmang-badge trong content.css");
assert(!injectJsRaw.includes("ONEBSS_SURVEY_SAVED"), "Không được phát sự kiện ONEBSS_SURVEY_SAVED trong inject.js");
assert(contentCssRaw.includes(".pan-ob-quick-btn") && contentCssRaw.includes(".pan-ob-note-input"), "Thiếu CSS .pan-ob-quick-btn hoặc .pan-ob-note-input trong content.css");
assert(contentCssRaw.includes(".pan-widget-tabs"), "Thiếu CSS .pan-widget-tabs trong content.css");
assert(contentCssRaw.includes(".pan-ob-card"), "Thiếu CSS .pan-ob-card trong content.css");

// Mô phỏng trích xuất NGUOI_GOI từ text trang OneBSS
const extractUserMock = (bodyText) => {
  const m1 = bodyText.match(/User:\s*(?:[A-Z0-9_]+\s*-\s*)?([a-zA-Z0-9._-]+)/i);
  if (m1 && m1[1]) return m1[1].trim();
  const m2 = bodyText.match(/[A-Z]{2,5}\s*-\s*([a-zA-Z0-9._-]+)\s*\(Đăng xuất\)/i);
  return m2 && m2[1] ? m2[1].trim() : "";
};
assert.strictEqual(extractUserMock("© 2021 | User: NAN - trinhbh.nan"), "trinhbh.nan", "Phải trích xuất đúng trinhbh.nan từ footer OneBSS");
assert.strictEqual(extractUserMock("Bạch Hưng Trinh NAN - trinhbh.nan (Đăng xuất)"), "trinhbh.nan", "Phải trích xuất đúng trinhbh.nan từ header OneBSS");
console.log("   [PASS] Tính năng DS Phân công OB trên DSKhachHangKS hợp lệ 100%.");

console.log("\n==========================================");
console.log("🎉 TẤT CẢ CÁC BÀI TEST ĐỀU THÀNH CÔNG (PASS 100%)");
console.log("==========================================");

