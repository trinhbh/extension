/**
 * background.js
 * Service Worker chạy nền xử lý gọi API tránh CORS và quản lý xác thực an toàn
 */

import {
  getSecureToken,
  saveSecureToken,
  clearAuthSession,
  getAuthStatus,
  requestLoginOtp,
  verifyOtpAndGetToken,
  compareVersions,
  normalizeUpdateUrl,
  extractDriveFolderId,
  extractFileIdFromFolderHtml,
  STORAGE_KEYS,
  DEFAULT_CONFIG
} from "./auth_service.js";

// Lắng nghe các yêu cầu từ Content Script và Popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action, payload } = message;

  (async () => {
    try {
      switch (action) {
        case "GET_AUTH_STATUS": {
          const status = await getAuthStatus();
          sendResponse({ success: true, data: status });
          break;
        }

        case "SAVE_MANUAL_TOKEN": {
          const { token, apiUrl } = payload || {};
          if (!token || !token.trim()) {
            sendResponse({ success: false, error: "Vui lòng nhập Bearer Token." });
            return;
          }
          await saveSecureToken(token);
          if (apiUrl && apiUrl.trim()) {
            await chrome.storage.local.set({ [STORAGE_KEYS.API_URL]: apiUrl.trim() });
          }
          const status = await getAuthStatus();
          sendResponse({ success: true, data: status, message: "Đã lưu Bearer Token an toàn." });
          break;
        }

        case "REQUEST_OTP": {
          const { username, password } = payload || {};
          if (!username || !password) {
            sendResponse({ success: false, error: "Vui lòng nhập đầy đủ tài khoản và mật khẩu." });
            return;
          }
          const result = await requestLoginOtp(username, password);
          sendResponse(result);
          break;
        }

        case "VERIFY_OTP": {
          const { otp, sessionId } = payload || {};
          if (!otp) {
            sendResponse({ success: false, error: "Vui lòng nhập mã OTP." });
            return;
          }
          const result = await verifyOtpAndGetToken(otp, sessionId);
          sendResponse(result);
          break;
        }

        case "LOGOUT": {
          await clearAuthSession();
          sendResponse({ success: true, message: "Đã đăng xuất và xóa phiên làm việc an toàn." });
          break;
        }

        case "SAVE_SETTINGS": {
          const { apiUrl, loginUrl, otpUrl } = payload || {};
          const updates = {};
          if (apiUrl) updates[STORAGE_KEYS.API_URL] = apiUrl.trim();
          if (loginUrl) updates[STORAGE_KEYS.LOGIN_API_URL] = loginUrl.trim();
          if (otpUrl) updates[STORAGE_KEYS.OTP_API_URL] = otpUrl.trim();
          await chrome.storage.local.set(updates);
          sendResponse({ success: true, message: "Đã lưu cài đặt đường dẫn API." });
          break;
        }

        case "GET_DANH_MUC": {
          const result = await handleFetchDanhmuc();
          sendResponse(result);
          break;
        }

        case "CHECK_FOR_UPDATE": {
          const result = await checkExtensionUpdate(true);
          sendResponse(result);
          break;
        }

        case "TRIGGER_UPDATE": {
          const result = await handleTriggerUpdate();
          sendResponse(result);
          break;
        }

        case "SEND_PAN": {
          const result = await handleSendPan(payload);
          sendResponse(result);
          break;
        }

        case "FOCUS_OR_OPEN_CSKH": {
          const targetUrl = payload?.url || "http://10.42.30.96:8000/employee/tasks";
          const allTabs = await chrome.tabs.query({});
          const cskhTab = allTabs.find((t) => (t.url || "").includes("10.42.30.96:8000"));
          if (cskhTab && cskhTab.id) {
            await chrome.tabs.update(cskhTab.id, { active: true });
            if (cskhTab.windowId) {
              await chrome.windows.update(cskhTab.windowId, { focused: true });
            }
            sendResponse({ success: true, focused: true });
          } else {
            await chrome.tabs.create({ url: targetUrl, active: true });
            sendResponse({ success: true, opened: true });
          }
          break;
        }

        case "OPEN_VNPT_LOGIN": {
          const loginPageUrl = "https://vnptnghean.com.vn/";
          const allTabs = await chrome.tabs.query({});
          const vnptTab = allTabs.find((t) => (t.url || "").includes("vnptnghean.com.vn"));
          if (vnptTab && vnptTab.id) {
            await chrome.tabs.update(vnptTab.id, { active: true });
            if (vnptTab.windowId) {
              await chrome.windows.update(vnptTab.windowId, { focused: true });
            }
            sendResponse({ success: true, focused: true });
          } else {
            await chrome.tabs.create({ url: loginPageUrl, active: true });
            sendResponse({ success: true, opened: true });
          }
          break;
        }

        case "CAPTURE_TOKEN": {
          const { token } = payload || {};
          if (token && typeof token === "string" && token.trim().length > 15) {
            await saveSecureToken(token.trim());
            sendResponse({ success: true });
          } else {
            sendResponse({ success: false });
          }
          break;
        }

        case "FETCH_ASSIGNED_SURVEYS": {
          const result = await handleFetchAssignedSurveys(payload);
          sendResponse(result);
          break;
        }

        case "UPDATE_SURVEY_STATUS": {
          const result = await handleUpdateSurveyStatus(payload);
          sendResponse(result);
          break;
        }

        case "OPEN_SEARCH_GENERAL": {
          const targetUrl = "https://onebss.vnpt.vn/#/search/SearchGeneral";
          const maTb = String(payload?.ma_tb || "").trim();
          const allTabs = await chrome.tabs.query({});
          const searchTab = allTabs.find((t) =>
            (t.url || "").toLowerCase().includes("onebss.vnpt.vn") &&
            (t.url || "").toLowerCase().includes("searchgeneral")
          );
          if (searchTab && searchTab.id) {
            await chrome.tabs.update(searchTab.id, { active: true });
            if (searchTab.windowId) {
              await chrome.windows.update(searchTab.windowId, { focused: true });
            }
            if (maTb) {
              chrome.tabs.sendMessage(searchTab.id, {
                action: "EXECUTE_SEARCH_GENERAL",
                ma_tb: maTb
              }).catch(() => {});
            }
            sendResponse({ success: true, focused: true });
          } else {
            await chrome.tabs.create({ url: targetUrl, active: true });
            sendResponse({ success: true, opened: true });
          }
          break;
        }

        case "OPEN_CROSS_SELL": {
          const targetUrl = "http://crosssellccos.vnpt.vn/Views/KhachHang/ThongTinKhachHang.aspx";
          const phone = String(payload?.phone || "").trim();
          const allTabs = await chrome.tabs.query({});
          const csTab = allTabs.find((t) =>
            (t.url || "").toLowerCase().includes("crosssellccos.vnpt.vn")
          );
          if (csTab && csTab.id) {
            await chrome.tabs.update(csTab.id, { active: true });
            if (csTab.windowId) {
              await chrome.windows.update(csTab.windowId, { focused: true });
            }
            if (phone) {
              chrome.tabs.sendMessage(csTab.id, {
                action: "EXECUTE_CROSS_SELL",
                phone: phone
              }).catch(() => {});
            }
            sendResponse({ success: true, focused: true });
          } else {
            await chrome.tabs.create({ url: targetUrl, active: true });
            sendResponse({ success: true, opened: true });
          }
          break;
        }

        case "OPEN_CSKH_OTHER_SCRIPTS": {
          const phone = String(payload?.phone || "").trim();
          if (!phone) {
            sendResponse({ success: false, error: "Thiếu số điện thoại." });
            break;
          }
          const { baseUrl } = await getCskhRequestConfig();
          const targetUrl = `${baseUrl}/employee/tasks?phone=${encodeURIComponent(phone)}&popup=1`;
          const allTabs = await chrome.tabs.query({});
          const cskhTab = allTabs.find((t) => (t.url || "").includes(baseUrl) || (t.url || "").includes("10.42.30.96:8000"));
          if (cskhTab && cskhTab.id) {
            await chrome.tabs.update(cskhTab.id, { url: targetUrl, active: true });
            if (cskhTab.windowId) {
              await chrome.windows.update(cskhTab.windowId, { focused: true });
            }
            sendResponse({ success: true, focused: true });
          } else {
            await chrome.tabs.create({ url: targetUrl, active: true });
            sendResponse({ success: true, opened: true });
          }
          break;
        }

        case "EXPORT_ASSIGNED_EXCEL": {
          const { baseUrl } = await getCskhRequestConfig();
          const params = new URLSearchParams();
          if (payload?.nguoi_goi !== undefined && payload?.nguoi_goi !== null) {
            params.set("nguoi_goi", String(payload.nguoi_goi).trim());
          }
          if (payload?.ngay_giao) {
            params.set("ngay_giao", String(payload.ngay_giao).trim());
          }
          if (payload?.cuoc_ks_id) {
            params.set("cuoc_ks_id", String(payload.cuoc_ks_id).trim());
          }
          if (payload?.trang_thai && payload.trang_thai !== "ALL") {
            params.set("trang_thai", String(payload.trang_thai).trim());
          }
          const exportUrl = `${baseUrl}/api/khao-sat/export-assigned?${params.toString()}`;
          await chrome.tabs.create({ url: exportUrl, active: true });
          sendResponse({ success: true, url: exportUrl });
          break;
        }

        default:
          sendResponse({ success: false, error: `Action '${action}' không được hỗ trợ.` });
      }
    } catch (err) {
      console.error("[PAN Service Worker] Lỗi xử lý message:", err);
      sendResponse({ success: false, error: err.message || "Đã xảy ra lỗi không xác định." });
    }
  })();

  // Trả về true để thông báo hàm callback xử lý bất đồng bộ
  return true;
});

