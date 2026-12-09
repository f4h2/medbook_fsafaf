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
  const { response, body } = await call("POST", "/waiting-list", userId, { specializationId: 1, ...payload });
  assert.equal(response.status, 201, JSON.stringify(body));
  return body.data;
}

/** Tạo slot trống "thật": một bệnh nhân đặt rồi hủy lịch (AC-02.1 "slot vừa được giải phóng"). */
async function freeSlotByCancellation(slotId) {
  const booked = await call("POST", "/appointments", NAM, { slotId });
  assert.equal(booked.response.status, 201, JSON.stringify(booked.body));
  const cancelled = await call("POST", `/appointments/${booked.body.data.id}/cancel`, NAM, {});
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
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  await migrateAndSeed({ reset: true });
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
  await call("PUT", `/slots/${SLOT_DR4_TOMORROW}`, STAFF, { status: "booked" });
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
  const first = await call("POST", "/appointments", NAM, { slotId: SLOT_DR1_TOMORROW });
  const second = await call("POST", "/appointments", HUY, { slotId: SLOT_DR4_TOMORROW });

  await Promise.all([
    call("POST", `/appointments/${first.body.data.id}/cancel`, NAM, {}),
    call("POST", `/appointments/${second.body.data.id}/cancel`, HUY, {}),
  ]);

  const statuses = [await slotStatus(SLOT_DR1_TOMORROW), await slotStatus(SLOT_DR4_TOMORROW)].sort();
  assert.deepEqual(statuses, ["available", "reserved"]);
  assert.equal((await entry(an.id)).status, "notified");
});

// ───────────── CT-05: trạng thái slot ─────────────

test("CT-05: slot reserved không hiện công khai và không đặt trực tiếp được; staff không tự đặt reserved", async () => {
  await join(AN);
  await freeSlotByCancellation(SLOT_DR1_TOMORROW);

  const available = await call("GET", "/slots/available", LINH);
  assert.ok(!available.body.data.some((slot) => slot.id === SLOT_DR1_TOMORROW));

  const direct = await call("POST", "/appointments", LINH, { slotId: SLOT_DR1_TOMORROW });
  assert.equal(direct.response.status, 409);

  const manual = await call("PUT", `/slots/${SLOT_DR4_TOMORROW}`, STAFF, { status: "reserved" });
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
  const staff = await call("POST", `/waiting-list/${an.id}/accept`, STAFF, {});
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
