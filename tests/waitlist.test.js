// Danh sách chờ — bảng US-01 của spec tuần 2 (AC-01.1 → AC-01.5; BR-WL-01, BR-WL-02, BR-WL-07).
// CT-01 đăng ký, CT-02 staff đăng ký hộ, CT-03 xem lượt của tôi, CT-04 hủy, CT-10 staff xem danh sách.
// Test hành vi qua HTTP với PostgreSQL thật, không mock.
const test = require("node:test");
const assert = require("node:assert/strict");
const { app, migrateAndSeed, pool } = require("../server");

// Theo seed: user 1 = bệnh nhân 1, user 3 = bệnh nhân 2, user 2 = staff.
// Chuyên khoa 1 = Tim mạch (bác sĩ 1, 4), chuyên khoa 2 = Da liễu (bác sĩ 2).
const PATIENT_USER = 1;
const OTHER_PATIENT_USER = 3;
const STAFF_USER = 2;
const DUPLICATE_MESSAGE = "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này";

let server;
let baseUrl;

// Ngày của các slot mẫu "ngày mai" (đọc từ DB để khỏi lệch múi giờ). Mặc định mọi lượt chờ
// trong file này muốn khám ngày đó; truyền `desiredDate: undefined` để thử trường hợp thiếu.
let DAY;

async function register(userId, rawPayload) {
  const payload = "desiredDate" in rawPayload ? rawPayload : { ...rawPayload, desiredDate: DAY };
  const response = await fetch(`${baseUrl}/api/waiting-list`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(userId ? { "X-Demo-User-Id": String(userId) } : {}),
    },
    body: JSON.stringify(payload),
  });
  return { response, body: await response.json() };
}

async function countActive(patientId, specializationId) {
  const result = await pool.query(
    `select count(*)::int as count from waiting_list
     where patient_id = $1 and specialization_id = $2 and status in ('waiting', 'notified')`,
    [patientId, specializationId],
  );
  return result.rows[0].count;
}

test.before(async () => {
  await migrateAndSeed({ reset: true });
  DAY = (await pool.query("select to_char(date, 'YYYY-MM-DD') as day from slots where id = 3")).rows[0].day;
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  await migrateAndSeed({ reset: true });
  // Given của AC-01.1: chuyên khoa đã hết slot trống (nếu còn, T031 sẽ đề xuất ngay).
  await pool.query("update slots set status = 'unavailable' where status = 'available'");
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await pool.end();
});

test("AC-01.1: bệnh nhân đăng ký chờ chuyên khoa với bất kỳ bác sĩ nào", async () => {
  const { response, body } = await register(PATIENT_USER, { specializationId: 1, anyDoctor: true });
  assert.equal(response.status, 201);
  assert.equal(body.data.patientId, 1);
  assert.equal(body.data.specializationId, 1);
  assert.equal(body.data.specialization, "Tim mạch");
  assert.equal(body.data.anyDoctor, true);
  assert.equal(body.data.doctorId, null);
  assert.equal(body.data.status, "waiting");
  assert.equal(body.data.priority, "normal");

  const stored = await pool.query(
    "select status, priority, abs(extract(epoch from (now() - created_at))) as age from waiting_list where id = $1",
    [body.data.id],
  );
  assert.equal(stored.rows[0].status, "waiting");
  assert.equal(stored.rows[0].priority, "normal");
  assert.ok(Number(stored.rows[0].age) < 60, "created_at phải là thời điểm đăng ký");
});

test("BR-WL-02: không gửi anyDoctor thì mặc định chấp nhận bất kỳ bác sĩ nào", async () => {
  const { response, body } = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(response.status, 201);
  assert.equal(body.data.anyDoctor, true);
});

