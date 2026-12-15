import { state } from "../state.js";
import { api, el, escapeHtml, toast, today, updateMetric } from "../api.js";
import { empty, onClick } from "../ui.js";

/* ═══════════════════════════════════════════════════════════════════
   Danh sách chờ (bệnh nhân) — giao diện cho CT-01, kèm xem (CT-03) và
   hủy lượt chờ (CT-04). Gọi các API:
     POST   /api/waiting-list      đăng ký (AC-01.1, AC-01.2, AC-01.3)
     GET    /api/waiting-list/my   lượt chờ của tôi
     DELETE /api/waiting-list/:id  hủy lượt chờ (AC-01.5)
     POST   /api/waiting-list/:id/accept   chấp nhận đề xuất (AC-03.1, AC-03.5)
     POST   /api/waiting-list/:id/decline  từ chối đề xuất (AC-03.2)
   ═══════════════════════════════════════════════════════════════════ */

const STATUS_CHIP = {
  waiting: '<span class="chip chip--pending">Đang chờ</span>',
  notified: '<span class="chip chip--open">Có đề xuất</span>',
  accepted: '<span class="chip chip--done">Đã nhận lịch</span>',
  declined: '<span class="chip chip--busy">Đã từ chối</span>',
  expired: '<span class="chip chip--busy">Hết hạn</span>',
  cancelled: '<span class="chip chip--off">Đã hủy</span>',
};

const ACTIVE = ["waiting", "notified"];

let countdownTimer = null;

function formatRemaining(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const rest = String(safe % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

/* Đồng hồ đếm ngược 15 phút (US-03). Mốc hết hạn do máy chủ quyết định; đồng hồ chỉ
   để hiển thị — bấm Chấp nhận sau khi hết hạn vẫn bị máy chủ trả 409 (AC-03.5). */
function startCountdowns() {
  window.clearInterval(countdownTimer);
  const nodes = [...document.querySelectorAll("[data-deadline]")];
  if (!nodes.length) return;

  const tick = () => {
    nodes.forEach((node) => {
      const remaining = Math.round((Number(node.dataset.deadline) - Date.now()) / 1000);
      node.textContent = remaining > 0 ? formatRemaining(remaining) : "Đã hết hạn";
      node.classList.toggle("is-expired", remaining <= 0);
    });
  };
  tick();
  countdownTimer = window.setInterval(tick, 1000);
}

/* ── T033: thông báo đề xuất (US-03 Web Banner) ──────────────────────────
   Giao diện tự kiểm tra định kỳ; có đề xuất mới thì hiện banner cố định đầu trang,
   kèm thông báo của trình duyệt nếu người dùng đã cho phép. */
const seenOffers = new Set();

export function askNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

function notifyBrowser(item) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const notice = new Notification("MedBook: có lịch trống cho bạn", {
    body: `${item.offerDoctorName} · ${item.offerDate} ${item.offerStartTime}. Phản hồi trong 15 phút.`,
    tag: `medbook-offer-${item.id}`,
  });
  notice.onclick = () => {
    window.focus();
    el("offerBanner").scrollIntoView({ behavior: "smooth", block: "start" });
  };
}

function renderOfferBanner(entries) {
  const banner = el("offerBanner");
  const offers = entries.filter((item) => item.status === "notified");
  if (!offers.length) {
    banner.classList.add("hidden");
    banner.innerHTML = "";
    document.title = "MedBook";
    return;
  }

  offers.forEach((item) => {
    if (seenOffers.has(item.id)) return;
    seenOffers.add(item.id);
    toast("Có lịch trống dành cho bạn — hãy xác nhận trong 15 phút");
    notifyBrowser(item);
  });

  document.title = "(1) Có lịch trống · MedBook";
  banner.classList.remove("hidden");
  banner.innerHTML = offers
    .map((item) => {
      const deadline = Date.now() + (item.expiresInSeconds || 0) * 1000;
      return `
        <div class="offer-banner-item">
          <div>
            <p class="offer-title">🔔 Lịch của bạn đã được đẩy lên từ danh sách chờ</p>
            <p class="offer-meta">
              ${escapeHtml(item.specialization)} · ${escapeHtml(item.offerDoctorName)}
              · ${escapeHtml(item.offerDate)} · ${escapeHtml(item.offerStartTime)}–${escapeHtml(item.offerEndTime)}
            </p>
            <p class="offer-meta">Bạn có nhận lịch này không? Còn
              <strong class="offer-countdown" data-deadline="${deadline}"></strong> để trả lời,
              quá hạn lịch sẽ chuyển cho người kế tiếp.</p>
          </div>
          <div class="offer-actions">
            <button class="btn btn--primary" data-accept-offer="${escapeHtml(item.id)}">Có, nhận lịch</button>
            <button class="btn btn--quiet" data-decline-offer="${escapeHtml(item.id)}">Không</button>
          </div>
        </div>
      `;
    })
    .join("");

  onClick(banner, "[data-accept-offer]", (button) => respondOffer(Number(button.dataset.acceptOffer), "accept"));
  onClick(banner, "[data-decline-offer]", (button) => respondOffer(Number(button.dataset.declineOffer), "decline"));
}

function offerHtml(item) {
  const deadline = Date.now() + (item.expiresInSeconds || 0) * 1000;
  return `
    <div class="offer" role="status">
      <p class="offer-title">Có slot trống dành cho bạn</p>
      <p class="offer-meta">
        ${escapeHtml(item.offerDoctorName)} · ${escapeHtml(item.offerDate)}
        · ${escapeHtml(item.offerStartTime)}–${escapeHtml(item.offerEndTime)}
      </p>
      <p class="offer-meta">Còn lại <strong class="offer-countdown" data-deadline="${deadline}"></strong> để phản hồi</p>
      <div class="offer-actions">
        <button class="btn btn--primary btn--sm" data-accept-offer="${escapeHtml(item.id)}">Chấp nhận</button>
        <button class="btn btn--quiet btn--sm" data-decline-offer="${escapeHtml(item.id)}">Từ chối</button>
      </div>
    </div>
  `;
}

/** Gọi API nhưng giữ lại mã HTTP để hiển thị kết quả rõ ràng khi test. */
async function callApi(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Demo-User-Id": String(state.user.id),
    },
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, payload };
}

