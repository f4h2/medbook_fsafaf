import { state, labels } from "../state.js";
import { api, el, escapeHtml, toast, updateMetric } from "../api.js";
import {
  appointmentChip,
  empty,
  monogram,
  onClick,
  renderRail,
} from "../ui.js";
import { prefillWaitingForm } from "./waitingList.js";

export async function loadSpecializations() {
  state.specializations = await api("/api/specializations");
  el("specializationFilter").innerHTML = [
    '<option value="">Tất cả chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
}

export async function loadDoctors() {
  const params = new URLSearchParams();
  if (el("specializationFilter").value) {
    params.set("specializationId", el("specializationFilter").value);
  }
  if (el("doctorSearch").value.trim()) params.set("q", el("doctorSearch").value.trim());

  state.doctors = await api(`/api/doctors?${params.toString()}`);
  updateMetric("doctorMetric", state.doctors.length);
  updateMetric("staffDoctorMetric", state.doctors.length);
  updateMetric(
    "patientSlotMetric",
    state.doctors.reduce((sum, doctor) => sum + Number(doctor.availableSlots || 0), 0),
  );

  const list = el("doctorList");
  list.innerHTML = state.doctors.length
    ? state.doctors
        .map((doctor) => {
          const free = Number(doctor.availableSlots || 0);
          return `
            <article class="doctor">
              <span class="doctor-mono" aria-hidden="true">${escapeHtml(monogram(doctor.name))}</span>
              <div class="doctor-main">
                <span class="doctor-name">${escapeHtml(doctor.name)}</span>
                <p class="doctor-meta">${escapeHtml(doctor.specialization)} · Phòng ${escapeHtml(doctor.room)}</p>
              </div>
              <p class="doctor-slots num ${free ? "" : "is-empty"}">
                <b>${escapeHtml(free)}</b>giờ trống
              </p>
              <button class="btn btn--quiet btn--sm" data-doctor="${escapeHtml(doctor.id)}">
                Xem giờ
              </button>
              <button class="btn btn--ghost btn--sm" data-wait-doctor="${escapeHtml(doctor.id)}"
                data-wait-specialization="${escapeHtml(doctor.specializationId)}"
                title="Đăng ký danh sách chờ, chỉ khám đúng bác sĩ này">
                Chờ
              </button>
            </article>
          `;
        })
        .join("")
    : empty("Không có bác sĩ nào khớp bộ lọc hiện tại.");

  onClick(list, "[data-doctor]", (button) => loadSlots(Number(button.dataset.doctor)));
  if (state.user && state.user.role === "patient" && !state.selectedDoctorId) await loadSlots(null);
  onClick(list, "[data-wait-doctor]", (button) =>
    prefillWaitingForm({
      specializationId: Number(button.dataset.waitSpecialization),
      doctorId: Number(button.dataset.waitDoctor),
    }),
  );
}

/* Khung giờ trống: mặc định hiện TẤT CẢ slot trống của mọi bác sĩ đang hiển thị ở danh sách
   bên trái (đã lọc theo chuyên khoa / tên), mọi ngày sắp tới. Bấm "Xem giờ" để xem riêng một
   bác sĩ; bấm "Tất cả bác sĩ" để quay lại. Ô ngày để trống = mọi ngày. */
export async function loadSlots(doctorId = state.selectedDoctorId) {
  state.selectedDoctorId = doctorId || null;
  const date = el("slotDate").value;

  let slots;
  if (state.selectedDoctorId) {
    slots = await api(
      `/api/doctors/${state.selectedDoctorId}/slots${date ? `?date=${encodeURIComponent(date)}` : ""}`,
    );
  } else {
    const visibleDoctors = new Set(state.doctors.map((doctor) => doctor.id));
    slots = (await api("/api/slots/available")).filter(
      (slot) => visibleDoctors.has(slot.doctorId) && (!date || slot.date === date),
    );
  }

  const doctor = state.doctors.find((item) => item.id === state.selectedDoctorId);
  const when = date ? ` · ngày ${date}` : " · mọi ngày";
  el("slotHint").textContent = doctor
    ? `${doctor.name} · ${doctor.specialization} · Phòng ${doctor.room}${when} · ${slots.length} khung giờ trống`
    : `Tất cả bác sĩ đang hiển thị${when} · ${slots.length} khung giờ trống`;
  el("showAllSlots").classList.toggle("hidden", !doctor);

  const list = el("slotList");
  renderRail(list, slots, {
    emptyText: doctor
      ? "Bác sĩ này không còn giờ trống cho lựa chọn hiện tại. Bạn có thể bấm \"Chờ\" để vào danh sách chờ."
      : "Không còn khung giờ trống nào khớp bộ lọc. Hãy đăng ký danh sách chờ bên dưới.",
    row: (slot) => ({
      state: "is-open",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(slot.doctorName)}</span>
          <span class="rail-meta">${escapeHtml(slot.specialization)} · Phòng ${escapeHtml(slot.room)}</span>
        </span>
        <span class="rail-actions">
          <button class="btn btn--primary btn--sm" data-book="${escapeHtml(slot.id)}">Giữ chỗ</button>
        </span>
      `,
    }),
  });

  onClick(list, "[data-book]", (button) => bookAppointment(Number(button.dataset.book)));
}

export async function bookAppointment(slotId) {
  await api("/api/appointments", {
    method: "POST",
    body: JSON.stringify({ slotId, type: el("appointmentType").value }),
  });
  toast("Đã giữ chỗ, chờ nhân viên xác nhận");
  await Promise.all([loadSlots(), loadMyAppointments(), loadDoctors()]);
}

export async function loadMyAppointments() {
  if (state.user.role !== "patient") return;

  const appointments = await api("/api/my-appointments");
  updateMetric(
    "myAppointmentMetric",
    appointments.filter((item) => item.status !== "cancelled").length,
  );

  const list = el("myAppointments");
  renderRail(list, appointments, {
    emptyText: "Bạn chưa có lịch hẹn nào. Chọn một bác sĩ để bắt đầu.",
    row: (item) => ({
      state:
        item.status === "cancelled"
          ? "is-off"
          : item.status === "confirmed"
            ? "is-done"
            : "is-pending",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(item.doctorName)}</span>
          <span class="rail-meta">
            ${escapeHtml(item.specialization)} · Phòng ${escapeHtml(item.room)} · ${escapeHtml(labels[item.type])}
          </span>
        </span>
        <span class="rail-actions">
          ${appointmentChip(item.status)}
          ${
            item.status === "cancelled"
              ? ""
              : `<button class="btn btn--danger btn--sm" data-cancel="${escapeHtml(item.id)}">Hủy</button>`
          }
        </span>
      `,
    }),
  });

  onClick(list, "[data-cancel]", (button) => cancelAppointment(Number(button.dataset.cancel)));
}

export async function cancelAppointment(id) {
  await api(`/api/appointments/${id}/cancel`, { method: "POST", body: "{}" });
  toast("Đã hủy lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}
