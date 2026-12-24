/**
 * auth_service.js
 * Quản lý xác thực, mã hóa và bảo mật Bearer Token
 */

export const STORAGE_KEYS = {
  AUTH_TOKEN: "pan_bearer_token",
  AUTH_EXPIRES_AT: "pan_token_expires_at",
  API_URL: "pan_target_api_url",
  LOGIN_API_URL: "pan_login_api_url",
  OTP_API_URL: "pan_otp_api_url",
  USER_PROFILE: "pan_user_profile",
  UPDATE_CHECK_URL: "pan_update_check_url",
  UPDATE_INFO: "pan_update_info",
  CHECKLIST_ITEMS: "pan_checklist_items",
  CSKH_ACTIVE_TASK: "pan_cskh_active_task"
};

export const DEFAULT_CONFIG = {
  DEFAULT_API_URL: "https://csht.vnptnghean.com.vn/api/qlcv/phieugiaovieccaptinhpbhonline",
  DEFAULT_LOGIN_URL: "https://csht.vnptnghean.com.vn/api/auth/login",
  DEFAULT_OTP_URL: "https://csht.vnptnghean.com.vn/api/auth/verify-otp",
  DEFAULT_UPDATE_CHECK_URL: "https://raw.githubusercontent.com/trinhbh/extension/main/version.json",
  DEFAULT_CHECKLIST_ITEMS: [
    "1. chọn 1",
    "2. chọn 2",
    "3. chọn 3"
  ]
};

/**
 * So sánh 2 chuỗi phiên bản dạng semver (ví dụ: "1.0.1" vs "1.0.0")
 * Trả về: 1 nếu v1 > v2, -1 nếu v1 < v2, 0 nếu bằng nhau
 */
export function compareVersions(v1, v2) {
  if (!v1 && !v2) return 0;
  if (!v1) return -1;
  if (!v2) return 1;

  const parts1 = String(v1).trim().replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
  const parts2 = String(v2).trim().replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);

  const len = Math.max(parts1.length, parts2.length);
  for (let i = 0; i < len; i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
}

/**
 * Chuẩn hóa số điện thoại Việt Nam để so sánh (VD: 84878444123 / 0878.444.123 -> 0878444123)
 */
export function normalizePhoneNumber(phone) {
  if (!phone) return "";
  let digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 10) {
    digits = "0" + digits.slice(2);
  }
  return digits;
}

/**
 * Trích xuất Folder ID từ link thư mục Google Drive (hỗ trợ cả /u/0/, /u/1/, ...)
 */
export function extractDriveFolderId(url) {
  if (!url || typeof url !== "string") return null;
  const match = url.trim().match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

/**
 * Tìm File ID của file mục tiêu (VD: version.json) trong mã HTML của embeddedfolderview
 */
export function extractFileIdFromFolderHtml(html, fileName = "version.json") {
  if (!html || typeof html !== "string") return null;
  const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Pattern 1: <div class="flip-entry" id="entry-FILE_ID"> ... version.json
  const entryRegex = new RegExp(`id=["']entry-([a-zA-Z0-9_-]+)["'][\\s\\S]{0,800}?${escapedName}`, "i");
  const m1 = html.match(entryRegex);
  if (m1 && m1[1]) return m1[1];

  // Pattern 2: href=".../file/d/FILE_ID/..." ... version.json
  const linkRegex = new RegExp(`\\/file\\/d\\/([a-zA-Z0-9_-]+)\\/[^"'<>\\s]*["'][^>]*>[\\s\\S]{0,200}?${escapedName}`, "i");
  const m2 = html.match(linkRegex);
  if (m2 && m2[1]) return m2[1];

  return null;
}

/**
 * Chuẩn hóa URL kiểm tra cập nhật (hỗ trợ chuyển đổi link Google Drive sang link tải trực tiếp)
 */
export function normalizeUpdateUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();

  // Chuyển đổi link Google Drive view dạng: /file/d/{FILE_ID}/view... thành link raw download
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    const fileId = driveMatch[1];
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
  }

  // Chuyển đổi link Google Drive open?id={FILE_ID}
  const driveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpenMatch) {
    const fileId = driveOpenMatch[1];
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
  }

  return trimmed;
}

/**
 * Che giấu Bearer Token khi hiển thị trên UI (Masking)
 * Chỉ hiển thị vài ký tự đầu và 4 ký tự cuối: eyJ...3F8a
 */
export function maskToken(token) {
  if (!token || typeof token !== "string") return "";
  const trimmed = token.trim();
  if (trimmed.length <= 10) return "••••••••";
  return `${trimmed.substring(0, 4)}...${trimmed.substring(trimmed.length - 4)}`;
}

/**
 * Lấy Bearer Token từ bộ nhớ an toàn (chrome.storage.local)
 */
