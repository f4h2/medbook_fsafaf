import { state } from "./state.js";
import { el, roleLabel, today, toast } from "./api.js";
import { empty as emptyState } from "./ui.js";
import {
  fillLoginFromQuickAccount,
  loadUsers,
  login,
  restoreSession,
  showLogin,
} from "./views/login.js";
import {
  loadDoctors,
  loadMyAppointments,
  loadSlots,
  loadSpecializations,
} from "./views/patient.js";
import {
  createSlot,
  loadManageSlots,
  bindStaffWaitForm,
  loadStaffWaitingList,
  renderStaffWaitForm,
  renderStaffWaitingFilter,
  renderSlotDoctorOptions,
  loadStaffAppointments,
} from "./views/staff.js";
import {
  bindWaitingEvents,
  loadMyWaitingList,
  renderWaitingForm,
} from "./views/waitingList.js";

/* ─────────────────────────────  Giao diện sáng / tối  ───────────────────────────── */

function syncThemeButton(theme) {
  const dark = theme === "dark";
  el("themeLabel").textContent = dark ? "Giao diện sáng" : "Giao diện tối";
  el("themeToggle").setAttribute("aria-pressed", String(dark));
}

/** Mặc định là giao diện sáng; chỉ chuyển tối khi người dùng tự chọn. */
function activeTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function toggleTheme() {
  const next = activeTheme() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("medbookTheme", next);
  syncThemeButton(next);
}

/* ─────────────────────────────  Khung ứng dụng  ───────────────────────────── */

const NAV = {
  patient: [
    ["patientView", "Tổng quan"],
    ["doctorList", "Tìm bác sĩ"],
    ["myAppointments", "Lịch của tôi"],
    ["waitingPanel", "Danh sách chờ"],
  ],
  staff: [
    ["staffView", "Tổng quan"],
    ["staffAppointments", "Lịch hẹn"],
    ["manageSlots", "Lịch làm việc"],
    ["staffWaitingPanel", "Danh sách chờ"],
  ],
};

function renderNav() {
  const nav = el("nav");
  nav.innerHTML = NAV[state.user.role]
    .map(
      ([target, label], index) =>
        `<button type="button" class="${index === 0 ? "active" : ""}" data-scroll="${target}">${label}</button>`,
    )
    .join("");

  nav.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      el(button.dataset.scroll).scrollIntoView({ behavior: "smooth", block: "start" });
      nav.querySelectorAll("button").forEach((node) => node.classList.remove("active"));
      button.classList.add("active");
    });
  });
}

function renderUserShell() {
  const patient = state.user.role === "patient";
  el("currentName").textContent = state.user.name;
  el("currentUser").textContent = state.user.email;
  el("roleBadge").textContent = roleLabel(state.user.role);
  el("pageTitle").textContent = patient ? "Đặt lịch khám" : "Điều phối trong ngày";
  el("patientView").classList.toggle("hidden", !patient);
  el("staffView").classList.toggle("hidden", patient);
  renderNav();
}

async function loadAll() {
  el("apiStatus").textContent = "Đang đồng bộ";
  if (state.user.role === "patient") {
    await Promise.all([loadDoctors(), loadMyAppointments(), loadMyWaitingList()]);
  } else {
    await Promise.all([loadStaffAppointments(), loadManageSlots(), loadStaffWaitingList()]);
  }
  el("apiStatus").textContent = "Đã kết nối";
}

async function loadAfterLogin() {
  renderUserShell();
  if (state.user.role === "patient") {
    el("slotList").innerHTML = emptyState("Đang tải khung giờ trống…");
  }
  await loadSpecializations();
  if (state.user.role === "patient") renderWaitingForm();
  else {
    renderStaffWaitingFilter();
    await renderStaffWaitForm();
  }
  await loadDoctors();
  renderSlotDoctorOptions();
  await loadAll();
}

/* Mọi handler đều đi qua đây để lỗi API hiện thành toast thay vì im lặng. */
function guard(handler) {
  return async (event) => {
    try {
      await handler(event);
    } catch (error) {
      toast(error.message);
    }
  };
}

/* Nút "Tải lại": khóa nút trong lúc tải và báo kết quả, để người dùng thấy nút đã chạy
   kể cả khi dữ liệu không đổi. */
function reloadButton(id, handler) {
  const button = el(id);
  const label = button.textContent;
  button.addEventListener("click", async (event) => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Đang tải…";
    try {
      await handler(event);
      toast("Đã tải lại");
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}

function bindEvents() {
  el("quickAccount").addEventListener("change", fillLoginFromQuickAccount);
  el("loginForm").addEventListener("submit", guard((event) => login(event, loadAfterLogin)));
  el("logoutBtn").addEventListener("click", showLogin);
  el("themeToggle").addEventListener("click", toggleTheme);

  el("searchDoctorsBtn").addEventListener("click", guard(loadDoctors));
  el("specializationFilter").addEventListener("change", guard(loadDoctors));
  el("doctorSearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") guard(loadDoctors)(event);
  });
  el("slotDate").addEventListener("change", guard(() => loadSlots()));
  el("clearSlotDate").addEventListener(
    "click",
    guard(() => {
      el("slotDate").value = "";
      return loadSlots();
    }),
  );
  el("showAllSlots").addEventListener("click", guard(() => loadSlots(null)));
  reloadButton("refreshMyAppointments", loadMyAppointments);

  el("staffDate").addEventListener("change", guard(loadAll));
  el("loadStaffAppointments").addEventListener("click", guard(loadStaffAppointments));
  reloadButton("refreshManageSlots", loadManageSlots);
  el("slotForm").addEventListener("submit", guard(createSlot));

  bindWaitingEvents(guard);
  bindStaffWaitForm(guard);
  el("staffShowCancelled").addEventListener("change", guard(loadStaffAppointments));
  el("staffWaitingSpecialization").addEventListener("change", guard(loadStaffWaitingList));
  reloadButton("refreshStaffWaiting", loadStaffWaitingList);
  reloadButton("refreshMyWaiting", loadMyWaitingList);

  window.addEventListener("medbook:reload", guard(loadAll));
}

/* T033/T034: tự làm mới định kỳ để bệnh nhân nhận thông báo đề xuất và lễ tân thấy
   thay đổi mà không phải bấm "Tải lại". Lỗi mạng tạm thời được bỏ qua. */
const POLL_MS = 15000;

async function poll() {
  if (!state.user) return;
  try {
    if (state.user.role === "patient") {
      await Promise.all([loadMyWaitingList(), loadMyAppointments()]);
    } else {
      await Promise.all([loadStaffAppointments(), loadManageSlots(), loadStaffWaitingList()]);
    }
  } catch {
    /* thử lại ở lượt sau */
  }
}

async function boot() {
  try {
    el("slotDate").value = ""; // mặc định hiện lịch trống của mọi ngày
    el("staffDate").value = today();
    el("newSlotDate").value = today();
    syncThemeButton(activeTheme());

    await loadUsers();
    bindEvents();

    window.setInterval(poll, POLL_MS);

    if (await restoreSession()) {
      await loadAfterLogin();
    } else {
      showLogin();
    }
  } catch (error) {
    toast(error.message);
  }
}

boot();
