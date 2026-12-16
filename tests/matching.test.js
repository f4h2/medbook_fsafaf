// Ghép nối slot trống và phản hồi đề xuất — bảng US-02, US-03 của spec tuần 2
// (AC-02.1 → AC-02.4, AC-03.1 → AC-03.5; BR-WL-03, 04, 05, 06, 07, 08).
// CT-05 trạng thái slot, CT-06 ghép nối, CT-07 chấp nhận/từ chối, CT-08 quét quá hạn,
// CT-09 bác sĩ hủy slot đang tạm giữ. Test qua HTTP với PostgreSQL thật, không mock.
const test = require("node:test");
const assert = require("node:assert/strict");
const { app, migrateAndSeed, pool } = require("../server");
const waitingListService = require("../src/services/waitingListService");

// Theo seed: user 1 -> bệnh nhân 1, user 3 -> bệnh nhân 2, user 4 -> bệnh nhân 3,
// user 6 -> bệnh nhân 5, user 2 = staff.
// Tim mạch (chuyên khoa 1): bác sĩ 1 có slot 3 (ngày mai 09:00–09:30), bác sĩ 4 có slot 8.
// Da liễu (chuyên khoa 2): bác sĩ 2.
const AN = 1; // bệnh nhân 1
const LINH = 3; // bệnh nhân 2
const HUY = 4; // bệnh nhân 3
const NAM = 6; // bệnh nhân 5 — dùng để đặt rồi hủy lịch, tạo slot trống
const STAFF = 2;
const SLOT_DR1_TOMORROW = 3;
const SLOT_DR4_TOMORROW = 8;
const OFFER_GONE = "Đề xuất đã hết hạn hoặc không còn khả dụng";

let server;
let baseUrl;
let DAY; // ngày của các slot mẫu "ngày mai" (slot 3, 8; Da liễu slot 5)

async function call(method, path, userId, body) {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(userId ? { "X-Demo-User-Id": String(userId) } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, body: await response.json() };
}

async function join(userId, payload = {}) {
  const { response, body } = await call("POST", "/waiting-list", userId, { specializationId: 1, desiredDate: DAY, ...payload });
  assert.equal(response.status, 201, JSON.stringify(body));
  return body.data;
}

/** Slot vừa được giải phóng do người đã đặt hủy lịch (AC-02.1). */
async function freeSlotByCancellation(slotId) {
  const { appointmentId, userId } = occupied.get(slotId);
  const cancelled = await call("POST", `/appointments/${appointmentId}/cancel`, userId, {});
  assert.equal(cancelled.response.status, 200, JSON.stringify(cancelled.body));
}

async function entry(id) {
  const result = await pool.query(
    "select status, priority, reserved_slot_id, expires_at, notified_at from waiting_list where id = $1",
    [id],
  );
  return result.rows[0];
}

async function slotStatus(slotId) {
  const result = await pool.query("select status from slots where id = $1", [slotId]);
  return result.rows[0].status;
}

async function tomorrow() {
  const result = await pool.query("select to_char(current_date + 1, 'YYYY-MM-DD') as day");
  return result.rows[0].day;
}

test.before(async () => {
  await migrateAndSeed({ reset: true });
  DAY = (await pool.query("select to_char(date, 'YYYY-MM-DD') as day from slots where id = 3")).rows[0].day;
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

const occupied = new Map(); // slotId -> { appointmentId, userId }

test.beforeEach(async () => {
  await migrateAndSeed({ reset: true });
  // Given: Tim mạch đã kín lịch — 2 slot ngày mai có người đặt, slot hôm nay bị chặn.
  await pool.query("update slots set status = 'unavailable' where id = 1");
  occupied.clear();
  for (const [slotId, userId] of [
    [SLOT_DR1_TOMORROW, NAM],
    [SLOT_DR4_TOMORROW, HUY],
  ]) {
    const booked = await call("POST", "/appointments", userId, { slotId });
    assert.equal(booked.response.status, 201, JSON.stringify(booked.body));
    occupied.set(slotId, { appointmentId: booked.body.data.id, userId });
  }
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await pool.end();
});

// ───────────── CT-06: ghép nối (AC-02.x) ─────────────

test("AC-02.1: slot vừa trống được tạm giữ cho ca urgent trước ca normal, hạn 15 phút", async () => {
  const an = await join(AN); // normal, đăng ký trước
  const linh = await join(STAFF, { patientId: 2, priority: "urgent" }); // urgent, đăng ký sau

  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
  const offered = await entry(linh.id);
  assert.equal(offered.status, "notified");
  assert.equal(offered.reserved_slot_id, SLOT_DR1_TOMORROW);
  const minutes = (offered.expires_at - offered.notified_at) / 60000;
  assert.equal(Math.round(minutes), 15);
  assert.equal((await entry(an.id)).status, "waiting");
});

test("AC-02.2: cùng mức normal thì người đăng ký trước được chọn (FIFO)", async () => {
  const first = await join(LINH);
  const second = await join(AN);
  await pool.query("update waiting_list set created_at = now() - interval '2 hours' where id = $1", [first.id]);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [second.id]);

  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(first.id)).status, "notified");
  assert.equal((await entry(second.id)).status, "waiting");
});

