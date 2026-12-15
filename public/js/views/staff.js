import { state, labels } from "../state.js";
import { api, el, escapeHtml, toast, today, updateMetric } from "../api.js";
import { appointmentChip, onClick, renderRail, slotChip } from "../ui.js";

export function renderSlotDoctorOptions() {
  el("slotDoctor").innerHTML = state.doctors.length
    ? state.doctors
        .map(
          (doctor) =>
            `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)} · ${escapeHtml(doctor.specialization)}</option>`,
        )
        .join("")
    : '<option value="">Chưa có bác sĩ</option>';
}

export async function loadStaffAppointments() {
  if (state.user.role !== "staff") return;

  const date = el("staffDate").value;
  const all = await api(`/api/appointments${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  // T034: lịch đã hủy được ẩn mặc định để lễ tân chỉ thấy lịch còn hiệu lực.
  const appointments = el("staffShowCancelled").checked
    ? all
    : all.filter((item) => item.status !== "cancelled");
  updateMetric("staffAppointmentMetric", all.filter((item) => item.status !== "cancelled").length);

  const list = el("staffAppointments");
  renderRail(list, appointments, {
    emptyText: "Không có lịch hẹn còn hiệu lực trong ngày đã chọn.",
    row: (item) => ({
      state:
        item.status === "cancelled"
          ? "is-off"
          : item.status === "confirmed"
            ? "is-done"
            : "is-pending",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(item.patientName)} · ${escapeHtml(item.doctorName)}</span>
          <span class="rail-meta">
            <span class="mono">${escapeHtml(item.patientPhone)}</span>
            · Phòng ${escapeHtml(item.room)} · ${escapeHtml(labels[item.type])}
          </span>
        </span>
        <span class="rail-actions">
          ${appointmentChip(item.status)}
          ${
            item.status === "booked"
              ? `<button class="btn btn--primary btn--sm" data-confirm="${escapeHtml(item.id)}">Xác nhận</button>`
              : ""
          }
          ${
            item.status === "cancelled"
              ? ""
              : `<button class="btn btn--danger btn--sm" data-cancel="${escapeHtml(item.id)}">Hủy</button>`
          }
        </span>
      `,
    }),
  });

  onClick(list, "[data-confirm]", (button) => confirmAppointment(Number(button.dataset.confirm)));
  onClick(list, "[data-cancel]", (button) => cancelAppointment(Number(button.dataset.cancel)));
}

