# Bước 3 — AI-Assisted Unit Testing: Unit Test Report cho toàn bộ chức năng Danh sách chờ

> **Cập nhật 15/12/2026:** báo cáo bao phủ **toàn bộ** 92 test hiện có, không chỉ 13 test của CT-01. Số liệu của đợt CT-01 (27 test) nằm ở mục 11. Ngày 16/12/2026 thêm 3 test cho R9 (lượt chờ quá ngày muốn khám) và 3 test cho Q18 (bác sĩ chỉ định đứng trước FIFO).

## 1. Mục tiêu bước

Kiểm chứng **hành vi** của chức năng theo AC/BR (không kiểm tra chi tiết cài đặt): mỗi AC có ít nhất một test, các luồng chạm ràng buộc DB hoặc tranh chấp dữ liệu có test đồng thời; chạy toàn bộ `npm test` và `npm run lint`.

## 2. Cách tiếp cận

- Ba file test, cùng phong cách: gọi HTTP thật vào `app`, PostgreSQL thật, reset dữ liệu trước mỗi test bằng `migrateAndSeed({ reset: true })`.
  - `tests/api.test.js`: 14 test chức năng gốc, không bị sửa.
  - `tests/matching.test.js`: 47 test ghép nối, trạng thái slot, chấp nhận/từ chối, quá hạn, bác sĩ bận, đệm 30 phút, chấp nhận hộ, `desiredDate`, đóng lượt quá ngày (R9), thứ tự khớp bác sĩ trước FIFO (Q18).
  - `tests/waitlist.test.js`: 31 test đăng ký, hủy, xem danh sách, phân quyền, đầu vào.
- **Không mock** dependency nào: hành vi cần chứng minh (BR-WL-01, BR-WL-05, tranh chấp khi chấp nhận) nằm ở ràng buộc DB và transaction, mock repository làm mất ý nghĩa test.
- Một số assertion đọc trực tiếp bảng `waiting_list` hoặc `slots` qua `pool` để xác minh trạng thái dữ liệu; một số test dựng trạng thái bằng SQL (slot trống "không qua luồng ghép", lượt `expired`) vì API đóng lượt hoặc tạo trạng thái đó không tồn tại.
- Thời gian được dựng bằng cách dời giờ slot (`moveSlotToMinutesFromNow`) thay vì giả lập đồng hồ.
- Các file chạy tuần tự (`--test-concurrency=1`) vì cùng dùng một DB.

**Tổng kết: 92 tests · 92 pass · 0 fail.**

## 3. Các scenario đã kiểm thử

Tên test là mô tả scenario; cột "Phạm vi" là mã AC/BR/task mà test kiểm chứng. Mô tả Given–When–Then từng test case: `test-cases-tu-acceptance-criteria.md`.

### 3.1. `tests/api.test.js` (#1–#14, chức năng gốc)

| # | Scenario | Phạm vi |
| --- | --- | --- |
| 1 | health endpoint is ready | Chức năng gốc |
| 2 | demo auth rejects requests without X-Demo-User-Id | Chức năng gốc |
| 3 | demo auth blocks patient from staff-only endpoint | Chức năng gốc |
| 4 | patient can book an available slot | Chức năng gốc |
| 5 | patient cannot book an already booked slot | Chức năng gốc |
| 6 | cancel appointment returns its slot to available | Chức năng gốc |
| 7 | staff confirms booked appointment | Chức năng gốc |
| 8 | staff can create a new available slot | Chức năng gốc |
| 9 | demo login requires a correct password | Chức năng gốc |
| 10 | demo login cannot be bypassed with userId alone | Chức năng gốc |
| 11 | staff cannot reopen a slot that still has an active appointment | Chức năng gốc |
| 12 | staff can reopen a slot once its appointment is cancelled | Chức năng gốc |
| 13 | concurrent booking of the same slot produces exactly one success | Chức năng gốc |
| 14 | staff can update slot status | Chức năng gốc |

