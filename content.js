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

  function getIsoStringOffset(minutesAhead = 0) {
    const d = new Date(Date.now() + minutesAhead * 60000);
    return d.toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  function getNextDayMidnightIso() {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 1);
    d.setUTCHours(0, 0, 0, 0);
    return d.toISOString().replace(/\.\d{3}Z$/, "Z");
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
    return d.toISOString().replace(/\.\d{3}Z$/, "Z");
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
    } else {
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
                  <label class="pan-form-label">Đơn vị giao việc <span class="pan-required">*</span></label>
                  <select class="pan-form-select" id="pan-select-don-vi-giao"></select>
                </div>

                <div class="pan-row-2col">
                  <div class="pan-form-group">
                    <label class="pan-form-label">Chọn lãnh đạo phê duyệt <span class="pan-required">*</span></label>
                    <select class="pan-form-select" id="pan-select-lanh-dao-duyet"></select>
                  </div>
                  <div class="pan-form-group">
                    <label class="pan-form-label">Thời gian dự kiến (Giờ)</label>
                    <div class="pan-input-unit-wrap">
                      <input type="number" min="1" step="0.5" class="pan-form-input" id="pan-input-hours" value="1">
                      <span class="pan-input-unit-suffix">Giờ</span>
                    </div>
                  </div>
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

                <div class="pan-form-group" style="margin-bottom: 0;">
                  <label class="pan-form-label">Nội dung khách hàng đánh giá không hài lòng</label>
                  <select class="pan-form-select" id="pan-select-danh-gia-khl"></select>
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
      `;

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

  function selectSubscriber(sub) {
    if (!sub) return;
    currentSelectedSub = sub;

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
    });
  } catch {}

  // Lắng nghe đổi link trang nội bộ OneBSS (SPA Hash Change)
  window.addEventListener("hashchange", () => {
    const selectType = document.getElementById("pan-select-type");
    if (selectType) {
      selectType.value = getDefaultPanTypeByUrl();
      updateContentTemplate();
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