test("AC-01.2: bệnh nhân chỉ định đúng một bác sĩ (anyDoctor = false)", async () => {
  const { response, body } = await register(PATIENT_USER, {
    specializationId: 1,
    doctorId: 1,
    anyDoctor: false,
  });
  assert.equal(response.status, 201);
  assert.equal(body.data.doctorId, 1);
  assert.equal(body.data.doctorName, "BS. Phạm Mạnh Hùng");
  assert.equal(body.data.anyDoctor, false);
  assert.equal(body.data.status, "waiting");
});

test("AC-01.2: chỉ định bác sĩ nhưng thiếu doctorId thì bị từ chối", async () => {
  const { response, body } = await register(PATIENT_USER, { specializationId: 1, anyDoctor: false });
  assert.equal(response.status, 400);
  assert.match(body.error, /chọn bác sĩ/);
  assert.equal(await countActive(1, 1), 0);
});

test("AC-01.2: bác sĩ không thuộc chuyên khoa đã chọn thì bị từ chối", async () => {
  const { response, body } = await register(PATIENT_USER, {
    specializationId: 1,
    doctorId: 2,
    anyDoctor: false,
  });
  assert.equal(response.status, 400);
  assert.equal(body.error, "Bác sĩ không thuộc chuyên khoa đã chọn");
});

test("AC-01.3: đăng ký lần hai cùng chuyên khoa trả ALREADY_IN_WAITING_LIST", async () => {
  const first = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(first.response.status, 201);

  const second = await register(PATIENT_USER, { specializationId: 1, doctorId: 4, anyDoctor: false });
  assert.equal(second.response.status, 409);
  assert.equal(second.body.code, "ALREADY_IN_WAITING_LIST");
  assert.equal(second.body.error, DUPLICATE_MESSAGE);
  assert.equal(await countActive(1, 1), 1);
});

test("AC-01.3 (đồng thời): 5 yêu cầu cùng lúc chỉ tạo đúng 1 lượt chờ hoạt động", async () => {
  const results = await Promise.all(
    Array.from({ length: 5 }, () => register(PATIENT_USER, { specializationId: 1 })),
  );
  const statuses = results.map((item) => item.response.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409, 409]);
  for (const item of results.filter((r) => r.response.status === 409)) {
    assert.equal(item.body.code, "ALREADY_IN_WAITING_LIST");
  }
  assert.equal(await countActive(1, 1), 1);
});

test("BR-WL-01: cùng bệnh nhân được chờ ở chuyên khoa khác", async () => {
  assert.equal((await register(PATIENT_USER, { specializationId: 1 })).response.status, 201);
  assert.equal((await register(PATIENT_USER, { specializationId: 2 })).response.status, 201);
});

test("BR-WL-01: bệnh nhân khác vẫn đăng ký được cùng chuyên khoa", async () => {
  assert.equal((await register(PATIENT_USER, { specializationId: 1 })).response.status, 201);
  assert.equal((await register(OTHER_PATIENT_USER, { specializationId: 1 })).response.status, 201);
});

test("BR-WL-01: lượt chờ đã đóng không chặn đăng ký mới cùng chuyên khoa", async () => {
  const first = await register(PATIENT_USER, { specializationId: 1 });
  // Mô phỏng lượt chờ đã kết thúc (hủy/hết hạn thuộc task khác) bằng SQL trực tiếp.
  await pool.query("update waiting_list set status = 'expired' where id = $1", [first.body.data.id]);

  const again = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(again.response.status, 201);
  assert.notEqual(again.body.data.id, first.body.data.id);
});

test("AC-01.7: bệnh nhân tự gửi priority urgent bị từ chối 403, không tạo lượt chờ", async () => {
  const { response, body } = await register(PATIENT_USER, { specializationId: 1, priority: "urgent" });
  assert.equal(response.status, 403);
  assert.equal(body.code, "URGENT_NOT_ALLOWED");
  assert.equal(body.error, "Chỉ nhân viên y tế mới được đăng ký ca khẩn cấp (urgent)");
  assert.equal(await countActive(1, 1), 0);
});