### 3.2. `tests/matching.test.js` (#15–#61)

| # | Scenario | Phạm vi |
| --- | --- | --- |
| 15 | AC-02.1: slot vừa trống được tạm giữ cho ca urgent trước ca normal, hạn 15 phút | AC-02.1 |
| 16 | AC-02.2: cùng mức normal thì người đăng ký trước được chọn (FIFO) | AC-02.2 |
| 17 | AC-02.3: bỏ qua người trùng lịch ở khoa khác (SCHEDULE_CONFLICT), chọn người kế tiếp | AC-02.3 |
| 18 | AC-02.4: không ai chờ thì slot giữ available và đặt tự do được | AC-02.4 |
| 19 | BR-WL-02: lượt chờ chỉ định bác sĩ chỉ được ghép với slot của đúng bác sĩ đó | BR-WL-02 |
| 20 | CT-06: staff tạo slot mới hoặc mở lại slot cũng kích hoạt ghép nối | CT-06 |
| 21 | US-05: slot đã qua giờ không được ghép | US-05 |
| 22 | US-11 (đồng thời): 2 slot cùng trống một lúc, 1 người chờ -> chỉ 1 slot được tạm giữ | US-11 (đồng thời) |
| 23 | BR-WL-12: đăng ký chờ khi chuyên khoa còn slot trống trong ngày muốn khám -> 409 SLOTS_AVAILABLE | BR-WL-12 |
| 24 | T031: chỉ định bác sĩ thì chỉ được đề xuất slot của đúng bác sĩ đó | T031 |
| 25 | T031: sweeper ghép các lượt chờ còn sót theo thứ tự urgent → FIFO | T031 |
| 26 | CT-05: slot reserved không hiện công khai và không đặt trực tiếp được; staff không tự đặt reserved | CT-05 |
| 27 | CT-03: bệnh nhân thấy đề xuất kèm khung giờ, bác sĩ và thời gian còn lại | CT-03 |
| 28 | CT-05: khởi động lại server (seed chạy lại) không xóa slot đang tạm giữ; vẫn chấp nhận được | CT-05 |
| 29 | T035: không tạo được slot trùng giờ với slot khác của cùng bác sĩ | T035 |
| 30 | T035 (đồng thời): bấm 'Thêm khung giờ' 5 lần cùng lúc chỉ tạo đúng 1 slot | T035 (đồng thời) |
| 31 | T035: đổi giờ slot sang khung đang có slot khác của cùng bác sĩ bị chặn | T035 |
| 32 | AC-03.1: chấp nhận đề xuất -> tạo lịch booked, slot booked, lượt chờ accepted | AC-03.1 |
| 33 | AC-03.1 (đồng thời): 5 lần bấm chấp nhận cùng lúc chỉ tạo đúng 1 lịch hẹn | AC-03.1 (đồng thời) |
| 34 | AC-03.5: chấp nhận sau khi hết hạn trả 409 OFFER_NOT_AVAILABLE, dữ liệu không đổi | AC-03.5 |
| 35 | AC-03.5: chấp nhận sau khi bác sĩ hủy slot trả 409 | AC-03.5 |
| 36 | R-08: bệnh nhân không chấp nhận/từ chối được đề xuất của người khác | R-08 |
| 37 | AC-03.2: từ chối -> declined, slot chuyển ngay cho người kế tiếp | AC-03.2 |
| 38 | AC-03.2: từ chối khi không còn ai chờ -> slot về available | AC-03.2 |
| 39 | BR-WL-07: hủy lượt đang notified -> slot chuyển cho người kế tiếp | BR-WL-07 |
| 40 | AC-03.3: quét quá hạn -> expired, slot chuyển cho người kế tiếp | AC-03.3 |
| 41 | AC-03.3: đề xuất còn hạn không bị thu hồi; hết người chờ thì slot về available | AC-03.3 |
| 42 | AC-03.4: staff hủy slot reserved -> unavailable, lượt chờ về waiting với ưu tiên urgent | AC-03.4 |
| 43 | AC-03.4: lượt được hoàn trả đứng trước người normal đăng ký sớm hơn ở slot kế tiếp | AC-03.4 |
| 44 | CT-09: không cho mở lại slot đang tạm giữ thành available | CT-09 |
| 45 | R-01: slot còn dưới 30 phút tới giờ khám không được ghép khi vừa trống | R-01 |
| 46 | R-01: slot còn hơn 30 phút tới giờ khám vẫn được ghép | R-01 |
| 47 | R-01: tiến trình quét cũng bỏ qua slot cận giờ | R-01 |
| 48 | T036: staff chấp nhận hộ -> lịch thuộc về bệnh nhân, lưu tài khoản staff đã bấm | T036 |
| 49 | T036: bệnh nhân tự chấp nhận thì lưu tài khoản của chính bệnh nhân | T036 |
| 50 | T036: staff cũng không chấp nhận được đề xuất hết hạn, chưa có đề xuất hoặc không tồn tại | T036 |
| 51 | T036 (đồng thời): staff và bệnh nhân cùng bấm chấp nhận chỉ tạo 1 lịch hẹn | T036 (đồng thời) |
| 52 | T039: slot trống ở ngày khác ngày muốn khám thì không được ghép | T039 |
| 53 | T039: bỏ qua người khác ngày, chọn người đúng ngày dù đăng ký sau | T039 |
| 54 | T039 + BR-WL-12: còn slot trống đúng ngày thì bị từ chối, ngày khác không có slot thì được chờ | T039 + BR-WL-12 |
| 55 | T039: tiến trình quét cũng chỉ ghép slot đúng ngày; lượt hoàn trả vẫn giữ ngày muốn khám | T039 |
| 56 | R9: lượt 'waiting' đã qua ngày muốn khám được đóng 'expired'; lượt hôm nay và lượt cũ không ngày thì giữ | R9 |
| 57 | R9: sau khi lượt quá ngày bị đóng, bệnh nhân đăng ký lại được chuyên khoa đó | R9 |
| 58 | R9: đề xuất đang mở ('notified') không bị đóng dù ngày muốn khám đã qua | R9 |
| 59 | BR-WL-03: cùng mức ưu tiên, người chỉ định đúng bác sĩ của slot được chọn trước dù đăng ký sau | BR-WL-03 |
| 60 | BR-WL-03: urgent vẫn đứng trước người chỉ định đúng bác sĩ | BR-WL-03 |
| 61 | BR-WL-03: slot của bác sĩ khác thì người chỉ định bác sĩ 1 không đủ điều kiện, người chờ bác sĩ bất kỳ được chọn | BR-WL-03 |