/**
 * Xử lý gửi dữ liệu PAN sang https://vnptnghean.com.vn/
 */
async function handleSendPan(panData) {
  if (!panData || typeof panData !== "object") {
    return { success: false, error: "Dữ liệu PAN không hợp lệ." };
  }

  // 1. Kiểm tra Token bảo mật
  const token = await getSecureToken();
  if (!token) {
    return {
      success: false,
      errorCode: "AUTH_REQUIRED",
      error: "Chưa cấu hình hoặc Bearer Token đã hết hạn. Vui lòng bấm vào biểu tượng Extension để đăng nhập / nhập Token."
    };
  }

  // 2. Lấy URL API đích
  const storage = await chrome.storage.local.get([STORAGE_KEYS.API_URL]);
  let apiUrl = storage[STORAGE_KEYS.API_URL];
  if (!apiUrl || apiUrl.includes("vnptnghean.com.vn/api/pan/create") || apiUrl.includes("apigateway.vnptnghean.com.vn")) {
    apiUrl = DEFAULT_CONFIG.DEFAULT_API_URL;
  }

  // 3. Thực hiện gửi API với Timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // Timeout 30 giây

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token.trim()}`,
        "Content-Type": "application/json",
        "Accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify(panData),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    // Xử lý khi Token hết hạn hoặc không có quyền (401 / 403)
    if (response.status === 401 || response.status === 403) {
      return {
        success: false,
        errorCode: "UNAUTHORIZED",
        error: "Phiên làm việc (Bearer Token) không hợp lệ hoặc đã hết hạn (Mã 401/403). Vui lòng đăng nhập lại."
      };
    }

    const responseText = await response.text();
    let responseData;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = { rawResponse: responseText };
    }

    if (!response.ok) {
      const errorMsg = responseData?.message || responseData?.error || `Máy chủ trả về mã lỗi HTTP ${response.status}`;
      return {
        success: false,
        status: response.status,
        error: errorMsg,
        data: responseData
      };
    }

    if (responseData && (responseData.success === false || responseData.status === false || responseData.error)) {
      return {
        success: false,
        status: response.status,
        error: responseData.message || responseData.error || "Máy chủ từ chối xử lý yêu cầu.",
        data: responseData
      };
    }

    return {
      success: true,
      status: response.status,
      message: responseData?.message || "Gửi PAN thành công!",
      data: responseData
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      return {
        success: false,
        error: "Kết nối đến máy chủ vnptnghean.com.vn quá thời gian chờ (Timeout 30s)."
      };
    }
    return {
      success: false,
      error: `Không thể kết nối đến máy chủ: ${err.message}`
    };
  }
}

/**
 * Tải danh mục đơn vị & nhân sự từ API csht.vnptnghean.com.vn
 */
async function handleFetchDanhmuc() {
  const token = await getSecureToken();
  const DANHMUC_URL = "https://csht.vnptnghean.com.vn/api/qlcv/danhmuc";

  const cached = await chrome.storage.local.get(["pan_cached_danhmuc", "pan_cached_form_options", "pan_cached_danhmuc_time"]);
  const cacheTime = cached.pan_cached_danhmuc_time || 0;
  if (cached.pan_cached_danhmuc && (Date.now() - cacheTime < 3600000)) {
    return {
      success: true,
      data: cached.pan_cached_danhmuc,
      formOptions: cached.pan_cached_form_options || null,
      fromCache: true
    };
  }

  if (!token) {
    if (cached.pan_cached_danhmuc) {
      return {
        success: true,
        data: cached.pan_cached_danhmuc,
        formOptions: cached.pan_cached_form_options || null,
        fromCache: true
      };
    }
    return { success: false, error: "Chưa cấu hình Bearer Token để tải danh mục." };
  }

  try {
    const res = await fetch(DANHMUC_URL, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token.trim()}`,
        "Accept": "application/json, text/plain, */*"
      }
    });

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.lanh_dao_don_vi)) {
        const congViecList = Array.isArray(data.cong_viec_theo_don_gia) ? data.cong_viec_theo_don_gia : [];
        const viTriList = [...new Set(congViecList.map((c) => c.nhom_nhan_vien).filter(Boolean))].sort();
        const formOptions = {
          quy_trinh: Array.isArray(data.quy_trinh_phieu_cong_viec) ? data.quy_trinh_phieu_cong_viec : [],
          vi_tri: viTriList,
          cong_viec: congViecList.map((c) => ({ id: c.id, nhom_nhan_vien: c.nhom_nhan_vien || "", name: c.name }))
        };

        await chrome.storage.local.set({
          pan_cached_danhmuc: data.lanh_dao_don_vi,
          pan_cached_form_options: formOptions,
          pan_cached_danhmuc_time: Date.now()
        });
        return { success: true, data: data.lanh_dao_don_vi, formOptions };
      }
    }

    if (cached.pan_cached_danhmuc) {
      return {
        success: true,
        data: cached.pan_cached_danhmuc,
        formOptions: cached.pan_cached_form_options || null,
        fromCache: true
      };
    }
    return { success: false, error: `Lỗi tải danh mục (${res.status})` };
  } catch (err) {
    if (cached.pan_cached_danhmuc) {
      return {
        success: true,
        data: cached.pan_cached_danhmuc,
        formOptions: cached.pan_cached_form_options || null,
        fromCache: true
      };
    }
    return { success: false, error: err.message };
  }
}