test("AC-01.7: bệnh nhân gửi priority normal hoặc không gửi thì vẫn được; giá trị lạ bị 400", async () => {
  const normal = await register(PATIENT_USER, { specializationId: 1, priority: "normal" });
  assert.equal(normal.response.status, 201);
  assert.equal(normal.body.data.priority, "normal");

  const invalid = await register(OTHER_PATIENT_USER, { specializationId: 1, priority: "gấp" });
  assert.equal(invalid.response.status, 400);
  assert.equal(invalid.body.error, "priority phải là normal hoặc urgent");
});

test("BR-WL-12: còn slot trống đúng ngày thì từ chối đăng ký chờ (cả bệnh nhân và nhân viên)", async () => {
  await pool.query("update slots set status = 'available' where id = 3"); // Tim mạch, bác sĩ 1, ngày DAY

  const mine = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(mine.response.status, 409);
  assert.equal(mine.body.code, "SLOTS_AVAILABLE");

  const proxy = await register(STAFF_USER, { patientId: 3, specializationId: 1, priority: "urgent" });
  assert.equal(proxy.response.status, 409);
  assert.equal(proxy.body.code, "SLOTS_AVAILABLE");
  assert.equal(await countActive(1, 1), 0);
  assert.equal(await countActive(3, 1), 0);
});

test("BR-WL-12: slot ở ngày khác, của bác sĩ khác khi chỉ định bác sĩ, hoặc đã trống nhưng bị chặn thì không cản đăng ký", async () => {
  await pool.query("update slots set status = 'available' where id = 8"); // bác sĩ 4, ngày DAY

  // Chỉ định bác sĩ 1 mà slot trống là của bác sĩ 4 -> vẫn được chờ.
  const other = await register(PATIENT_USER, { specializationId: 1, anyDoctor: false, doctorId: 1 });
  assert.equal(other.response.status, 201);

  // Slot trống ngày DAY, nhưng bệnh nhân muốn ngày khác.
  const { rows } = await pool.query("select to_char($1::date + 30, 'YYYY-MM-DD') as day", [DAY]);
  const farDay = await register(OTHER_PATIENT_USER, { specializationId: 1, desiredDate: rows[0].day });
  assert.equal(farDay.response.status, 201);

  // Chỉ định đúng bác sĩ có slot trống thì bị từ chối.
  const same = await register(STAFF_USER, { patientId: 3, specializationId: 1, anyDoctor: false, doctorId: 4 });
  assert.equal(same.response.status, 409);
  assert.equal(same.body.code, "SLOTS_AVAILABLE");
});

test("Đầu vào: thiếu specializationId hoặc chuyên khoa không tồn tại", async () => {
  const missing = await register(PATIENT_USER, {});
  assert.equal(missing.response.status, 400);
  assert.equal(missing.body.error, "Thiếu specializationId");

  const notFound = await register(PATIENT_USER, { specializationId: 999 });
  assert.equal(notFound.response.status, 404);
  assert.equal(notFound.body.error, "Không tìm thấy chuyên khoa");
});

test("T039: desiredDate bắt buộc, đúng định dạng và không ở quá khứ", async () => {
  const missing = await register(PATIENT_USER, { specializationId: 1, desiredDate: undefined });
  assert.equal(missing.response.status, 400);
  assert.equal(missing.body.error, "Thiếu desiredDate");

  for (const bad of ["15/12/2026", "2026-02-30", "mai", 20261215]) {
    const invalid = await register(PATIENT_USER, { specializationId: 1, desiredDate: bad });
    assert.equal(invalid.response.status, 400, String(bad));
    assert.equal(invalid.body.error, "desiredDate không hợp lệ, cần dạng YYYY-MM-DD");
  }

  const past = await register(PATIENT_USER, { specializationId: 1, desiredDate: "2000-01-01" });
  assert.equal(past.response.status, 400);
  assert.equal(past.body.error, "Ngày muốn khám không được ở quá khứ");
  assert.equal(await countActive(1, 1), 0);
});