### 3.3. `tests/waitlist.test.js` (#62–#92)

| # | Scenario | Phạm vi |
| --- | --- | --- |
| 62 | AC-01.1: bệnh nhân đăng ký chờ chuyên khoa với bất kỳ bác sĩ nào | AC-01.1 |
| 63 | BR-WL-02: không gửi anyDoctor thì mặc định chấp nhận bất kỳ bác sĩ nào | BR-WL-02 |
| 64 | AC-01.2: bệnh nhân chỉ định đúng một bác sĩ (anyDoctor = false) | AC-01.2 |
| 65 | AC-01.2: chỉ định bác sĩ nhưng thiếu doctorId thì bị từ chối | AC-01.2 |
| 66 | AC-01.2: bác sĩ không thuộc chuyên khoa đã chọn thì bị từ chối | AC-01.2 |
| 67 | AC-01.3: đăng ký lần hai cùng chuyên khoa trả ALREADY_IN_WAITING_LIST | AC-01.3 |
| 68 | AC-01.3 (đồng thời): 5 yêu cầu cùng lúc chỉ tạo đúng 1 lượt chờ hoạt động | AC-01.3 (đồng thời) |
| 69 | BR-WL-01: cùng bệnh nhân được chờ ở chuyên khoa khác | BR-WL-01 |
| 70 | BR-WL-01: bệnh nhân khác vẫn đăng ký được cùng chuyên khoa | BR-WL-01 |
| 71 | BR-WL-01: lượt chờ đã đóng không chặn đăng ký mới cùng chuyên khoa | BR-WL-01 |
| 72 | AC-01.7: bệnh nhân tự gửi priority urgent bị từ chối 403, không tạo lượt chờ | AC-01.7 |
| 73 | AC-01.7: bệnh nhân gửi priority normal hoặc không gửi thì vẫn được; giá trị lạ bị 400 | AC-01.7 |
| 74 | BR-WL-12: còn slot trống đúng ngày thì từ chối đăng ký chờ (cả bệnh nhân và nhân viên) | BR-WL-12 |
| 75 | BR-WL-12: slot ở ngày khác, của bác sĩ khác khi chỉ định bác sĩ, hoặc đã trống nhưng bị chặn thì không cản đăng ký | BR-WL-12 |
| 76 | Đầu vào: thiếu specializationId hoặc chuyên khoa không tồn tại | Đầu vào |
| 77 | T039: desiredDate bắt buộc, đúng định dạng và không ở quá khứ | T039 |
| 78 | T039: desiredDate được lưu và trả về; staff đăng ký hộ cũng phải có | T039 |
| 79 | Phân quyền: thiếu tài khoản demo bị 401 | Phân quyền |
| 80 | AC-01.1: phản hồi kèm thông báo 'Đã đăng ký danh sách chờ thành công' và lưu người tạo | AC-01.1 |
| 81 | AC-01.4: staff đăng ký hộ bệnh nhân với priority urgent, lưu mã nhân viên tạo | AC-01.4 |
| 82 | AC-01.4: staff không gửi priority thì mặc định normal | AC-01.4 |
| 83 | AC-01.4: staff thiếu patientId, bệnh nhân không tồn tại hoặc priority sai bị từ chối | AC-01.4 |
| 84 | AC-01.4 + BR-WL-01: staff đăng ký hộ vẫn bị chặn nếu bệnh nhân đã có lượt chờ hoạt động | AC-01.4 + BR-WL-01 |
| 85 | SEC 1.2: bệnh nhân gửi patientId của người khác vẫn chỉ đăng ký cho chính mình | SEC 1.2 |
| 86 | CT-03: bệnh nhân chỉ thấy lượt chờ của chính mình | CT-03 |
| 87 | AC-01.5: bệnh nhân hủy lượt chờ của mình -> cancelled và được đăng ký lại | AC-01.5 |
| 88 | BR-WL-07: bệnh nhân không hủy được lượt chờ của người khác (404, không lộ dữ liệu) | BR-WL-07 |
| 89 | BR-WL-07: staff hủy hộ lượt chờ của bất kỳ bệnh nhân nào | BR-WL-07 |
| 90 | BR-WL-07: hủy lượt đã đóng trả 409 WAITING_LIST_NOT_ACTIVE; id không tồn tại trả 404 | BR-WL-07 |
| 91 | BR-WL-07: hủy lượt đang notified cũng được (đóng lượt chờ) | BR-WL-07 |
| 92 | CT-10: staff xem danh sách chờ theo chuyên khoa, urgent trước rồi FIFO | CT-10 |