test("AC-02.3: bỏ qua người trùng lịch ở khoa khác (SCHEDULE_CONFLICT), chọn người kế tiếp", async () => {
  // An có lịch Da liễu ngày mai 09:00–09:30, trùng đúng giờ slot 3 của Tim mạch.
  const created = await call("POST", "/slots", STAFF, {
    doctorId: 2,
    date: await tomorrow(),
    startTime: "09:00",
    endTime: "09:30",
  });
  assert.equal(created.response.status, 201);
  const booked = await call("POST", "/appointments", AN, { slotId: created.body.data.id });
  assert.equal(booked.response.status, 201);

  const an = await join(AN);
  const linh = await join(LINH);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [an.id]);

  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(an.id)).status, "waiting", "người trùng lịch giữ nguyên waiting");
  assert.equal((await entry(linh.id)).status, "notified");
});

test("AC-02.4: không ai chờ thì slot giữ available và đặt tự do được", async () => {
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");
  const available = await call("GET", "/slots/available", AN);
  assert.ok(available.body.data.some((slot) => slot.id === SLOT_DR1_TOMORROW));
});

test("BR-WL-02: lượt chờ chỉ định bác sĩ chỉ được ghép với slot của đúng bác sĩ đó", async () => {
  const an = await join(AN, { anyDoctor: false, doctorId: 4 });

  await freeSlotByCancellation(SLOT_DR1_TOMORROW); // slot của bác sĩ 1
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");
  assert.equal((await entry(an.id)).status, "waiting");

  await freeSlotByCancellation(SLOT_DR4_TOMORROW); // slot của bác sĩ 4
  assert.equal(await slotStatus(SLOT_DR4_TOMORROW), "reserved");
  assert.equal((await entry(an.id)).reserved_slot_id, SLOT_DR4_TOMORROW);
});

