import { state } from "../state.js";
import { api, el, escapeHtml, toast, updateMetric } from "../api.js";
import { empty, onClick } from "../ui.js";

/* ═══════════════════════════════════════════════════════════════════
   Danh sách chờ (bệnh nhân) — giao diện cho CT-01, kèm xem (CT-03) và
   hủy lượt chờ (CT-04). Gọi các API:
     POST   /api/waiting-list      đăng ký (AC-01.1, AC-01.2, AC-01.3)
     GET    /api/waiting-list/my   lượt chờ của tôi
     DELETE /api/waiting-list/:id  hủy lượt chờ (AC-01.5)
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
  el("waitOnlyDoctor").checked = false;
  syncDoctorField();
  el("waitDoctor").innerHTML = '<option value="">Chọn chuyên khoa trước</option>';
  el("waitResult").className = "wait-result hidden";
}

export async function registerWaiting(event) {
  event.preventDefault();

  // Gửi đúng những gì người dùng chọn; mọi kiểm tra nghiệp vụ do máy chủ quyết định,
  // để giao diện phản ánh trung thực hành vi của API khi test.
  const body = {};
  if (el("waitSpecialization").value) body.specializationId = Number(el("waitSpecialization").value);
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
  if (!state.user || state.user.role !== "patient") return;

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
            </article>
          `,
        )
        .join("")
    : empty("Bạn chưa có lượt chờ nào. Dùng form bên trái để đăng ký khi chuyên khoa hết giờ trống.");

  onClick(list, "[data-cancel-wait]", (button) => cancelWaiting(Number(button.dataset.cancelWait)));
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
  el("refreshMyWaiting").addEventListener("click", guard(loadMyWaitingList));
}