/** Ô kết quả ngay dưới form: mã HTTP, mã lỗi nghiệp vụ và thông báo của máy chủ. */
function showResult({ status, ok, payload }) {
  const box = el("waitResult");
  const text = ok ? payload.message || "Thành công" : payload.error || "Có lỗi xảy ra";
  const code = payload.code ? ` · <code>${escapeHtml(payload.code)}</code>` : "";
  box.className = `wait-result ${ok ? "is-ok" : "is-bad"}`;
  box.innerHTML = `
    <strong>${ok ? "Thành công" : "Bị từ chối"} · HTTP ${escapeHtml(status)}${code}</strong>
    <span>${escapeHtml(text)}</span>
  `;
}

async function loadDoctorOptions() {
  const specializationId = el("waitSpecialization").value;
  const select = el("waitDoctor");
  if (!specializationId) {
    select.innerHTML = '<option value="">Chọn chuyên khoa trước</option>';
    return;
  }
  const doctors = await api(`/api/doctors?specializationId=${encodeURIComponent(specializationId)}`);
  select.innerHTML = [
    '<option value="">Chọn bác sĩ</option>',
    ...doctors.map(
      (doctor) => `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)}</option>`,
    ),
  ].join("");
}

function syncDoctorField() {
  const onlyThisDoctor = el("waitOnlyDoctor").checked;
  el("waitDoctorField").classList.toggle("hidden", !onlyThisDoctor);
}