test("CT-06: staff tạo slot mới hoặc mở lại slot cũng kích hoạt ghép nối", async () => {
  const an = await join(AN);
  const created = await call("POST", "/slots", STAFF, {
    doctorId: 1,
    date: await tomorrow(),
    startTime: "11:00",
    endTime: "11:30",
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.data.status, "reserved");
  assert.equal((await entry(an.id)).reserved_slot_id, created.body.data.id);

  const linh = await join(LINH);
  // Slot 8 bị chặn (không còn lịch hẹn) rồi được mở lại.
  await pool.query("update appointments set status = 'cancelled' where slot_id = $1", [SLOT_DR4_TOMORROW]);
  const reopened = await call("PUT", `/slots/${SLOT_DR4_TOMORROW}`, STAFF, { status: "available" });
  assert.equal(reopened.response.status, 200);
  assert.equal(reopened.body.data.status, "reserved");
  assert.equal((await entry(linh.id)).reserved_slot_id, SLOT_DR4_TOMORROW);
});

test("US-05: slot đã qua giờ không được ghép", async () => {
  await join(AN);
  const created = await call("POST", "/slots", STAFF, {
    doctorId: 1,
    date: "2000-01-01",
    startTime: "09:00",
    endTime: "09:30",
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.data.status, "available");
});

test("US-11 (đồng thời): 2 slot cùng trống một lúc, 1 người chờ -> chỉ 1 slot được tạm giữ", async () => {
  const an = await join(AN);

  await Promise.all([
    freeSlotByCancellation(SLOT_DR1_TOMORROW),
    freeSlotByCancellation(SLOT_DR4_TOMORROW),
  ]);

  const statuses = [await slotStatus(SLOT_DR1_TOMORROW), await slotStatus(SLOT_DR4_TOMORROW)].sort();
  assert.deepEqual(statuses, ["available", "reserved"]);
  assert.equal((await entry(an.id)).status, "notified");
});

// ───────────── T031: ghép theo lượt chờ ─────────────

test("BR-WL-12: đăng ký chờ khi chuyên khoa còn slot trống trong ngày muốn khám -> 409 SLOTS_AVAILABLE", async () => {
  // Da liễu (bác sĩ 2) còn slot 5 ngày mai.
  const { response, body } = await call("POST", "/waiting-list", AN, { specializationId: 2, desiredDate: DAY });
  assert.equal(response.status, 409);
  assert.equal(body.code, "SLOTS_AVAILABLE");
  assert.equal(body.error, "Vẫn còn slot trống phù hợp trong ngày muốn khám, vui lòng đặt lịch trực tiếp");
  assert.equal(await slotStatus(5), "available");
  const { rows } = await pool.query("select count(*)::int as n from waiting_list where specialization_id = 2");
  assert.equal(rows[0].n, 0);
});

test("T031: chỉ định bác sĩ thì chỉ được đề xuất slot của đúng bác sĩ đó", async () => {
  // Tim mạch kín: chỉ định bác sĩ 1 thì vẫn chờ dù bác sĩ khác khoa còn slot.
  const an = await join(AN, { anyDoctor: false, doctorId: 1 });
  assert.equal((await entry(an.id)).status, "waiting");
});

test("T031: sweeper ghép các lượt chờ còn sót theo thứ tự urgent → FIFO", async () => {
  const an = await join(AN);
  const linh = await join(STAFF, { patientId: 2, priority: "urgent" });
  // Slot trống xuất hiện mà không qua luồng ghép (ví dụ dữ liệu cũ trước khi nâng cấp).
  await pool.query("update appointments set status = 'cancelled' where slot_id = $1", [SLOT_DR4_TOMORROW]);
  await pool.query("update slots set status = 'available' where id = $1", [SLOT_DR4_TOMORROW]);

  assert.equal(await waitingListService.matchPendingEntries(), 1);
  assert.equal((await entry(linh.id)).reserved_slot_id, SLOT_DR4_TOMORROW);
  assert.equal((await entry(an.id)).status, "waiting");
});

// ───────────── CT-05: trạng thái slot ─────────────

test("CT-05: slot reserved không hiện công khai và không đặt trực tiếp được; staff không tự đặt reserved", async () => {
  await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const available = await call("GET", "/slots/available", LINH);
  assert.ok(!available.body.data.some((slot) => slot.id === SLOT_DR1_TOMORROW));

  const direct = await call("POST", "/appointments", LINH, { slotId: SLOT_DR1_TOMORROW });
  assert.equal(direct.response.status, 409);

  const manual = await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "reserved" });
  assert.equal(manual.response.status, 400);
});

test("CT-03: bệnh nhân thấy đề xuất kèm khung giờ, bác sĩ và thời gian còn lại", async () => {
  await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { body } = await call("GET", "/waiting-list/my", AN);
  const offer = body.data[0];
  assert.equal(offer.status, "notified");
  assert.equal(offer.reservedSlotId, SLOT_DR1_TOMORROW);
  assert.equal(offer.offerDate, await tomorrow());
  assert.equal(offer.offerStartTime, "09:00");
  assert.equal(offer.offerDoctorName, "BS. Phạm Mạnh Hùng");
  assert.ok(offer.expiresInSeconds > 890 && offer.expiresInSeconds <= 900);
});

test("CT-05: khởi động lại server (seed chạy lại) không xóa slot đang tạm giữ; vẫn chấp nhận được", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await call("PUT", `/slots/${SLOT_DR4_TOMORROW}`, STAFF, { status: "unavailable" });

  await migrateAndSeed(); // như lúc server khởi động: không reset dữ liệu

  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
  const accepted = await call("POST", `/waiting-list/${an.id}/accept`, AN, {});
  assert.equal(accepted.response.status, 200);
});

// ───────────── T035: chặn slot trùng giờ ─────────────