## 4. Bao phủ AC / BR

| AC / BR | Test | Ghi chú |
| --- | --- | --- |
| AC-01.1 | #62, #80 | |
| AC-01.2 | #64, #65, #66 | |
| AC-01.3 | #67, #68 | Có test đồng thời 5 yêu cầu |
| AC-01.4 | #81 → #84 | Chỉ qua API; form giao diện chưa có test tự động |
| AC-01.5 | #87 | |
| AC-01.6 (week4) | #23, #54, #74, #75 | |
| AC-01.7 (week4) | #72, #73 | |
| AC-02.1 → AC-02.4 | #15, #16, #17, #18 | |
| AC-03.1 | #32, #33 | Có test đồng thời |
| AC-03.2 | #37, #38 | |
| AC-03.3 | #40, #41 | Quét quá hạn gọi trực tiếp, không chờ 60 giây |
| AC-03.4 | #42, #43, #44 | |
| AC-03.5 | #34, #35 | |
| BR-WL-01 | #67 → #71, #84 | |
| BR-WL-02 | #19, #24, #63 → #66 | |
| BR-WL-03 | #15, #16, #25, #43, #59, #60, #61 | Q18: đích danh bác sĩ đứng trước FIFO; `urgent` vẫn đứng trước |
| BR-WL-04 | #17 | |
| BR-WL-05 | #22, #26, #28 | |
| BR-WL-06 | #37, #38, #40, #41 | |
| BR-WL-07 | #39, #87 → #91 | |
| BR-WL-08 | #42, #43 | |
| BR-WL-09 | #45, #46, #47 | |
| BR-WL-10 | #48 → #51 | |
| BR-WL-11 | #52 → #55, #77, #78 | |
| BR-WL-12 | #23, #54, #74, #75 | |
| BR-WL-13 | #72, #73 | |
| T035 | #29, #30, #31 | |
| R9 (review) | #56, #57, #58 | Lượt quá ngày bị đóng; đăng ký lại được; đề xuất đang mở không bị đóng |
| SEC (quyền, sở hữu) | #36, #85, #88, #79 | |

