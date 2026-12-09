# Bước 3 — AI-Assisted Unit Testing: Unit Test Report cho CT-01

## 1. Mục tiêu bước

Xây dựng test kiểm chứng **hành vi** của CT-01 theo AC/BR (không kiểm tra chi tiết cài đặt), mỗi AC có ít nhất 1 test, có test đồng thời cho partial unique index; chạy toàn bộ `npm test` và `npm run lint`.

## 2. Cách tiếp cận

- File: `medbook/tests/waitlist.test.js` (13 test), cùng phong cách `tests/api.test.js`: gọi HTTP thật vào `app`, PostgreSQL thật (cổng 55433), reset dữ liệu trước mỗi test bằng `migrateAndSeed({ reset: true })`.
- **Không mock** dependency nào: hành vi cần chứng minh (BR-WL-01) nằm ở ràng buộc DB, mock repository sẽ làm mất ý nghĩa test.
- Một số assertion đọc trực tiếp bảng `waiting_list` qua `pool` để xác minh trạng thái dữ liệu (`status`, `priority`, `created_at`, số lượt hoạt động) — đây là kết quả quan sát được do AC mô tả, không phải chi tiết cài đặt.
- Các file test chạy tuần tự (`--test-concurrency=1`) vì cùng dùng một DB.

## 3. Các scenario đã kiểm thử

| # | Test | Scenario | AC / BR | Expected behavior | Mock |
| --- | --- | --- | --- | --- | --- |
| 15 | AC-01.1: bệnh nhân đăng ký chờ chuyên khoa với bất kỳ bác sĩ nào | Bệnh nhân 1, Tim mạch, `anyDoctor=true` | AC-01.1 | 201; `status=waiting`, `priority=normal`, `anyDoctor=true`, `doctorId=null`; `created_at` ≈ now | Không |
| 16 | BR-WL-02: không gửi anyDoctor thì mặc định… | Bỏ trống `anyDoctor` | BR-WL-02, Q4 | 201; `anyDoctor=true` | Không |
| 17 | AC-01.2: chỉ định đúng một bác sĩ | `doctorId=1`, `anyDoctor=false` | AC-01.2 | 201; `doctorId=1`, `doctorName`, `anyDoctor=false`, `waiting` | Không |
| 18 | AC-01.2: thiếu doctorId | `anyDoctor=false`, không có `doctorId` | AC-01.2 (ngoại lệ đầu vào) | 400; không tạo bản ghi | Không |
| 19 | AC-01.2: bác sĩ khác chuyên khoa | Tim mạch + bác sĩ Da liễu | AC-01.2, BR-WL-02 | 400 "Bác sĩ không thuộc chuyên khoa đã chọn" | Không |
| 20 | AC-01.3: đăng ký lần hai | Lần 2 cùng chuyên khoa (khác bác sĩ) | AC-01.3, BR-WL-01 | 409; `code=ALREADY_IN_WAITING_LIST`; thông điệp đúng AC; chỉ 1 lượt hoạt động | Không |
| 21 | AC-01.3 (đồng thời): 5 yêu cầu cùng lúc | 5 request song song | AC-01.3, BR-WL-01, constitution VIII | Đúng `[201, 409×4]`; DB còn 1 lượt hoạt động | Không |
| 22 | BR-WL-01: chuyên khoa khác | Tim mạch rồi Da liễu | BR-WL-01, Q6 | Cả hai 201 | Không |
| 23 | BR-WL-01: bệnh nhân khác | Bệnh nhân 1 và 2 cùng Tim mạch | BR-WL-01 | Cả hai 201 | Không |
| 24 | BR-WL-01: lượt đã đóng | Lượt cũ `expired` (đặt bằng SQL) → đăng ký lại | BR-WL-01, Q3 | 201, id mới | Không |
| 25 | SEC 1.2: ép `urgent` về `normal` | Bệnh nhân gửi `priority=urgent` | SEC rủi ro 1.2 | 201; `priority=normal` | Không |
| 26 | Đầu vào: thiếu / không tồn tại chuyên khoa | `{}` và `specializationId=999` | Validate (A4 [CẦN XÁC NHẬN]) | 400 "Thiếu specializationId"; 404 "Không tìm thấy chuyên khoa" | Không |
| 27 | Phân quyền | Không header; staff | Constitution (auth demo), A6 | 401; 403 "Không đủ quyền" | Không |

