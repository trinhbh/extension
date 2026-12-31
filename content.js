/**
 * content.js
 * Content script chạy trên https://onebss.vnpt.vn
 * Quản lý Floating Widget, thu thập dữ liệu OneBSS và điều khiển gửi PAN
 */

(function () {
  if (window.__ONEBSS_PAN_CONTENT_INITIALIZED__) return;
  window.__ONEBSS_PAN_CONTENT_INITIALIZED__ = true;

  // 1. Tiêm inject.js vào trang để bắt API ngầm
  function injectHookScript() {
    try {
      const script = document.createElement("script");
      script.src = chrome.runtime.getURL("inject.js");
      script.onload = () => script.remove();
      (document.head || document.documentElement).appendChild(script);
    } catch (e) {
      console.warn("[PAN Assistant] Không thể nạp inject.js:", e);
    }
  }
  injectHookScript();

  // Bộ nhớ tạm lưu danh sách thuê bao bắt được từ API OneBSS (Key = MA_TB)
  const subscriberCache = new Map();
  let currentSelectedSub = null;
  let isPanelExpanded = false;

  // Danh mục đơn vị và nhân sự lãnh đạo phụ trách nhận việc
  let danhmucDonViList = (typeof window !== "undefined" && window.__PAN_DEFAULT_DANHMUC && Array.isArray(window.__PAN_DEFAULT_DANHMUC))
    ? window.__PAN_DEFAULT_DANHMUC
    : [];
  let selectedDonViId = 9; // Mặc định: TTVT Anh Sơn
  let selectedLanhDaoId = 350; // Mặc định: Chu Xuân Sơn
  let liveFormOptions = null;

  // Thông tin phiên bản cập nhật
  let currentUpdateInfo = null;

  async function checkInitialUpdateInfo() {
    try {
      const storage = await chrome.storage.local.get(["pan_update_info"]);
      if (storage?.pan_update_info) {
        currentUpdateInfo = storage.pan_update_info;
      }
    } catch {}
  }
  checkInitialUpdateInfo();

  async function fetchLiveDanhmuc() {
    try {
      const res = await chrome.runtime.sendMessage({ action: "GET_DANH_MUC" });
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        danhmucDonViList = res.data;
        if (res.formOptions) {
          liveFormOptions = res.formOptions;
        }
        populateDonViSelectOptions();
        populateFormDropdowns();
        renderRecipientRows();
      }
    } catch {
      // Dùng danh mục mặc định fallback
    }
  }
  fetchLiveDanhmuc();

  // Cấu hình mẫu câu từ mặc định cho các loại PAN
  const DEFAULT_TEMPLATE_STRINGS = {
    "1": "! Kính gửi: Anh Chị VNPT Nghệ An\t * Số máy/Acc: {MA_TB} * Tên KH: {TEN_TB} * Địa chỉ:  {DIACHI_LD}\t\t *Nội dung: Kh báo không sử dụng được mạng, có phiếu lúc {THOI_GIAN}. KH bức xúc, gay gắt ycht. Nhờ A/C xác minh hỗ trợ KH. * Số GL: {DIENTHOAI_KH} *Liên hệ: {DIENTHOAI_KH} Đài HTDV BRCĐ kính đề nghị các Anh/Chị phối hợp hỗ trợ/CSKH.",
    "2": "! Kính gửi: Anh Chị VNPT Nghệ An\t * Số máy/Acc: {MA_TB} * Tên KH: {TEN_TB} * Địa chỉ:  {DIACHI_LD}\t\t *Nội dung: Tiếp nhận yêu cầu lắp đặt mới dịch vụ {LOAIHINH_TB}. Số liên hệ: {DIENTHOAI_KH}. Kính đề nghị các Anh/Chị phối hợp khảo sát và triển khai lắp đặt mới cho khách hàng.",
    "3": "KPSLL Kính gửi: {TENPHONG} ({TO_KT_QL})\n* Số máy/Acc: {MA_TB} \n* Loại hình: {LOAIHINH_TB}\n* Tên KH: {TEN_TB} \n* Địa chỉ:  {DIACHI_LD}\t\t \n* Nội dung: Khảo sát và xử lý thuê bao KPSLL=> Khóa nợ cước/ hoặc Không liên hệ được với khách hàng\nSố liên hệ: {DIENTHOAI_KH}. \nKính đề Đơn vị nghị phối hợp hỗ trợ xử lý dứt điểm.",
    "4": "{DANH_SACH_CHON}"
  };

  // Kiểm tra xem có đang ở trang OneBSS không
  function isOneBssPage() {
    try {
      const host = (window.location.host || "").toLowerCase();
      const href = (window.location.href || "").toLowerCase();
      return host.includes("onebss.vnpt.vn") || href.includes("onebss.vnpt.vn");
    } catch {
      return false;
    }
  }

  // Kiểm tra xem có đang ở trang DSKhachHangKS trên OneBSS không
  function isDsKhachHangKsPage() {
    try {
      if (!isOneBssPage()) return false;
      const fullUrl = ((window.location.href || "") + (window.location.hash || "")).toLowerCase();
      return fullUrl.includes("dskhachhangks");
    } catch {
      return false;
    }
  }

  // Kiểm tra xem có đang ở trang SearchGeneral (Tra cứu tổng hợp / danh bạ) trên OneBSS không
  function isSearchGeneralPage() {
    try {
      if (!isOneBssPage()) return false;
      const fullUrl = ((window.location.href || "") + (window.location.hash || "")).toLowerCase();
      return fullUrl.includes("searchgeneral");
    } catch {
      return false;
    }
  }

  // Kiểm tra xem có đang ở trang CrossSell (crosssellccos.vnpt.vn) không
  function isCrossSellPage() {
    try {
      const host = (window.location.host || "").toLowerCase();
      const href = (window.location.href || "").toLowerCase();
      return host.includes("crosssellccos.vnpt.vn") || href.includes("crosssellccos.vnpt.vn");
    } catch {
      return false;
    }
  }

  // Trích xuất username đang đăng nhập trên OneBSS (ví dụ: trinhbh.nan)
  function extractOneBssUsername() {
    try {
      const bodyText = document.body?.innerText || "";
      const footerMatch = bodyText.match(/User:\s*(?:[A-Z0-9_]+\s*-\s*)?([a-zA-Z0-9._-]+)/i);
      if (footerMatch && footerMatch[1]) {
        return footerMatch[1].trim();
      }
      const headerMatch = bodyText.match(/[A-Z]{2,5}\s*-\s*([a-zA-Z0-9._-]+)\s*\(Đăng xuất\)/i);
      if (headerMatch && headerMatch[1]) {
        return headerMatch[1].trim();
      }
    } catch {}
    return "";
  }

  function getTodayIsoDate() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  // Kiểm tra xem có đang ở trang outbound-auto.vnpt.vn không
  function isOutboundAutoPage() {
    try {
      const href = (window.location.href || "").toLowerCase();
      const host = (window.location.host || "").toLowerCase();
      return href.startsWith("http://outbound-auto.vnpt.vn/") ||
             href.startsWith("https://outbound-auto.vnpt.vn/") ||
             host.includes("outbound-auto.vnpt.vn");
    } catch {
      return false;
    }
  }

  // Kiểm tra xem có thuộc danh sách các trang đã chỉ định không
  function isSpecifiedPage() {
    return isOneBssPage() || isOutboundAutoPage();
  }

  // Kiểm tra xem có đang ở trang CSKH (10.42.30.96:8000) không
  function isCskhTaskPage() {
    try {
      const host = (window.location.host || "").toLowerCase();
      const href = (window.location.href || "").toLowerCase();
      return host.includes("10.42.30.96:8000") ||
             href.includes("10.42.30.96:8000") ||
             href.includes("/employee/tasks") ||
             href.includes("/employee/my-tasks");
    } catch {
      return false;
    }
  }

  // Chuẩn hóa số điện thoại để đối chiếu chính xác
  function normalizePhone(phone) {
    if (!phone) return "";
    let digits = String(phone).replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length >= 10) {
      digits = "0" + digits.slice(2);
    }
    return digits;
  }

  // Trích xuất số điện thoại từ chuỗi text
  function extractPhoneFromText(text) {
    if (!text) return "";
    const match = String(text).match(/(?:0|\+?84)[0-9\.\-\s]{8,13}/);
    if (!match) return "";
    const normalized = normalizePhone(match[0]);
    if (normalized.length >= 9 && normalized.length <= 11) {
      return normalized;
    }
    return "";
  }

  // Danh sách các mục trong Checklist cho Loại 4 (nạp động từ version.json / storage)
  let dynamicChecklistItems = [
    "1. chọn 1",
    "2. chọn 2",
    "3. chọn 3"
  ];

  async function loadDynamicChecklistFromStorage() {
    try {
      const storage = await chrome.storage.local.get(["pan_checklist_items"]);
      if (storage?.pan_checklist_items && Array.isArray(storage.pan_checklist_items) && storage.pan_checklist_items.length > 0) {
        dynamicChecklistItems = storage.pan_checklist_items;
      }
    } catch {}
  }
  loadDynamicChecklistFromStorage();

  function getSelectedChecklistString() {
    const checked = [];
    dynamicChecklistItems.forEach((text, idx) => {
      const el = document.getElementById(`pan-chk-${idx}`);
      if (el && el.checked) {
        checked.push(text);
      }
    });
    return checked.join("_\n");
  }

  function getDefaultPanTypeByUrl() {
    const currentUrl = (window.location.href || "") + (window.location.hash || "");
    if (currentUrl.includes("DanhSachKSTB5NgayKLL")) {
      return "3";
    }
    if (isOutboundAutoPage()) {
      return "4";
    }
    return "1";
  }

  function formatTemplateWithSub(templateStr, sub) {
    if (!templateStr) return "";
    const nowStr = formatDateTimeVi(new Date());
    const checklistStr = getSelectedChecklistString();
    return templateStr
      .replaceAll("{MA_TB}", sub?.MA_TB || "")
      .replaceAll("{TEN_TB}", sub?.TEN_TB || "")
      .replaceAll("{DIACHI_LD}", sub?.DIACHI_LD || "")
      .replaceAll("{DIENTHOAI_KH}", sub?.DIENTHOAI_KH || "")
      .replaceAll("{LOAIHINH_TB}", sub?.LOAIHINH_TB || "Fiber")
      .replaceAll("{TO_KT_QL}", sub?.TO_KT_QL || "")
      .replaceAll("{TENPHONG}", sub?.TENPHONG || "")
      .replaceAll("{THOI_GIAN}", nowStr)
      .replaceAll("{DANH_SACH_CHON}", checklistStr);
  }

  // Cấu hình mẫu cho 3 loại PAN
  const PAN_TEMPLATES = {
    "1": {
      id: "1",
      name: "1. Gửi PAN xử lý",
      quy_trinh_phieu_cong_viec: 884,
      cong_viec_theo_don_gia: 68,
      don_vi_phe_duyet: 189,
      lanh_dao_giao_viec_cap_tinh: 1130,
      thoi_gian_du_kien: 1,
      nhom_nhan_vien: "Kỹ thuật địa bàn",
      danh_sach_nhan_phieu: [
        {
          don_vi_nhan_phieu: 9,
          nguoi_nhan_viec: 350,
          list_lanh_dao_phe_duyet: [
            {
              id: 350,
              name: "Chu Xuân Sơn"
            }
          ]
        }
      ],
      generateContent: (sub) => formatTemplateWithSub(DEFAULT_TEMPLATE_STRINGS["1"], sub)
    },
    "2": {
      id: "2",
      name: "2. Gửi PAN lắp đặt mới",
      quy_trinh_phieu_cong_viec: 884,
      cong_viec_theo_don_gia: 68,
      don_vi_phe_duyet: 189,
      lanh_dao_giao_viec_cap_tinh: 1130,
      thoi_gian_du_kien: 1,
      nhom_nhan_vien: "Kỹ thuật địa bàn",
      danh_sach_nhan_phieu: [
        {
          don_vi_nhan_phieu: 9,
          nguoi_nhan_viec: 350,
          list_lanh_dao_phe_duyet: [
            {
              id: 350,
              name: "Chu Xuân Sơn"
            }
          ]
        }
      ],
      generateContent: (sub) => formatTemplateWithSub(DEFAULT_TEMPLATE_STRINGS["2"], sub)
    },
    "3": {
      id: "3",
      name: "3. Gửi PAN KPSLL",
      quy_trinh_phieu_cong_viec: 884,
      cong_viec_theo_don_gia: 68,
      don_vi_phe_duyet: 189,
      lanh_dao_giao_viec_cap_tinh: 1130,
      thoi_gian_du_kien: 1,
      nhom_nhan_vien: "Kỹ thuật địa bàn",
      danh_sach_nhan_phieu: [
        {
          don_vi_nhan_phieu: 9,
          nguoi_nhan_viec: 350,
          list_lanh_dao_phe_duyet: [
            {
              id: 350,
              name: "Chu Xuân Sơn"
            }
          ]
        }
      ],
      generateContent: (sub) => formatTemplateWithSub(DEFAULT_TEMPLATE_STRINGS["3"], sub)
    },
    "4": {
      id: "4",
      name: "4. Chọn danh sách",
      quy_trinh_phieu_cong_viec: 884,
      cong_viec_theo_don_gia: 68,
      don_vi_phe_duyet: 189,
      lanh_dao_giao_viec_cap_tinh: 1130,
      thoi_gian_du_kien: 1,
      nhom_nhan_vien: "Kỹ thuật địa bàn",
      danh_sach_nhan_phieu: [
        {
          don_vi_nhan_phieu: 9,
          nguoi_nhan_viec: 350,
          list_lanh_dao_phe_duyet: [
            {
              id: 350,
              name: "Chu Xuân Sơn"
            }
          ]
        }
      ],
      generateContent: (sub) => formatTemplateWithSub(DEFAULT_TEMPLATE_STRINGS["4"], sub)
    }
  };

  function formatDateTimeVi(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatLocalAsIsoZ(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}Z`;
  }

  function getIsoStringOffset(minutesAhead = 0) {
    const d = new Date(Date.now() + minutesAhead * 60000);
    return formatLocalAsIsoZ(d);
  }

  function getNextDayMidnightIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(0, 0, 0, 0);
    return formatLocalAsIsoZ(d);
  }

  function toLocalDatetimeInputValue(date) {
    const d = date instanceof Date ? date : new Date(date);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function localInputToIso(val, fallbackFn) {
    if (!val) return fallbackFn();
    const d = new Date(val);
    if (isNaN(d.getTime())) return fallbackFn();
    return formatLocalAsIsoZ(d);
  }

  // Danh sách các dòng Đơn vị nhận việc (cột phải)
  let recipientRows = [{ donViId: selectedDonViId || 9, lanhDaoId: selectedLanhDaoId || 350 }];

  // 2. Lắng nghe dữ liệu phát ra từ inject.js
  window.addEventListener("message", (event) => {
    if (event.data?.source !== "ONEBSS_PAN_INJECT") return;

    if (event.data.type === "VNPT_TOKEN_CAPTURED" && event.data.token) {
      chrome.runtime.sendMessage({
        action: "CAPTURE_TOKEN",
        payload: { token: event.data.token }
      }).catch(() => {});
      return;
    }

    if (event.data.type === "ONEBSS_SUBSCRIBERS_LOADED") {
      const list = event.data.subscribers || [];
      list.forEach((sub) => {
        if (sub && sub.MA_TB) {
          subscriberCache.set(sub.MA_TB.trim(), sub);
        }
      });
      updateSubscriberCountUI();
      populateSubscriberSelectOptions();

      // Nếu chưa chọn ai, tự động chọn bản ghi đầu tiên
      if (!currentSelectedSub && list.length > 0) {
        selectSubscriber(list[0]);
      }
    }
  });

  // =====================================================================
  // TÍNH NĂNG DS PHÂN CÔNG OB TRÊN TRANG DSKhachHangKS
  // =====================================================================
  const OB_STATUS_OPTIONS = [
    { value: "Chưa gọi", label: "Chưa gọi" },
    { value: "HL", label: "HL - Hài lòng" },
    { value: "KHL", label: "KHL - Không hài lòng" },
    { value: "KTC", label: "KTC - Không thành công" },
    { value: "KTM", label: "KTM - Không trả lời" },
    { value: "LOI", label: "LOI - Hẹn gọi lại" }
  ];
  let activeWidgetTab = isDsKhachHangKsPage() ? "ob" : "pan";
  let assignedSurveys = [];
  let assignedSurveysLoading = false;
  let assignedSurveysError = "";
  let assignedSurveysLoadedOnce = false;
  let obFilterDate = "";
  let obServerDate = "";
  let obDateSyncedFromServer = false;
  let obFilterStatus = "ALL";
  let obFilterTable = "ALL";
  let obFilterTram = "ALL";
  let obFilterLoaiHinh = "ALL";
  let obFilterTocDo = "ALL";
  let obFilterTenDt = "ALL";
  let obShowExtraFilters = false;
  let obFilterQuery = "";
  let obCustomNguoiGoi = null;
  let obEyebeamEnabled = true;
  let activeSurveyRow = null;

  (async function loadObEyebeamSetting() {
    try {
      const storage = await chrome.storage.local.get(["pan_ob_eyebeam_enabled"]);
      if (typeof storage?.pan_ob_eyebeam_enabled === "boolean") {
        obEyebeamEnabled = storage.pan_ob_eyebeam_enabled;
      }
    } catch {}
  })();

  try {
    chrome.storage.onChanged?.addListener((changes, areaName) => {
      if (areaName === "local" && changes.pan_ob_eyebeam_enabled) {
        obEyebeamEnabled = Boolean(changes.pan_ob_eyebeam_enabled.newValue);
        const cb = document.getElementById("pan-ob-eyebeam");
        if (cb) cb.checked = obEyebeamEnabled;
      }
    });
  } catch {}

  function fallbackCopySilent(text) {
    const val = String(text || "").trim();
    if (!val) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).catch(() => {});
      }
    } catch {}
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch {}
  }

  function triggerEyeBeamCall(phone) {
    const cleanPhone = String(phone || "").trim();
    if (!cleanPhone) return;
    fallbackCopySilent(cleanPhone);
    if (obEyebeamEnabled || window.callToEnable === 1) {
      const callLink = document.createElement("a");
      callLink.href = "eyebeam:" + cleanPhone;
      callLink.style.display = "none";
      document.body.appendChild(callLink);
      callLink.click();
      document.body.removeChild(callLink);
    } else {
      showToast(`Đã copy số ĐT ${cleanPhone} vào Clipboard`, "info", 2500);
    }
  }

  function getEffectiveNguoiGoi() {
    return obCustomNguoiGoi !== null ? obCustomNguoiGoi.trim() : extractOneBssUsername();
  }

  function escapeHtmlSafe(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function findOneBssPhoneFilterInput() {
    // 1. Tìm theo cột "Điện thoại kh..." trong bảng Danh sách phiếu yêu cầu
    const tables = Array.from(document.querySelectorAll("table"));
    for (const table of tables) {
      const headerCells = Array.from(table.querySelectorAll("thead th, thead td, .e-headercell"));
      const phoneColIdx = headerCells.findIndex((cell) => {
        const txt = (cell.innerText || cell.textContent || "").toLowerCase();
        return txt.includes("điện thoại kh") || txt.includes("điện thoại khách hàng") || txt.includes("số đt");
      });
      if (phoneColIdx >= 0) {
        // Tìm ô input ở dòng filterbar bên dưới hoặc trong cùng header
        const filterRow = table.querySelector("thead tr.e-filterbar, thead tr:nth-child(2)");
        if (filterRow) {
          const filterCells = Array.from(filterRow.children);
          const targetCell = filterCells[phoneColIdx];
          const inputInCell = targetCell?.querySelector("input");
          if (inputInCell) return inputInCell;
        }
        const inputInHeader = headerCells[phoneColIdx]?.querySelector("input");
        if (inputInHeader) return inputInHeader;
      }
    }

    // 2. Tìm theo label / placeholder / aria-label trên form
    const allInputs = Array.from(document.querySelectorAll("input[type='text'], input:not([type])"));
    for (const inp of allInputs) {
      if (inp.closest("#onebss-pan-assistant-root")) continue;
      const meta = `${inp.placeholder || ""} ${inp.getAttribute("aria-label") || ""} ${inp.name || ""} ${inp.id || ""}`.toLowerCase();
      if (meta.includes("điện thoại khách hàng") || meta.includes("dien_thoai") || meta.includes("so_dt")) {
        return inp;
      }
    }
    return null;
  }

  function pastePhoneIntoOneBssSearch(phone) {
    const cleanPhone = String(phone || "").trim();
    if (!cleanPhone) {
      showToast("⚠️ Thuê bao không có số điện thoại để dán!", "warning");
      return false;
    }

    const inputEl = findOneBssPhoneFilterInput();
    if (!inputEl) {
      try {
        navigator.clipboard?.writeText(cleanPhone);
      } catch {}
      showToast(`⚠️ Không tìm thấy ô 'Điện thoại khách hàng' trên trang. Đã copy ${cleanPhone}!`, "warning", 5000);
      return false;
    }

    try {
      inputEl.focus();
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      if (nativeSetter) {
        nativeSetter.call(inputEl, cleanPhone);
      } else {
        inputEl.value = cleanPhone;
      }
      inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      inputEl.dispatchEvent(new Event("change", { bubbles: true }));

      ["keydown", "keypress", "keyup"].forEach((evName) => {
        inputEl.dispatchEvent(new KeyboardEvent(evName, {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true
        }));
      });
      showToast(`🔍 Đã dán ${cleanPhone} vào ô 'Điện thoại khách hàng' và kích hoạt tìm kiếm!`, "success", 3500);
      findAndClickKhaoSatButton(inputEl, cleanPhone);
      return true;
    } catch (err) {
      showToast(`❌ Lỗi khi dán số điện thoại: ${err.message}`, "error");
      return false;
    }
  }

  function findAndClickKhaoSatButton(filterInputEl, cleanPhone) {
    const tailDigits = String(cleanPhone || "").replace(/\D/g, "").slice(-8);
    const gridRoot = filterInputEl?.closest(".e-grid") ||
      filterInputEl?.closest(".table-responsive, .box-body, .grid-ext") ||
      filterInputEl?.closest("table");
    let attempts = 0;
    const maxAttempts = 12; // tối đa ~2.4s (mỗi 200ms)

    const isElVisible = (el) => Boolean(el && el.getClientRects && el.getClientRects().length > 0);

    const trySelectAndOpen = () => {
      attempts += 1;
      try {
        let matchedRow = null;
        const searchScopes = [];
        if (gridRoot) searchScopes.push(gridRoot);
        if (gridRoot && gridRoot.tagName === "TABLE" && gridRoot.parentElement?.parentElement) {
          searchScopes.push(gridRoot.parentElement.parentElement);
        }

        for (const scope of searchScopes) {
          const contentRows = Array.from(
            scope.querySelectorAll(".e-gridcontent tbody tr, .e-content tbody tr, tbody tr")
          ).filter((tr) => {
            if (tr.closest(".e-gridheader")) return false;
            if (tr.classList.contains("e-emptyrow")) return false;
            if (!isElVisible(tr)) return false;
            const txt = (tr.innerText || "").trim().toLowerCase();
            return txt !== "" && !txt.includes("không có bản ghi") && !txt.includes("no records");
          });

          matchedRow = contentRows.find((tr) => {
            if (!tailDigits) return true;
            const digitsInRow = (tr.innerText || "").replace(/\D/g, "");
            return digitsInRow.includes(tailDigits);
          }) || null;

          if (matchedRow) break;
        }

        if (!matchedRow) {
          if (attempts < maxAttempts) {
            setTimeout(trySelectAndOpen, 200);
          } else {
            showToast(`⚠️ Đã lọc theo ${cleanPhone} nhưng chưa thấy dòng khớp để mở Khảo sát.`, "warning", 4000);
          }
          return;
        }

        const cells = Array.from(matchedRow.querySelectorAll("td"));
        const dataCell = cells.find((td) => (td.innerText || "").trim() !== "") || cells[0] || matchedRow;
        [matchedRow, dataCell].forEach((target) => {
          ["mousedown", "mouseup", "click"].forEach((ev) => {
            target.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, view: window }));
          });
        });
        if (typeof dataCell.click === "function") dataCell.click();

        setTimeout(() => {
          const khaoSatExists = Boolean(
            document.querySelector(".business_chart-pie-36")?.closest("a, button") ||
            Array.from(document.querySelectorAll(".list-actions-top a, .list-actions-top button, a, button")).find((el) => {
              if (el.closest("#onebss-pan-assistant-root")) return false;
              if (!isElVisible(el)) return false;
              const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
              return txt === "khảo sát";
            })
          );

          if (khaoSatExists) {
            window.postMessage({
              source: "ONEBSS_PAN_CONTENT",
              type: "ONEBSS_OPEN_KHAO_SAT"
            }, "*");
            showToast("📋 Đang mở form Khảo sát!", "info", 2000);
          } else {
            showToast("⚠️ Không tìm thấy nút 'Khảo sát' trên thanh công cụ OneBSS.", "warning", 4000);
          }
        }, 300);
      } catch (err) {
        console.warn("[PAN OB] Lỗi tự động mở Khảo sát:", err);
      }
    };

    setTimeout(trySelectAndOpen, 250);
  }

  async function fetchAssignedSurveys() {
    const nguoiGoi = getEffectiveNguoiGoi();

    assignedSurveysLoading = true;
    assignedSurveysError = "";
    renderAssignedSurveysList();

    try {
      const res = await chrome.runtime.sendMessage({
        action: "FETCH_ASSIGNED_SURVEYS",
        payload: {
          nguoi_goi: nguoiGoi,
          ngay_giao: obFilterDate
        }
      });
      assignedSurveysLoading = false;
      assignedSurveysLoadedOnce = true;

      if (res && res.success) {
        if (res.server_date) {
          obServerDate = res.server_date;
          if (!obDateSyncedFromServer || !obFilterDate) {
            obFilterDate = res.server_date;
            obDateSyncedFromServer = true;
            const dateInputEl = document.getElementById("pan-ob-date");
            if (dateInputEl) dateInputEl.value = obFilterDate;
          }
        } else if (!obFilterDate) {
          obFilterDate = getTodayIsoDate();
          const dateInputEl = document.getElementById("pan-ob-date");
          if (dateInputEl) dateInputEl.value = obFilterDate;
        }
        assignedSurveys = Array.isArray(res.data) ? res.data : [];
      } else {
        assignedSurveysError = res?.error || "Không thể tải danh sách phân công OB.";
      }
    } catch (err) {
      assignedSurveysLoading = false;
      assignedSurveysError = `Lỗi kết nối Extension: ${err.message}`;
    }
    renderAssignedSurveysList();
  }

  async function updateSurveyRowStatus(row, newStatus, isAuto = false) {
    if (!row || !row.id || !row.source_table) return;
    const nguoiGoi = getEffectiveNguoiGoi();
    const noteText = String(row.ghi_chu ?? row.GHI_CHU ?? "").trim();
    try {
      const res = await chrome.runtime.sendMessage({
        action: "UPDATE_SURVEY_STATUS",
        payload: {
          id: row.id,
          source_table: row.source_table,
          nguoi_goi: nguoiGoi,
          trang_thai: newStatus,
          so_dt_da_goi: row.so_dt_da_goi || row.so_dt || row.so_dt2 || "",
          ghi_chu: noteText
        }
      });
      if (res && res.success) {
        const idx = assignedSurveys.findIndex(
          (item) => String(item.id) === String(row.id) && item.source_table === row.source_table
        );
        if (idx >= 0) {
          assignedSurveys[idx].trang_thai = newStatus;
          assignedSurveys[idx].ghi_chu = noteText;
          assignedSurveys[idx].GHI_CHU = noteText;
        }
        renderAssignedSurveysList();
        const prefix = isAuto ? "🤖 Tự động cập nhật" : "✅ Đã cập nhật";
        const sourceDisplay = row.source_table === "khao_sat_bh" ? "Báo hỏng" : "Lắp mới";
        const statusDisplay = newStatus === "LOI" ? "Hẹn gọi lại" : newStatus;
        showToast(`${prefix} "${statusDisplay}" (${sourceDisplay})!`, "success", 3500);
      } else {
        showToast(`❌ ${res?.error || "Cập nhật trạng thái thất bại."}`, "error", 5000);
      }
    } catch (err) {
      showToast(`❌ Lỗi cập nhật trạng thái: ${err.message}`, "error", 5000);
    }
  }

  function parseNgayHtMs(row) {
    const raw = row?.ngay_ht ?? row?.NGAY_HT ?? row?.ngay_yc ?? row?.NGAY_YC;
    if (!raw) return null;
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return raw > 1e12 ? raw : raw * 1000;
    }
    const str = String(raw).trim();
    if (!str) return null;

    // Hỗ trợ DD/MM/YYYY HH:mm(:ss)
    const vnMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
    if (vnMatch) {
      const [, dd, mm, yyyy, hh = "0", mi = "0", ss = "0"] = vnMatch;
      const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(mi), Number(ss));
      return Number.isNaN(d.getTime()) ? null : d.getTime();
    }

    const normalized = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;
    const parsed = Date.parse(normalized);
    return Number.isNaN(parsed) ? null : parsed;
  }

  function formatNgayHtDisplay(row) {
    const ngayHtMs = parseNgayHtMs(row);
    if (ngayHtMs !== null) {
      const d = new Date(ngayHtMs);
      const pad2 = (n) => String(n).padStart(2, "0");
      return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    }
    const raw = String(row?.ngay_ht ?? row?.NGAY_HT ?? row?.ngay_yc ?? row?.NGAY_YC ?? "").trim();
    return raw;
  }

  function getRemainingValidityInfo(row, nowMs = Date.now()) {
    const ngayHtMs = parseNgayHtMs(row);
    if (ngayHtMs === null) return null;

    const limitMs = 48 * 3600 * 1000;
    const elapsedMs = nowMs - ngayHtMs;
    const remainingMs = limitMs - elapsedMs;
    const rawDisplay = String(row?.ngay_ht ?? row?.NGAY_HT ?? row?.ngay_yc ?? row?.NGAY_YC ?? "");

    if (remainingMs <= 0) {
      return {
        expired: true,
        cls: "is-expired",
        label: "⛔ Hết hiệu lực",
        title: `Ngày HT: ${rawDisplay} (đã quá 48h)`
      };
    }

    const totalMinutes = Math.floor(remainingMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const pad2 = (n) => String(n).padStart(2, "0");
    const cls = hours < 4 ? "is-warn" : "is-ok";

    return {
      expired: false,
      cls,
      label: `⏳ Còn ${pad2(hours)}g ${pad2(mins)}p`,
      title: `Ngày HT: ${rawDisplay} — Thời gian còn hiệu lực để thực hiện`
    };
  }

  function renderAssignedSurveysList() {
    const countEl = document.getElementById("pan-ob-count");
    if (countEl) {
      countEl.textContent = String(assignedSurveys.length);
    }
    const listWrap = document.getElementById("pan-ob-list");
    if (!listWrap) return;

    const summaryEl = document.getElementById("pan-ob-summary");
    if (assignedSurveysLoading) {
      if (summaryEl) summaryEl.textContent = "Đang tải danh sách...";
      listWrap.innerHTML = `<div class="pan-ob-empty">⏳ Đang tải danh sách phân công OB...</div>`;
      return;
    }

    if (assignedSurveysError) {
      if (summaryEl) summaryEl.textContent = "Lỗi tải dữ liệu";
      listWrap.innerHTML = `<div class="pan-ob-empty" style="color: #b91c1c; border-color: #fca5a5; background: #fef2f2;">❌ ${escapeHtmlSafe(assignedSurveysError)}</div>`;
      return;
    }

    const fillExtraSelect = (selectId, values, currentVal, allLabel) => {
      const selEl = document.getElementById(selectId);
      if (!selEl) return currentVal;
      const validVal = values.includes(currentVal) ? currentVal : "ALL";
      selEl.innerHTML = [
        `<option value="ALL">${escapeHtmlSafe(allLabel)}</option>`,
        ...values.map((v) => `<option value="${escapeHtmlSafe(v)}" ${v === validVal ? "selected" : ""}>${escapeHtmlSafe(v)}</option>`)
      ].join("");
      return validVal;
    };

    const uniqueSorted = (extractor) => Array.from(
      new Set(assignedSurveys.map((r) => String(extractor(r) ?? "").trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    obFilterTram = fillExtraSelect("pan-ob-tram", uniqueSorted((r) => r.tram_vt ?? r.TRAM_VT), obFilterTram, "Tất cả Trạm VT");
    obFilterLoaiHinh = fillExtraSelect("pan-ob-loaihinh", uniqueSorted((r) => r.loaihinh_tb ?? r.LOAIHINH_TB), obFilterLoaiHinh, "Tất cả Loại hình");
    obFilterTocDo = fillExtraSelect("pan-ob-tocdo", uniqueSorted((r) => r.tocdo ?? r.TOCDO), obFilterTocDo, "Tất cả Tốc độ");
    obFilterTenDt = fillExtraSelect("pan-ob-tendt", uniqueSorted((r) => r.ten_dt ?? r.TEN_DT), obFilterTenDt, "Tất cả Đối tượng");

    const q = obFilterQuery.trim().toLowerCase();
    const filtered = assignedSurveys.filter((row) => {
      const rowStatus = String(row.trang_thai || "Chưa gọi");
      if (obFilterStatus === "EDITED_BY_OTHER") {
        if (!row.edited_by_other) return false;
      } else if (obFilterStatus !== "ALL" && rowStatus !== obFilterStatus) {
        return false;
      }
      const rowTable = row.source_table === "khao_sat_bh" ? "khao_sat_bh" : "khao_sat";
      if (obFilterTable !== "ALL" && rowTable !== obFilterTable) {
        return false;
      }
      if (obFilterTram !== "ALL" && String(row.tram_vt ?? row.TRAM_VT ?? "").trim() !== obFilterTram) {
        return false;
      }
      if (obFilterLoaiHinh !== "ALL" && String(row.loaihinh_tb ?? row.LOAIHINH_TB ?? "").trim() !== obFilterLoaiHinh) {
        return false;
      }
      if (obFilterTocDo !== "ALL" && String(row.tocdo ?? row.TOCDO ?? "").trim() !== obFilterTocDo) {
        return false;
      }
      if (obFilterTenDt !== "ALL" && String(row.ten_dt ?? row.TEN_DT ?? "").trim() !== obFilterTenDt) {
        return false;
      }
      if (q) {
        const hay = `${row.ma_tb || ""} ${row.ten_tb ?? row.TEN_TB ?? ""} ${row.so_dt || ""} ${row.so_dt2 || ""} ${row.diachi_ld ?? row.DIACHI_LD ?? ""} ${row.tram_vt ?? row.TRAM_VT ?? ""} ${row.loaihinh_tb ?? row.LOAIHINH_TB ?? ""} ${row.tocdo ?? row.TOCDO ?? ""} ${row.ten_dt ?? row.TEN_DT ?? ""} ${row.nguoi_goi ?? row.NGUOI_GOI ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const isFiltered = obFilterStatus !== "ALL" || obFilterTable !== "ALL" || obFilterTram !== "ALL" || obFilterLoaiHinh !== "ALL" || obFilterTocDo !== "ALL" || obFilterTenDt !== "ALL" || q !== "";
    if (summaryEl) {
      summaryEl.innerHTML = isFiltered
        ? `Hiển thị <strong>${filtered.length}</strong> / <strong>${assignedSurveys.length}</strong> bản ghi`
        : `Tổng: <strong>${assignedSurveys.length}</strong> bản ghi`;
    }
    const clearFiltersBtn = document.getElementById("pan-ob-clear-filters");
    if (clearFiltersBtn) {
      clearFiltersBtn.style.display = isFiltered ? "inline-flex" : "none";
    }

    if (filtered.length === 0) {
      listWrap.innerHTML = `<div class="pan-ob-empty">Không có thuê bao phân công OB phù hợp trong ngày ${escapeHtmlSafe(obFilterDate)}.</div>`;
      return;
    }

    // Gom nhóm theo SO_DT và sắp xếp tăng dần theo ngay_ht (cùng SO_DT vẫn đứng cạnh nhau)
    const phoneGroupHasUncalled = new Map();
    const phoneGroupMinNgayHt = new Map();
    filtered.forEach((row) => {
      const pKey = normalizePhone(row.so_dt) || "";
      if (!pKey) return;
      const isUncalled = !row.trang_thai || row.trang_thai === "Chưa gọi";
      if (isUncalled) {
        phoneGroupHasUncalled.set(pKey, true);
      } else if (!phoneGroupHasUncalled.has(pKey)) {
        phoneGroupHasUncalled.set(pKey, false);
      }

      const htMs = parseNgayHtMs(row);
      const curMin = phoneGroupMinNgayHt.has(pKey) ? phoneGroupMinNgayHt.get(pKey) : Infinity;
      if (htMs !== null && htMs < curMin) {
        phoneGroupMinNgayHt.set(pKey, htMs);
      } else if (!phoneGroupMinNgayHt.has(pKey)) {
        phoneGroupMinNgayHt.set(pKey, Infinity);
      }
    });

    filtered.sort((a, b) => {
      const pA = normalizePhone(a.so_dt) || "";
      const pB = normalizePhone(b.so_dt) || "";
      const gUncalledA = pA ? (phoneGroupHasUncalled.get(pA) ? 0 : 1) : ((!a.trang_thai || a.trang_thai === "Chưa gọi") ? 0 : 1);
      const gUncalledB = pB ? (phoneGroupHasUncalled.get(pB) ? 0 : 1) : ((!b.trang_thai || b.trang_thai === "Chưa gọi") ? 0 : 1);
      if (gUncalledA !== gUncalledB) return gUncalledA - gUncalledB;

      const rHtA = parseNgayHtMs(a) ?? Infinity;
      const rHtB = parseNgayHtMs(b) ?? Infinity;
      const gHtA = pA ? (phoneGroupMinNgayHt.get(pA) ?? Infinity) : rHtA;
      const gHtB = pB ? (phoneGroupMinNgayHt.get(pB) ?? Infinity) : rHtB;
      if (gHtA !== gHtB) return gHtA - gHtB;

      const keyA = pA || "\uffff";
      const keyB = pB || "\uffff";
      if (keyA !== keyB) return keyA.localeCompare(keyB);

      const rUncalledA = (!a.trang_thai || a.trang_thai === "Chưa gọi") ? 0 : 1;
      const rUncalledB = (!b.trang_thai || b.trang_thai === "Chưa gọi") ? 0 : 1;
      if (rUncalledA !== rUncalledB) return rUncalledA - rUncalledB;

      return rHtA - rHtB;
    });

    // Đếm số lượng dòng trùng SO_DT để tô màu nhóm giống nhau
    const phoneCountMap = new Map();
    filtered.forEach((row) => {
      const pKey = normalizePhone(row.so_dt) || "";
      if (!pKey) return;
      phoneCountMap.set(pKey, (phoneCountMap.get(pKey) || 0) + 1);
    });
    const phoneGroupColorMap = new Map();
    let nextDupColorIdx = 0;
    filtered.forEach((row) => {
      const pKey = normalizePhone(row.so_dt) || "";
      if (pKey && (phoneCountMap.get(pKey) || 0) >= 2 && !phoneGroupColorMap.has(pKey)) {
        phoneGroupColorMap.set(pKey, nextDupColorIdx % 6);
        nextDupColorIdx += 1;
      }
    });

    const nowMs = Date.now();
    listWrap.innerHTML = filtered.map((row, index) => {
      const isActive = activeSurveyRow &&
        String(activeSurveyRow.id) === String(row.id) &&
        activeSurveyRow.source_table === row.source_table;
      const chuyenMangVal = String(row.chuyenmang ?? row.CHUYENMANG ?? "").trim();
      const isChuyenMang = chuyenMangVal !== "" && chuyenMangVal !== "0" && chuyenMangVal.toLowerCase() !== "null";
      const pKey = normalizePhone(row.so_dt) || "";
      const dupCount = pKey ? (phoneCountMap.get(pKey) || 0) : 0;
      const dupColorIdx = dupCount >= 2 ? phoneGroupColorMap.get(pKey) : undefined;
      const dupClass = dupColorIdx !== undefined ? `pan-ob-dup-${dupColorIdx}` : "";
      const validityInfo = getRemainingValidityInfo(row, nowMs);
      const ngayHtText = formatNgayHtDisplay(row);
      const tenTb = String(row.ten_tb ?? row.TEN_TB ?? "").trim();
      const loaiHinhTb = String(row.loaihinh_tb ?? row.LOAIHINH_TB ?? "").trim();
      const tocDo = String(row.tocdo ?? row.TOCDO ?? "").trim();
      const tramVt = String(row.tram_vt ?? row.TRAM_VT ?? "").trim();
      const tenDt = String(row.ten_dt ?? row.TEN_DT ?? "").trim();
      const diaChiLd = String(row.diachi_ld ?? row.DIACHI_LD ?? "").trim();
      const nguoiGoiRow = String(row.nguoi_goi ?? row.NGUOI_GOI ?? "").trim();
      const showNguoiGoiTag = Boolean(nguoiGoiRow);
      const rawCampaigns = row.other_campaigns ?? row.OTHER_CAMPAIGNS;
      const otherCampaigns = Array.isArray(rawCampaigns)
        ? rawCampaigns.map((c) => (typeof c === "string" ? c : (c?.name || c?.ten_khao_sat || ""))).map((s) => s.trim()).filter(Boolean)
        : [];
      const otherCampaignsTitle = otherCampaigns.length > 0 ? otherCampaigns.join(" | ") : "";
      const sourceLabel = row.source_table === "khao_sat_bh" ? "Báo hỏng" : "Lắp mới";
      const sourceCls = row.source_table === "khao_sat_bh" ? "pan-ob-source-bh" : "pan-ob-source-ks";
      const currentStatus = row.trang_thai || "Chưa gọi";
      const statusOpts = OB_STATUS_OPTIONS.some((st) => st.value === currentStatus)
        ? OB_STATUS_OPTIONS
        : [{ value: currentStatus, label: currentStatus }, ...OB_STATUS_OPTIONS];

      const isEditedByOther = Boolean(row.edited_by_other);
      const editHistory = Array.isArray(row.edit_history) ? row.edit_history : [];
      const lastEditedBy = String(row.last_edited_by || "").trim();
      const lastEditedAt = String(row.last_edited_at || "").trim();
      const editSummaryTooltip = editHistory.length > 0
        ? editHistory.slice().reverse().map((h) => {
            const noteDiff = (h.old_note || "") !== (h.new_note || "")
              ? ` | Ghi chú: "${h.old_note || ""}" → "${h.new_note || ""}"`
              : "";
            return `[${h.at || ""}] ${h.by_name || h.by || ""} (${h.role || ""}): ${h.old_status || ""} → ${h.new_status || ""}${noteDiff}`;
          }).join("\n")
        : `Đã sửa bởi ${lastEditedBy}${lastEditedAt ? " lúc " + lastEditedAt : ""}`;
      const editHistoryHtml = editHistory.length > 0
        ? `<div class="pan-ob-edit-history-box" style="display: none;">
            ${editHistory.slice().reverse().map((h) => {
              const noteDiff = (h.old_note || "") !== (h.new_note || "")
                ? `<div class="pan-ob-edit-note-diff">📝 "${escapeHtmlSafe(h.old_note || "")}" → "${escapeHtmlSafe(h.new_note || "")}"</div>`
                : "";
              return `<div class="pan-ob-edit-history-item">
                <div><strong>${escapeHtmlSafe(h.by_name || h.by || "")}</strong> <span class="pan-ob-edit-role">${escapeHtmlSafe(h.role || "")}</span> · <span class="pan-ob-edit-time">${escapeHtmlSafe(h.at || "")}</span></div>
                <div>Trạng thái: <strong>${escapeHtmlSafe(h.old_status || "")}</strong> → <strong>${escapeHtmlSafe(h.new_status || "")}</strong></div>
                ${noteDiff}
              </div>`;
            }).join("")}
          </div>`
        : "";
      const hasMeta = loaiHinhTb || tocDo || tramVt || tenDt || diaChiLd || showNguoiGoiTag;

      return `
        <div class="pan-ob-card ${dupClass} ${isChuyenMang ? "is-chuyenmang" : ""} ${isActive ? "is-active" : ""}" data-ob-idx="${index}" data-id="${escapeHtmlSafe(row.id)}" data-table="${escapeHtmlSafe(row.source_table)}">
          <div class="pan-ob-card-top">
            <div class="pan-ob-title" title="${escapeHtmlSafe(tenTb)}">
              ${escapeHtmlSafe(row.ma_tb || "(Chưa có mã)")} — ${escapeHtmlSafe(tenTb || "Khách hàng")}
            </div>
            <div class="pan-ob-badges">
              ${isActive ? `<span class="pan-ob-active-badge">✅ Đang chọn</span>` : ""}
              ${ngayHtText ? `<span class="pan-ob-ngay-yc" title="Ngày hoàn thành: ${escapeHtmlSafe(String(row.ngay_ht ?? row.NGAY_HT ?? row.ngay_yc ?? row.NGAY_YC ?? ""))}">🕒 ${escapeHtmlSafe(ngayHtText)}</span>` : ""}
              ${validityInfo ? `<span class="pan-ob-ttl-badge ${validityInfo.cls}" title="${escapeHtmlSafe(validityInfo.title)}">${escapeHtmlSafe(validityInfo.label)}</span>` : ""}
              ${dupCount >= 2 ? `<span class="pan-ob-dup-badge pan-ob-dup-badge-${dupColorIdx}" title="Có ${dupCount} dòng cùng SĐT ${escapeHtmlSafe(row.so_dt || "")}">👥 x${dupCount}</span>` : ""}
              ${isChuyenMang ? `<span class="pan-ob-chuyenmang-badge" title="Chuyển mạng: ${escapeHtmlSafe(chuyenMangVal)}">🔀 Đối thủ</span>` : ""}
              ${isEditedByOther ? `<button type="button" class="pan-ob-edited-badge" title="${escapeHtmlSafe(editSummaryTooltip)}">✏️ Sửa: ${escapeHtmlSafe(lastEditedBy || "khác")}</button>` : ""}
              <span class="pan-ob-source-badge ${sourceCls}">${sourceLabel}</span>
            </div>
          </div>
          ${editHistoryHtml}
          ${hasMeta ? `
          <div class="pan-ob-meta">
            ${(loaiHinhTb || tocDo || tramVt || tenDt || showNguoiGoiTag) ? `
              <div class="pan-ob-meta-tags">
                ${showNguoiGoiTag ? `<span class="pan-ob-meta-tag" title="Người gọi được giao">🎧 ${escapeHtmlSafe(nguoiGoiRow)}</span>` : ""}
                ${loaiHinhTb ? `<span class="pan-ob-meta-tag" title="Loại hình TB">📡 ${escapeHtmlSafe(loaiHinhTb)}</span>` : ""}
                ${tocDo ? `<span class="pan-ob-meta-tag" title="Tốc độ">⚡ ${escapeHtmlSafe(tocDo)}</span>` : ""}
                ${tramVt ? `<span class="pan-ob-meta-tag" title="Trạm VT">🏢 ${escapeHtmlSafe(tramVt)}</span>` : ""}
                ${tenDt ? `<span class="pan-ob-meta-tag" title="Đối tượng">👤 ${escapeHtmlSafe(tenDt)}</span>` : ""}
              </div>
            ` : ""}
            ${diaChiLd ? `<div class="pan-ob-meta-addr" title="Địa chỉ lắp đặt: ${escapeHtmlSafe(diaChiLd)}">📍 ${escapeHtmlSafe(diaChiLd)}</div>` : ""}
          </div>
          ` : ""}
          <div class="pan-ob-card-bottom">
            <div class="pan-ob-phones">
              ${row.so_dt ? `<button type="button" class="pan-ob-phone-btn" data-phone="${escapeHtmlSafe(row.so_dt)}" title="Dán SO_DT vào ô Điện thoại khách hàng">📞 ${escapeHtmlSafe(row.so_dt)}</button>` : ""}
              ${row.so_dt2 ? `<button type="button" class="pan-ob-phone-btn" data-phone="${escapeHtmlSafe(row.so_dt2)}" title="Dán SO_DT2 vào ô Điện thoại khách hàng">📱 ${escapeHtmlSafe(row.so_dt2)}</button>` : ""}
              ${row.ma_tb ? `<button type="button" class="pan-ob-search-gen-btn" data-matb="${escapeHtmlSafe(row.ma_tb)}" title="Mở Tra cứu tổng hợp với Mã TB ${escapeHtmlSafe(row.ma_tb)}">🔍 Tra cứu TH</button>` : ""}
              ${(row.so_dt || row.so_dt2) ? `<button type="button" class="pan-ob-cross-sell-btn" data-phone="${escapeHtmlSafe(row.so_dt || row.so_dt2)}" title="Mở Cross Sell cho SĐT ${escapeHtmlSafe(row.so_dt || row.so_dt2)}">⚡ Cross Sell</button>` : ""}
              ${(otherCampaigns.length > 0 && (row.so_dt || row.so_dt2)) ? `<button type="button" class="pan-ob-other-scripts-btn" data-phone="${escapeHtmlSafe(row.so_dt || row.so_dt2)}" title="Các kịch bản đang còn hiệu lực: ${escapeHtmlSafe(otherCampaignsTitle)}">📋 OB kịch bản khác (${otherCampaigns.length})</button>` : ""}
              ${(!row.so_dt && !row.so_dt2 && !row.ma_tb) ? `<span style="font-size: 11px; color: #94a3b8;">Không có SĐT</span>` : ""}
            </div>
            <select class="pan-ob-status-select" data-id="${escapeHtmlSafe(row.id)}" data-table="${escapeHtmlSafe(row.source_table)}" title="Cập nhật kết quả khảo sát (KET_QUA)">
              ${statusOpts.map((st) => `<option value="${escapeHtmlSafe(st.value)}" ${st.value === currentStatus ? "selected" : ""}>${escapeHtmlSafe(st.label)}</option>`).join("")}
            </select>
          </div>
          <div class="pan-ob-quick-actions">
            ${[
              { code: "HL", label: "HL" },
              { code: "KHL", label: "KHL" },
              { code: "KTC", label: "KTC" },
              { code: "KTM", label: "KTM" },
              { code: "LOI", label: "Hẹn gọi lại" }
            ].map((btn) => `
              <button type="button" class="pan-ob-quick-btn ${currentStatus === btn.code ? "is-selected" : ""}" data-status="${btn.code}" title="Cập nhật nhanh KET_QUA = ${btn.label}">
                ${btn.label}
              </button>
            `).join("")}
          </div>
          <div class="pan-ob-note-row">
            <input type="text" class="pan-ob-note-input" value="${escapeHtmlSafe(row.ghi_chu ?? row.GHI_CHU ?? "")}" placeholder="Nhập ghi chú...">
            <button type="button" class="pan-ob-note-save-btn" title="Lưu ghi chú">💾</button>
          </div>
        </div>
      `;
    }).join("");

    // Gắn sự kiện click từng thẻ và nút SĐT
    listWrap.querySelectorAll(".pan-ob-card").forEach((cardEl) => {
      const id = cardEl.dataset.id;
      const table = cardEl.dataset.table;
      const rowObj = assignedSurveys.find((r) => String(r.id) === String(id) && r.source_table === table);
      if (!rowObj) return;

      const noteInput = cardEl.querySelector(".pan-ob-note-input");
      const noteSaveBtn = cardEl.querySelector(".pan-ob-note-save-btn");
      noteInput?.addEventListener("click", (e) => e.stopPropagation());
      noteInput?.addEventListener("input", (e) => {
        rowObj.ghi_chu = e.target.value;
      });
      noteInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          rowObj.ghi_chu = noteInput.value;
          activeSurveyRow = { ...rowObj, so_dt_da_goi: rowObj.so_dt || rowObj.so_dt2 || "" };
          updateSurveyRowStatus(activeSurveyRow, rowObj.trang_thai || "Chưa gọi", false);
        }
      });
      noteSaveBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (noteInput) rowObj.ghi_chu = noteInput.value;
        activeSurveyRow = { ...rowObj, so_dt_da_goi: rowObj.so_dt || rowObj.so_dt2 || "" };
        updateSurveyRowStatus(activeSurveyRow, rowObj.trang_thai || "Chưa gọi", false);
      });

      cardEl.querySelectorAll(".pan-ob-phone-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const chosenPhone = btn.dataset.phone || "";
          activeSurveyRow = { ...rowObj, so_dt_da_goi: chosenPhone };
          triggerEyeBeamCall(chosenPhone);
          pastePhoneIntoOneBssSearch(chosenPhone);
          renderAssignedSurveysList();
        });
      });

      cardEl.querySelectorAll(".pan-ob-search-gen-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const maTb = (btn.dataset.matb || "").trim();
          if (!maTb) return;
          try {
            await chrome.storage.local.set({
              pan_pending_search_general: { ma_tb: maTb, createdAt: Date.now() }
            });
            await chrome.runtime.sendMessage({
              action: "OPEN_SEARCH_GENERAL",
              payload: { ma_tb: maTb }
            });
          } catch (err) {
            showToast(`❌ Không thể mở Tra cứu tổng hợp: ${err.message}`, "error");
          }
        });
      });

      cardEl.querySelectorAll(".pan-ob-cross-sell-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const phone = (btn.dataset.phone || "").trim();
          if (!phone) return;
          try {
            await chrome.storage.local.set({
              pan_pending_cross_sell: { phone, step: "fill", createdAt: Date.now() }
            });
            await chrome.runtime.sendMessage({
              action: "OPEN_CROSS_SELL",
              payload: { phone }
            });
          } catch (err) {
            showToast(`❌ Không thể mở Cross Sell: ${err.message}`, "error");
          }
        });
      });

      cardEl.querySelectorAll(".pan-ob-other-scripts-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const phone = (btn.dataset.phone || "").trim();
          if (!phone) return;
          try {
            await chrome.runtime.sendMessage({
              action: "OPEN_CSKH_OTHER_SCRIPTS",
              payload: { phone }
            });
          } catch (err) {
            showToast(`❌ Không thể mở OB kịch bản khác: ${err.message}`, "error");
          }
        });
      });

      cardEl.querySelectorAll(".pan-ob-quick-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const newStatus = btn.dataset.status || "";
          if (!newStatus) return;
          if (noteInput) rowObj.ghi_chu = noteInput.value;
          activeSurveyRow = { ...rowObj, so_dt_da_goi: rowObj.so_dt || rowObj.so_dt2 || "" };
          updateSurveyRowStatus(activeSurveyRow, newStatus, false);
        });
      });

      const editedBadgeBtn = cardEl.querySelector(".pan-ob-edited-badge");
      const editHistBox = cardEl.querySelector(".pan-ob-edit-history-box");
      editedBadgeBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (editHistBox) {
          editHistBox.style.display = editHistBox.style.display === "none" ? "block" : "none";
        }
      });
      editHistBox?.addEventListener("click", (e) => e.stopPropagation());

      const statusSel = cardEl.querySelector(".pan-ob-status-select");
      statusSel?.addEventListener("click", (e) => e.stopPropagation());
      statusSel?.addEventListener("change", (e) => {
        e.stopPropagation();
        const newStatus = e.target.value;
        if (noteInput) rowObj.ghi_chu = noteInput.value;
        activeSurveyRow = { ...rowObj, so_dt_da_goi: rowObj.so_dt || rowObj.so_dt2 || "" };
        updateSurveyRowStatus(activeSurveyRow, newStatus, false);
      });

      cardEl.addEventListener("click", () => {
        const defaultPhone = rowObj.so_dt || rowObj.so_dt2 || "";
        activeSurveyRow = { ...rowObj, so_dt_da_goi: defaultPhone };
        triggerEyeBeamCall(defaultPhone);
        pastePhoneIntoOneBssSearch(defaultPhone);
        renderAssignedSurveysList();
      });
    });

    const activeCard = listWrap.querySelector(".pan-ob-card.is-active");
    if (activeCard && typeof activeCard.scrollIntoView === "function") {
      activeCard.scrollIntoView({ block: "nearest", behavior: "auto" });
    }
  }

  // 3. Lắng nghe sự kiện click trên các dòng bảng của OneBSS
  document.addEventListener("click", (e) => {
    const row = e.target.closest("tr");
    if (!row) return;

    // Tìm xem trong dòng bảng có mã thuê bao nào trong cache không
    const rowText = row.innerText || "";
    for (const [maTb, sub] of subscriberCache.entries()) {
      if (rowText.includes(maTb)) {
        selectSubscriber(sub);
        showToast(`Đã nhận diện thuê bao: ${maTb} (${sub.TEN_TB || ""})`, "info");
        break;
      }
    }
  }, true);

  // 4. Khởi tạo giao diện Floating Widget
  const rootContainer = document.createElement("div");
  rootContainer.id = "onebss-pan-assistant-root";
  document.body.appendChild(rootContainer);

  let widgetRect = { left: null, top: null, width: null, height: null };
  (async function loadSavedWidgetRect() {
    try {
      const storage = await chrome.storage.local.get(["pan_widget_rect"]);
      if (storage?.pan_widget_rect && typeof storage.pan_widget_rect === "object") {
        widgetRect = { ...widgetRect, ...storage.pan_widget_rect };
        if (isPanelExpanded) applyWidgetRect();
      }
    } catch {}
  })();

  function saveWidgetRect() {
    try {
      chrome.storage.local.set({ pan_widget_rect: widgetRect }).catch(() => {});
    } catch {}
  }

  function applyWidgetRect() {
    if (!isPanelExpanded) {
      rootContainer.style.left = "";
      rootContainer.style.top = "";
      rootContainer.style.right = "24px";
      rootContainer.style.bottom = "24px";
      return;
    }

    const cardEl = rootContainer.querySelector(".pan-panel-card");
    if (!cardEl) return;

    const maxW = Math.max(380, window.innerWidth - 16);
    const maxH = Math.max(320, window.innerHeight - 16);
    if (widgetRect.width) {
      cardEl.style.width = `${Math.min(maxW, Math.max(380, widgetRect.width))}px`;
    }
    if (widgetRect.height) {
      cardEl.style.height = `${Math.min(maxH, Math.max(320, widgetRect.height))}px`;
    }

    if (widgetRect.left !== null && widgetRect.top !== null) {
      const rect = cardEl.getBoundingClientRect();
      const clampedLeft = Math.min(Math.max(8, widgetRect.left), Math.max(8, window.innerWidth - rect.width - 8));
      const clampedTop = Math.min(Math.max(8, widgetRect.top), Math.max(8, window.innerHeight - rect.height - 8));
      widgetRect.left = clampedLeft;
      widgetRect.top = clampedTop;
      rootContainer.style.left = `${clampedLeft}px`;
      rootContainer.style.top = `${clampedTop}px`;
      rootContainer.style.right = "auto";
      rootContainer.style.bottom = "auto";
    }
  }

  function setupDragAndResize() {
    const headerEl = rootContainer.querySelector(".pan-panel-header");
    const cardEl = rootContainer.querySelector(".pan-panel-card");
    const resizeEl = document.getElementById("pan-resize-handle");
    if (!cardEl) return;

    if (headerEl) {
      headerEl.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || e.target.closest("button, input, select, a")) return;
        e.preventDefault();
        const rect = rootContainer.getBoundingClientRect();
        const startX = e.clientX;
        const startY = e.clientY;
        const startLeft = rect.left;
        const startTop = rect.top;

        const onMouseMove = (ev) => {
          const cardRect = cardEl.getBoundingClientRect();
          const nextLeft = Math.min(Math.max(8, startLeft + (ev.clientX - startX)), Math.max(8, window.innerWidth - cardRect.width - 8));
          const nextTop = Math.min(Math.max(8, startTop + (ev.clientY - startY)), Math.max(8, window.innerHeight - cardRect.height - 8));
          widgetRect.left = nextLeft;
          widgetRect.top = nextTop;
          rootContainer.style.left = `${nextLeft}px`;
          rootContainer.style.top = `${nextTop}px`;
          rootContainer.style.right = "auto";
          rootContainer.style.bottom = "auto";
        };

        const onMouseUp = () => {
          document.removeEventListener("mousemove", onMouseMove);
          document.removeEventListener("mouseup", onMouseUp);
          saveWidgetRect();
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });
    }

    const resizeHandles = cardEl.querySelectorAll("[data-resize-dir]");
    resizeHandles.forEach((handleEl) => {
      handleEl.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        const dir = handleEl.dataset.resizeDir || "se";
        const cardRect = cardEl.getBoundingClientRect();
        const startLeft = cardRect.left;
        const startTop = cardRect.top;
        const startW = cardRect.width;
        const startH = cardRect.height;
        const startRight = startLeft + startW;
        const startBottom = startTop + startH;

        widgetRect.left = startLeft;
        widgetRect.top = startTop;
        rootContainer.style.left = `${startLeft}px`;
        rootContainer.style.top = `${startTop}px`;
        rootContainer.style.right = "auto";
        rootContainer.style.bottom = "auto";

        const startX = e.clientX;
        const startY = e.clientY;
        const minW = 380;
        const minH = 320;

        const onMouseMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;

          let nextLeft = startLeft;
          let nextTop = startTop;
          let nextW = startW;
          let nextH = startH;

          if (dir.includes("e")) {
            const maxW = Math.max(minW, window.innerWidth - startLeft - 8);
            nextW = Math.min(maxW, Math.max(minW, startW + dx));
          }
          if (dir.includes("s")) {
            const maxH = Math.max(minH, window.innerHeight - startTop - 8);
            nextH = Math.min(maxH, Math.max(minH, startH + dy));
          }
          if (dir.includes("w")) {
            const maxLeft = startRight - minW;
            nextLeft = Math.min(maxLeft, Math.max(8, startLeft + dx));
            nextW = startRight - nextLeft;
          }
          if (dir.includes("n")) {
            const maxTop = startBottom - minH;
            nextTop = Math.min(maxTop, Math.max(8, startTop + dy));
            nextH = startBottom - nextTop;
          }

          widgetRect.left = nextLeft;
          widgetRect.top = nextTop;
          widgetRect.width = nextW;
          widgetRect.height = nextH;

          rootContainer.style.left = `${nextLeft}px`;
          rootContainer.style.top = `${nextTop}px`;
          cardEl.style.width = `${nextW}px`;
          cardEl.style.height = `${nextH}px`;
        };

        const onMouseUp = () => {
          document.removeEventListener("mousemove", onMouseMove);
          document.removeEventListener("mouseup", onMouseUp);
          saveWidgetRect();
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });
    });
  }

  const manifestVersion = (() => {
    try {
      return chrome.runtime.getManifest().version;
    } catch {
      return "1.0.0";
    }
  })();

  function renderWidget() {
    if (!isPanelExpanded) {
      // Nút bong bóng tròn thu gọn
      rootContainer.innerHTML = `
        <div class="pan-launcher-wrapper">
          <div class="pan-launcher-btn" id="pan-btn-open" title="Mở Tiện ích ob CSKH VNPT Nghệ An v${manifestVersion}">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 2L11 13"></path>
              <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
            </svg>
            <span class="pan-badge-count" id="pan-badge-count" style="display: ${subscriberCache.size > 0 ? "flex" : "none"}">
              ${subscriberCache.size}
            </span>
          </div>
          <button class="pan-launcher-close" id="pan-launcher-close" title="Tắt hẳn tiện ích (Bật lại từ biểu tượng Extension)">✕</button>
        </div>
      `;
      document.getElementById("pan-btn-open")?.addEventListener("click", () => {
        isPanelExpanded = true;
        renderWidget();
      });
      document.getElementById("pan-launcher-close")?.addEventListener("click", (e) => {
        e.stopPropagation();
        disableWidget();
      });
      applyWidgetRect();
    } else {
      const showObTab = isDsKhachHangKsPage();
      if (!showObTab) {
        activeWidgetTab = "pan";
      }
      const detectedUser = extractOneBssUsername();

      // Panel đầy đủ
      rootContainer.innerHTML = `
        <div class="pan-panel-card">
          <div class="pan-panel-header">
            <div class="pan-header-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M22 2L11 13"></path>
                <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
              </svg>
              <span>Tiện ích ob CSKH VNPT Nghệ An <small style="font-size: 11px; opacity: 0.85; font-weight: normal; margin-left: 2px;">v${manifestVersion}</small></span>
            </div>
            <div class="pan-header-actions">
              <button class="pan-icon-btn" id="pan-btn-minimize" title="Thu nhỏ">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
              <button class="pan-icon-btn" id="pan-btn-hide-all" title="Tắt hẳn tiện ích (Bật lại từ biểu tượng Extension)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>

          ${showObTab ? `
          <div class="pan-widget-tabs">
            <button type="button" class="pan-widget-tab ${activeWidgetTab === "ob" ? "active" : ""}" id="pan-wtab-ob">
              📋 DS Phân công OB (<span id="pan-ob-count">${assignedSurveys.length}</span>)
            </button>
            <button type="button" class="pan-widget-tab ${activeWidgetTab === "pan" ? "active" : ""}" id="pan-wtab-pan">
              🚀 Gửi PAN
            </button>
          </div>

          <div id="pan-ob-view" class="pan-ob-body" style="display: ${activeWidgetTab === "ob" ? "flex" : "none"};">
            <div class="pan-ob-user-bar">
              <label for="pan-ob-nguoi-goi" class="pan-ob-user-label">👤 Người gọi:</label>
              <input type="text" class="pan-form-input pan-ob-user-input" id="pan-ob-nguoi-goi" value="${escapeHtmlSafe(obCustomNguoiGoi !== null ? obCustomNguoiGoi : detectedUser)}" placeholder="Để trống = hiển thị tất cả">
              <span style="font-size: 11px; color: #64748b; white-space: nowrap;">Nhấn SĐT để dán & tìm</span>
            </div>

            <div class="pan-ob-filters">
              <input type="date" class="pan-form-input" id="pan-ob-date" value="${escapeHtmlSafe(obFilterDate)}" title="Ngày giao">
              <select class="pan-form-select" id="pan-ob-status" title="Lọc theo trạng thái">
                <option value="ALL" ${obFilterStatus === "ALL" ? "selected" : ""}>Tất cả trạng thái</option>
                <option value="EDITED_BY_OTHER" ${obFilterStatus === "EDITED_BY_OTHER" ? "selected" : ""}>✏️ Đã sửa bởi người khác</option>
                ${OB_STATUS_OPTIONS.map((st) => `<option value="${escapeHtmlSafe(st.value)}" ${obFilterStatus === st.value ? "selected" : ""}>${escapeHtmlSafe(st.label)}</option>`).join("")}
              </select>
              <button type="button" class="pan-btn-secondary" id="pan-ob-refresh" style="padding: 6px 10px; font-weight: 600;">🔄 Tải lại</button>
              <button type="button" class="pan-btn-secondary" id="pan-ob-export-excel" style="padding: 6px 10px; font-weight: 600; color: #047857; border-color: #6ee7b7; background: #ecfdf5;" title="Xuất file Excel theo định dạng giao_ob.py">📥 Xuất Excel</button>
            </div>

            <div class="pan-ob-search-row">
              <select class="pan-form-select pan-ob-table-select" id="pan-ob-table" title="Lọc theo loại khảo sát">
                <option value="ALL" ${obFilterTable === "ALL" ? "selected" : ""}>Tất cả loại</option>
                <option value="khao_sat" ${obFilterTable === "khao_sat" ? "selected" : ""}>Lắp mới</option>
                <option value="khao_sat_bh" ${obFilterTable === "khao_sat_bh" ? "selected" : ""}>Báo hỏng</option>
              </select>
              <input type="text" class="pan-form-input" id="pan-ob-search" value="${escapeHtmlSafe(obFilterQuery)}" placeholder="Tìm SĐT, Mã TB, Tên TB, Địa chỉ...">
              <button type="button" class="pan-btn-secondary pan-ob-filter-toggle-btn ${obShowExtraFilters ? "is-open" : ""}" id="pan-ob-toggle-filters" title="Mở/Đóng bộ lọc Trạm VT, Loại hình, Tốc độ, Đối tượng">🎛️ Lọc thêm</button>
            </div>

            <div class="pan-ob-extra-filters" id="pan-ob-extra-filters" style="display: ${obShowExtraFilters ? "grid" : "none"};">
              <select class="pan-form-select" id="pan-ob-tram" title="Lọc theo Trạm VT"><option value="ALL">Tất cả Trạm VT</option></select>
              <select class="pan-form-select" id="pan-ob-loaihinh" title="Lọc theo Loại hình TB"><option value="ALL">Tất cả Loại hình</option></select>
              <select class="pan-form-select" id="pan-ob-tocdo" title="Lọc theo Tốc độ"><option value="ALL">Tất cả Tốc độ</option></select>
              <select class="pan-form-select" id="pan-ob-tendt" title="Lọc theo Đối tượng"><option value="ALL">Tất cả Đối tượng</option></select>
            </div>

            <div class="pan-ob-summary-row">
              <div style="display: flex; align-items: center; gap: 6px;">
                <div class="pan-ob-summary" id="pan-ob-summary">Tổng: <strong>0</strong> bản ghi</div>
                <button type="button" class="pan-ob-clear-btn" id="pan-ob-clear-filters" style="display: none;" title="Xóa toàn bộ bộ lọc">✕ Xóa lọc</button>
              </div>
              <label class="pan-ob-eyebeam-toggle" title="Tự động mở EyeBeam quay số khi nhấn SĐT">
                <input type="checkbox" id="pan-ob-eyebeam" ${obEyebeamEnabled ? "checked" : ""}>
                <span>📞 Gọi EyeBeam</span>
              </label>
            </div>
            <div class="pan-ob-list" id="pan-ob-list"></div>
          </div>
          ` : ""}

          <div id="pan-pan-view" class="pan-pan-view" style="display: ${(!showObTab || activeWidgetTab === "pan") ? "flex" : "none"};">
          <div class="pan-panel-body">
            <!-- Hàng 1: Loại mẫu PAN & Thông báo cập nhật trên cùng 1 hàng -->
            <div class="pan-top-row">
              <div class="pan-top-select-wrap">
                <select class="pan-form-select" id="pan-select-type" title="Loại mẫu PAN cần điền nhanh" style="font-weight: 600; color: #005baa;">
                  <option value="1" ${getDefaultPanTypeByUrl() === "1" ? "selected" : ""}>1. Gửi PAN xử lý</option>
                  <option value="2" ${getDefaultPanTypeByUrl() === "2" ? "selected" : ""}>2. Gửi PAN lắp đặt mới</option>
                  <option value="3" ${getDefaultPanTypeByUrl() === "3" ? "selected" : ""}>3. Gửi PAN KPSLL</option>
                  ${(!isOneBssPage() || isOutboundAutoPage()) ? `<option value="4" ${getDefaultPanTypeByUrl() === "4" ? "selected" : ""}>4. Chọn danh sách</option>` : ""}
                </select>
              </div>
              ${currentUpdateInfo?.hasUpdate ? `
                <div class="pan-update-bar" id="pan-update-bar" title="${(currentUpdateInfo.changelog || "Nhấn để cập nhật").replace(/"/g, "&quot;")}">
                  <span>🔔 <strong>v${currentUpdateInfo.newVersion}</strong></span>
                  <button class="pan-btn-update-inline" id="pan-btn-update-inline" type="button">Cập nhật</button>
                </div>
              ` : ""}
            </div>

            <!-- Khối Checklist cho Loại 4 (hiển thị khi chọn loại 4, nạp tự động từ version.json) -->
            <div class="pan-checklist-box" id="pan-checklist-container" style="display: ${getDefaultPanTypeByUrl() === "4" ? "block" : "none"};">
              <div class="pan-checklist-title">Checklist lựa chọn (ghép "_" xuống hàng):</div>
              <div class="pan-checklist-items" id="pan-checklist-items-wrap">
                ${dynamicChecklistItems.map((text, idx) => `
                  <label class="pan-checklist-item">
                    <input type="checkbox" id="pan-chk-${idx}" value="${text}">
                    <span>${text}</span>
                  </label>
                `).join("")}
              </div>
            </div>

            <!-- Hidden inputs đồng bộ dữ liệu phụ -->
            <div style="display: none;">
              <select id="pan-select-don-vi"></select>
              <select id="pan-select-lanh-dao"></select>
              <input id="pan-input-phone" value="${currentSelectedSub?.DIENTHOAI_KH || ""}">
              <input id="pan-input-name" value="${currentSelectedSub?.TEN_TB || ""}">
              <input id="pan-input-address" value="${currentSelectedSub?.DIACHI_LD || ""}">
            </div>

            <!-- Form bố trí 1 cột: Danh sách đơn vị nhận việc lên trên Thời điểm tạo việc -->
            <div class="pan-form-grid">
              <!-- Khối trên: Danh sách đơn vị nhận việc -->
              <div class="pan-col-card">
                <div class="pan-col-title">Danh sách <strong>đơn vị nhận việc</strong></div>
                <div class="pan-recipient-list" id="pan-recipient-list"></div>
                <button type="button" class="pan-btn-add-recipient" id="pan-btn-add-recipient">
                  + Thêm đơn vị nhận việc
                </button>
              </div>

              <!-- Khối dưới: Thông tin chung (bắt đầu từ Thời điểm tạo việc) -->
              <div class="pan-col-card">
                <div class="pan-col-title">Thông tin chung</div>

                <div class="pan-row-2col">
                  <div class="pan-form-group">
                    <label class="pan-form-label">Thời điểm tạo việc <span class="pan-required">*</span></label>
                    <input type="datetime-local" class="pan-form-input" id="pan-input-start-time" value="${toLocalDatetimeInputValue(new Date())}">
                  </div>
                  <div class="pan-form-group">
                    <label class="pan-form-label">Thời điểm kết thúc việc <span class="pan-required">*</span></label>
                    <input type="datetime-local" class="pan-form-input" id="pan-input-end-time" value="${toLocalDatetimeInputValue(new Date(Date.now() + 4 * 3600000))}">
                  </div>
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Quy trình phiếu công việc <span class="pan-required">*</span></label>
                  <select class="pan-form-select" id="pan-select-quy-trinh"></select>
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Vị trí công việc</label>
                  <select class="pan-form-select" id="pan-select-vi-tri"></select>
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Công việc <span class="pan-required">*</span></label>
                  <select class="pan-form-select" id="pan-select-cong-viec"></select>
                  <div class="pan-field-hint-red" id="pan-cong-viec-hint">Thời gian thực hiện công việc tối đa: 1 giờ</div>
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Nội dung khách hàng đánh giá không hài lòng <span class="pan-required">*</span></label>
                  <select class="pan-form-select" id="pan-select-danh-gia-khl"></select>
                </div>

                <div class="pan-form-group">
                  <div class="pan-form-label-row">
                    <label class="pan-form-label" style="margin-bottom: 0;">Nội dung chi tiết <span class="pan-required">*</span></label>
                    <button class="pan-btn-copy" id="pan-btn-copy" type="button" title="Sao chép nội dung vào bộ nhớ tạm">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                      <span id="pan-copy-text">Sao chép</span>
                    </button>
                  </div>
                  <textarea class="pan-form-textarea" id="pan-input-content" rows="4" placeholder="Nội dung"></textarea>
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Tài khoản liên quan (Thêm Account Fiber, MyTV, ...) <span class="pan-required">*</span></label>
                  <input type="text" class="pan-form-input" id="pan-input-acc" placeholder="Tài khoản liên quan" value="${currentSelectedSub?.MA_TB || ""}">
                </div>

                <div class="pan-form-group">
                  <label class="pan-form-label">Đơn vị giao việc <span class="pan-required">*</span></label>
                  <select class="pan-form-select" id="pan-select-don-vi-giao"></select>
                </div>

                <div class="pan-row-2col" style="margin-bottom: 0;">
                  <div class="pan-form-group" style="margin-bottom: 0;">
                    <label class="pan-form-label">Chọn lãnh đạo phê duyệt <span class="pan-required">*</span></label>
                    <select class="pan-form-select" id="pan-select-lanh-dao-duyet"></select>
                  </div>
                  <div class="pan-form-group" style="margin-bottom: 0;">
                    <label class="pan-form-label">Thời gian dự kiến (Giờ)</label>
                    <div class="pan-input-unit-wrap">
                      <input type="number" min="1" step="0.5" class="pan-form-input" id="pan-input-hours" value="1">
                      <span class="pan-input-unit-suffix">Giờ</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Banner hiển thị kết quả gửi PAN ngay trong bảng -->
            <div id="pan-send-result-banner" class="pan-send-result-banner" style="display: none;"></div>
          </div>

          <div class="pan-panel-footer">
            <button class="pan-btn-secondary" id="pan-btn-reset" title="Khôi phục lại mẫu nội dung từ thông tin thuê bao">
              🔄 Đặt lại mẫu
            </button>
            <button class="pan-btn-secondary" id="pan-btn-copy-footer" style="font-weight: 600;">
              📋 Sao chép
            </button>
            <button class="pan-btn-primary" id="pan-btn-send" style="flex: 2; font-weight: 700;">
              <span id="pan-send-text">🚀 Gửi PAN</span>
            </button>
          </div>
          </div>
          <div class="pan-resize-edge pan-resize-n" data-resize-dir="n" title="Kéo cạnh trên để co giãn"></div>
          <div class="pan-resize-edge pan-resize-s" data-resize-dir="s" title="Kéo cạnh dưới để co giãn"></div>
          <div class="pan-resize-edge pan-resize-w" data-resize-dir="w" title="Kéo cạnh trái để co giãn"></div>
          <div class="pan-resize-edge pan-resize-e" data-resize-dir="e" title="Kéo cạnh phải để co giãn"></div>
          <div class="pan-resize-corner pan-resize-nw" data-resize-dir="nw" title="Kéo góc để co giãn"></div>
          <div class="pan-resize-corner pan-resize-ne" data-resize-dir="ne" title="Kéo góc để co giãn"></div>
          <div class="pan-resize-corner pan-resize-sw" data-resize-dir="sw" title="Kéo góc để co giãn"></div>
          <div class="pan-resize-handle pan-resize-corner pan-resize-se" id="pan-resize-handle" data-resize-dir="se" title="Kéo góc để co giãn"></div>
        </div>
      `;

      applyWidgetRect();
      setupDragAndResize();

      // Gắn sự kiện Tab DS Phân công OB (nếu đang ở trang DSKhachHangKS)
      if (showObTab) {
        const tabObBtn = document.getElementById("pan-wtab-ob");
        const tabPanBtn = document.getElementById("pan-wtab-pan");
        const obView = document.getElementById("pan-ob-view");
        const panView = document.getElementById("pan-pan-view");

        tabObBtn?.addEventListener("click", () => {
          activeWidgetTab = "ob";
          tabObBtn.classList.add("active");
          tabPanBtn?.classList.remove("active");
          if (obView) obView.style.display = "flex";
          if (panView) panView.style.display = "none";
          if (!assignedSurveysLoadedOnce && !assignedSurveysLoading) {
            fetchAssignedSurveys();
          }
        });

        tabPanBtn?.addEventListener("click", () => {
          activeWidgetTab = "pan";
          tabPanBtn.classList.add("active");
          tabObBtn?.classList.remove("active");
          if (obView) obView.style.display = "none";
          if (panView) panView.style.display = "flex";
        });

        document.getElementById("pan-ob-date")?.addEventListener("change", (e) => {
          obFilterDate = e.target.value || obServerDate || getTodayIsoDate();
          obDateSyncedFromServer = true;
          fetchAssignedSurveys();
        });

        document.getElementById("pan-ob-eyebeam")?.addEventListener("change", (e) => {
          obEyebeamEnabled = Boolean(e.target.checked);
          chrome.storage.local.set({ pan_ob_eyebeam_enabled: obEyebeamEnabled }).catch(() => {});
        });

        document.getElementById("pan-ob-status")?.addEventListener("change", (e) => {
          obFilterStatus = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-table")?.addEventListener("change", (e) => {
          obFilterTable = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-search")?.addEventListener("input", (e) => {
          obFilterQuery = e.target.value || "";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-toggle-filters")?.addEventListener("click", (e) => {
          obShowExtraFilters = !obShowExtraFilters;
          const wrap = document.getElementById("pan-ob-extra-filters");
          if (wrap) wrap.style.display = obShowExtraFilters ? "grid" : "none";
          e.currentTarget.classList.toggle("is-open", obShowExtraFilters);
        });

        document.getElementById("pan-ob-tram")?.addEventListener("change", (e) => {
          obFilterTram = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-loaihinh")?.addEventListener("change", (e) => {
          obFilterLoaiHinh = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-tocdo")?.addEventListener("change", (e) => {
          obFilterTocDo = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-tendt")?.addEventListener("change", (e) => {
          obFilterTenDt = e.target.value || "ALL";
          renderAssignedSurveysList();
        });

        document.getElementById("pan-ob-clear-filters")?.addEventListener("click", () => {
          obFilterStatus = "ALL";
          obFilterTable = "ALL";
          obFilterTram = "ALL";
          obFilterLoaiHinh = "ALL";
          obFilterTocDo = "ALL";
          obFilterTenDt = "ALL";
          obFilterQuery = "";
          const statusSel = document.getElementById("pan-ob-status");
          const tableSel = document.getElementById("pan-ob-table");
          const searchInp = document.getElementById("pan-ob-search");
          if (statusSel) statusSel.value = "ALL";
          if (tableSel) tableSel.value = "ALL";
          if (searchInp) searchInp.value = "";
          renderAssignedSurveysList();
        });

        const nguoiGoiInput = document.getElementById("pan-ob-nguoi-goi");
        nguoiGoiInput?.addEventListener("input", (e) => {
          obCustomNguoiGoi = e.target.value;
        });
        nguoiGoiInput?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            obCustomNguoiGoi = e.target.value;
            fetchAssignedSurveys();
          }
        });

        document.getElementById("pan-ob-refresh")?.addEventListener("click", () => {
          if (nguoiGoiInput) {
            obCustomNguoiGoi = nguoiGoiInput.value;
          }
          fetchAssignedSurveys();
        });

        document.getElementById("pan-ob-export-excel")?.addEventListener("click", () => {
          if (nguoiGoiInput) {
            obCustomNguoiGoi = nguoiGoiInput.value;
          }
          const cuocKsId = obFilterTable === "khao_sat" ? "33" : (obFilterTable === "khao_sat_bh" ? "34" : "");
          const trangThaiParam = obFilterStatus && obFilterStatus !== "ALL" ? obFilterStatus : "";
          chrome.runtime.sendMessage(
            {
              action: "EXPORT_ASSIGNED_EXCEL",
              payload: {
                nguoi_goi: getEffectiveNguoiGoi(),
                ngay_giao: obFilterDate || "",
                cuoc_ks_id: cuocKsId,
                trang_thai: trangThaiParam,
              },
            },
            (res) => {
              if (chrome.runtime.lastError) {
                showToast(`Lỗi xuất Excel: ${chrome.runtime.lastError.message}`, "error");
              } else if (res && res.success === false) {
                showToast(`Lỗi xuất Excel: ${res.error || "Không xác định"}`, "error");
              }
            }
          );
        });

        renderAssignedSurveysList();
        if (activeWidgetTab === "ob" && !assignedSurveysLoadedOnce && !assignedSurveysLoading) {
          fetchAssignedSurveys();
        }
      }

      // Gắn sự kiện
      document.getElementById("pan-btn-minimize")?.addEventListener("click", () => {
        isPanelExpanded = false;
        renderWidget();
      });

      document.getElementById("pan-btn-hide-all")?.addEventListener("click", () => {
        disableWidget();
      });

      // Nút cập nhật phiên bản mới
      document.getElementById("pan-btn-update-inline")?.addEventListener("click", async () => {
        showToast("Đang kích hoạt cập nhật phiên bản...", "info");
        try {
          const res = await chrome.runtime.sendMessage({ action: "TRIGGER_UPDATE" });
          if (res && res.success && res.message) {
            showInlineSendResult(res.message, true);
            showToast(res.message, "success", 6000);
          } else {
            const cmdPath = "D:\\tien_ich\\cap_nhat_nhanh.bat";
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(cmdPath);
              }
            } catch {}
            const fallbackMsg = `ℹ️ Đã copy '${cmdPath}'! Hãy nhấn Win + R → Ctrl + V → Enter để cập nhật tự động.`;
            showInlineSendResult(fallbackMsg, false);
            showToast(fallbackMsg, "warning", 10000);
          }
        } catch (e) {
          const errMsg = `Lỗi cập nhật: ${e.message}. Vui lòng chạy file 'temp\\cap_nhat_nhanh.bat'.`;
          showInlineSendResult(`❌ ${errMsg}`, false);
          showToast(errMsg, "error", 10000);
        }
      });

      document.getElementById("pan-btn-rescan")?.addEventListener("click", () => {
        scanDomForSubscribers();
      });

      document.getElementById("pan-select-subscriber")?.addEventListener("change", (e) => {
        const maTb = e.target.value;
        if (maTb && subscriberCache.has(maTb)) {
          selectSubscriber(subscriberCache.get(maTb));
        }
      });

      const selectTypeEl = document.getElementById("pan-select-type");
      const checklistContainerEl = document.getElementById("pan-checklist-container");

      selectTypeEl?.addEventListener("change", () => {
        const val = selectTypeEl.value;
        if (checklistContainerEl) {
          checklistContainerEl.style.display = val === "4" ? "block" : "none";
        }
        updateContentTemplate();
      });

      // Lắng nghe thay đổi các checkbox trong checklist động
      dynamicChecklistItems.forEach((_, idx) => {
        document.getElementById(`pan-chk-${idx}`)?.addEventListener("change", () => {
          updateContentTemplate();
        });
      });

      document.getElementById("pan-btn-reset")?.addEventListener("click", () => {
        if (selectTypeEl?.value === "4") {
          dynamicChecklistItems.forEach((_, idx) => {
            const el = document.getElementById(`pan-chk-${idx}`);
            if (el) el.checked = false;
          });
        }
        updateContentTemplate();
        showToast("Đã đặt lại mẫu nội dung", "info");
      });

      // Nút Sao chép nội dung
      document.getElementById("pan-btn-copy")?.addEventListener("click", copyContentToClipboard);
      document.getElementById("pan-btn-copy-footer")?.addEventListener("click", copyContentToClipboard);

      document.getElementById("pan-btn-send")?.addEventListener("click", () => {
        handleTriggerSend();
      });

      // Lắng nghe thay đổi các ô input để đồng bộ
      ["pan-input-acc", "pan-input-phone", "pan-input-name", "pan-input-address"].forEach((id) => {
        document.getElementById(id)?.addEventListener("input", () => {
          syncCurrentSubFromInputs();
        });
      });

      // Lắng nghe 2 combobox Đơn vị & Nhân sự nhận việc
      document.getElementById("pan-select-don-vi")?.addEventListener("change", (e) => {
        selectedDonViId = parseInt(e.target.value, 10);
        updateLanhDaoOptions(selectedDonViId);
      });

      document.getElementById("pan-select-lanh-dao")?.addEventListener("change", (e) => {
        const val = e.target.value;
        selectedLanhDaoId = val ? parseInt(val, 10) : null;
      });

      document.getElementById("pan-select-don-vi-giao")?.addEventListener("change", (e) => {
        updateLanhDaoDuyetOptions(parseInt(e.target.value, 10));
      });

      document.getElementById("pan-select-vi-tri")?.addEventListener("change", (e) => {
        updateCongViecOptionsByViTri(e.target.value);
      });

      document.getElementById("pan-select-cong-viec")?.addEventListener("change", (e) => {
        const opts = window.__PAN_DEFAULT_FORM_OPTIONS?.cong_viec || [];
        const selected = opts.find((c) => String(c.id) === String(e.target.value));
        const hintEl = document.getElementById("pan-cong-viec-hint");
        if (hintEl && selected) {
          hintEl.textContent = `Thời gian thực hiện công việc tối đa: ${selected.max_hours || 1} giờ`;
        }
      });

      document.getElementById("pan-btn-add-recipient")?.addEventListener("click", () => {
        const firstDv = danhmucDonViList[0] || { don_vi_id: 9, lanh_dao: [{ id: 350 }] };
        const firstLd = firstDv.lanh_dao?.[0]?.id || null;
        recipientRows.push({ donViId: firstDv.don_vi_id, lanhDaoId: firstLd });
        renderRecipientRows();
      });

      populateSubscriberSelectOptions();
      populateDonViSelectOptions();
      populateFormDropdowns();
      renderRecipientRows();
      updateContentTemplate();
    }
  }

  function updateSubscriberCountUI() {
    const badge = document.getElementById("pan-badge-count");
    if (badge) {
      badge.innerText = subscriberCache.size;
      badge.style.display = subscriberCache.size > 0 ? "flex" : "none";
    }
  }

  function populateSubscriberSelectOptions() {
    const select = document.getElementById("pan-select-subscriber");
    if (!select) return;

    const currentVal = select.value;
    select.innerHTML = `<option value="">-- Click vào dòng bảng hoặc chọn tại đây (${subscriberCache.size}) --</option>`;

    subscriberCache.forEach((sub, maTb) => {
      const opt = document.createElement("option");
      opt.value = maTb;
      opt.textContent = `${maTb} - ${sub.TEN_TB || "KH"} (${sub.DIENTHOAI_KH || ""})`;
      if (currentSelectedSub?.MA_TB === maTb) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });

    if (currentVal && subscriberCache.has(currentVal)) {
      select.value = currentVal;
    }
  }

  function populateDonViSelectOptions() {
    const selectDonVi = document.getElementById("pan-select-don-vi");
    if (!selectDonVi) return;

    if (!danhmucDonViList || danhmucDonViList.length === 0) {
      if (typeof window !== "undefined" && window.__PAN_DEFAULT_DANHMUC && Array.isArray(window.__PAN_DEFAULT_DANHMUC)) {
        danhmucDonViList = window.__PAN_DEFAULT_DANHMUC;
      }
    }

    selectDonVi.innerHTML = "";
    danhmucDonViList.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.don_vi_id;
      opt.textContent = item.don_vi_display;
      if (Number(item.don_vi_id) === Number(selectedDonViId)) {
        opt.selected = true;
      }
      selectDonVi.appendChild(opt);
    });

    updateLanhDaoOptions(selectedDonViId);
  }

  function getActiveFormOptions() {
    const fallback = (typeof window !== "undefined" && window.__PAN_DEFAULT_FORM_OPTIONS) || {
      quy_trinh: [{ id: 884, name: "Phản ánh nóng - TTVT/VNPT KV" }],
      vi_tri: ["Kỹ thuật địa bàn"],
      cong_viec: [{ id: 68, nhom_nhan_vien: "Kỹ thuật địa bàn", name: "Xử lý phản ánh nóng <=4h (không hoãn/hẹn)" }],
      danh_gia_khl: ["", "Chất lượng mạng kém", "Chất lượng phục vụ kém", "Chậm trễ xử lý sự cố", "Khác"]
    };
    return {
      quy_trinh: (liveFormOptions?.quy_trinh?.length ? liveFormOptions.quy_trinh : fallback.quy_trinh),
      vi_tri: (liveFormOptions?.vi_tri?.length ? liveFormOptions.vi_tri : fallback.vi_tri),
      cong_viec: (liveFormOptions?.cong_viec?.length ? liveFormOptions.cong_viec : fallback.cong_viec),
      danh_gia_khl: (liveFormOptions?.danh_gia_khl?.length ? liveFormOptions.danh_gia_khl : fallback.danh_gia_khl)
    };
  }

  function updateCongViecOptionsByViTri(viTri) {
    const selCongViec = document.getElementById("pan-select-cong-viec");
    if (!selCongViec) return;
    const opts = getActiveFormOptions();
    const filtered = viTri
      ? opts.cong_viec.filter((c) => !c.nhom_nhan_vien || c.nhom_nhan_vien === viTri)
      : opts.cong_viec;
    const list = filtered.length > 0 ? filtered : opts.cong_viec;
    selCongViec.innerHTML = list.map((c) =>
      `<option value="${c.id}" ${Number(c.id) === 68 ? "selected" : ""}>${c.name}</option>`
    ).join("");
  }

  function populateFormDropdowns() {
    const opts = getActiveFormOptions();

    const selQuyTrinh = document.getElementById("pan-select-quy-trinh");
    if (selQuyTrinh) {
      selQuyTrinh.innerHTML = opts.quy_trinh.map((q) =>
        `<option value="${q.id}" ${Number(q.id) === 884 ? "selected" : ""}>${q.name}</option>`
      ).join("");
    }

    const selViTri = document.getElementById("pan-select-vi-tri");
    if (selViTri) {
      selViTri.innerHTML = opts.vi_tri.map((v) =>
        `<option value="${v}" ${v === "Kỹ thuật địa bàn" ? "selected" : ""}>${v}</option>`
      ).join("");
    }

    updateCongViecOptionsByViTri(selViTri?.value || "Kỹ thuật địa bàn");

    const selDonViGiao = document.getElementById("pan-select-don-vi-giao");
    if (selDonViGiao) {
      selDonViGiao.innerHTML = danhmucDonViList.map((d) =>
        `<option value="${d.don_vi_id}" ${Number(d.don_vi_id) === 189 ? "selected" : ""}>${d.don_vi_display}</option>`
      ).join("");
      updateLanhDaoDuyetOptions(parseInt(selDonViGiao.value, 10) || 189);
    }

    const selDanhGia = document.getElementById("pan-select-danh-gia-khl");
    if (selDanhGia) {
      const placeholderOpt = `<option value="">-- Nội dung khách hàng đánh giá không hài lòng --</option>`;
      const itemOpts = (opts.danh_gia_khl || []).filter(Boolean).map((item) => {
        if (typeof item === "object" && item.value) {
          return `<option value="${item.value}">${item.value} - ${item.label}</option>`;
        }
        return `<option value="${item}">${item}</option>`;
      }).join("");
      selDanhGia.innerHTML = placeholderOpt + itemOpts;
    }
  }

  function updateLanhDaoDuyetOptions(donViGiaoId) {
    const selLanhDao = document.getElementById("pan-select-lanh-dao-duyet");
    if (!selLanhDao) return;
    const donVi = danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(donViGiaoId));
    const list = donVi?.lanh_dao || [];
    if (list.length === 0) {
      selLanhDao.innerHTML = `<option value="">-- Không có lãnh đạo --</option>`;
      return;
    }
    selLanhDao.innerHTML = list.map((ld) =>
      `<option value="${ld.id}" ${Number(ld.id) === 1130 ? "selected" : ""}>${ld.name}</option>`
    ).join("");
  }

  function renderRecipientRows() {
    const container = document.getElementById("pan-recipient-list");
    if (!container) return;

    if (!danhmucDonViList || danhmucDonViList.length === 0) {
      danhmucDonViList = (typeof window !== "undefined" && window.__PAN_DEFAULT_DANHMUC) || [];
    }

    container.innerHTML = "";
    recipientRows.forEach((row, index) => {
      const rowDiv = document.createElement("div");
      rowDiv.className = "pan-recipient-row";

      const dvSelect = document.createElement("select");
      dvSelect.className = "pan-form-select pan-rec-don-vi";
      dvSelect.innerHTML = `<option value="">-- Chọn đơn vị --</option>` + danhmucDonViList.map((d) =>
        `<option value="${d.don_vi_id}" ${Number(d.don_vi_id) === Number(row.donViId) ? "selected" : ""}>${d.don_vi_display}</option>`
      ).join("");

      const ldSelect = document.createElement("select");
      ldSelect.className = "pan-form-select pan-rec-lanh-dao";

      const fillLanhDao = (dvId, selectedLdId) => {
        const dv = danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(dvId));
        const lds = dv?.lanh_dao || [];
        if (lds.length === 0) {
          ldSelect.innerHTML = `<option value="">-- Chọn nhân sự --</option>`;
          row.lanhDaoId = null;
        } else {
          ldSelect.innerHTML = lds.map((ld, idx) => {
            const isSel = selectedLdId ? Number(ld.id) === Number(selectedLdId) : idx === 0;
            if (isSel) row.lanhDaoId = ld.id;
            return `<option value="${ld.id}" ${isSel ? "selected" : ""}>${ld.name}</option>`;
          }).join("");
        }
      };

      fillLanhDao(row.donViId, row.lanhDaoId);

      dvSelect.addEventListener("change", (e) => {
        row.donViId = e.target.value ? parseInt(e.target.value, 10) : null;
        row.lanhDaoId = null;
        fillLanhDao(row.donViId, null);
      });

      ldSelect.addEventListener("change", (e) => {
        row.lanhDaoId = e.target.value ? parseInt(e.target.value, 10) : null;
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "pan-btn-remove-row";
      removeBtn.title = "Xóa đơn vị nhận việc";
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("click", () => {
        if (recipientRows.length <= 1) {
          showToast("Phải có ít nhất 1 đơn vị nhận việc!", "warning");
          return;
        }
        recipientRows.splice(index, 1);
        renderRecipientRows();
      });

      rowDiv.appendChild(dvSelect);
      rowDiv.appendChild(ldSelect);
      rowDiv.appendChild(removeBtn);
      container.appendChild(rowDiv);
    });
  }

  function updateLanhDaoOptions(donViId) {
    const selectLanhDao = document.getElementById("pan-select-lanh-dao");
    if (!selectLanhDao) return;

    const donVi = danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(donViId));
    selectLanhDao.innerHTML = "";

    const lanhDaoList = (donVi && Array.isArray(donVi.lanh_dao)) ? donVi.lanh_dao : [];
    if (lanhDaoList.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "(Chưa có danh sách lãnh đạo)";
      selectLanhDao.appendChild(opt);
      selectedLanhDaoId = null;
    } else {
      let isMatched = false;
      lanhDaoList.forEach((ld, idx) => {
        const opt = document.createElement("option");
        opt.value = ld.id;
        opt.textContent = ld.name;
        if (Number(ld.id) === Number(selectedLanhDaoId) || idx === 0) {
          if (!isMatched || Number(ld.id) === Number(selectedLanhDaoId)) {
            opt.selected = true;
            selectedLanhDaoId = ld.id;
            isMatched = true;
          }
        }
        selectLanhDao.appendChild(opt);
      });
    }
  }

  function findMatchingDonViId(sub) {
    if (!sub || !danhmucDonViList || danhmucDonViList.length === 0) return null;
    const textSearch = `${sub.TO_KT_QL || ""} ${sub.TENPHONG || ""} ${sub.DIACHI_LD || ""}`.toLowerCase();
    for (const d of danhmucDonViList) {
      const cleanName = d.don_vi_display.replace(/^(TTVT|VNPT)\s+/i, "").toLowerCase();
      if (cleanName.length >= 3 && textSearch.includes(cleanName)) {
        return d.don_vi_id;
      }
    }
    return null;
  }

  function refreshPanFormTimes() {
    const now = new Date();
    const startInput = document.getElementById("pan-input-start-time");
    const endInput = document.getElementById("pan-input-end-time");
    if (startInput) startInput.value = toLocalDatetimeInputValue(now);
    if (endInput) endInput.value = toLocalDatetimeInputValue(new Date(now.getTime() + 4 * 3600000));
  }

  let lastAutoCalledPanKey = "";

  function selectSubscriber(sub) {
    if (!sub) return;
    currentSelectedSub = sub;
    refreshPanFormTimes();

    // Cập nhật giá trị vào form nếu đang mở
    const accInput = document.getElementById("pan-input-acc");
    const phoneInput = document.getElementById("pan-input-phone");
    const nameInput = document.getElementById("pan-input-name");
    const addressInput = document.getElementById("pan-input-address");
    const select = document.getElementById("pan-select-subscriber");

    if (accInput) accInput.value = sub.MA_TB || "";
    if (phoneInput) phoneInput.value = sub.DIENTHOAI_KH || "";
    if (nameInput) nameInput.value = sub.TEN_TB || "";
    if (addressInput) addressInput.value = sub.DIACHI_LD || "";
    if (select && sub.MA_TB) select.value = sub.MA_TB;

    // Tự động kích hoạt cuộc gọi EyeBeam đến số liên hệ khi chọn/mở thuê bao (chống gọi lặp cùng 1 thuê bao)
    const cleanPhone = String(sub.DIENTHOAI_KH || "").replace(/[^\d+]/g, "");
    const callKey = `${sub.MA_TB || ""}::${cleanPhone}`;
    if (cleanPhone && callKey !== lastAutoCalledPanKey) {
      lastAutoCalledPanKey = callKey;
      triggerEyeBeamCall(cleanPhone);
    }

    // Tự động nhận diện gợi ý đơn vị tương ứng địa bàn nếu có
    const matchedDonViId = findMatchingDonViId(sub);
    if (matchedDonViId) {
      selectedDonViId = matchedDonViId;
      const selectDonVi = document.getElementById("pan-select-don-vi");
      if (selectDonVi) {
        selectDonVi.value = String(matchedDonViId);
        updateLanhDaoOptions(matchedDonViId);
      }
      if (recipientRows.length > 0) {
        const dvObj = danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(matchedDonViId));
        recipientRows[0] = {
          donViId: matchedDonViId,
          lanhDaoId: dvObj?.lanh_dao?.[0]?.id || null
        };
        renderRecipientRows();
      }
    }

    updateContentTemplate();
  }

  function syncCurrentSubFromInputs() {
    currentSelectedSub = {
      ...(currentSelectedSub || {}),
      MA_TB: document.getElementById("pan-input-acc")?.value.trim() || "",
      DIENTHOAI_KH: document.getElementById("pan-input-phone")?.value.trim() || "",
      TEN_TB: document.getElementById("pan-input-name")?.value.trim() || "",
      DIACHI_LD: document.getElementById("pan-input-address")?.value.trim() || ""
    };
  }

  async function updateContentTemplate() {
    const typeSelect = document.getElementById("pan-select-type");
    const contentTextarea = document.getElementById("pan-input-content");
    if (!typeSelect || !contentTextarea) return;

    const selectedType = typeSelect.value || "1";
    syncCurrentSubFromInputs();

    let templatePattern = DEFAULT_TEMPLATE_STRINGS[selectedType] || DEFAULT_TEMPLATE_STRINGS["1"];
    try {
      const storage = await chrome.storage.local.get(["pan_custom_templates"]);
      if (storage?.pan_custom_templates && storage.pan_custom_templates[selectedType]) {
        templatePattern = storage.pan_custom_templates[selectedType];
      }
    } catch {
      // Dùng mẫu mặc định
    }

    contentTextarea.value = formatTemplateWithSub(templatePattern, currentSelectedSub);
  }

  // Quét fallback từ DOM nếu API chưa bắt kịp
  function scanDomForSubscribers() {
    let found = 0;
    const rows = document.querySelectorAll("table tbody tr, .el-table__row");
    rows.forEach((tr) => {
      const cells = tr.querySelectorAll("td");
      if (cells.length >= 3) {
        // Dự phòng trích xuất từ cột text
        const cellTexts = Array.from(cells).map((c) => c.innerText.trim());
        const potentialMaTb = cellTexts.find((txt) => /^[a-zA-Z0-9_]{5,20}$/.test(txt));
        if (potentialMaTb && !subscriberCache.has(potentialMaTb)) {
          const sub = {
            MA_TB: potentialMaTb,
            TEN_TB: cellTexts[1] || "",
            DIACHI_LD: cellTexts[2] || "",
            DIENTHOAI_KH: cellTexts.find((txt) => /^(0[3|5|7|8|9])[0-9]{8}$/.test(txt)) || ""
          };
          subscriberCache.set(potentialMaTb, sub);
          found++;
        }
      }
    });

    updateSubscriberCountUI();
    populateSubscriberSelectOptions();
    showToast(`Quét bảng xong: tìm thấy ${found} thuê bao mới`, "info");
  }

  // 5. Xử lý sao chép nội dung vào Clipboard
  async function copyContentToClipboard() {
    const content = document.getElementById("pan-input-content")?.value;
    if (!content || !content.trim()) {
      showToast("Chưa có nội dung để sao chép!", "warning");
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        const textarea = document.getElementById("pan-input-content");
        if (textarea) {
          textarea.select();
          document.execCommand("copy");
        }
      }
      showToast("📋 Đã sao chép nội dung vào bộ nhớ tạm!", "success");

      const copyText = document.getElementById("pan-copy-text");
      if (copyText) copyText.textContent = "Đã chép ✓";
      setTimeout(() => {
        if (copyText) copyText.textContent = "Sao chép";
      }, 2000);
    } catch (err) {
      showToast(`Không thể sao chép: ${err.message}`, "error");
    }
  }

  // Chống gửi trùng nhiều phiếu cùng nội dung
  let lastSentSignature = "";
  let lastSentTimeStr = "";

  function showInlineSendResult(msg, isSuccess) {
    const banner = document.getElementById("pan-send-result-banner");
    if (!banner) return;
    banner.className = `pan-send-result-banner ${isSuccess ? "pan-send-result-success" : "pan-send-result-error"}`;
    banner.innerHTML = `<span>${msg}</span>`;
    banner.style.display = "flex";
    banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // 6. Xử lý khi người dùng bấm "Gửi PAN"
  async function handleTriggerSend() {
    refreshPanFormTimes();
    const startTimeVal = document.getElementById("pan-input-start-time")?.value;
    const endTimeVal = document.getElementById("pan-input-end-time")?.value;
    const quyTrinhId = parseInt(document.getElementById("pan-select-quy-trinh")?.value, 10) || 884;
    const viTri = document.getElementById("pan-select-vi-tri")?.value || "Kỹ thuật địa bàn";
    const congViecId = parseInt(document.getElementById("pan-select-cong-viec")?.value, 10) || 68;
    const donViGiaoId = parseInt(document.getElementById("pan-select-don-vi-giao")?.value, 10) || 189;
    const lanhDaoDuyetId = parseInt(document.getElementById("pan-select-lanh-dao-duyet")?.value, 10) || 1130;
    const thoiGianDuKien = parseFloat(document.getElementById("pan-input-hours")?.value) || 1;
    const acc = document.getElementById("pan-input-acc")?.value.trim();
    const content = document.getElementById("pan-input-content")?.value.trim();
    const danhGiaKhl = document.getElementById("pan-select-danh-gia-khl")?.value || "";
    const sendBtn = document.getElementById("pan-btn-send");
    const sendText = document.getElementById("pan-send-text");

    if (!startTimeVal || !endTimeVal) {
      showToast("Vui lòng nhập đầy đủ Thời điểm tạo việc và Thời điểm kết thúc việc!", "warning");
      return;
    }

    if (!danhGiaKhl) {
      showToast("Vui lòng chọn Nội dung khách hàng đánh giá không hài lòng (*)!", "warning");
      document.getElementById("pan-select-danh-gia-khl")?.focus();
      return;
    }

    if (!content) {
      showToast("Vui lòng nhập Nội dung chi tiết (*)!", "warning");
      document.getElementById("pan-input-content")?.focus();
      return;
    }

    if (!acc) {
      showToast("Vui lòng nhập Tài khoản liên quan (Account Fiber, MyTV, ...) (*)!", "warning");
      document.getElementById("pan-input-acc")?.focus();
      return;
    }

    // Kiểm tra và đóng gói danh sách đơn vị nhận việc (cột phải)
    const validRecipients = recipientRows.filter((r) => r.donViId);
    if (validRecipients.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 Đơn vị nhận việc!", "warning");
      return;
    }

    const danhSachNhanPhieu = validRecipients.map((r) => {
      const dv = danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(r.donViId));
      const ld = (dv?.lanh_dao || []).find((l) => Number(l.id) === Number(r.lanhDaoId));
      const ldList = ld ? [{ id: ld.id, name: ld.name }] : [];
      return {
        don_vi_nhan_phieu: r.donViId,
        nguoi_nhan_viec: ld ? ld.id : null,
        list_lanh_dao_phe_duyet: ldList
      };
    });

    const payload = {
      ngay_bat_dau: localInputToIso(startTimeVal, () => getIsoStringOffset(0)),
      ngay_ket_thuc: localInputToIso(endTimeVal, () => getNextDayMidnightIso()),
      quy_trinh_phieu_cong_viec: quyTrinhId,
      nhom_nhan_vien: viTri,
      cong_viec_theo_don_gia: congViecId,
      don_vi_phe_duyet: donViGiaoId,
      lanh_dao_giao_viec_cap_tinh: lanhDaoDuyetId,
      thoi_gian_du_kien: thoiGianDuKien,
      noi_dung_chi_tiet: content,
      doi_tuong_lien_quan: acc,
      danh_sach_nhan_phieu: danhSachNhanPhieu
    };
    if (danhGiaKhl) {
      payload.noi_dung_danh_gia_khach_hang_khl_pbh_online = danhGiaKhl;
    }

    // Kiểm tra chống gửi trùng phiếu cùng thuê bao + cùng nội dung
    const currentSignature = `${acc}::${content}`;
    if (lastSentSignature === currentSignature) {
      const allowDuplicate = window.confirm(
        `Phiếu PAN cho thuê bao "${acc}" với nội dung này đã được gửi thành công lúc ${lastSentTimeStr}.\n\nBạn có chắc chắn muốn gửi trùng thêm một phiếu nữa không?`
      );
      if (!allowDuplicate) {
        return;
      }
    }

    // Hiển thị trạng thái Loading
    sendBtn.disabled = true;
    sendText.innerHTML = `<span class="pan-spinner"></span> Đang gửi...`;

    try {
      const response = await chrome.runtime.sendMessage({
        action: "SEND_PAN",
        payload: payload
      });

      if (response && response.success) {
        lastSentSignature = currentSignature;
        lastSentTimeStr = formatDateTimeVi(new Date());
        const unitNames = validRecipients
          .map((r) => danhmucDonViList.find((d) => Number(d.don_vi_id) === Number(r.donViId))?.don_vi_display || r.donViId)
          .join(", ");
        const successText = `✅ Đã gửi PAN thành công cho ${acc} đến [${unitNames}] lúc ${lastSentTimeStr}!`;
        showInlineSendResult(successText, true);
        showToast("🎉 Gửi PAN thành công sang vnptnghean.com.vn!", "success", 6000);
        sendText.innerHTML = "✅ Đã gửi thành công";
        setTimeout(() => {
          sendBtn.disabled = false;
          sendText.innerHTML = "🚀 Gửi PAN";
        }, 2500);
        return;
      } else if (response?.errorCode === "AUTH_REQUIRED" || response?.errorCode === "UNAUTHORIZED") {
        showInlineSendResult("🔑 Chưa có phiên đăng nhập vnptnghean.com.vn! Đang mở trang để bạn đăng nhập...", false);
        showToast("🔑 Chưa có phiên đăng nhập vnptnghean.com.vn! Đang mở trang để bạn đăng nhập...", "warning", 6000);
        await chrome.runtime.sendMessage({ action: "OPEN_VNPT_LOGIN" });
      } else {
        const errorMsg = response?.error || "Gửi PAN thất bại.";
        showInlineSendResult(`❌ ${errorMsg}`, false);
        showToast(`❌ ${errorMsg}`, "error", 6000);
      }
    } catch (err) {
      showInlineSendResult(`❌ Lỗi kết nối Extension: ${err.message}`, false);
      showToast(`❌ Lỗi kết nối Extension: ${err.message}`, "error", 6000);
    }
    sendBtn.disabled = false;
    sendText.innerHTML = "🚀 Gửi PAN";
  }

  // Hiển thị thông báo Toast
  function showToast(message, type = "info", duration = 4000) {
    const oldToast = document.querySelector(".pan-toast");
    if (oldToast) oldToast.remove();

    const toast = document.createElement("div");
    toast.className = `pan-toast pan-toast-${type}`;
    toast.innerText = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s";
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  let isTabManuallyEnabled = false;

  // Xử lý tắt hoàn toàn widget
  async function disableWidget() {
    isTabManuallyEnabled = false;
    try {
      if (isSpecifiedPage()) {
        await chrome.storage.local.set({ pan_widget_enabled: false });
      } else {
        await chrome.storage.local.set({ pan_widget_enabled_any_url: false });
      }
    } catch {}
    rootContainer.style.display = "none";
    showToast("Đã ẩn Trợ lý PAN. Bạn có thể bật lại từ biểu tượng Extension trên thanh công cụ.", "info", 5000);
  }

  // Kiểm tra trạng thái hiển thị lúc nạp trang
  async function checkWidgetVisibility() {
    try {
      if (isTabManuallyEnabled) {
        rootContainer.style.display = "block";
        return;
      }
      if (isSpecifiedPage()) {
        // Trang chỉ định (OneBSS, outbound-auto): Mặc định là HIỆN
        const storage = await chrome.storage.local.get(["pan_widget_enabled"]);
        const isEnabled = storage.pan_widget_enabled !== false;
        rootContainer.style.display = isEnabled ? "block" : "none";
      } else {
        // Trang bất kỳ khác: Mặc định là ẨN, chỉ hiện khi người dùng chủ động kích hoạt
        const storage = await chrome.storage.local.get(["pan_widget_enabled_any_url"]);
        const isEnabled = !!storage.pan_widget_enabled_any_url;
        rootContainer.style.display = isEnabled ? "block" : "none";
      }
    } catch {
      rootContainer.style.display = isSpecifiedPage() ? "block" : "none";
    }
  }
  checkWidgetVisibility();

  // Lắng nghe thay đổi trạng thái Bật/Tắt từ Popup hoặc tab khác
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && (changes.pan_widget_enabled || changes.pan_widget_enabled_any_url)) {
        checkWidgetVisibility();
      }
      if (area === "local" && changes.pan_update_info) {
        currentUpdateInfo = changes.pan_update_info.newValue;
        if (isPanelExpanded) renderWidget();
      }
      if (area === "local" && changes.pan_checklist_items && Array.isArray(changes.pan_checklist_items.newValue)) {
        dynamicChecklistItems = changes.pan_checklist_items.newValue;
        if (isPanelExpanded) renderWidget();
      }
    });

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.action === "SET_WIDGET_VISIBILITY") {
        isTabManuallyEnabled = !!message.enabled;
        rootContainer.style.display = message.enabled ? "block" : "none";
      }
      if (message?.action === "UPDATE_STATUS_CHANGED" && message.updateInfo) {
        currentUpdateInfo = message.updateInfo;
        if (isPanelExpanded) renderWidget();
      }
      if (message?.action === "CHECKLIST_UPDATED" && Array.isArray(message.checklistItems)) {
        dynamicChecklistItems = message.checklistItems;
        if (isPanelExpanded) renderWidget();
      }
      if (message?.action === "EXECUTE_SEARCH_GENERAL" && message.ma_tb) {
        executeSearchGeneralWithMaTb(message.ma_tb);
      }
      if (message?.action === "EXECUTE_CROSS_SELL" && message.phone) {
        executeCrossSellFillPhone(message.phone);
      }
    });
  } catch {}

  function findSearchGeneralMaThanhToanInput() {
    const labelNodes = Array.from(document.querySelectorAll("label, .key, span, div"));
    for (const node of labelNodes) {
      if (node.closest("#onebss-pan-assistant-root")) continue;
      if (!node.getClientRects || node.getClientRects().length === 0) continue;
      const txt = (node.innerText || node.textContent || "").replace(/[*:\s]+/g, " ").trim().toLowerCase();
      if (txt !== "mã thanh toán") continue;

      const rowWrap = node.closest(".info-row, .row, .form-group, tr") || node.parentElement?.parentElement || node.parentElement;
      if (!rowWrap) continue;
      const inputs = Array.from(rowWrap.querySelectorAll("input[type='text'], input:not([type])"))
        .filter((inp) => !inp.closest("#onebss-pan-assistant-root") && !inp.disabled && !inp.readOnly);
      if (inputs.length > 0) {
        return inputs[0];
      }
    }
    return null;
  }

  function executeSearchGeneralWithMaTb(maTb) {
    const cleanMaTb = String(maTb || "").trim();
    if (!cleanMaTb || !isSearchGeneralPage()) return;

    let attempts = 0;
    const maxAttempts = 20; // ~5 giây
    const tryFillAndEnter = () => {
      attempts += 1;
      const inputEl = findSearchGeneralMaThanhToanInput();
      if (!inputEl) {
        if (attempts < maxAttempts) {
          setTimeout(tryFillAndEnter, 250);
        } else {
          showToast(`⚠️ Không tìm thấy ô 'Mã thanh toán' trên SearchGeneral để điền ${cleanMaTb}.`, "warning", 4000);
        }
        return;
      }

      try {
        inputEl.focus();
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
        if (nativeSetter) {
          nativeSetter.call(inputEl, cleanMaTb);
        } else {
          inputEl.value = cleanMaTb;
        }
        inputEl.dispatchEvent(new Event("input", { bubbles: true }));
        inputEl.dispatchEvent(new Event("change", { bubbles: true }));
        ["keydown", "keypress", "keyup"].forEach((evName) => {
          inputEl.dispatchEvent(new KeyboardEvent(evName, {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
          }));
        });
        showToast(`🔍 Đã điền "${cleanMaTb}" vào Mã thanh toán và nhấn Enter tra cứu!`, "success", 3500);
      } catch (err) {
        showToast(`❌ Lỗi điền Mã thanh toán: ${err.message}`, "error");
      }
    };
    setTimeout(tryFillAndEnter, 250);
  }

  async function runPendingSearchGeneral() {
    if (!isSearchGeneralPage()) return;
    try {
      const storage = await chrome.storage.local.get(["pan_pending_search_general"]);
      const pending = storage?.pan_pending_search_general;
      if (pending && pending.ma_tb && Date.now() - (pending.createdAt || 0) <= 30000) {
        await chrome.storage.local.remove(["pan_pending_search_general"]);
        executeSearchGeneralWithMaTb(pending.ma_tb);
      }
    } catch {}
  }
  runPendingSearchGeneral();

  function formatPhoneForCrossSell(phone) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length >= 10) {
      digits = digits.slice(2);
    } else if (digits.startsWith("0") && digits.length >= 10) {
      digits = digits.slice(1);
    }
    return digits;
  }

  function findCrossSellPhoneInput() {
    const labels = Array.from(document.querySelectorAll("td, label, span, th"));
    for (const lbl of labels) {
      if (lbl.closest("#onebss-pan-assistant-root")) continue;
      const txt = (lbl.innerText || lbl.textContent || "").replace(/[*:\s]+/g, " ").trim().toLowerCase();
      if (txt !== "số thuê bao") continue;

      const row = lbl.closest("tr") || lbl.parentElement?.parentElement || lbl.parentElement;
      if (!row) continue;
      const inputs = Array.from(row.querySelectorAll("input[type='text'], input:not([type])"))
        .filter((inp) => {
          if (inp.closest("#onebss-pan-assistant-root") || inp.disabled || inp.readOnly) return false;
          const val = (inp.value || "").trim();
          if (val === "84" || inp.maxLength === 2 || (inp.offsetWidth > 0 && inp.offsetWidth < 50)) return false;
          return true;
        });
      if (inputs.length > 0) {
        return { inputEl: inputs[0], rowEl: row };
      }
    }
    return null;
  }

  function findUpSellCrossSellButton() {
    const btns = Array.from(document.querySelectorAll("input[type='button'], input[type='submit'], button, a"));
    return btns.find((el) => {
      if (el.closest("#onebss-pan-assistant-root")) return false;
      const rawTxt = el.tagName === "INPUT" ? (el.value || "") : (el.innerText || el.textContent || "");
      const txt = rawTxt.replace(/\s+/g, " ").trim().toLowerCase();
      return txt.includes("up sell") && txt.includes("crosssell");
    }) || null;
  }

  function isCrossSellFormLoaded() {
    const labels = Array.from(document.querySelectorAll("td, label, span"));
    for (const lbl of labels) {
      const txt = (lbl.innerText || lbl.textContent || "").replace(/[*:\s]+/g, " ").trim().toLowerCase();
      if (txt === "tên thuê bao" || txt === "loại thuê bao") {
        const row = lbl.closest("tr") || lbl.parentElement;
        const inp = row?.querySelector("input");
        if (inp && (inp.value || "").trim() !== "") return true;
      }
    }
    return false;
  }

  function waitAndClickUpSellCrossSell(expectedPhone) {
    let attempts = 0;
    const maxAttempts = 25; // ~7.5s
    const tryClickUpSell = async () => {
      attempts += 1;
      const upSellBtn = findUpSellCrossSellButton();
      const loaded = isCrossSellFormLoaded();
      if (upSellBtn && (loaded || attempts >= 6)) {
        try {
          await chrome.storage.local.remove(["pan_pending_cross_sell"]);
        } catch {}
        upSellBtn.click();
        showToast(`⚡ Đã mở Up Sell - CrossSell cho ${expectedPhone}!`, "success", 3500);
        return;
      }
      if (attempts < maxAttempts) {
        setTimeout(tryClickUpSell, 300);
      } else {
        try {
          await chrome.storage.local.remove(["pan_pending_cross_sell"]);
        } catch {}
        if (upSellBtn) {
          upSellBtn.click();
        } else {
          showToast("⚠️ Đã tra cứu nhưng chưa thấy nút 'Up Sell - CrossSell'.", "warning", 4000);
        }
      }
    };
    setTimeout(tryClickUpSell, 400);
  }

  async function executeCrossSellFillPhone(phone) {
    if (!isCrossSellPage()) return;
    const csPhone = formatPhoneForCrossSell(phone);
    if (!csPhone) return;

    let attempts = 0;
    const maxAttempts = 20;
    const tryFillAndSubmit = async () => {
      attempts += 1;
      const found = findCrossSellPhoneInput();
      if (!found) {
        if (attempts < maxAttempts) {
          setTimeout(tryFillAndSubmit, 250);
        } else {
          showToast("⚠️ Không tìm thấy ô 'Số thuê bao' trên Cross Sell.", "warning", 4000);
        }
        return;
      }

      const { inputEl, rowEl } = found;
      try {
        await chrome.storage.local.set({
          pan_pending_cross_sell: { phone: csPhone, step: "open_upsell", createdAt: Date.now() }
        });
      } catch {}

      inputEl.focus();
      inputEl.value = csPhone;
      inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      inputEl.dispatchEvent(new Event("change", { bubbles: true }));

      ["keydown", "keypress", "keyup"].forEach((evName) => {
        inputEl.dispatchEvent(new KeyboardEvent(evName, {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true
        }));
      });

      const submitBtn = Array.from(rowEl.querySelectorAll("input[type='submit'], input[type='button'], button")).find((b) => {
        const v = (b.value || b.innerText || "").trim();
        return v === ">>" || v.toLowerCase().includes("tìm");
      });
      if (submitBtn) {
        setTimeout(() => {
          try { submitBtn.click(); } catch {}
        }, 100);
      }

      // Phòng trường hợp trang dùng AJAX UpdatePanel (không reload trang)
      waitAndClickUpSellCrossSell(csPhone);
    };
    setTimeout(tryFillAndSubmit, 250);
  }

  async function runPendingCrossSell() {
    if (!isCrossSellPage()) return;
    try {
      const storage = await chrome.storage.local.get(["pan_pending_cross_sell"]);
      const pending = storage?.pan_pending_cross_sell;
      if (!pending || !pending.phone || Date.now() - (pending.createdAt || 0) > 45000) {
        return;
      }
      if (pending.step === "fill") {
        executeCrossSellFillPhone(pending.phone);
      } else if (pending.step === "open_upsell") {
        waitAndClickUpSellCrossSell(pending.phone);
      }
    } catch {}
  }
  runPendingCrossSell();

  // Lắng nghe đổi link trang nội bộ OneBSS (SPA Hash Change)
  window.addEventListener("hashchange", () => {
    if (isDsKhachHangKsPage()) {
      activeWidgetTab = "ob";
      assignedSurveysLoadedOnce = false;
    } else {
      activeWidgetTab = "pan";
    }
    runPendingSearchGeneral();
    if (isPanelExpanded) {
      renderWidget();
    } else {
      const selectType = document.getElementById("pan-select-type");
      if (selectType) {
        selectType.value = getDefaultPanTypeByUrl();
        updateContentTemplate();
      }
    }
  });

  // =====================================================================
  // KIỂM SOÁT LƯU DỮ LIỆU CSKH (10.42.30.96:8000) & CẢNH BÁO LỆCH SỐ OUTBOUND
  // =====================================================================
  let currentCskhTask = null;

  async function syncCskhTaskFromStorage() {
    try {
      const storage = await chrome.storage.local.get(["pan_cskh_active_task"]);
      currentCskhTask = storage?.pan_cskh_active_task || null;
      if (!currentCskhTask || currentCskhTask.isSaved) {
        hideCskhLockOverlay();
      }
    } catch {}
  }
  syncCskhTaskFromStorage();

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.pan_cskh_active_task) {
        currentCskhTask = changes.pan_cskh_active_task.newValue || null;
        if (!currentCskhTask || currentCskhTask.isSaved) {
          hideCskhLockOverlay();
        }
      }
    });
  } catch {}

  function hideCskhLockOverlay() {
    const existing = document.getElementById("pan-cskh-lock-overlay");
    if (existing) existing.remove();
  }

  function showCskhLockOverlay(pendingPhone, newPhone) {
    hideCskhLockOverlay();

    const overlay = document.createElement("div");
    overlay.id = "pan-cskh-lock-overlay";
    overlay.className = "pan-cskh-lock-overlay";
    overlay.innerHTML = `
      <div class="pan-cskh-lock-modal">
        <div class="pan-cskh-lock-header">
          <span>⚠️ CẢNH BÁO: CHƯA LƯU SỐ LIỆU CSKH!</span>
        </div>
        <div class="pan-cskh-lock-body">
          <p>Bạn đang mở phiếu của thuê bao dưới đây bên trang <strong>CSKH (10.42.30.96:8000)</strong> nhưng <strong>chưa bấm Lưu kết quả</strong> mà đã chuyển sang số khác trên <strong>Outbound-Auto</strong>:</p>
          <div class="pan-cskh-lock-phones">
            <div class="pan-cskh-phone-row">
              <span>📌 Số bên CSKH chưa lưu:</span>
              <span class="pan-cskh-phone-badge pan-phone-pending">${pendingPhone}</span>
            </div>
            <div class="pan-cskh-phone-row">
              <span>📞 Số mới trên Outbound:</span>
              <span class="pan-cskh-phone-badge pan-phone-new">${newPhone}</span>
            </div>
          </div>
          <p style="font-size: 12.5px; color: #475569; margin-bottom: 0;">Vui lòng quay lại trang CSKH, điền đầy đủ Ghi chú và bấm <strong>"Lưu kết quả"</strong> hoặc <strong>"Lưu & Tiếp theo"</strong> để tự động mở khóa.</p>
          <div class="pan-cskh-lock-actions">
            <button type="button" class="pan-btn-goto-cskh" id="pan-btn-goto-cskh">
              📌 Quay lại trang CSKH để lưu ngay
            </button>
          </div>
          <div class="pan-cskh-emergency-row">
            <button type="button" class="pan-btn-emergency-unlock" id="pan-btn-emergency-unlock" title="Chỉ sử dụng khi hệ thống CSKH bị lỗi không thể lưu được">
              Mở khóa khẩn cấp (khi CSKH lỗi)
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById("pan-btn-goto-cskh")?.addEventListener("click", async () => {
      try {
        await chrome.runtime.sendMessage({
          action: "FOCUS_OR_OPEN_CSKH",
          payload: { url: "http://10.42.30.96:8000/employee/tasks" }
        });
      } catch {}
    });

    document.getElementById("pan-btn-emergency-unlock")?.addEventListener("click", async () => {
      try {
        await chrome.storage.local.set({
          pan_cskh_active_task: {
            ...(currentCskhTask || {}),
            isSaved: true,
            emergencyUnlockedAt: Date.now()
          }
        });
      } catch {}
      hideCskhLockOverlay();
      showToast("Đã mở khóa khẩn cấp. Vui lòng kiểm tra lại phiếu CSKH nếu cần.", "warning");
    });
  }

  function hasUnsavedCskhMismatch(targetPhone) {
    if (!currentCskhTask || currentCskhTask.isSaved !== false || !currentCskhTask.phone) {
      return false;
    }
    const normPending = normalizePhone(currentCskhTask.phone);
    const normTarget = normalizePhone(targetPhone);
    if (!normPending || !normTarget) return false;
    return normPending !== normTarget;
  }

  function initCskhTaskMonitor() {
    if (!isCskhTaskPage()) return;

    let lastDetectedPhone = "";

    function scanCskhModal() {
      // Tìm modal "Thông tin & Cập nhật kết quả" đang mở
      const bodyText = document.body?.innerText || "";
      if (!bodyText.includes("Thông tin & Cập nhật kết quả")) {
        return;
      }

      let foundPhone = "";
      // Ưu tiên tìm tại khu vực chữ "Số điện thoại"
      const allLabels = document.querySelectorAll("label, span, div, p, strong");
      for (const el of allLabels) {
        if ((el.textContent || "").trim() === "Số điện thoại") {
          const parent = el.parentElement;
          const textArea = (parent?.innerText || "") + " " + (el.nextElementSibling?.innerText || "");
          foundPhone = extractPhoneFromText(textArea);
          if (foundPhone) break;
        }
      }

      // Fallback từ query URL (?phone=...)
      if (!foundPhone) {
        try {
          const urlParams = new URLSearchParams(window.location.search);
          foundPhone = normalizePhone(urlParams.get("phone") || "");
        } catch {}
      }

      if (foundPhone && foundPhone !== lastDetectedPhone) {
        lastDetectedPhone = foundPhone;
        chrome.storage.local.set({
          pan_cskh_active_task: {
            phone: foundPhone,
            isSaved: false,
            updatedAt: Date.now()
          }
        }).catch(() => {});
      }
    }

    // Lắng nghe nút "Lưu kết quả" hoặc "Lưu & Tiếp theo"
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, [role='button']");
      if (!btn) return;
      const btnText = (btn.innerText || btn.textContent || "").trim();
      if (btnText.includes("Lưu kết quả") || btnText.includes("Lưu & Tiếp theo")) {
        setTimeout(async () => {
          // Kiểm tra xem ô Ghi chú * bắt buộc có bị để trống không
          const noteInput = document.querySelector("textarea[required], textarea[placeholder*='Ghi chú'], input[placeholder*='Ghi chú']");
          if (noteInput && noteInput.value.trim() === "") {
            return; // Hệ thống sẽ chặn lưu do thiếu ghi chú
          }

          const storage = await chrome.storage.local.get(["pan_cskh_active_task"]);
          const task = storage?.pan_cskh_active_task;
          if (task && task.phone) {
            await chrome.storage.local.set({
              pan_cskh_active_task: {
                ...task,
                isSaved: true,
                savedAt: Date.now()
              }
            });
            lastDetectedPhone = "";
          }
        }, 600);
      }
    }, true);

    scanCskhModal();
    setInterval(scanCskhModal, 1000);
  }
  initCskhTaskMonitor();

  // =====================================================================
  // TÍCH HỢP HỆ THỐNG AUTOCALL VỚI CSKH OUTBOUND (PHƯƠNG ÁN A: POPUP ĐỘC LẬP)
  // =====================================================================
  async function openCskhSurveyPopup(phone) {
    if (!phone) return;
    const cleanPhone = phone.trim().replace(/\D/g, "");
    if (!cleanPhone) return;

    // Kiểm tra lệch số với phiếu CSKH chưa lưu
    await syncCskhTaskFromStorage();
    if (hasUnsavedCskhMismatch(cleanPhone)) {
      showCskhLockOverlay(currentCskhTask.phone, cleanPhone);
      return;
    }

    let cskhUrl = "http://10.42.30.96:8000";
    try {
      const storage = await chrome.storage.local.get(["pan_cskh_url"]);
      if (storage?.pan_cskh_url) {
        cskhUrl = storage.pan_cskh_url.trim().replace(/\/+$/, "");
      }
    } catch {}

    const popupUrl = `${cskhUrl}/employee/my-tasks?phone=${encodeURIComponent(cleanPhone)}&autocall=1&popup=1`;
    const windowFeatures = "width=1280,height=880,top=50,left=100,resizable=yes,scrollbars=yes,status=yes";

    // Mở hoặc focus vào popup duy nhất
    const popupWin = window.open(popupUrl, "cskh_survey_popup", windowFeatures);
    if (popupWin && !popupWin.closed) {
      popupWin.focus();
    }
  }

  function initAutoCallIntegration() {
    if (!isOutboundAutoPage()) return;

    function scanAndEnhanceAutoCallUI() {
      // 1. Quét trong tiêu đề Popup cuộc gọi: ưu tiên trong #currentCallBoxDynamic hoặc tất cả #currentCallModalLabel
      const labelEls = document.querySelectorAll("#currentCallBoxDynamic #currentCallModalLabel, #currentCallModalLabel, h3.box-title");
      for (const labelEl of labelEls) {
        const text = labelEl.textContent || "";
        const match = text.match(/\b(0\d{9,10})\b/);
        if (match && match[1]) {
          const phone = match[1];
          const existingBtn = labelEl.querySelector(".pan-btn-cskh-header") || document.getElementById("pan-btn-cskh-header");
          if (!existingBtn || existingBtn.dataset.phone !== phone) {
            if (existingBtn) existingBtn.remove();

            const btn = document.createElement("button");
            btn.type = "button";
            btn.id = "pan-btn-cskh-header";
            btn.className = "btn btn-xs btn-primary pan-btn-cskh-header";
            btn.dataset.phone = phone;
            btn.style.cssText = "margin-left: 12px; background: linear-gradient(135deg, #0284c7, #0369a1); border: 1px solid #0284c7; color: #fff; font-weight: 700; border-radius: 4px; padding: 3px 10px; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.2); vertical-align: middle; display: inline-flex; align-items: center; gap: 5px; font-size: 13px;";
            btn.innerHTML = `<span style="font-size: 14px;">📋</span> Khảo sát CSKH (${phone})`;
            btn.title = `Nhấn chuột để mở Pop-up khảo sát CSKH cho số máy ${phone}`;
            btn.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              openCskhSurveyPopup(phone);
            });

            labelEl.appendChild(btn);
          }
          break; // Đã tìm thấy tiêu đề có số máy hợp lệ
        }
      }

      // 2. Quét trong bảng IPCC: #tab-ipcc-dynamic hoặc bảng chứa SO_DIEN_THOAI
      const tdNames = document.querySelectorAll("#tab-ipcc-dynamic td.name, #tab-ipcc td.name, table.tbl-center td.name, td.name");
      for (const td of tdNames) {
        if ((td.textContent || "").trim() === "SO_DIEN_THOAI") {
          const valTd = td.nextElementSibling;
          if (valTd && valTd.classList.contains("value")) {
            const rawText = valTd.textContent || "";
            const phoneMatch = rawText.match(/\b(0\d{9,10})\b/);
            if (phoneMatch && phoneMatch[1]) {
              const phone = phoneMatch[1];
              if (valTd.dataset.panCskhInjected !== phone) {
                valTd.dataset.panCskhInjected = phone;
                valTd.style.cursor = "pointer";
                valTd.style.display = "flex";
                valTd.style.alignItems = "center";
                valTd.style.justifyContent = "space-between";
                valTd.title = `Nhấn vào số máy để mở Pop-up khảo sát CSKH cho ${phone}`;

                valTd.innerHTML = `
                  <span style="color: #0284c7; font-weight: 700; text-decoration: underline;">${phone}</span>
                  <button type="button" class="btn btn-xs btn-info" style="margin-left: 8px; font-size: 11px; padding: 2px 6px; font-weight: 600; background: #0284c7; border: none; border-radius: 3px; color: #fff; cursor: pointer;">
                    📋 Khảo sát
                  </button>
                `;

                valTd.onclick = (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openCskhSurveyPopup(phone);
                };
              }
            }
          }
        }
      }
    }

    // Chặn click chuyển sang số điện thoại khác trên Outbound-Auto nếu CSKH chưa lưu
    document.addEventListener("click", (e) => {
      if (e.target.closest("#onebss-pan-assistant-root, #pan-cskh-lock-overlay")) {
        return;
      }
      if (!currentCskhTask || currentCskhTask.isSaved !== false || !currentCskhTask.phone) {
        return;
      }

      const targetEl = e.target.closest("a, button, td, span, tr");
      if (!targetEl) return;

      const textToCheck = (targetEl.innerText || targetEl.textContent || "") + " " + (targetEl.getAttribute("href") || "");
      const clickedPhone = extractPhoneFromText(textToCheck);
      if (clickedPhone && hasUnsavedCskhMismatch(clickedPhone)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showCskhLockOverlay(currentCskhTask.phone, clickedPhone);
      }
    }, true);

    // Chạy quét ngay lập tức
    scanAndEnhanceAutoCallUI();

    // Dùng MutationObserver để theo dõi khi popup cuộc gọi xuất hiện động
    const observer = new MutationObserver(() => {
      scanAndEnhanceAutoCallUI();
    });

    try {
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    } catch {}
  }

  // Khởi động tích hợp AutoCall
  initAutoCallIntegration();

  // Khởi chạy render lần đầu
  renderWidget();
})();