## 5. Kết quả chạy thật

Lần chạy ngày 16/12/2026 trên `postgres:16-alpine` (container tạm, cổng riêng, database trống):

```text
ℹ tests 92
ℹ suites 0
ℹ pass 92
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 12456.2841
```

`npm run lint` (`eslint .`): exit code 0, không có lỗi.

Kiểm tra đột biến (mutation check): đặt lại thứ tự cũ (FIFO trước bác sĩ) thì test "người chỉ định đúng bác sĩ được chọn trước dù đăng ký sau" (#59) thất bại, hai test còn lại vẫn đạt; trả lại thứ tự mới thì cả ba đạt.

Lưu ý: đợt 77 → 86 test (15/12/2026) chạy trên PostgreSQL 18 vì Docker lúc đó lỗi; từ lần chạy 89 test trở đi đều chạy trên bản 16 của dự án.

## 6. Dependency được mock

Không có. Lý do: xem mục 2.

## 7. Trường hợp chưa được kiểm thử / khó kiểm thử

| Trường hợp | Lý do |
| --- | --- |
| Giao diện (form bệnh nhân, form "Đăng ký hộ", nút "Nhận hộ", banner, đếm ngược) | Không có test giao diện tự động; đã kiểm tra thủ công trên trình duyệt |
| Sweeper tự chạy theo chu kỳ 60 giây và quét khi server khởi động lại | Test gọi trực tiếp `expireOverdueOffers`/`matchPendingEntries`; chưa có test cho vòng lặp và hành vi khởi động |
| Chấp nhận đúng lúc sweeper đang thu hồi cùng đề xuất | Chỉ có test đồng thời giữa nhiều lần chấp nhận (#33, #51) |
| Lỗi DB bất ngờ (mất kết nối) → 500 "Lỗi máy chủ" | Khó tạo trong test tích hợp |
| User role `patient` nhưng `patient_id = NULL` | Dữ liệu không hợp lệ theo seed; hành vi giống `POST /api/appointments` hiện có |
| Phân trang danh sách chờ, đổi mức ưu tiên sau khi tạo | Chưa hiện thực |

## 8. Giả định / hạn chế

- Test phụ thuộc id trong seed (bệnh nhân 1, 2, 3; chuyên khoa 1 → 5; bác sĩ 1 → 6; slot 1 → 12) và ngày của slot mẫu "ngày mai", giống quy ước của `tests/api.test.js`.
- Đây là test tích hợp mức API (gọi là "unit test" theo WB-3); không có unit test thuần cho service vì constitution VIII yêu cầu test từ AC và nhiều quy tắc cần DB thật.
- Câu chữ lỗi trong test là các câu đã được nhóm duyệt (Q12); nếu đổi câu chữ cần sửa test tương ứng.
- Trước mỗi test, `tests/matching.test.js` dựng Tim mạch "kín lịch" (hai slot ngày mai có người đặt, slot hôm nay bị chặn) để BR-WL-12 không chặn việc tạo lượt chờ.

## 9. Prompt đã dùng (đợt đầu, cho CT-01)

> Bạn là một Senior Software Engineer và Test Engineer. Dựa trên Development Context, Source Code vừa hiện thực của CT-01, Business Rules (BR-WL-01, BR-WL-02), Acceptance Criteria (AC-01.1–01.3) và Coding Standards, hãy xây dựng Unit Tests cho CT-01. Với mỗi test chỉ rõ scenario, BR/AC liên quan, expected behavior, dependency cần mock. Sinh test source code, tóm tắt phạm vi, chỉ ra trường hợp chưa bao phủ. Test theo behavior, không theo implementation; luồng chạm unique index phải có test đồng thời. Không tạo test ngoài phạm vi CT-01. Chạy `npm test` và `npm run lint`, dán kết quả thật.

## 10. Human Review (đợt đầu, cho CT-01)

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Unit Tests đã kiểm chứng đúng hành vi của coding task chưa? | Có — kiểm tra qua HTTP và trạng thái DB quan sát được. |
| Business Rules quan trọng đã được bao phủ chưa? | BR-WL-01 (gồm đồng thời, có mutation check) và BR-WL-02 đã bao phủ. |
| Có test nào phụ thuộc implementation thay vì behavior không? | Đề xuất: không; test 24 dùng SQL để dựng trạng thái `expired` vì API đóng lượt chưa tồn tại — cần Human chấp nhận cách dựng dữ liệu này. |
| Có trường hợp quan trọng nào chưa được kiểm thử? | Xem mục 7; không có trường hợp nào thuộc AC chính bị bỏ sót. |
| Nhóm đã sẵn sàng chuyển sang Code Review chưa? | Đề xuất: sẵn sàng. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)

## 11. Lịch sử số liệu và đợt CT-01

| Mốc | Số test | Ghi chú |
| --- | --- | --- |
| Baseline | 14 | `tests/api.test.js` |
| Sau CT-01 | 27 | 14 + 13 test trong `tests/waitlist.test.js` (AC-01.1 → 01.3, BR-WL-01, 02, SEC 1.2); chạy lặp 3 lần ổn định, mutation check xác nhận test đồng thời bắt được lỗi khi bỏ unique index |
| Trước các quyết định 15/12/2026 | 70 | CT-01 → CT-11, T031 → T035 |
| Sau T036 → T038 | 77 | Chấp nhận hộ, đệm 30 phút |
| Sau T039 | 83 | `desiredDate` |
| Sau T040 | 86 | Từ chối khi còn slot, `403` với `urgent` |
| Sau R9 (16/12/2026) | 89 | Đóng lượt chờ quá ngày muốn khám |
| Sau Q18 (16/12/2026) | 92 | Bác sĩ chỉ định đứng trước FIFO |

Thay đổi đáng chú ý so với đợt CT-01: test "SEC 1.2: ép `urgent` về `normal`" (#25 lúc đó) nay là hai test #72, #73 với kết quả `403 URGENT_NOT_ALLOWED` theo AC-01.7; 13 test của CT-01 hiện nằm ở #62 → #72, #76 và #79.
