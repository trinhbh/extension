/**
 * inject.js
 * Chạy trong Window context của trang OneBSS để bắt các gói tin API ngầm
 */

(function () {
  if (window.__ONEBSS_PAN_INJECTED__) return;
  window.__ONEBSS_PAN_INJECTED__ = true;

  // Danh sách từ khóa URL API OneBSS cần lắng nghe
  const TARGET_URL_PATTERNS = [
    "DanhSachKSTB5NgayKLL",
    "DSKhachHangKS",
    "SearchGeneral",
    "danh-sach",
    "thue-bao",
    "cskh"
  ];

  function matchesTarget(url) {
    if (!url || typeof url !== "string") return false;
    return TARGET_URL_PATTERNS.some(pattern => url.toLowerCase().includes(pattern.toLowerCase()));
  }

  function broadcastData(url, data) {
    if (!data) return;
    try {
      // Chuẩn hóa trích xuất danh sách thuê bao từ các dạng cấu trúc OneBSS khác nhau
      let subscribers = [];
      if (data && data.data && Array.isArray(data.data.data)) {
        // Cấu trúc phân trang chuẩn OneBSS: data.data.data [...]
        subscribers = data.data.data;
      } else if (data && Array.isArray(data.data)) {
        subscribers = data.data;
      } else if (Array.isArray(data)) {
        subscribers = data;
      } else if (data && typeof data === "object" && data.MA_TB) {
        subscribers = [data];
      }

      if (subscribers.length > 0) {
        window.postMessage({
          source: "ONEBSS_PAN_INJECT",
          type: "ONEBSS_SUBSCRIBERS_LOADED",
          url: url,
          count: subscribers.length,
          subscribers: subscribers
        }, "*");
      }
    } catch (e) {
      // Bỏ qua để không ảnh hưởng trang gốc
    }
  }

  // 1. Hook XMLHttpRequest
  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;
  const originalXhrSetHeader = XMLHttpRequest.prototype.setRequestHeader;

  function captureVnptBearerToken(headerVal) {
    if (!headerVal || typeof headerVal !== "string") return;
    if (!window.location.host.includes("vnptnghean.com.vn")) return;
    const match = headerVal.match(/^Bearer\s+(.+)$/i);
    if (match && match[1] && match[1].length > 15) {
      window.postMessage({
        source: "ONEBSS_PAN_INJECT",
        type: "VNPT_TOKEN_CAPTURED",
        token: match[1].trim()
      }, "*");
    }
  }

  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (name && name.toLowerCase() === "authorization") {
      captureVnptBearerToken(value);
    }
    return originalXhrSetHeader.apply(this, arguments);
  };

  XMLHttpRequest.prototype.open = function (method, url) {
    this._pan_url = url;
    return originalXhrOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    this.addEventListener("load", function () {
      if (this._pan_url && matchesTarget(this._pan_url)) {
        try {
          const responseText = this.responseText;
          if (responseText && (responseText.startsWith("{") || responseText.startsWith("["))) {
            const json = JSON.parse(responseText);
            broadcastData(this._pan_url, json);
          }
        } catch {
          // Phòng vệ không quăng lỗi
        }
      }
    });
    return originalXhrSend.apply(this, arguments);
  };

  // 2. Hook window.fetch
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    try {
      const initHeaders = args[1]?.headers;
      if (initHeaders) {
        const authVal = typeof initHeaders.get === "function"
          ? (initHeaders.get("Authorization") || initHeaders.get("authorization"))
          : (initHeaders.Authorization || initHeaders.authorization);
        if (authVal) captureVnptBearerToken(authVal);
      }
    } catch {}

    const response = await originalFetch.apply(this, args);
    const url = typeof args[0] === "string" ? args[0] : (args[0]?.url || "");

    if (matchesTarget(url)) {
      try {
        const cloned = response.clone();
        cloned.json().then(json => {
          broadcastData(url, json);
        }).catch(() => {});
      } catch {
        // Phòng vệ
      }
    }
    return response;
  };

  // 3. Tự động quét Token JWT trong localStorage nếu đang ở trang vnptnghean.com.vn
  if (window.location.host.includes("vnptnghean.com.vn")) {
    const scanStorageForToken = () => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const val = localStorage.getItem(localStorage.key(i));
          if (val && typeof val === "string" && val.startsWith("eyJ") && val.split(".").length === 3) {
            captureVnptBearerToken("Bearer " + val);
            break;
          }
        }
      } catch {}
    };
    setTimeout(scanStorageForToken, 1000);
    setInterval(scanStorageForToken, 5000);
  }

  // 4. Lắng nghe lệnh mở form Khảo sát trực tiếp trong Main World của OneBSS
  window.addEventListener("message", (event) => {
    if (event.data?.source !== "ONEBSS_PAN_CONTENT") return;
    if (event.data.type === "ONEBSS_OPEN_KHAO_SAT") {
      try {
        const iconEl = document.querySelector(".business_chart-pie-36");
        const anchorBtn = iconEl?.closest("a, button") || Array.from(document.querySelectorAll(".list-actions-top a, .list-actions-top button, a, button")).find((el) => {
          const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
          return txt === "khảo sát";
        });
        if (anchorBtn && typeof anchorBtn.click === "function") {
          anchorBtn.click();
        }
      } catch {}
    }
  });
})();

