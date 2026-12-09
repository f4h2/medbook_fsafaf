const { getClient } = require("../db/pool");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const waitingListRepository = require("../repositories/waitingListRepository");
const { matchSlot, matchEntry } = require("../domain/slotMatching");
const { toInt, required } = require("../utils/validate");
const { httpError } = require("../errors");

// CT-05: staff được đặt 'unavailable' (bác sĩ bận). 'reserved' chỉ do hệ thống ghép nối đặt.
const STAFF_STATUSES = ["available", "booked", "unavailable"];

function normalizeStatus(status) {
  if (!status) return undefined;
  if (!STAFF_STATUSES.includes(status)) {
    throw httpError(400, "Trạng thái slot không hợp lệ");
  }
  return status;
}

async function withTransaction(work) {
  const client = await getClient();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function listManageableSlots({ date }) {
  return slotRepository.listAllUpcoming({ date });
}

// T035: giờ kết thúc phải sau giờ bắt đầu và không chồng slot khác của cùng bác sĩ.
async function assertNoOverlap(client, { doctorId, date, startTime, endTime, excludeId }) {
  if (String(endTime) <= String(startTime)) {
    throw httpError(400, "Giờ kết thúc phải sau giờ bắt đầu");
  }
  const overlap = await slotRepository.findOverlapping(client, { doctorId, date, startTime, endTime, excludeId });
  if (overlap) {
    throw httpError(
      409,
      `Bác sĩ đã có khung giờ trùng thời gian này (${overlap.startTime}–${overlap.endTime})`,
      "SLOT_OVERLAP",
    );
  }
}

function normalizeTime(value) {
  // "8:00" / "08:00" / "08:00:00" -> "08:00" để so sánh chuỗi đúng thứ tự.
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value));
  if (!match) throw httpError(400, "Giờ không hợp lệ");
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

async function createSlot({ doctorId, date, startTime, endTime }) {
  const normalizedDoctorId = toInt(required(doctorId, "doctorId"));
  const normalizedDate = required(date, "date");
  const normalizedStart = normalizeTime(required(startTime, "startTime"));
  const normalizedEnd = normalizeTime(required(endTime, "endTime"));

  const slotId = await withTransaction(async (client) => {
    if (!(await slotRepository.lockDoctor(client, normalizedDoctorId))) {
      throw httpError(404, "Không tìm thấy bác sĩ");
    }
    await assertNoOverlap(client, {
      doctorId: normalizedDoctorId,
      date: normalizedDate,
      startTime: normalizedStart,
      endTime: normalizedEnd,
    });
    const created = await slotRepository.insertSlot(client, {
      doctorId: normalizedDoctorId,
      date: normalizedDate,
      startTime: normalizedStart,
      endTime: normalizedEnd,
    });
    // CT-06: slot mới là slot trống phát sinh -> ghép ngay nếu có người chờ phù hợp.
    await matchSlot(client, created.id);
    return created.id;
  });

  return slotRepository.findDetailedById(slotId);
}

async function updateSlot({ id, startTime, endTime, status }) {
  const slotId = toInt(id);
  const normalizedStatus = normalizeStatus(status);

  // Mở lại slot đang có lịch hẹn sẽ khiến slots.status lệch với appointments,
  // và người đặt tiếp theo va vào unique index rồi nhận lỗi 500 khó hiểu.
  if (normalizedStatus === "available") {
    const active = await appointmentRepository.countActiveBySlot(slotId);
    if (active > 0) {
      throw httpError(409, "Không thể mở lại khung giờ đang có lịch hẹn");
    }
  }

  if (normalizedStatus) {
    await withTransaction(async (client) => {
      // Khóa lượt chờ trước rồi mới khóa slot, cùng thứ tự với luồng chấp nhận đề xuất
      // để tránh deadlock.
      const offer = await waitingListRepository.findNotifiedBySlotForUpdate(client, slotId);
      const slot = await slotRepository.findForUpdate(client, slotId);
      if (!slot) throw httpError(404, "Không tìm thấy khung giờ");

      if (slot.status === "reserved" && normalizedStatus === "available") {
        throw httpError(409, "Khung giờ đang được tạm giữ cho bệnh nhân trong danh sách chờ");
      }

      // CT-09 / AC-03.4, BR-WL-08: bác sĩ bận khi slot đang tạm giữ -> hủy đề xuất,
      // hoàn trả lượt chờ về 'waiting' với ưu tiên cao.
      if (slot.status === "reserved" && offer) {
        await waitingListRepository.restoreToWaiting(client, offer.id);
      }

      await slotRepository.updateStatus(client, slotId, normalizedStatus);

      // T031: lượt vừa được hoàn trả thử ngay slot trống khác phù hợp.
      if (slot.status === "reserved" && offer) {
        await matchEntry(client, offer.id);
      }

      // CT-06: slot vừa được mở lại -> ghép cho người chờ phù hợp.
      if (normalizedStatus === "available" && slot.status !== "available") {
        await matchSlot(client, slotId);
      }
    });
  }

  if (startTime || endTime) {
    await withTransaction(async (client) => {
      const current = await slotRepository.findById(client, slotId);
      if (!current) throw httpError(404, "Không tìm thấy khung giờ");
      await slotRepository.lockDoctor(client, current.doctor_id);
      const nextStart = normalizeTime(startTime || current.start_time);
      const nextEnd = normalizeTime(endTime || current.end_time);
      await assertNoOverlap(client, {
        doctorId: current.doctor_id,
        date: current.date,
        startTime: nextStart,
        endTime: nextEnd,
        excludeId: slotId,
      });
      await slotRepository.updateTimes(client, { id: slotId, startTime: nextStart, endTime: nextEnd });
    });
  }

  const updated = await slotRepository.findDetailedById(slotId);
  if (!updated) throw httpError(404, "Không tìm thấy khung giờ");
  return updated;
}

module.exports = { listManageableSlots, createSlot, updateSlot };