/**
 * Kiểm tra phiên bản mới từ Web Server nội bộ / Google Drive
 */
async function checkExtensionUpdate(isManual = false) {
  const currentVersion = chrome.runtime.getManifest().version;
  const storage = await chrome.storage.local.get([STORAGE_KEYS.UPDATE_CHECK_URL]);
  const rawUrl = storage[STORAGE_KEYS.UPDATE_CHECK_URL] || DEFAULT_CONFIG.DEFAULT_UPDATE_CHECK_URL;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    let updateUrl;
    const folderId = extractDriveFolderId(rawUrl);
    if (folderId) {
      const folderListUrl = `https://drive.google.com/embeddedfolderview?id=${folderId}#list`;
      const folderRes = await fetch(folderListUrl, {
        method: "GET",
        headers: { "Cache-Control": "no-cache" },
        signal: controller.signal
      });
      if (!folderRes.ok) {
        clearTimeout(timeoutId);
        throw new Error(`Không thể truy cập thư mục Google Drive (mã lỗi ${folderRes.status}). Hãy đảm bảo thư mục đã bật chia sẻ công khai.`);
      }
      const folderHtml = await folderRes.text();
      const versionFileId = extractFileIdFromFolderHtml(folderHtml, "version.json");
      if (!versionFileId) {
        clearTimeout(timeoutId);
        throw new Error("Không tìm thấy file 'version.json' trong thư mục Google Drive. Vui lòng kiểm tra file version.json đã được tải lên thư mục và bật quyền xem công khai.");
      }
      updateUrl = `https://drive.google.com/uc?export=download&id=${versionFileId}`;
    } else {
      updateUrl = normalizeUpdateUrl(rawUrl);
    }

    // Thêm tham số chống cache (?t=...) để không bị trình duyệt / CDN GitHub trả về bản cũ
    const cacheBuster = updateUrl.includes("?") ? `&t=${Date.now()}` : `?t=${Date.now()}`;
    const fetchUrl = `${updateUrl}${cacheBuster}`;

    const res = await fetch(fetchUrl, {
      method: "GET",
      cache: "no-store",
      headers: {
        "Accept": "application/json, text/plain, */*",
        "Cache-Control": "no-cache"
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Máy chủ cập nhật trả về mã lỗi ${res.status}`);
    }

    const rawText = await res.text();
    if (rawText.trim().startsWith("<")) {
      throw new Error("Đường dẫn trả về trang web HTML (<!DOCTYPE) thay vì dữ liệu JSON. Vui lòng kiểm tra lại link file version.json trên Google Drive (đảm bảo chia sẻ 'Bất kỳ ai có liên kết đều có thể xem') và không dùng link thư mục.");
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (parseErr) {
      throw new Error(`Dữ liệu phiên bản không đúng chuẩn JSON: ${parseErr.message}`);
    }

    const remoteVersion = data?.version;

    if (!remoteVersion) {
      throw new Error("File version.json không có trường 'version'.");
    }

    const isNewer = compareVersions(remoteVersion, currentVersion) > 0;
    const updateInfo = {
      hasUpdate: isNewer,
      currentVersion: currentVersion,
      newVersion: remoteVersion,
      releaseDate: data.release_date || "",
      changelog: data.changelog || "",
      downloadUrl: data.download_url || data.crx_url || "",
      lastChecked: Date.now()
    };

    await chrome.storage.local.set({ [STORAGE_KEYS.UPDATE_INFO]: updateInfo });

    // Đồng bộ danh sách checklist từ version.json nếu có
    if (data?.checklist_items && Array.isArray(data.checklist_items) && data.checklist_items.length > 0) {
      await chrome.storage.local.set({ [STORAGE_KEYS.CHECKLIST_ITEMS]: data.checklist_items });
      try {
        const outboundTabs = await chrome.tabs.query({ url: "*://outbound-auto.vnpt.vn/*" });
        outboundTabs.forEach((tab) => {
          chrome.tabs.sendMessage(tab.id, { action: "CHECKLIST_UPDATED", checklistItems: data.checklist_items }).catch(() => {});
        });
      } catch {}
    }

    // Phát thông báo đến các tab OneBSS đang mở
    try {
      const tabs = await chrome.tabs.query({ url: "*://onebss.vnpt.vn/*" });
      tabs.forEach((tab) => {
        chrome.tabs.sendMessage(tab.id, { action: "UPDATE_STATUS_CHANGED", updateInfo }).catch(() => {});
      });
    } catch {}

    if (isNewer) {
      return {
        success: true,
        hasUpdate: true,
        message: `Đã có phiên bản mới v${remoteVersion}! Vui lòng chạy file 'D:\\tien_ich\\cap_nhat_nhanh.bat' để cập nhật.`,
        updateInfo: updateInfo
      };
    } else {
      return {
        success: true,
        hasUpdate: false,
        message: `Bạn đang sử dụng phiên bản mới nhất (v${currentVersion}).`,
        updateInfo: updateInfo
      };
    }
  } catch (err) {
    if (isManual) {
      return {
        success: false,
        error: `Không thể kiểm tra cập nhật: ${err.message}`
      };
    }
    return { success: false, error: err.message };
  }
}

/**
 * Xử lý khi người dùng bấm nút "Cập nhật ngay"
 * Kích hoạt cơ chế tự động tải và cài đặt ngầm chính thống của Google Chrome
 */
async function handleTriggerUpdate() {
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.requestUpdateCheck) {
    try {
      const updateResult = await new Promise((resolve) => {
        chrome.runtime.requestUpdateCheck((status, details) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              isError: true,
              error: chrome.runtime.lastError.message || "Lỗi yêu cầu cập nhật từ Chrome."
            });
            return;
          }

          if (status === "update_available") {
            // Chrome đang tự động tải ngầm bản mới và cài đặt đè.
            setTimeout(() => {
              if (chrome.runtime.reload) {
                chrome.runtime.reload();
              }
            }, 1200);
            resolve({
              success: true,
              status: status,
              message: `🚀 Đã phát hiện bản mới v${details?.version || ""}! Chrome đang tự động tải và cài đặt ngầm... Tiện ích sẽ tự khởi động lại.`
            });
          } else if (status === "no_update") {
            resolve({
              success: true,
              status: status,
              message: "Bạn đang sử dụng phiên bản mới nhất. Không có bản cập nhật nào từ Chrome."
            });
          } else if (status === "throttled") {
            resolve({
              success: false,
              status: status,
              error: "Chrome đang tạm thời giới hạn tần suất kiểm tra cập nhật. Vui lòng thử lại sau ít phút."
            });
          } else {
            resolve({
              success: false,
              status: status,
              error: `Trạng thái cập nhật: ${status}`
            });
          }
        });
      });

      // Nếu không thể tự động cập nhật ngầm (VD: đang chạy Load Unpacked hoặc Chrome chặn) -> Hướng dẫn chạy temp\cap_nhat_nhanh.bat
      if (!updateResult.success) {
        return {
          success: false,
          error: "Không thể tự động cập nhật trực tiếp trên trình duyệt. Vui lòng nhấp đúp file 'D:\\tien_ich\\cap_nhat_nhanh.bat' để tự tải bản mới từ GitHub, sau đó bấm Tải lại (Reload) trên chrome://extensions/."
        };
      }

      return updateResult;
    } catch (err) {
      return {
        success: false,
        error: `Không thể tự động cập nhật (${err.message}). Vui lòng chạy file 'temp\\cap_nhat_nhanh.bat' trong thư mục tiện ích để cập nhật từ GitHub.`
      };
    }
  }

  return {
    success: false,
    error: "Trình duyệt không hỗ trợ tự động cập nhật ngầm. Vui lòng chạy file 'temp\\cap_nhat_nhanh.bat' trong thư mục tiện ích để cập nhật từ GitHub."
  };
}

// Khởi tạo danh sách checklist ban đầu từ file version.json cục bộ
async function initializeLocalChecklist() {
  try {
    const storage = await chrome.storage.local.get([STORAGE_KEYS.CHECKLIST_ITEMS]);
    if (!storage[STORAGE_KEYS.CHECKLIST_ITEMS] || !Array.isArray(storage[STORAGE_KEYS.CHECKLIST_ITEMS])) {
      const res = await fetch(chrome.runtime.getURL("version.json"));
      if (res.ok) {
        const localVersionData = await res.json();
        if (localVersionData?.checklist_items && Array.isArray(localVersionData.checklist_items)) {
          await chrome.storage.local.set({ [STORAGE_KEYS.CHECKLIST_ITEMS]: localVersionData.checklist_items });
          return;
        }
      }
      await chrome.storage.local.set({ [STORAGE_KEYS.CHECKLIST_ITEMS]: DEFAULT_CONFIG.DEFAULT_CHECKLIST_ITEMS });
    }
  } catch {
    await chrome.storage.local.set({ [STORAGE_KEYS.CHECKLIST_ITEMS]: DEFAULT_CONFIG.DEFAULT_CHECKLIST_ITEMS }).catch(() => {});
  }
}
initializeLocalChecklist();

// Tự động kiểm tra cập nhật khi khởi động hoặc cài đặt
chrome.runtime.onInstalled.addListener(() => {
  initializeLocalChecklist();
  setTimeout(() => checkExtensionUpdate(false), 3000);
});

chrome.runtime.onStartup.addListener(() => {
  initializeLocalChecklist();
  setTimeout(() => checkExtensionUpdate(false), 5000);
});

/**
 * Lấy Base URL của server CSKH và headers (dùng cookie access_token của server CSKH qua credentials: include)
 */
async function getCskhRequestConfig() {
  const storage = await chrome.storage.local.get(["pan_cskh_url"]);
  const baseUrl = (storage?.pan_cskh_url || "http://10.42.30.96:8000").trim().replace(/\/+$/, "");
  const headers = {
    "Accept": "application/json",
    "Content-Type": "application/json"
  };
  return { baseUrl, headers };
}

/**
 * Lấy danh sách thuê bao được phân công OB trong ngày (khao_sat_bh & khao_sat)
 */
async function handleFetchAssignedSurveys(payload) {
  const nguoiGoi = String(payload?.nguoi_goi ?? "").trim();
  const ngayGiao = String(payload?.ngay_giao || "").trim();

  try {
    const { baseUrl, headers } = await getCskhRequestConfig();
    const params = new URLSearchParams();
    params.set("nguoi_goi", nguoiGoi);
    if (ngayGiao) {
      params.set("ngay_giao", ngayGiao);
    }

    const endpoint = `${baseUrl}/api/khao-sat/assigned?${params.toString()}`;
    const response = await fetch(endpoint, {
      method: "GET",
      headers,
      credentials: "include",
      cache: "no-store"
    });

    if (response.status === 401) {
      return {
        success: false,
        errorCode: "CSKH_AUTH_REQUIRED",
        error: `Chưa đăng nhập hệ thống CSKH (${baseUrl}). Vui lòng mở ${baseUrl} để đăng nhập rồi bấm Tải lại.`
      };
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return {
        success: false,
        error: `Lỗi máy chủ CSKH (${response.status}): ${errText || response.statusText}`
      };
    }

    const data = await response.json();
    const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
    const serverDate = typeof data?.server_date === "string" ? data.server_date.trim() : "";
    return { success: true, data: rows, server_date: serverDate };
  } catch (err) {
    return {
      success: false,
      error: `Không thể kết nối server CSKH: ${err.message}`
    };
  }
}

/**
 * Cập nhật trạng thái khảo sát về bảng khao_sat_bh hoặc khao_sat
 */
async function handleUpdateSurveyStatus(payload) {
  const { id, source_table, nguoi_goi, trang_thai, so_dt_da_goi, ghi_chu } = payload || {};

  if (!id || !source_table || !trang_thai) {
    return { success: false, error: "Thiếu thông tin bắt buộc (id, source_table, trang_thai) để cập nhật." };
  }

  const allowedTables = ["khao_sat", "khao_sat_bh"];
  if (!allowedTables.includes(String(source_table).trim())) {
    return { success: false, error: `Bảng nguồn '${source_table}' không hợp lệ.` };
  }

  try {
    const { baseUrl, headers } = await getCskhRequestConfig();
    const endpoint = `${baseUrl}/api/khao-sat/update-status`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify({
        id,
        source_table: String(source_table).trim(),
        nguoi_goi: String(nguoi_goi || "").trim(),
        trang_thai: String(trang_thai).trim(),
        so_dt_da_goi: String(so_dt_da_goi || "").trim(),
        ghi_chu: String(ghi_chu || "").trim()
      })
    });

    if (response.status === 401) {
      return {
        success: false,
        errorCode: "CSKH_AUTH_REQUIRED",
        error: `Phiên đăng nhập CSKH (${baseUrl}) đã hết hạn. Vui lòng đăng nhập lại trên ${baseUrl}.`
      };
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return {
        success: false,
        error: `Lỗi cập nhật trạng thái (${response.status}): ${errText || response.statusText}`
      };
    }

    const resData = await response.json().catch(() => ({ success: true }));
    if (resData && resData.success === false) {
      return { success: false, error: resData.error || resData.message || "Cập nhật trạng thái thất bại." };
    }
    return { success: true, data: resData };
  } catch (err) {
    return {
      success: false,
      error: `Không thể gửi cập nhật về server CSKH: ${err.message}`
    };
  }
}

