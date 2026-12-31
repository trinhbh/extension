/**
 * popup.js
 * Logic giao diện cài đặt & đăng nhập của Extension
 */

document.addEventListener("DOMContentLoaded", async () => {
  // Elements
  const tabLoginBtn = document.getElementById("btn-tab-login");
  const tabManualBtn = document.getElementById("btn-tab-manual");
  const tabTemplatesBtn = document.getElementById("btn-tab-templates");
  const tabLoginContent = document.getElementById("tab-login");
  const tabManualContent = document.getElementById("tab-manual");
  const tabTemplatesContent = document.getElementById("tab-templates");

  const selectTemplateType = document.getElementById("select-template-type");
  const txtTemplateContent = document.getElementById("txt-template-content");
  const btnResetTemplate = document.getElementById("btn-reset-template");
  const btnSaveTemplate = document.getElementById("btn-save-template");

  const POPUP_DEFAULT_TEMPLATES = {
    "1": "! Kính gửi: Anh Chị VNPT Nghệ An\t * Số máy/Acc: {MA_TB} * Tên KH: {TEN_TB} * Địa chỉ:  {DIACHI_LD}\t\t *Nội dung: Kh báo không sử dụng được mạng, có phiếu lúc {THOI_GIAN}. KH bức xúc, gay gắt ycht. Nhờ A/C xác minh hỗ trợ KH. * Số GL: {DIENTHOAI_KH} *Liên hệ: {DIENTHOAI_KH} Đài HTDV BRCĐ kính đề nghị các Anh/Chị phối hợp hỗ trợ/CSKH.",
    "2": "! Kính gửi: Anh Chị VNPT Nghệ An\t * Số máy/Acc: {MA_TB} * Tên KH: {TEN_TB} * Địa chỉ:  {DIACHI_LD}\t\t *Nội dung: Tiếp nhận yêu cầu lắp đặt mới dịch vụ {LOAIHINH_TB}. Số liên hệ: {DIENTHOAI_KH}. Kính đề nghị các Anh/Chị phối hợp khảo sát và triển khai lắp đặt mới cho khách hàng.",
    "3": "KPSLL Kính gửi: {TENPHONG} ({TO_KT_QL})\n* Số máy/Acc: {MA_TB} \n* Loại hình: {LOAIHINH_TB}\n* Tên KH: {TEN_TB} \n* Địa chỉ:  {DIACHI_LD}\t\t \n* Nội dung: Khảo sát và xử lý thuê bao KPSLL=> Khóa nợ cước/ hoặc Không liên hệ được với khách hàng\nSố liên hệ: {DIENTHOAI_KH}. \nKính đề Đơn vị nghị phối hợp hỗ trợ xử lý dứt điểm.",
    "4": "{DANH_SACH_CHON}"
  };

  let currentCustomTemplates = {};

  const statusDot = document.getElementById("status-dot");
  const statusText = document.getElementById("status-text");
  const statusTokenMasked = document.getElementById("status-token-masked");
  const lblMaskedToken = document.getElementById("lbl-masked-token");
  const btnLogout = document.getElementById("btn-logout");
  const alertBox = document.getElementById("alert-box");

  const stepCredentials = document.getElementById("step-credentials");
  const stepOtp = document.getElementById("step-otp");
  const inputUsername = document.getElementById("login-username");
  const inputPassword = document.getElementById("login-password");
  const btnRequestOtp = document.getElementById("btn-request-otp");
  const txtRequestOtp = document.getElementById("txt-request-otp");

  const inputOtp = document.getElementById("login-otp");
  const btnBackStep1 = document.getElementById("btn-back-step1");
  const btnVerifyOtp = document.getElementById("btn-verify-otp");
  const txtVerifyOtp = document.getElementById("txt-verify-otp");

  const inputManualApiUrl = document.getElementById("manual-api-url");
  const inputManualToken = document.getElementById("manual-token");
  const btnToggleEye = document.getElementById("btn-toggle-token-eye");
  const btnSaveManual = document.getElementById("btn-save-manual");
  const txtSaveManual = document.getElementById("txt-save-manual");

  const chkWidgetEnabled = document.getElementById("chk-widget-enabled");
  const lblToggleStatus = document.getElementById("lbl-toggle-status");

  // Elements Cập nhật phiên bản
  const updateBanner = document.getElementById("update-banner");
  const lblNewVersion = document.getElementById("lbl-new-version");
  const lblUpdateChangelog = document.getElementById("lbl-update-changelog");
  const btnPopupUpdate = document.getElementById("btn-popup-update");
  const inputManualUpdateUrl = document.getElementById("manual-update-url");
  const inputManualCskhUrl = document.getElementById("manual-cskh-url");
  const btnSaveCskhUrl = document.getElementById("btn-save-cskh-url");
  const lblCurrentVersion = document.getElementById("lbl-current-version");
  const btnManualCheckUpdate = document.getElementById("btn-manual-check-update");

  const headerVersion = document.getElementById("header-version");
  try {
    const curVer = chrome.runtime.getManifest().version;
    if (lblCurrentVersion) lblCurrentVersion.textContent = curVer;
    if (headerVersion) headerVersion.textContent = `v${curVer}`;
  } catch {}

  let currentSessionId = null;

  // Quản lý trạng thái Bật/Tắt Extension
  async function loadWidgetEnabledState() {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentUrl = (activeTab?.url || "").toLowerCase();
      const isSpecified = currentUrl.includes("onebss.vnpt.vn") || currentUrl.includes("outbound-auto.vnpt.vn");

      const storage = await chrome.storage.local.get(["pan_widget_enabled", "pan_widget_enabled_any_url"]);
      let isEnabled;
      if (isSpecified) {
        isEnabled = storage.pan_widget_enabled !== false;
      } else {
        isEnabled = !!storage.pan_widget_enabled_any_url;
      }
      if (chkWidgetEnabled) chkWidgetEnabled.checked = isEnabled;
      if (lblToggleStatus) lblToggleStatus.textContent = isEnabled ? "Bật" : "Tắt";
    } catch {}
  }
  await loadWidgetEnabledState();

  chkWidgetEnabled?.addEventListener("change", async (e) => {
    const isEnabled = e.target.checked;
    if (lblToggleStatus) lblToggleStatus.textContent = isEnabled ? "Bật" : "Tắt";

    let activeTabId = null;
    let isSpecified = true;
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      activeTabId = activeTab?.id;
      const currentUrl = (activeTab?.url || "").toLowerCase();
      isSpecified = currentUrl.includes("onebss.vnpt.vn") || currentUrl.includes("outbound-auto.vnpt.vn");
    } catch {}

    if (isSpecified) {
      await chrome.storage.local.set({ pan_widget_enabled: isEnabled });
    } else {
      await chrome.storage.local.set({ pan_widget_enabled_any_url: isEnabled });
    }

    // Gửi thông điệp ngay lập tức đến tab hiện tại
    if (activeTabId) {
      chrome.tabs.sendMessage(activeTabId, { action: "SET_WIDGET_VISIBILITY", enabled: isEnabled }).catch(() => {});
    }

    // Phát thông báo đến các tab khác
    try {
      const allTabs = await chrome.tabs.query({});
      allTabs.forEach((tab) => {
        if (tab.id && tab.id !== activeTabId) {
          chrome.tabs.sendMessage(tab.id, { action: "SET_WIDGET_VISIBILITY", enabled: isEnabled }).catch(() => {});
        }
      });
    } catch {}
  });

  // 1. Quản lý chuyển Tab
  tabLoginBtn?.addEventListener("click", () => switchTab("login"));
  tabManualBtn?.addEventListener("click", () => switchTab("manual"));
  tabTemplatesBtn?.addEventListener("click", () => switchTab("templates"));

  function switchTab(tab) {
    [tabLoginBtn, tabManualBtn, tabTemplatesBtn].forEach(b => b?.classList.remove("active"));
    [tabLoginContent, tabManualContent, tabTemplatesContent].forEach(c => c?.classList.remove("active"));

    if (tab === "login") {
      tabLoginBtn?.classList.add("active");
      tabLoginContent?.classList.add("active");
    } else if (tab === "manual") {
      tabManualBtn?.classList.add("active");
      tabManualContent?.classList.add("active");
    } else if (tab === "templates") {
      tabTemplatesBtn?.classList.add("active");
      tabTemplatesContent?.classList.add("active");
      loadTemplateToUi();
    }
  }

  // Quản lý mẫu nội dung (Tab 3)
  async function loadTemplateToUi() {
    try {
      const storage = await chrome.storage.local.get(["pan_custom_templates"]);
      currentCustomTemplates = storage?.pan_custom_templates || {};
    } catch {}

    const selectedType = selectTemplateType?.value || "1";
    if (txtTemplateContent) {
      txtTemplateContent.value = currentCustomTemplates[selectedType] || POPUP_DEFAULT_TEMPLATES[selectedType];
    }
  }

  selectTemplateType?.addEventListener("change", () => {
    const selectedType = selectTemplateType.value;
    if (txtTemplateContent) {
      txtTemplateContent.value = currentCustomTemplates[selectedType] || POPUP_DEFAULT_TEMPLATES[selectedType];
    }
  });

  btnSaveTemplate?.addEventListener("click", async () => {
    const selectedType = selectTemplateType.value;
    const content = txtTemplateContent.value.trim();
    if (!content) {
      showAlert("Nội dung mẫu không được để trống!", "error");
      return;
    }
    currentCustomTemplates[selectedType] = content;
    await chrome.storage.local.set({ pan_custom_templates: currentCustomTemplates });
    showAlert("Đã lưu mẫu nội dung mới thành công!", "success");
  });

  btnResetTemplate?.addEventListener("click", async () => {
    const selectedType = selectTemplateType.value;
    delete currentCustomTemplates[selectedType];
    await chrome.storage.local.set({ pan_custom_templates: currentCustomTemplates });
    if (txtTemplateContent) {
      txtTemplateContent.value = POPUP_DEFAULT_TEMPLATES[selectedType];
    }
    showAlert("Đã khôi phục mẫu mặc định!", "info");
  });

  // Ẩn/Hiện mắt xem Token thủ công
  btnToggleEye?.addEventListener("click", () => {
    if (inputManualToken.type === "password") {
      inputManualToken.type = "text";
      btnToggleEye.textContent = "🔒";
    } else {
      inputManualToken.type = "password";
      btnToggleEye.textContent = "👁️";
    }
  });

  // 2. Tải và hiển thị trạng thái đăng nhập
  async function loadAuthStatus() {
    try {
      const res = await chrome.runtime.sendMessage({ action: "GET_AUTH_STATUS" });
      if (res && res.success && res.data) {
        const { isLoggedIn, maskedToken, apiUrl } = res.data;

        if (inputManualApiUrl && apiUrl) {
          inputManualApiUrl.value = apiUrl;
        }

        if (isLoggedIn) {
          statusDot.className = "status-dot dot-active";
          statusText.textContent = "Đã kết nối (Token hợp lệ)";
          statusTokenMasked.style.display = "flex";
          lblMaskedToken.textContent = maskedToken || "••••••••";
        } else {
          statusDot.className = "status-dot dot-inactive";
          statusText.textContent = "Chưa kết nối / Token hết hạn";
          statusTokenMasked.style.display = "none";
        }
      }
    } catch (e) {
      console.warn("Không thể tải trạng thái auth:", e);
    }
  }
  await loadAuthStatus();

  // 3. Đăng xuất / Xóa Token an toàn
  btnLogout?.addEventListener("click", async () => {
    try {
      const res = await chrome.runtime.sendMessage({ action: "LOGOUT" });
      if (res && res.success) {
        showAlert("Đã đăng xuất và xóa phiên làm việc an toàn.", "info");
        inputManualToken.value = "";
        await loadAuthStatus();
      }
    } catch (err) {
      showAlert(`Lỗi: ${err.message}`, "error");
    }
  });

  // 4. Lưu cấu hình thủ công
  btnSaveManual?.addEventListener("click", async () => {
    const token = inputManualToken.value.trim();
    const apiUrl = inputManualApiUrl.value.trim();
    const updateUrl = inputManualUpdateUrl?.value.trim();
    const cskhUrl = (inputManualCskhUrl?.value || "").trim().replace(/\/+$/, "");

    if (!token && !updateUrl && !cskhUrl && !apiUrl) {
      showAlert("Vui lòng nhập thông tin cần lưu!", "error");
      return;
    }

    btnSaveManual.disabled = true;
    txtSaveManual.textContent = "Đang lưu...";

    try {
      if (updateUrl) {
        await chrome.storage.local.set({ pan_update_check_url: updateUrl });
      }
      if (cskhUrl) {
        await chrome.storage.local.set({ pan_cskh_url: cskhUrl });
      }

      if (token) {
        const res = await chrome.runtime.sendMessage({
          action: "SAVE_MANUAL_TOKEN",
          payload: { token, apiUrl }
        });
        if (res && res.success) {
          showAlert("Đã lưu Token và cấu hình thành công!", "success");
          inputManualToken.value = "";
          await loadAuthStatus();
        } else {
          showAlert(res?.error || "Không thể lưu Token.", "error");
        }
      } else {
        if (apiUrl) {
          await chrome.runtime.sendMessage({
            action: "SAVE_SETTINGS",
            payload: { apiUrl }
          });
        }
        showAlert("Đã lưu cấu hình URL thành công!", "success");
      }
    } catch (err) {
      showAlert(`Lỗi: ${err.message}`, "error");
    } finally {
      btnSaveManual.disabled = false;
      txtSaveManual.textContent = "Lưu cấu hình";
    }
  });

  // 4.1 Cấu hình URL Web CSKH Outbound & Tự động gọi EyeBeam
  const chkAutoCallEyebeam = document.getElementById("chk-auto-call-eyebeam");

  async function loadCskhUrlUi() {
    try {
      const storage = await chrome.storage.local.get(["pan_cskh_url", "pan_ob_eyebeam_enabled"]);
      if (inputManualCskhUrl) {
        inputManualCskhUrl.value = storage.pan_cskh_url || "http://localhost:8000";
      }
      if (chkAutoCallEyebeam) {
        chkAutoCallEyebeam.checked = typeof storage.pan_ob_eyebeam_enabled === "boolean" ? storage.pan_ob_eyebeam_enabled : true;
      }
    } catch {}
  }
  loadCskhUrlUi();

  chkAutoCallEyebeam?.addEventListener("change", async (e) => {
    const enabled = Boolean(e.target.checked);
    try {
      await chrome.storage.local.set({ pan_ob_eyebeam_enabled: enabled });
      showAlert(enabled ? "Đã bật tự động gọi EyeBeam." : "Đã tắt tự động gọi EyeBeam (chỉ copy SĐT).", "success");
    } catch (err) {
      showAlert(`Lỗi: ${err.message}`, "error");
    }
  });

  btnSaveCskhUrl?.addEventListener("click", async () => {
    const cskhUrl = (inputManualCskhUrl?.value || "").trim().replace(/\/+$/, "");
    if (!cskhUrl) {
      showAlert("Vui lòng nhập địa chỉ Web CSKH!", "error");
      return;
    }
    try {
      await chrome.storage.local.set({ pan_cskh_url: cskhUrl });
      showAlert("Đã lưu địa chỉ Web CSKH thành công!", "success");
    } catch (err) {
      showAlert(`Lỗi: ${err.message}`, "error");
    }
  });

  // 5. Quản lý kiểm tra & hiển thị cập nhật phiên bản
  async function loadUpdateInfoUi() {
    try {
      const storage = await chrome.storage.local.get(["pan_update_info", "pan_update_check_url"]);
      if (inputManualUpdateUrl && storage.pan_update_check_url) {
        inputManualUpdateUrl.value = storage.pan_update_check_url;
      }
      const info = storage.pan_update_info;
      if (info && info.hasUpdate) {
        if (updateBanner) updateBanner.style.display = "block";
        if (lblNewVersion) lblNewVersion.textContent = `v${info.newVersion}`;
        if (lblUpdateChangelog) {
          const changelogText = info.changelog || "Đã có phiên bản mới.";
          lblUpdateChangelog.innerHTML = `${changelogText}<br><strong style="color:#b45309;display:block;margin-top:4px;">👉 Để cập nhật: Chạy file <code>D:\\tien_ich\\cap_nhat_nhanh.bat</code>, rồi bấm Tải lại trên <code>chrome://extensions/</code>.</strong><button type="button" id="btn-copy-update-cmd" style="margin-top:6px;padding:3px 8px;font-size:11px;font-weight:600;background:#fff;border:1px solid #d97706;color:#b45309;border-radius:4px;cursor:pointer;">📋 Copy lệnh chạy (Win+R)</button>`;
          document.getElementById("btn-copy-update-cmd")?.addEventListener("click", async () => {
            try {
              await navigator.clipboard.writeText("D:\\tien_ich\\cap_nhat_nhanh.bat");
              showAlert("✅ Đã copy 'D:\\tien_ich\\cap_nhat_nhanh.bat'! Nhấn Win + R → Ctrl + V → Enter để cập nhật.", "success", 10000);
            } catch {}
          });
        }
      } else {
        if (updateBanner) updateBanner.style.display = "none";
      }
    } catch {}
  }
  await loadUpdateInfoUi();

  btnPopupUpdate?.addEventListener("click", async () => {
    btnPopupUpdate.disabled = true;
    btnPopupUpdate.textContent = "Đang tải...";
    try {
      const res = await chrome.runtime.sendMessage({ action: "TRIGGER_UPDATE" });
      if (res && res.success && res.message) {
        showAlert(res.message, "success");
      } else {
        const fallbackMsg = res?.error || "Không thể tự động cập nhật. Vui lòng chạy file 'D:\\tien_ich\\temp\\cap_nhat_nhanh.bat' để cập nhật từ GitHub.";
        showAlert(fallbackMsg, "info", 12000);
        if (lblUpdateChangelog) {
          lblUpdateChangelog.textContent = fallbackMsg;
        }
      }
    } catch (e) {
      showAlert(`Lỗi: ${e.message}. Vui lòng chạy file 'temp\\cap_nhat_nhanh.bat' để cập nhật.`, "error", 10000);
    } finally {
      btnPopupUpdate.disabled = false;
      btnPopupUpdate.textContent = "Cập nhật ngay";
    }
  });

  btnManualCheckUpdate?.addEventListener("click", async () => {
    btnManualCheckUpdate.disabled = true;
    btnManualCheckUpdate.textContent = "Đang kiểm tra...";
    try {
      const res = await chrome.runtime.sendMessage({ action: "CHECK_FOR_UPDATE" });
      if (res && res.success) {
        if (res.hasUpdate) {
          showAlert(`🔔 ${res.message}`, "success", 10000);
        } else {
          showAlert(res.message || "Bạn đang sử dụng phiên bản mới nhất.", "info");
        }
        await loadUpdateInfoUi();
      } else {
        showAlert(res?.error || "Không thể kiểm tra cập nhật.", "error");
      }
    } catch (e) {
      showAlert(`Lỗi kết nối: ${e.message}`, "error");
    } finally {
      btnManualCheckUpdate.disabled = false;
      btnManualCheckUpdate.textContent = "Kiểm tra cập nhật";
    }
  });

  // 5. Luồng Đăng nhập - Bước 1: Yêu cầu OTP
  btnRequestOtp?.addEventListener("click", async () => {
    const username = inputUsername.value.trim();
    const password = inputPassword.value;

    if (!username || !password) {
      showAlert("Vui lòng nhập tài khoản và mật khẩu!", "error");
      return;
    }

    btnRequestOtp.disabled = true;
    txtRequestOtp.textContent = "Đang kiểm tra & gửi OTP...";

    try {
      const res = await chrome.runtime.sendMessage({
        action: "REQUEST_OTP",
        payload: { username, password }
      });

      if (res && res.success) {
        currentSessionId = res.sessionId;
        showAlert(res.message || "Đã gửi mã OTP thành công!", "success");
        stepCredentials.style.display = "none";
        stepOtp.style.display = "block";
        inputOtp.focus();
      } else {
        showAlert(res?.error || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.", "error");
      }
    } catch (err) {
      showAlert(`Lỗi kết nối: ${err.message}`, "error");
    } finally {
      btnRequestOtp.disabled = false;
      txtRequestOtp.textContent = "Nhận mã xác thực OTP";
    }
  });

  // Nút quay lại Bước 1
  btnBackStep1?.addEventListener("click", () => {
    stepOtp.style.display = "none";
    stepCredentials.style.display = "block";
  });

  // 6. Luồng Đăng nhập - Bước 2: Xác nhận OTP
  btnVerifyOtp?.addEventListener("click", async () => {
    const otp = inputOtp.value.trim();

    if (!otp) {
      showAlert("Vui lòng nhập mã xác thực OTP!", "error");
      return;
    }

    btnVerifyOtp.disabled = true;
    txtVerifyOtp.textContent = "Đang xác nhận...";

    try {
      const res = await chrome.runtime.sendMessage({
        action: "VERIFY_OTP",
        payload: { otp, sessionId: currentSessionId }
      });

      if (res && res.success) {
        showAlert("🎉 Đăng nhập và nhận Bearer Token thành công!", "success");
        stepOtp.style.display = "none";
        stepCredentials.style.display = "block";
        inputPassword.value = "";
        inputOtp.value = "";
        await loadAuthStatus();
      } else {
        showAlert(res?.error || "Mã OTP không chính xác hoặc đã hết hạn.", "error");
      }
    } catch (err) {
      showAlert(`Lỗi: ${err.message}`, "error");
    } finally {
      btnVerifyOtp.disabled = false;
      txtVerifyOtp.textContent = "Xác nhận & Cấp Token";
    }
  });

  // Helper hiển thị thông báo
  function showAlert(msg, type = "info", duration = 5000) {
    alertBox.textContent = msg;
    alertBox.className = `alert-box alert-${type}`;
    alertBox.style.display = "block";
    setTimeout(() => {
      alertBox.style.display = "none";
    }, duration);
  }
});