## 4. Bao phủ AC / BR

| AC / BR | Test | Trạng thái |
| --- | --- | --- |
| AC-01.1 | 15, 16 | Bao phủ |
| AC-01.2 | 17, 18, 19 | Bao phủ |
| AC-01.3 | 20, 21 | Bao phủ (có test đồng thời) |
| BR-WL-01 | 20, 21, 22, 23, 24 | Bao phủ |
| BR-WL-02 | 16, 17, 19 | Bao phủ |
| SEC 1.2 | 25 | Bao phủ |
| AC-01.4, AC-01.5 | — | Ngoài phạm vi CT-01 |

**Kiểm chứng test bắt được lỗi (mutation check):** tạm đổi `uq_patient_active_waiting` thành index thường và xóa index cũ khỏi DB → `npm test`: `# pass 25 · # fail 2` (test 20 và 21 đỏ). Khôi phục bằng `git checkout src/db/migrate.js` → `# pass 27 · # fail 0`. Điều này cho thấy test đồng thời thực sự phụ thuộc vào ràng buộc DB chứ không vào kiểm tra ở service.

## 5. Kết quả chạy thật

Lệnh: `cd tuan3_bai_nap/medbook && DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook npm test`

```text
> medbook-demo@1.0.0 test
> node --test --test-concurrency=1 tests/*.test.js
ok 1 - health endpoint is ready
ok 2 - demo auth rejects requests without X-Demo-User-Id
ok 3 - demo auth blocks patient from staff-only endpoint
ok 4 - patient can book an available slot
ok 5 - patient cannot book an already booked slot
ok 6 - cancel appointment returns its slot to available
ok 7 - staff confirms booked appointment
ok 8 - staff can create a new available slot
ok 9 - demo login requires a correct password
ok 10 - demo login cannot be bypassed with userId alone
ok 11 - staff cannot reopen a slot that still has an active appointment
ok 12 - staff can reopen a slot once its appointment is cancelled
ok 13 - concurrent booking of the same slot produces exactly one success
ok 14 - staff can update slot status
ok 15 - AC-01.1: bệnh nhân đăng ký chờ chuyên khoa với bất kỳ bác sĩ nào
ok 16 - BR-WL-02: không gửi anyDoctor thì mặc định chấp nhận bất kỳ bác sĩ nào
ok 17 - AC-01.2: bệnh nhân chỉ định đúng một bác sĩ (anyDoctor = false)
ok 18 - AC-01.2: chỉ định bác sĩ nhưng thiếu doctorId thì bị từ chối
ok 19 - AC-01.2: bác sĩ không thuộc chuyên khoa đã chọn thì bị từ chối
ok 20 - AC-01.3: đăng ký lần hai cùng chuyên khoa trả ALREADY_IN_WAITING_LIST
ok 21 - AC-01.3 (đồng thời): 5 yêu cầu cùng lúc chỉ tạo đúng 1 lượt chờ hoạt động
ok 22 - BR-WL-01: cùng bệnh nhân được chờ ở chuyên khoa khác
ok 23 - BR-WL-01: bệnh nhân khác vẫn đăng ký được cùng chuyên khoa
ok 24 - BR-WL-01: lượt chờ đã đóng không chặn đăng ký mới cùng chuyên khoa
ok 25 - SEC 1.2: bệnh nhân gửi priority urgent vẫn bị ép về normal
ok 26 - Đầu vào: thiếu specializationId hoặc chuyên khoa không tồn tại
ok 27 - Phân quyền: thiếu tài khoản demo bị 401, staff bị 403 ở CT-01
# tests 27
# suites 0
# pass 27
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 3818.095666
```