/** Điền sẵn chuyên khoa và tùy chọn bác sĩ vào form (dùng cho nút trên thẻ bác sĩ). */
export async function prefillWaitingForm({ specializationId, doctorId }) {
  el("waitSpecialization").value = String(specializationId);
  await loadDoctorOptions();
  el("waitOnlyDoctor").checked = Boolean(doctorId);
  syncDoctorField();
  if (doctorId) el("waitDoctor").value = String(doctorId);
  el("waitingPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

export function renderWaitingForm() {
  el("waitSpecialization").innerHTML = [
    '<option value="">Chọn chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
  el("waitDate").value = today();
  el("waitDate").min = today();
  el("waitOnlyDoctor").checked = false;
  syncDoctorField();
  el("waitDoctor").innerHTML = '<option value="">Chọn chuyên khoa trước</option>';
  el("waitResult").className = "wait-result hidden";
}

export async function registerWaiting(event) {
  event.preventDefault();
  askNotificationPermission();

  // Gửi đúng những gì người dùng chọn; mọi kiểm tra nghiệp vụ do máy chủ quyết định,
  // để giao diện phản ánh trung thực hành vi của API khi test.
  const body = {};
  if (el("waitSpecialization").value) body.specializationId = Number(el("waitSpecialization").value);
  if (el("waitDate").value) body.desiredDate = el("waitDate").value;
  if (el("waitOnlyDoctor").checked) {
    body.anyDoctor = false;
    if (el("waitDoctor").value) body.doctorId = Number(el("waitDoctor").value);
  } else {
    body.anyDoctor = true;
  }

  const result = await callApi("/api/waiting-list", { method: "POST", body: JSON.stringify(body) });
  showResult(result);
  if (result.ok) await loadMyWaitingList();
}

export async function loadMyWaitingList() {
  if (!state.user || state.user.role !== "patient") {
    el("offerBanner").classList.add("hidden");
    return;
  }

  const entries = await api("/api/waiting-list/my");
  updateMetric("myWaitingMetric", entries.filter((item) => ACTIVE.includes(item.status)).length);

  const list = el("myWaitingList");
  list.innerHTML = entries.length
    ? entries
        .map(
          (item) => `
            <article class="wait-item">
              <div class="doctor-main">
                <span class="doctor-name">${escapeHtml(item.specialization)}</span>
                <p class="doctor-meta">
                  ${item.anyDoctor ? "Bác sĩ bất kỳ" : `Chỉ ${escapeHtml(item.doctorName)}`}
                  · Muốn khám ngày ${escapeHtml(item.desiredDate || "bất kỳ")}
                  · Ưu tiên ${item.priority === "urgent" ? "khẩn" : "thường"}
                  · Đăng ký ${escapeHtml(item.createdAt)} · Mã #${escapeHtml(item.id)}
                </p>
              </div>
              ${STATUS_CHIP[item.status] || escapeHtml(item.status)}
              ${
                ACTIVE.includes(item.status)
                  ? `<button class="btn btn--danger btn--sm" data-cancel-wait="${escapeHtml(item.id)}">Hủy lượt chờ</button>`
                  : ""
              }
              ${item.status === "notified" ? offerHtml(item) : ""}
            </article>
          `,
        )
        .join("")
    : empty("Bạn chưa có lượt chờ nào. Dùng form bên trái để đăng ký khi chuyên khoa hết giờ trống.");

  onClick(list, "[data-cancel-wait]", (button) => cancelWaiting(Number(button.dataset.cancelWait)));
  onClick(list, "[data-accept-offer]", (button) => respondOffer(Number(button.dataset.acceptOffer), "accept"));
  onClick(list, "[data-decline-offer]", (button) => respondOffer(Number(button.dataset.declineOffer), "decline"));
  renderOfferBanner(entries);
  startCountdowns();
}

async function respondOffer(id, action) {
  const body = action === "accept" ? JSON.stringify({ type: "in_person" }) : "{}";
  const result = await callApi(`/api/waiting-list/${id}/${action}`, { method: "POST", body });
  showResult(result);
  if (result.ok) toast(result.payload.message);
  await loadMyWaitingList();
  // Chấp nhận thành công thì lịch mới xuất hiện ở "Lịch của tôi".
  if (result.ok && action === "accept") window.dispatchEvent(new Event("medbook:reload"));
}

async function cancelWaiting(id) {
  const result = await callApi(`/api/waiting-list/${id}`, { method: "DELETE" });
  showResult(result);
  if (!result.ok) return;
  toast(result.payload.message || "Đã hủy lượt chờ");
  await loadMyWaitingList();
}

export function bindWaitingEvents(guard) {
  el("waitForm").addEventListener("submit", guard(registerWaiting));
  el("waitSpecialization").addEventListener("change", guard(loadDoctorOptions));
  el("waitOnlyDoctor").addEventListener("change", syncDoctorField);
}
