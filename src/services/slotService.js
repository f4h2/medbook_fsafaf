const { getClient } = require("../db/pool");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const waitingListRepository = require("../repositories/waitingListRepository");
const { matchSlot } = require("../domain/slotMatching");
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

async function createSlot({ doctorId, date, startTime, endTime }) {
  const created = await slotRepository.createSlot({
    doctorId: toInt(required(doctorId, "doctorId")),
    date: required(date, "date"),
    startTime: required(startTime, "startTime"),
    endTime: required(endTime, "endTime"),
    status: "available",
  });

  // CT-06: slot mới là slot trống phát sinh -> ghép ngay nếu có người chờ phù hợp.
  await withTransaction((client) => matchSlot(client, created.id));
  return slotRepository.findDetailedById(created.id);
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

      // CT-06: slot vừa được mở lại -> ghép cho người chờ phù hợp.
      if (normalizedStatus === "available" && slot.status !== "available") {
        await matchSlot(client, slotId);
      }
    });
  }

  const updated = await slotRepository.updateSlot({ id: slotId, startTime, endTime });
  if (!updated) throw httpError(404, "Không tìm thấy khung giờ");
  return updated;
}

module.exports = { listManageableSlots, createSlot, updateSlot };