test("T035: không tạo được slot trùng giờ với slot khác của cùng bác sĩ", async () => {
  const day = await tomorrow();
  const exact = await call("POST", "/slots", STAFF, { doctorId: 1, date: day, startTime: "09:00", endTime: "09:30" });
  assert.equal(exact.response.status, 409);
  assert.equal(exact.body.code, "SLOT_OVERLAP");
  assert.equal(exact.body.error, "Bác sĩ đã có khung giờ trùng thời gian này (09:00–09:30)");

  const partial = await call("POST", "/slots", STAFF, { doctorId: 1, date: day, startTime: "09:15", endTime: "09:45" });
  assert.equal(partial.response.status, 409);

  const adjacent = await call("POST", "/slots", STAFF, { doctorId: 1, date: day, startTime: "09:30", endTime: "10:00" });
  assert.equal(adjacent.response.status, 201, "nối tiếp ngay sau thì không tính là trùng");

  const otherDoctor = await call("POST", "/slots", STAFF, { doctorId: 4, date: day, startTime: "09:00", endTime: "09:30" });
  assert.equal(otherDoctor.response.status, 201, "bác sĩ khác cùng giờ thì được");

  const backwards = await call("POST", "/slots", STAFF, { doctorId: 1, date: day, startTime: "11:00", endTime: "10:30" });
  assert.equal(backwards.response.status, 400);
});

test("T035 (đồng thời): bấm 'Thêm khung giờ' 5 lần cùng lúc chỉ tạo đúng 1 slot", async () => {
  const day = await tomorrow();
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      call("POST", "/slots", STAFF, { doctorId: 2, date: day, startTime: "14:00", endTime: "14:30" }),
    ),
  );
  assert.deepEqual(results.map((item) => item.response.status).sort(), [201, 409, 409, 409, 409]);
});

test("T035: đổi giờ slot sang khung đang có slot khác của cùng bác sĩ bị chặn", async () => {
  const moved = await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { startTime: "10:00", endTime: "10:30" });
  assert.equal(moved.response.status, 200);
  assert.equal(moved.body.data.startTime, "10:00");

  const created = await call("POST", "/slots", STAFF, {
    doctorId: 1, date: await tomorrow(), startTime: "11:00", endTime: "11:30",
  });
  const clash = await call("PUT", `/slots/${created.body.data.id}`, STAFF, { startTime: "10:15", endTime: "10:45" });
  assert.equal(clash.response.status, 409);
});

// ───────────── CT-07: chấp nhận / từ chối (AC-03.1, 03.2, 03.5) ─────────────

test("AC-03.1: chấp nhận đề xuất -> tạo lịch booked, slot booked, lượt chờ accepted", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { response, body } = await call("POST", `/waiting-list/${an.id}/accept`, AN, { type: "in_person" });
  assert.equal(response.status, 200);
  assert.equal(body.message, "Đặt lịch thành công từ đề xuất danh sách chờ");
  assert.equal(body.data.entry.status, "accepted");
  assert.equal(body.data.appointment.status, "booked");
  assert.equal(body.data.appointment.slotId, SLOT_DR1_TOMORROW);
  assert.equal(body.data.appointment.type, "in_person");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "booked");

  const mine = await call("GET", "/my-appointments", AN);
  assert.ok(mine.body.data.some((item) => item.slotId === SLOT_DR1_TOMORROW && item.status === "booked"));
});

test("AC-03.1 (đồng thời): 5 lần bấm chấp nhận cùng lúc chỉ tạo đúng 1 lịch hẹn", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const results = await Promise.all(
    Array.from({ length: 5 }, () => call("POST", `/waiting-list/${an.id}/accept`, AN, {})),
  );
  const statuses = results.map((item) => item.response.status).sort();
  assert.deepEqual(statuses, [200, 409, 409, 409, 409]);

  const count = await pool.query(
    "select count(*)::int as count from appointments where slot_id = $1 and status in ('booked', 'confirmed')",
    [SLOT_DR1_TOMORROW],
  );
  assert.equal(count.rows[0].count, 1);
});