export async function confirmAppointment(id) {
  await api(`/api/appointments/${id}/confirm`, { method: "POST", body: "{}" });
  toast("Đã xác nhận lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

export async function cancelAppointment(id) {
  await api(`/api/appointments/${id}/cancel`, { method: "POST", body: "{}" });
  toast("Đã hủy lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

/* Nút thao tác theo trạng thái slot. Slot đang tạm giữ (CT-09, AC-03.4) chỉ có thể
   hủy vì bác sĩ bận: lượt chờ của bệnh nhân được hoàn trả với ưu tiên cao. */
const SLOT_ACTIONS = {
  available: { next: "booked", label: "Chặn giờ", className: "btn--quiet" },
  booked: { next: "available", label: "Mở lại", className: "btn--quiet" },
  unavailable: { next: "available", label: "Mở lại", className: "btn--quiet" },
  reserved: { next: "unavailable", label: "Hủy slot (bác sĩ bận)", className: "btn--danger" },
};

const SLOT_TOASTS = {
  available: "Đã mở lại khung giờ",
  booked: "Đã chặn khung giờ",
  unavailable: "Đã hủy slot, lượt chờ của bệnh nhân được hoàn trả với ưu tiên cao",
};

function slotAction(slot) {
  const action = SLOT_ACTIONS[slot.status] || SLOT_ACTIONS.booked;
  return `
    <button
      class="btn ${action.className} btn--sm"
      data-toggle-slot="${escapeHtml(slot.id)}"
      data-status="${action.next}"
    >
      ${action.label}
    </button>
  `;
}

export async function loadManageSlots() {
  if (state.user.role !== "staff") return;

  const date = el("staffDate").value;
  const slots = await api(`/api/slots${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  updateMetric(
    "availableSlotMetric",
    slots.filter((slot) => slot.status === "available").length,
  );

  const list = el("manageSlots");
  renderRail(list, slots, {
    emptyText: "Chưa có khung giờ nào cho ngày này. Thêm một khung giờ ở trên.",
    row: (slot) => ({
      state: slot.status === "available" ? "is-open" : "is-taken",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(slot.doctorName)}</span>
          <span class="rail-meta">Phòng ${escapeHtml(slot.room)} · ${escapeHtml(slot.specialization)}</span>
        </span>
        <span class="rail-actions">
          ${slotChip(slot.status)}
          ${slotAction(slot)}
        </span>
      `,
    }),
  });

  onClick(list, "[data-toggle-slot]", (button) =>
    updateSlot(Number(button.dataset.toggleSlot), { status: button.dataset.status }),
  );
}

export async function createSlot(event) {
  event.preventDefault();
  await api("/api/slots", {
    method: "POST",
    body: JSON.stringify({
      doctorId: Number(el("slotDoctor").value),
      date: el("newSlotDate").value,
      startTime: el("newSlotStart").value,
      endTime: el("newSlotEnd").value,
    }),
  });
  toast("Đã thêm khung giờ");
  await loadManageSlots();
}

export async function updateSlot(id, changes) {
  const updated = await api(`/api/slots/${id}`, { method: "PUT", body: JSON.stringify(changes) });
  // CT-06: mở lại slot có thể được ghép ngay cho người trong danh sách chờ.
  toast(
    updated && updated.status === "reserved"
      ? "Đã mở lại, slot được tạm giữ cho bệnh nhân trong danh sách chờ"
      : SLOT_TOASTS[changes.status] || "Đã cập nhật khung giờ",
  );
  await loadManageSlots();
}

/* ── T034 / US-08: lễ tân xem danh sách chờ và hủy hộ ─────────────────── */

const WAIT_STATUS = {
  waiting: '<span class="chip chip--pending">Đang chờ</span>',
  notified: '<span class="chip chip--open">Đã đẩy lịch, chờ trả lời</span>',
};

export function renderStaffWaitingFilter() {
  el("staffWaitingSpecialization").innerHTML = [
    '<option value="">Tất cả chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
}

/* AC-01.4 / US-07: form đăng ký chờ hộ. Danh sách bệnh nhân lấy từ /api/demo-users. */
export async function renderStaffWaitForm() {
  el("staffWaitSpecialization").innerHTML = [
    '<option value="">Chọn chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
  el("staffWaitDoctor").innerHTML = '<option value="">Chọn chuyên khoa trước</option>';
  el("staffWaitDate").value = today();
  el("staffWaitDate").min = today();
  el("staffWaitOnlyDoctor").checked = false;
  el("staffWaitUrgent").checked = false;
  el("staffWaitDoctorField").classList.add("hidden");
  el("staffWaitResult").className = "wait-result hidden";

  const users = await api("/api/demo-users");
  el("staffWaitPatient").innerHTML = [
    '<option value="">Chọn bệnh nhân</option>',
    ...users
      .filter((user) => user.role === "patient")
      .map((user) => `<option value="${escapeHtml(user.patientId)}">${escapeHtml(user.name)}</option>`),
  ].join("");
}

async function loadStaffWaitDoctors() {
  const specializationId = el("staffWaitSpecialization").value;
  if (!specializationId) {
    el("staffWaitDoctor").innerHTML = '<option value="">Chọn chuyên khoa trước</option>';
    return;
  }
  const doctors = await api(`/api/doctors?specializationId=${encodeURIComponent(specializationId)}`);
  el("staffWaitDoctor").innerHTML = [
    '<option value="">Chọn bác sĩ</option>',
    ...doctors.map((doctor) => `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)}</option>`),
  ].join("");
}

async function submitStaffWait(event) {
  event.preventDefault();
  // Gửi đúng những gì nhân viên chọn; máy chủ quyết định lỗi (thiếu patientId, trùng lượt...).
  const body = { priority: el("staffWaitUrgent").checked ? "urgent" : "normal" };
  if (el("staffWaitPatient").value) body.patientId = Number(el("staffWaitPatient").value);
  if (el("staffWaitSpecialization").value) body.specializationId = Number(el("staffWaitSpecialization").value);
  if (el("staffWaitDate").value) body.desiredDate = el("staffWaitDate").value;
  if (el("staffWaitOnlyDoctor").checked) {
    body.anyDoctor = false;
    if (el("staffWaitDoctor").value) body.doctorId = Number(el("staffWaitDoctor").value);
  }

  const response = await fetch("/api/waiting-list", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Demo-User-Id": String(state.user.id) },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  const box = el("staffWaitResult");
  box.className = `wait-result ${response.ok ? "is-ok" : "is-bad"}`;
  const code = payload.code ? ` · <code>${escapeHtml(payload.code)}</code>` : "";
  box.innerHTML = `
    <strong>${response.ok ? "Thành công" : "Bị từ chối"} · HTTP ${response.status}${code}</strong>
    <span>${escapeHtml(response.ok ? payload.message : payload.error || "Có lỗi xảy ra")}</span>
  `;
  if (response.ok) {
    await loadStaffWaitingList();
    window.dispatchEvent(new CustomEvent("medbook:reload"));
  }
}

export function bindStaffWaitForm(guard) {
  el("staffWaitForm").addEventListener("submit", guard(submitStaffWait));
  el("staffWaitSpecialization").addEventListener("change", guard(loadStaffWaitDoctors));
  el("staffWaitOnlyDoctor").addEventListener("change", () =>
    el("staffWaitDoctorField").classList.toggle("hidden", !el("staffWaitOnlyDoctor").checked),
  );
}

export async function loadStaffWaitingList() {
  if (!state.user || state.user.role !== "staff") return;

  const specializationId = el("staffWaitingSpecialization").value;
  const entries = await api(
    `/api/waiting-list${specializationId ? `?specializationId=${encodeURIComponent(specializationId)}` : ""}`,
  );

  const list = el("staffWaitingList");
  list.innerHTML = entries.length
    ? entries
        .map(
          (item, index) => `
            <article class="wait-item">
              <span class="doctor-mono" aria-hidden="true">${index + 1}</span>
              <div class="doctor-main">
                <span class="doctor-name">${escapeHtml(item.patientName)}</span>
                <p class="doctor-meta">
                  ${escapeHtml(item.specialization)}
                  · ${item.anyDoctor ? "Bác sĩ bất kỳ" : `Chỉ ${escapeHtml(item.doctorName)}`}
                  · Muốn khám ${escapeHtml(item.desiredDate || "bất kỳ ngày")}
                  · Đăng ký ${escapeHtml(item.createdAt)}
                  ${
                    item.status === "notified"
                      ? `<br />Đã đẩy lịch: ${escapeHtml(item.offerDoctorName)} · ${escapeHtml(item.offerDate)} ${escapeHtml(item.offerStartTime)} · hết hạn ${escapeHtml(item.expiresAt)}`
                      : ""
                  }
                </p>
              </div>
              ${item.priority === "urgent" ? '<span class="chip chip--busy">Khẩn</span>' : ""}
              ${WAIT_STATUS[item.status] || escapeHtml(item.status)}
              ${
                item.status === "notified"
                  ? `<button class="btn btn--primary btn--sm" data-staff-accept-offer="${escapeHtml(item.id)}">Nhận hộ</button>`
                  : ""
              }
              <button class="btn btn--danger btn--sm" data-staff-cancel-wait="${escapeHtml(item.id)}">Hủy hộ</button>
            </article>
          `,
        )
        .join("")
    : '<p class="empty">Không có ai trong danh sách chờ.</p>';

  // T036: bệnh nhân đồng ý qua điện thoại thì lễ tân nhận lịch hộ.
  onClick(list, "[data-staff-accept-offer]", async (button) => {
    await api(`/api/waiting-list/${button.dataset.staffAcceptOffer}/accept`, {
      method: "POST",
      body: JSON.stringify({ type: "in_person" }),
    });
    toast("Đã nhận lịch hộ bệnh nhân");
    window.dispatchEvent(new CustomEvent("medbook:reload"));
  });

  onClick(list, "[data-staff-cancel-wait]", async (button) => {
    await api(`/api/waiting-list/${button.dataset.staffCancelWait}`, { method: "DELETE" });
    toast("Đã hủy lượt chờ");
    window.dispatchEvent(new CustomEvent("medbook:reload"));
  });
}