export async function getSecureToken() {
  const result = await chrome.storage.local.get([STORAGE_KEYS.AUTH_TOKEN, STORAGE_KEYS.AUTH_EXPIRES_AT]);
  const token = result[STORAGE_KEYS.AUTH_TOKEN];
  const expiresAt = result[STORAGE_KEYS.AUTH_EXPIRES_AT];

  if (!token) return null;

  // Kiểm tra thời hạn nếu có cấu hình
  if (expiresAt && Date.now() > expiresAt) {
    await clearAuthSession();
    return null;
  }
  return token;
}

/**
 * Lưu Bearer Token vào bộ nhớ an toàn
 */
export async function saveSecureToken(token, expiresInSeconds = null, userProfile = null) {
  if (!token || typeof token !== "string") {
    throw new Error("Token không hợp lệ.");
  }
  const updates = {
    [STORAGE_KEYS.AUTH_TOKEN]: token.trim()
  };
  if (expiresInSeconds && Number.isFinite(expiresInSeconds)) {
    updates[STORAGE_KEYS.AUTH_EXPIRES_AT] = Date.now() + (expiresInSeconds * 1000);
  }
  if (userProfile) {
    updates[STORAGE_KEYS.USER_PROFILE] = userProfile;
  }
  await chrome.storage.local.set(updates);
}

/**
 * Xóa phiên làm việc / Đăng xuất (Đảm bảo an toàn không sót dữ liệu)
 */
export async function clearAuthSession() {
  await chrome.storage.local.remove([
    STORAGE_KEYS.AUTH_TOKEN,
    STORAGE_KEYS.AUTH_EXPIRES_AT,
    STORAGE_KEYS.USER_PROFILE
  ]);
}

/**
 * Lấy thông tin trạng thái xác thực để hiển thị trên UI
 */
export async function getAuthStatus() {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.AUTH_TOKEN,
    STORAGE_KEYS.AUTH_EXPIRES_AT,
    STORAGE_KEYS.USER_PROFILE,
    STORAGE_KEYS.API_URL
  ]);

  const token = result[STORAGE_KEYS.AUTH_TOKEN];
  const expiresAt = result[STORAGE_KEYS.AUTH_EXPIRES_AT];
  const isExpired = expiresAt ? Date.now() > expiresAt : false;
  const isLoggedIn = Boolean(token && !isExpired);

  let apiUrl = result[STORAGE_KEYS.API_URL];
  if (!apiUrl || apiUrl.includes("vnptnghean.com.vn/api/pan/create") || apiUrl.includes("apigateway.vnptnghean.com.vn")) {
    apiUrl = DEFAULT_CONFIG.DEFAULT_API_URL;
  }

  return {
    isLoggedIn,
    maskedToken: isLoggedIn ? maskToken(token) : "",
    expiresAt: expiresAt || null,
    userProfile: result[STORAGE_KEYS.USER_PROFILE] || null,
    apiUrl: apiUrl
  };
}

/**
 * Bước 1: Yêu cầu gửi OTP khi đăng nhập bằng username / password
 * (Placeholder sẵn sàng tích hợp khi bạn cung cấp endpoint chi tiết)
 */
export async function requestLoginOtp(username, password) {
  const result = await chrome.storage.local.get([STORAGE_KEYS.LOGIN_API_URL]);
  const loginUrl = result[STORAGE_KEYS.LOGIN_API_URL] || DEFAULT_CONFIG.DEFAULT_LOGIN_URL;

  try {
    const response = await fetch(loginUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      },
      body: JSON.stringify({
        username: username?.trim(),
        password: password
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || `Lỗi yêu cầu OTP (${response.status})`);
    }

    return {
      success: true,
      sessionId: data.sessionId || data.transactionId || null,
      message: data.message || "Đã gửi mã OTP đến số điện thoại/email đăng ký."
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || "Không thể kết nối đến máy chủ đăng nhập."
    };
  }
}

/**
 * Bước 2: Xác nhận mã OTP để lấy Bearer Token
 * (Placeholder sẵn sàng tích hợp khi bạn cung cấp endpoint chi tiết)
 */
export async function verifyOtpAndGetToken(otp, sessionId) {
  const result = await chrome.storage.local.get([STORAGE_KEYS.OTP_API_URL]);
  const otpUrl = result[STORAGE_KEYS.OTP_API_URL] || DEFAULT_CONFIG.DEFAULT_OTP_URL;

  try {
    const response = await fetch(otpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      },
      body: JSON.stringify({
        otp: otp?.trim(),
        sessionId: sessionId || null
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || `Mã OTP không hợp lệ hoặc đã hết hạn (${response.status})`);
    }

    const token = data.token || data.access_token || data.bearer_token;
    if (!token) {
      throw new Error("Phản hồi từ máy chủ không chứa Bearer Token.");
    }

    // Lưu token an toàn
    await saveSecureToken(token, data.expires_in, data.user);

    return {
      success: true,
      maskedToken: maskToken(token),
      message: "Đăng nhập và cấp Token thành công."
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || "Không thể xác thực mã OTP."
    };
  }
}