test("AC-03.5: chấp nhận sau khi hết hạn trả 409 OFFER_NOT_AVAILABLE, dữ liệu không đổi", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await pool.query("update waiting_list set expires_at = now() - interval '1 minute' where id = $1", [an.id]);

  const { response, body } = await call("POST", `/waiting-list/${an.id}/accept`, AN, {});
  assert.equal(response.status, 409);
  assert.equal(body.code, "OFFER_NOT_AVAILABLE");
  assert.equal(body.error, OFFER_GONE);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
  assert.equal((await entry(an.id)).status, "notified");
});

test("AC-03.5: chấp nhận sau khi bác sĩ hủy slot trả 409", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "unavailable" });

  const { response, body } = await call("POST", `/waiting-list/${an.id}/accept`, AN, {});
  assert.equal(response.status, 409);
  assert.equal(body.error, OFFER_GONE);
});

test("R-08: bệnh nhân không chấp nhận/từ chối được đề xuất của người khác", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const accept = await call("POST", `/waiting-list/${an.id}/accept`, LINH, {});
  assert.equal(accept.response.status, 404);
  const decline = await call("POST", `/waiting-list/${an.id}/decline`, LINH, {});
  assert.equal(decline.response.status, 404);
  // Staff chỉ được chấp nhận hộ (T036), không từ chối hộ; muốn bỏ lượt thì dùng "Hủy hộ".
  const staff = await call("POST", `/waiting-list/${an.id}/decline`, STAFF, {});
  assert.equal(staff.response.status, 403);
  assert.equal((await entry(an.id)).status, "notified");
});

test("AC-03.2: từ chối -> declined, slot chuyển ngay cho người kế tiếp", async () => {
  const an = await join(AN);
  const linh = await join(LINH);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [an.id]);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  assert.equal((await entry(an.id)).status, "notified");

  const { response, body } = await call("POST", `/waiting-list/${an.id}/decline`, AN, {});
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "declined");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
  const next = await entry(linh.id);
  assert.equal(next.status, "notified");
  assert.equal(next.reserved_slot_id, SLOT_DR1_TOMORROW);
});

test("AC-03.2: từ chối khi không còn ai chờ -> slot về available", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  await call("POST", `/waiting-list/${an.id}/decline`, AN, {});
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");

  const again = await call("POST", `/waiting-list/${an.id}/decline`, AN, {});
  assert.equal(again.response.status, 409);
  assert.equal(again.body.code, "OFFER_NOT_AVAILABLE");
});

test("BR-WL-07: hủy lượt đang notified -> slot chuyển cho người kế tiếp", async () => {
  const an = await join(AN);
  const linh = await join(LINH);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [an.id]);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const cancelled = await call("DELETE", `/waiting-list/${an.id}`, AN);
  assert.equal(cancelled.response.status, 200);
  assert.equal((await entry(linh.id)).reserved_slot_id, SLOT_DR1_TOMORROW);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
});

// ───────────── CT-08: quét quá hạn (AC-03.3) ─────────────

test("AC-03.3: quét quá hạn -> expired, slot chuyển cho người kế tiếp", async () => {
  const an = await join(AN);
  const linh = await join(LINH);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [an.id]);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await pool.query("update waiting_list set expires_at = now() - interval '1 second' where id = $1", [an.id]);

  const expired = await waitingListService.expireOverdueOffers();
  assert.equal(expired, 1);
  assert.equal((await entry(an.id)).status, "expired");
  assert.equal((await entry(linh.id)).status, "notified");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
});

test("AC-03.3: đề xuất còn hạn không bị thu hồi; hết người chờ thì slot về available", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal(await waitingListService.expireOverdueOffers(), 0);
  assert.equal((await entry(an.id)).status, "notified");

  await pool.query("update waiting_list set expires_at = now() - interval '1 second' where id = $1", [an.id]);
  assert.equal(await waitingListService.expireOverdueOffers(), 1);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");
});

// ───────────── CT-09: bác sĩ hủy slot đang tạm giữ (AC-03.4) ─────────────

test("AC-03.4: staff hủy slot reserved -> unavailable, lượt chờ về waiting với ưu tiên urgent", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { response, body } = await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "unavailable" });
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "unavailable");

  const restored = await entry(an.id);
  assert.equal(restored.status, "waiting");
  assert.equal(restored.priority, "urgent");
  assert.equal(restored.reserved_slot_id, null);
  assert.equal(restored.expires_at, null);
});