test("T039: desiredDate được lưu và trả về; staff đăng ký hộ cũng phải có", async () => {
  const mine = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(mine.response.status, 201);
  assert.equal(mine.body.data.desiredDate, DAY);

  const proxy = await register(STAFF_USER, { patientId: 3, specializationId: 1, desiredDate: undefined });
  assert.equal(proxy.response.status, 400);
  assert.equal(proxy.body.error, "Thiếu desiredDate");
});

test("Phân quyền: thiếu tài khoản demo bị 401", async () => {
  const anonymous = await register(null, { specializationId: 1 });
  assert.equal(anonymous.response.status, 401);
});

async function call(method, path, userId) {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: userId ? { "X-Demo-User-Id": String(userId) } : {},
  });
  return { response, body: await response.json() };
}

// ---- AC-01.1: thông báo thành công ----

test("AC-01.1: phản hồi kèm thông báo 'Đã đăng ký danh sách chờ thành công' và lưu người tạo", async () => {
  const { response, body } = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(response.status, 201);
  assert.equal(body.message, "Đã đăng ký danh sách chờ thành công");
  assert.equal(body.data.createdBy, PATIENT_USER);
});

// ---- CT-02 / AC-01.4: staff đăng ký hộ với mức urgent ----

test("AC-01.4: staff đăng ký hộ bệnh nhân với priority urgent, lưu mã nhân viên tạo", async () => {
  const { response, body } = await register(STAFF_USER, { patientId: 3, specializationId: 1, priority: "urgent" });
  assert.equal(response.status, 201);
  assert.equal(body.data.patientId, 3);
  assert.equal(body.data.priority, "urgent");
  assert.equal(body.data.status, "waiting");
  assert.equal(body.data.createdBy, STAFF_USER);
});

test("AC-01.4: staff không gửi priority thì mặc định normal", async () => {
  const { response, body } = await register(STAFF_USER, { patientId: 3, specializationId: 1 });
  assert.equal(response.status, 201);
  assert.equal(body.data.priority, "normal");
});

test("AC-01.4: staff thiếu patientId, bệnh nhân không tồn tại hoặc priority sai bị từ chối", async () => {
  const missing = await register(STAFF_USER, { specializationId: 1 });
  assert.equal(missing.response.status, 400);
  assert.equal(missing.body.error, "Thiếu patientId");

  const notFound = await register(STAFF_USER, { patientId: 999, specializationId: 1 });
  assert.equal(notFound.response.status, 404);
  assert.equal(notFound.body.error, "Không tìm thấy bệnh nhân");

  const badPriority = await register(STAFF_USER, { patientId: 3, specializationId: 1, priority: "vip" });
  assert.equal(badPriority.response.status, 400);
});

test("AC-01.4 + BR-WL-01: staff đăng ký hộ vẫn bị chặn nếu bệnh nhân đã có lượt chờ hoạt động", async () => {
  await register(PATIENT_USER, { specializationId: 1 });
  const { response, body } = await register(STAFF_USER, { patientId: 1, specializationId: 1, priority: "urgent" });
  assert.equal(response.status, 409);
  assert.equal(body.code, "ALREADY_IN_WAITING_LIST");
});

test("SEC 1.2: bệnh nhân gửi patientId của người khác vẫn chỉ đăng ký cho chính mình", async () => {
  const { response, body } = await register(PATIENT_USER, { patientId: 2, specializationId: 1 });
  assert.equal(response.status, 201);
  assert.equal(body.data.patientId, 1);
});

// ---- CT-03: lượt chờ của tôi ----