`npm run lint`:

```text
> medbook-demo@1.0.0 lint
> eslint .
```
(exit code 0, không có cảnh báo/lỗi)

**Tổng kết: 27 tests · 27 pass · 0 fail** (14 test cũ + 13 test mới). Đã chạy lặp 3 lần liên tiếp, kết quả ổn định.

## 6. Dependency được mock

Không có. Lý do: xem mục 2.

## 7. Trường hợp chưa được kiểm thử / khó kiểm thử

| Trường hợp | Lý do |
| --- | --- |
| `anyDoctor` sai kiểu (vd. chuỗi `"false"`) → 400 | Có code xử lý nhưng chưa có test (Minor) |
| `doctorId` không tồn tại → 404; `doctorId` không phải số nguyên → 400 | Có code, chưa có test riêng |
| `anyDoctor=true` kèm `doctorId` → `doctor_id` bị bỏ qua | Phụ thuộc giả định A3 [CẦN XÁC NHẬN]; chưa viết test để tránh "khóa" một hành vi chưa được duyệt |
| User role `patient` nhưng `patient_id = NULL` | Dữ liệu không hợp lệ theo seed; hành vi giống `POST /api/appointments` hiện có (lỗi 500) |
| Lỗi DB bất ngờ (mất kết nối) → 500 "Lỗi máy chủ" | Khó tạo trong test tích hợp |

## 8. Giả định / hạn chế

- Test phụ thuộc id trong seed (bệnh nhân 1, 2; chuyên khoa 1, 2; bác sĩ 1, 2, 4) — giống quy ước của `tests/api.test.js`.
- Đây là test tích hợp mức API (gọi là "unit test" theo WB-3); không có unit test thuần cho service vì constitution VIII yêu cầu test từ AC và BR-WL-01 cần DB thật.
- Câu chữ lỗi ở test 18, 19, 26 là đề xuất của AI (A4) — nếu BA đổi câu chữ, cần sửa test tương ứng.

## 9. Prompt đã dùng

> Bạn là một Senior Software Engineer và Test Engineer. Dựa trên Development Context, Source Code vừa hiện thực của CT-01, Business Rules (BR-WL-01, BR-WL-02), Acceptance Criteria (AC-01.1–01.3) và Coding Standards, hãy xây dựng Unit Tests cho CT-01. Với mỗi test chỉ rõ scenario, BR/AC liên quan, expected behavior, dependency cần mock. Sinh test source code, tóm tắt phạm vi, chỉ ra trường hợp chưa bao phủ. Test theo behavior, không theo implementation; luồng chạm unique index phải có test đồng thời. Không tạo test ngoài phạm vi CT-01. Chạy `npm test` và `npm run lint`, dán kết quả thật.

## 10. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Unit Tests đã kiểm chứng đúng hành vi của coding task chưa? | Có — kiểm tra qua HTTP và trạng thái DB quan sát được. |
| Business Rules quan trọng đã được bao phủ chưa? | BR-WL-01 (gồm đồng thời, có mutation check) và BR-WL-02 đã bao phủ. |
| Có test nào phụ thuộc implementation thay vì behavior không? | Đề xuất: không; test 24 dùng SQL để dựng trạng thái `expired` vì API đóng lượt chưa tồn tại — cần Human chấp nhận cách dựng dữ liệu này. |
| Có trường hợp quan trọng nào chưa được kiểm thử? | Xem mục 7; không có trường hợp nào thuộc AC chính bị bỏ sót. |
| Nhóm đã sẵn sàng chuyển sang Code Review chưa? | Đề xuất: sẵn sàng. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