test("AC-03.4: lượt được hoàn trả đứng trước người normal đăng ký sớm hơn ở slot kế tiếp", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "unavailable" });

  const linh = await join(LINH);
  await pool.query("update waiting_list set created_at = now() - interval '3 hours' where id = $1", [linh.id]);

  await freeSlotByCancellation(SLOT_DR4_TOMORROW);

  assert.equal((await entry(an.id)).status, "notified", "lượt urgent được hoàn trả được ưu tiên");
  assert.equal((await entry(linh.id)).status, "waiting");
});

test("CT-09: không cho mở lại slot đang tạm giữ thành available", async () => {
  await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { response } = await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "available" });
  assert.equal(response.status, 409);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
});

// ───────────── R-01: khoảng đệm 30 phút trước giờ khám ─────────────

/** Dời slot tới đúng `minutes` phút nữa theo giờ phòng khám (giữ nguyên trạng thái). */
async function moveSlotToMinutesFromNow(slotId, minutes) {
  await pool.query(
    `update slots
     set date = (t.start_at)::date, start_time = (t.start_at)::time, end_time = '23:59:59.999'
     from (select (now() at time zone 'Asia/Ho_Chi_Minh') + make_interval(mins => $2) as start_at) t
     where id = $1`,
    [slotId, minutes],
  );
  const { rows } = await pool.query("select to_char(date, 'YYYY-MM-DD') as day from slots where id = $1", [slotId]);
  return rows[0].day;
}

test("R-01: slot còn dưới 30 phút tới giờ khám không được ghép khi vừa trống", async () => {
  const day = await moveSlotToMinutesFromNow(SLOT_DR1_TOMORROW, 29);
  const an = await join(AN, { desiredDate: day });
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(an.id)).status, "waiting");
  // Slot vẫn trống để ai đến kịp thì tự đặt.
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");
});

test("R-01: slot còn hơn 30 phút tới giờ khám vẫn được ghép", async () => {
  const day = await moveSlotToMinutesFromNow(SLOT_DR1_TOMORROW, 31);
  const an = await join(AN, { desiredDate: day });
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(an.id)).status, "notified");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
});

test("R-01: tiến trình quét cũng bỏ qua slot cận giờ", async () => {
  const day = await moveSlotToMinutesFromNow(SLOT_DR1_TOMORROW, 29);
  const an = await join(AN, { desiredDate: day }); // slot đang có người đặt nên được phép chờ
  assert.equal(an.status, "waiting");

  // Slot trống mà không qua luồng ghép (ví dụ dữ liệu cũ trước khi nâng cấp).
  await pool.query("update appointments set status = 'cancelled' where slot_id = $1", [SLOT_DR1_TOMORROW]);
  await pool.query("update slots set status = 'available' where id = $1", [SLOT_DR1_TOMORROW]);
  assert.equal(await waitingListService.matchPendingEntries(), 0);

  assert.equal(await moveSlotToMinutesFromNow(SLOT_DR1_TOMORROW, 31), day);
  assert.equal(await waitingListService.matchPendingEntries(), 1);
  assert.equal((await entry(an.id)).reserved_slot_id, SLOT_DR1_TOMORROW);
});

// ───────────── T036: staff chấp nhận hộ ─────────────

test("T036: staff chấp nhận hộ -> lịch thuộc về bệnh nhân, lưu tài khoản staff đã bấm", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { response, body } = await call("POST", `/waiting-list/${an.id}/accept`, STAFF, {});
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.data.entry.status, "accepted");
  assert.equal(body.data.entry.acceptedBy, STAFF);
  assert.equal(body.data.appointment.patientId, 1);
  assert.equal(body.data.appointment.slotId, SLOT_DR1_TOMORROW);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "booked");
});

test("T036: bệnh nhân tự chấp nhận thì lưu tài khoản của chính bệnh nhân", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const { body } = await call("POST", `/waiting-list/${an.id}/accept`, AN, {});
  assert.equal(body.data.entry.acceptedBy, AN);
});

test("T036: staff cũng không chấp nhận được đề xuất hết hạn, chưa có đề xuất hoặc không tồn tại", async () => {
  const an = await join(AN);
  const waiting = await call("POST", `/waiting-list/${an.id}/accept`, STAFF, {});
  assert.equal(waiting.response.status, 409);

  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  await pool.query("update waiting_list set expires_at = now() - interval '1 second' where id = $1", [an.id]);
  const late = await call("POST", `/waiting-list/${an.id}/accept`, STAFF, {});
  assert.equal(late.response.status, 409);
  assert.equal(late.body.code, "OFFER_NOT_AVAILABLE");
  assert.equal(late.body.error, OFFER_GONE);
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");

  const missing = await call("POST", "/waiting-list/999999/accept", STAFF, {});
  assert.equal(missing.response.status, 404);
});