test("CT-03: bệnh nhân chỉ thấy lượt chờ của chính mình", async () => {
  await register(PATIENT_USER, { specializationId: 1 });
  await register(OTHER_PATIENT_USER, { specializationId: 1 });

  const { response, body } = await call("GET", "/waiting-list/my", PATIENT_USER);
  assert.equal(response.status, 200);
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].patientId, 1);

  const staff = await call("GET", "/waiting-list/my", STAFF_USER);
  assert.equal(staff.response.status, 403);
});

// ---- CT-04 / AC-01.5 / BR-WL-07: hủy lượt chờ ----

test("AC-01.5: bệnh nhân hủy lượt chờ của mình -> cancelled và được đăng ký lại", async () => {
  const created = await register(PATIENT_USER, { specializationId: 1 });
  const { response, body } = await call("DELETE", `/waiting-list/${created.body.data.id}`, PATIENT_USER);
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "cancelled");
  assert.equal(body.message, "Đã hủy lượt chờ thành công");
  assert.equal(await countActive(1, 1), 0);

  const again = await register(PATIENT_USER, { specializationId: 1 });
  assert.equal(again.response.status, 201);
});

test("BR-WL-07: bệnh nhân không hủy được lượt chờ của người khác (404, không lộ dữ liệu)", async () => {
  const created = await register(OTHER_PATIENT_USER, { specializationId: 1 });
  const { response, body } = await call("DELETE", `/waiting-list/${created.body.data.id}`, PATIENT_USER);
  assert.equal(response.status, 404);
  assert.equal(body.error, "Không tìm thấy lượt chờ");
  assert.equal(await countActive(2, 1), 1);
});

test("BR-WL-07: staff hủy hộ lượt chờ của bất kỳ bệnh nhân nào", async () => {
  const created = await register(PATIENT_USER, { specializationId: 1 });
  const { response, body } = await call("DELETE", `/waiting-list/${created.body.data.id}`, STAFF_USER);
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "cancelled");
});

test("BR-WL-07: hủy lượt đã đóng trả 409 WAITING_LIST_NOT_ACTIVE; id không tồn tại trả 404", async () => {
  const created = await register(PATIENT_USER, { specializationId: 1 });
  await call("DELETE", `/waiting-list/${created.body.data.id}`, PATIENT_USER);

  const twice = await call("DELETE", `/waiting-list/${created.body.data.id}`, PATIENT_USER);
  assert.equal(twice.response.status, 409);
  assert.equal(twice.body.code, "WAITING_LIST_NOT_ACTIVE");

  const missing = await call("DELETE", "/waiting-list/99999", STAFF_USER);
  assert.equal(missing.response.status, 404);
});

test("BR-WL-07: hủy lượt đang notified cũng được (đóng lượt chờ)", async () => {
  const created = await register(PATIENT_USER, { specializationId: 1 });
  await pool.query("update waiting_list set status = 'notified' where id = $1", [created.body.data.id]);
  const { response, body } = await call("DELETE", `/waiting-list/${created.body.data.id}`, PATIENT_USER);
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "cancelled");
});

// ---- CT-10 (US-08): staff xem danh sách chờ ----

test("CT-10: staff xem danh sách chờ theo chuyên khoa, urgent trước rồi FIFO", async () => {
  await register(PATIENT_USER, { specializationId: 1 });
  await register(STAFF_USER, { patientId: 3, specializationId: 1, priority: "urgent" });
  await register(OTHER_PATIENT_USER, { specializationId: 2 });

  const { response, body } = await call("GET", "/waiting-list?specializationId=1", STAFF_USER);
  assert.equal(response.status, 200);
  assert.deepEqual(
    body.data.map((entry) => [entry.patientId, entry.priority]),
    [
      [3, "urgent"],
      [1, "normal"],
    ],
  );

  const patient = await call("GET", "/waiting-list", PATIENT_USER);
  assert.equal(patient.response.status, 403);

  const badStatus = await call("GET", "/waiting-list?status=abc", STAFF_USER);
  assert.equal(badStatus.response.status, 400);
});