test("T036 (đồng thời): staff và bệnh nhân cùng bấm chấp nhận chỉ tạo 1 lịch hẹn", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const results = await Promise.all([
    call("POST", `/waiting-list/${an.id}/accept`, STAFF, {}),
    call("POST", `/waiting-list/${an.id}/accept`, AN, {}),
  ]);
  assert.deepEqual(results.map((item) => item.response.status).sort(), [200, 409]);
  const { rows } = await pool.query(
    "select count(*)::int as total from appointments where slot_id = $1 and status = 'booked'",
    [SLOT_DR1_TOMORROW],
  );
  assert.equal(rows[0].total, 1);
});

// ───────────── T039: desiredDate — chỉ ghép slot đúng ngày muốn khám ─────────────

async function dayAfter() {
  const { rows } = await pool.query("select to_char($1::date + 1, 'YYYY-MM-DD') as day", [DAY]);
  return rows[0].day;
}

test("T039: slot trống ở ngày khác ngày muốn khám thì không được ghép", async () => {
  const an = await join(AN, { desiredDate: await dayAfter() });
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(an.id)).status, "waiting");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "available");
});

test("T039: bỏ qua người khác ngày, chọn người đúng ngày dù đăng ký sau", async () => {
  const an = await join(AN, { desiredDate: await dayAfter() });
  const linh = await join(LINH); // muốn khám đúng ngày của slot
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(an.id)).status, "waiting");
  assert.equal((await entry(linh.id)).status, "notified");
  assert.equal((await entry(linh.id)).reserved_slot_id, SLOT_DR1_TOMORROW);
});

test("T039 + BR-WL-12: còn slot trống đúng ngày thì bị từ chối, ngày khác không có slot thì được chờ", async () => {
  await freeSlotByCancellation(SLOT_DR1_TOMORROW); // chưa ai chờ nên slot vẫn available

  const same = await call("POST", "/waiting-list", LINH, { specializationId: 1, desiredDate: DAY });
  assert.equal(same.response.status, 409);
  assert.equal(same.body.code, "SLOTS_AVAILABLE");

  const other = await join(AN, { desiredDate: await dayAfter() });
  assert.equal(other.status, "waiting");
});

test("T039: tiến trình quét cũng chỉ ghép slot đúng ngày; lượt hoàn trả vẫn giữ ngày muốn khám", async () => {
  const an = await join(AN, { desiredDate: await dayAfter() });
  const linh = await join(LINH);
  assert.equal(linh.status, "waiting");
  await pool.query("update appointments set status = 'cancelled' where slot_id = $1", [SLOT_DR1_TOMORROW]);
  await pool.query("update slots set status = 'available' where id = $1", [SLOT_DR1_TOMORROW]);

  // Chỉ Linh (đúng ngày) được ghép; An muốn ngày khác nên vẫn chờ.
  assert.equal(await waitingListService.matchPendingEntries(), 1);
  assert.equal((await entry(linh.id)).status, "notified");
  const blocked = await call("PUT", `/slots/${SLOT_DR1_TOMORROW}`, STAFF, { status: "unavailable" });
  assert.equal(blocked.response.status, 200);

  const restored = await pool.query("select status, priority, to_char(desired_date, 'YYYY-MM-DD') as day from waiting_list where id = $1", [linh.id]);
  assert.equal(restored.rows[0].status, "waiting");
  assert.equal(restored.rows[0].priority, "urgent");
  assert.equal(restored.rows[0].day, DAY);
  assert.equal((await entry(an.id)).status, "waiting");
});

// ───────────── R9: lượt chờ quá ngày muốn khám ─────────────

/** API không cho đăng ký ngày quá khứ nên đẩy ngày về quá khứ bằng SQL (giờ phòng khám). */
async function setDesiredDateDaysAgo(id, days) {
  await pool.query(
    "update waiting_list set desired_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date - $2::int where id = $1",
    [id, days],
  );
}

test("R9: lượt 'waiting' đã qua ngày muốn khám được đóng 'expired'; lượt hôm nay và lượt cũ không ngày thì giữ", async () => {
  const past = await join(AN);
  const today = await join(LINH, { desiredDate: (await pool.query("select to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') as d")).rows[0].d });
  const legacy = await join(HUY);
  await setDesiredDateDaysAgo(past.id, 1);
  await pool.query("update waiting_list set desired_date = null where id = $1", [legacy.id]);

  assert.equal(await waitingListService.expireStaleWaitingEntries(), 1);
  assert.equal((await entry(past.id)).status, "expired");
  assert.equal((await entry(today.id)).status, "waiting");
  assert.equal((await entry(legacy.id)).status, "waiting");
  // Chạy lại không đóng thêm lượt nào.
  assert.equal(await waitingListService.expireStaleWaitingEntries(), 0);
});

test("R9: sau khi lượt quá ngày bị đóng, bệnh nhân đăng ký lại được chuyên khoa đó", async () => {
  const old = await join(AN);
  await setDesiredDateDaysAgo(old.id, 2);

  // Trước khi đóng, chỉ mục chống trùng vẫn giữ chỗ nên đăng ký lại bị từ chối.
  const blocked = await call("POST", "/waiting-list", AN, { specializationId: 1, desiredDate: DAY });
  assert.equal(blocked.response.status, 409);
  assert.equal(blocked.body.code, "ALREADY_IN_WAITING_LIST");

  await waitingListService.expireStaleWaitingEntries();
  const again = await join(AN);
  assert.equal(again.status, "waiting");
  assert.notEqual(again.id, old.id);
});

test("R9: đề xuất đang mở ('notified') không bị đóng dù ngày muốn khám đã qua", async () => {
  const an = await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);
  assert.equal((await entry(an.id)).status, "notified");
  await setDesiredDateDaysAgo(an.id, 1);

  assert.equal(await waitingListService.expireStaleWaitingEntries(), 0);
  assert.equal((await entry(an.id)).status, "notified");
  assert.equal(await slotStatus(SLOT_DR1_TOMORROW), "reserved");
});

// ───────────── BR-WL-03 (Q18): chỉ định đúng bác sĩ đứng trước FIFO ─────────────

test("BR-WL-03: cùng mức ưu tiên, người chỉ định đúng bác sĩ của slot được chọn trước dù đăng ký sau", async () => {
  const anyDoctor = await join(LINH); // bác sĩ bất kỳ, đăng ký trước
  const specific = await join(AN, { anyDoctor: false, doctorId: 1 }); // đúng bác sĩ 1, đăng ký sau
  await pool.query("update waiting_list set created_at = now() - interval '2 hours' where id = $1", [anyDoctor.id]);
  await pool.query("update waiting_list set created_at = now() - interval '1 hour' where id = $1", [specific.id]);

  await freeSlotByCancellation(SLOT_DR1_TOMORROW); // slot của bác sĩ 1

  assert.equal((await entry(specific.id)).status, "notified");
  assert.equal((await entry(specific.id)).reserved_slot_id, SLOT_DR1_TOMORROW);
  assert.equal((await entry(anyDoctor.id)).status, "waiting");
});

test("BR-WL-03: urgent vẫn đứng trước người chỉ định đúng bác sĩ", async () => {
  const specific = await join(AN, { anyDoctor: false, doctorId: 1 }); // normal, đúng bác sĩ 1
  const urgent = await join(STAFF, { patientId: 2, priority: "urgent" }); // urgent, bác sĩ bất kỳ, đăng ký sau

  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  assert.equal((await entry(urgent.id)).status, "notified");
  assert.equal((await entry(specific.id)).status, "waiting");
});

test("BR-WL-03: slot của bác sĩ khác thì người chỉ định bác sĩ 1 không đủ điều kiện, người chờ bác sĩ bất kỳ được chọn", async () => {
  const anyDoctor = await join(LINH);
  const specific = await join(AN, { anyDoctor: false, doctorId: 1 });

  await freeSlotByCancellation(SLOT_DR4_TOMORROW); // slot của bác sĩ 4

  assert.equal((await entry(anyDoctor.id)).status, "notified");
  assert.equal((await entry(specific.id)).status, "waiting");
});
