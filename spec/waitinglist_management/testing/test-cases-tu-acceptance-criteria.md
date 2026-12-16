# Test Case xuất phát từ Acceptance Criteria — Chức năng Danh sách chờ (MedBook)

**Nguồn Acceptance Criteria:** `AcceptanceCriteria.md` trong thư mục này, do Phạm Đàm Quân soạn (repo gốc `ZeroGxMax/it5433-vibe-coding`, thư mục `documents/week2/activity1/`).
**Phạm vi hiện thực:** CT-01 → CT-11, đủ 14 AC (AC-01.1 → AC-03.5).
**Kết quả chạy gần nhất (16/12/2026):** `npm test` cho **92 tests · 92 pass · 0 fail** (14 test cũ + 47 test trong `tests/matching.test.js` + 31 test trong `tests/waitlist.test.js`), chạy trên `postgres:16-alpine`.

---

## 1. Nguyên tắc thiết kế

- Mỗi test case bắt nguồn từ **một Acceptance Criteria** (Given – When – Then), không bắt nguồn từ việc đọc code (constitution, nguyên tắc VIII).
- Mỗi AC có **ít nhất một test case cho luồng chính**, và thêm test case cho các biên hoặc ngoại lệ suy ra trực tiếp từ AC đó.
- Luồng nào chạm tới ràng buộc duy nhất trong cơ sở dữ liệu thì phải có **test đồng thời**.
- Dữ liệu test lấy từ seed của MedBook: bệnh nhân 1 (user 1), bệnh nhân 2 (user 3), nhân viên (user 2); chuyên khoa 1 = Tim mạch, 2 = Da liễu; bác sĩ 1 = BS. Phạm Mạnh Hùng (Tim mạch), bác sĩ 2 = BS. Nguyễn Thu Mai (Da liễu), bác sĩ 4 = BS. Hoàng Anh Tuấn (Tim mạch).

**Quy ước mã:** `TC-<mã AC>-<số thứ tự>`, ví dụ `TC-01.1-01` là test case số 1 của AC-01.1.
**Mọi request đăng ký** trong các bảng dưới mặc định kèm `desiredDate` hợp lệ (ngày của slot mẫu "ngày mai") và chuyên khoa không còn slot trống ngày đó (BR-WL-12, các test chặn hết slot trước); các trường hợp thiếu hoặc sai ngày ở TC-11-01.

**Cột "Test tự động":** số thứ tự test trong kết quả `npm test` ngày 16/12/2026. Thứ tự chạy: `api.test.js` #1–#14, `matching.test.js` #15–#61, `waitlist.test.js` #62–#92. (Các số #15–#27 trong `unit-test-report.md` là của lần chạy CT-01, nay là #62–#79.)

---

## 2. Test case cho phạm vi CT-01 (đã tự động hóa và đã chạy)

### 2.1. AC-01.1 — Happy Path: đăng ký chờ với bất kỳ bác sĩ nào

> **Given** bệnh nhân đã đăng nhập, chuyên khoa Tim mạch hết slot trống. **When** bệnh nhân đăng ký danh sách chờ khoa Tim mạch với tùy chọn bất kỳ bác sĩ (`any_doctor = true`). **Then** hệ thống tạo lượt chờ `waiting`, ưu tiên `normal`, `created_at = now()`, và báo đăng ký thành công.

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.1-01 | Đăng ký thành công với bất kỳ bác sĩ | Bệnh nhân 1 đã đăng nhập, chưa có lượt chờ | `POST /api/waiting-list` với `{ specializationId: 1, anyDoctor: true }` | HTTP 201; `status = waiting`, `priority = normal`, `anyDoctor = true`, `doctorId = null`; `created_at` lệch so với hiện tại dưới 60 giây | #62 | ✅ Đạt |
| TC-01.1-02 | Không gửi tùy chọn bác sĩ thì mặc định là bất kỳ bác sĩ (BR-WL-02) | Như trên | `{ specializationId: 1 }`, không có `anyDoctor` | HTTP 201; `anyDoctor = true` | #63 | ✅ Đạt |

### 2.2. AC-01.2 — Alternative: chỉ định đúng một bác sĩ

> **Given** bệnh nhân muốn khám đúng một bác sĩ quen thuộc của khoa Tim mạch. **When** bệnh nhân chọn bác sĩ đó và chọn "Chỉ khám đúng bác sĩ này" (`any_doctor = false`). **Then** hệ thống lưu lượt chờ với đúng `doctor_id`, `any_doctor = false`, trạng thái `waiting` (BR-WL-02).

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.2-01 | Chỉ định bác sĩ hợp lệ | Bệnh nhân 1 chưa có lượt chờ | `{ specializationId: 1, doctorId: 1, anyDoctor: false }` | HTTP 201; `doctorId = 1`, `doctorName = "BS. Phạm Mạnh Hùng"`, `anyDoctor = false`, `status = waiting` | #64 | ✅ Đạt |
| TC-01.2-02 | Chọn "chỉ bác sĩ này" nhưng không gửi bác sĩ | Như trên | `{ specializationId: 1, anyDoctor: false }` | HTTP 400, thông báo yêu cầu chọn bác sĩ; không tạo lượt chờ nào | #65 | ✅ Đạt |
| TC-01.2-03 | Bác sĩ không thuộc chuyên khoa đã chọn | Như trên | `{ specializationId: 1, doctorId: 2, anyDoctor: false }` (bác sĩ 2 thuộc Da liễu) | HTTP 400, `"Bác sĩ không thuộc chuyên khoa đã chọn"` | #66 | ✅ Đạt |

### 2.3. AC-01.3 — Exception: chặn đăng ký trùng

> **Given** bệnh nhân đang có lượt chờ `waiting` ở khoa Tim mạch. **When** bệnh nhân gửi thêm một yêu cầu đăng ký chờ khoa Tim mạch. **Then** hệ thống từ chối nhờ ràng buộc duy nhất `uq_patient_active_waiting`, trả mã `ALREADY_IN_WAITING_LIST` kèm thông báo *"Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này"* (BR-WL-01).

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.3-01 | Đăng ký lần hai cùng chuyên khoa bị chặn | Bệnh nhân 1 đã có lượt chờ khoa Tim mạch | Gửi lần 2 `{ specializationId: 1, doctorId: 4, anyDoctor: false }` | HTTP 409; `code = ALREADY_IN_WAITING_LIST`; đúng thông báo của AC; vẫn chỉ có 1 lượt chờ hoạt động | #67 | ✅ Đạt |
| TC-01.3-02 | **Đồng thời:** nhiều yêu cầu trùng gửi cùng lúc | Bệnh nhân 1 chưa có lượt chờ | Gửi song song 5 yêu cầu `{ specializationId: 1 }` | Đúng 1 yêu cầu HTTP 201, 4 yêu cầu HTTP 409 `ALREADY_IN_WAITING_LIST`; cơ sở dữ liệu còn đúng 1 lượt chờ hoạt động | #68 | ✅ Đạt |
| TC-01.3-03 | Biên: cùng bệnh nhân, **khác chuyên khoa** thì vẫn được đăng ký | Bệnh nhân 1 chưa có lượt chờ | Đăng ký khoa 1, sau đó đăng ký khoa 2 | Cả hai HTTP 201 (giới hạn tính theo từng chuyên khoa) | #69 | ✅ Đạt |
| TC-01.3-04 | Biên: **bệnh nhân khác**, cùng chuyên khoa thì vẫn được đăng ký | Hai bệnh nhân chưa có lượt chờ | Bệnh nhân 1 rồi bệnh nhân 2 cùng đăng ký khoa 1 | Cả hai HTTP 201 | #70 | ✅ Đạt |
| TC-01.3-05 | Biên: lượt chờ **đã đóng** không chặn đăng ký mới | Bệnh nhân 1 có lượt chờ khoa 1 ở trạng thái `expired` (dựng bằng SQL để không phải đợi 15 phút) | Đăng ký lại khoa 1 | HTTP 201, tạo lượt chờ mới (id khác lượt cũ) | #71 | ✅ Đạt |

### 2.4. Test case bổ sung từ Business Rules và yêu cầu bảo mật (không trực tiếp từ AC)

Các test case này không có AC riêng nhưng bảo vệ những điều kiện mà AC-01.x ngầm giả định.

| Mã | Căn cứ | Mục tiêu | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-SEC-01 | AC-01.7 + Security Review rủi ro 1.2 | Bệnh nhân không tự nâng mình lên ca khẩn cấp | `{ specializationId: 1, priority: "urgent" }` | HTTP 403 `URGENT_NOT_ALLOWED`, không tạo lượt chờ; gửi `normal` hoặc bỏ trống vẫn 201, giá trị lạ 400 | #72, #73 | ✅ Đạt |
| TC-IN-01 | Ràng buộc đầu vào | Thiếu chuyên khoa hoặc chuyên khoa không tồn tại | `{}` và `{ specializationId: 999 }` | HTTP 400 `"Thiếu specializationId"`; HTTP 404 `"Không tìm thấy chuyên khoa"` | #76 | ✅ Đạt |
| TC-AUTH-01 | AC-01.1 ("bệnh nhân đã đăng nhập") | Chưa đăng nhập hoặc sai vai trò | Không gửi tài khoản demo; bệnh nhân gọi API của nhân viên; nhân viên gọi API của bệnh nhân | HTTP 401; HTTP 403 (từ CT-02, nhân viên được phép đăng ký hộ nên `POST /api/waiting-list` không còn trả 403) | #79, #86, #92, #36 | ✅ Đạt |

### 2.5. Điểm lệch giữa AC và hiện thực

| AC | Nội dung trong AC | Hiện thực / Test | Trạng thái |
| --- | --- | --- | --- |
| AC-01.1 | Given "chuyên khoa hết slot trống" | Còn slot trống trong ngày muốn khám thì từ chối `409 SLOTS_AVAILABLE` (#23, #54). | Đã chốt lại 15/12/2026 (Q16, BR-WL-12), thay quyết định ngày 09/12/2026 |
| AC-01.1 | Hiển thị *"Đã đăng ký danh sách chờ thành công"* | API trả câu này trong `message`, giao diện hiển thị lại (#74). | Đã khớp |
| AC-01.2 | Ví dụ "Bác sĩ Nguyễn Văn Hùng, `doctor_id = 2`, khoa Tim mạch" | Dữ liệu mẫu: bác sĩ 2 là BS. Nguyễn Thu Mai (Da liễu); bác sĩ Tim mạch là BS. Phạm Mạnh Hùng (id 1). Test dùng id 1. | Khác ví dụ, không khác hành vi |
| AC-01.2 | "Chỉ ghép nối khi chính bác sĩ đó có slot trống" | Đã có test ghép nối (#19, #24). | Đã khớp |

---

## 3. Test case cho CT-02 → CT-09

| Mã | AC | Task | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-01.4-01 | AC-01.4 Nhân viên đăng ký hộ ca khẩn cấp | CT-02 | Nhân viên đăng nhập; có bệnh nhân cần khám gấp | Nhân viên đăng ký chờ thay bệnh nhân với `priority = urgent` | Lượt chờ có `priority = urgent`, lưu mã nhân viên tạo, đứng nhóm ưu tiên cao nhất (BR-WL-03) | #81, #82, #92 | ✅ Đạt |
| TC-01.4-02 | AC-01.4 (bảo vệ) | CT-02 | Bệnh nhân đăng nhập | Bệnh nhân gửi `patientId` của người khác | `patientId` bị bỏ qua, chỉ đăng ký cho chính mình (thiết kế ban đầu là trả 403) | #85 | ✅ Đạt |
| TC-01.4-03 | AC-01.4 (đầu vào) | CT-02 | Nhân viên đăng nhập | Thiếu `patientId`; bệnh nhân không tồn tại; `priority` sai; bệnh nhân đã có lượt hoạt động | HTTP 400; 404; 400; 409 `ALREADY_IN_WAITING_LIST` | #83, #84 | ✅ Đạt |
| TC-01.5-01 | AC-01.5 Bệnh nhân hủy lượt chờ | CT-04 | Bệnh nhân có lượt chờ `waiting` | Bệnh nhân hủy lượt chờ của mình | `status = cancelled`; báo hủy thành công; đăng ký lại được (BR-WL-07) | #87 | ✅ Đạt |
| TC-01.5-02 | AC-01.5 (quyền sở hữu) | CT-04 | Bệnh nhân 2 có lượt chờ | Bệnh nhân 1 hủy lượt chờ của bệnh nhân 2; nhân viên hủy hộ | Bệnh nhân 1 nhận HTTP 404, lượt chờ giữ nguyên; nhân viên hủy được (BR-WL-07) | #88, #89 | ✅ Đạt |
| TC-01.5-03 | AC-01.5 (trạng thái) | CT-04 | Lượt đã đóng; lượt đang `notified` | Hủy lượt | Lượt đã đóng: HTTP 409 `WAITING_LIST_NOT_ACTIVE`; lượt `notified`: hủy được, slot chuyển cho người kế tiếp | #90, #91, #39 | ✅ Đạt |
| TC-02.1-01 | AC-02.1 Ưu tiên `urgent` trước `normal` | CT-06 | Slot Tim mạch vừa trống; một người `normal` chờ trước, một người `urgent` chờ sau | Hủy lịch hẹn để slot trống | Chọn người `urgent`; slot `reserved`; lượt chờ `notified`; `expires_at = now() + 15 phút` (BR-WL-03, BR-WL-05) | #15 | ✅ Đạt |
| TC-02.2-01 | AC-02.2 Cùng mức ưu tiên thì đến trước được trước | CT-06 | Hai người cùng `normal` | Hủy lịch hẹn để slot trống | Chọn người đăng ký trước | #16 | ✅ Đạt |
| TC-02.2-02 | BR-WL-03 (Q18) Đích danh bác sĩ đứng trước FIFO | CT-06 | Hai người cùng `normal`: một người chọn bác sĩ bất kỳ (đăng ký trước), một người chỉ định bác sĩ của slot (đăng ký sau); hoặc có thêm một ca `urgent`; hoặc slot thuộc bác sĩ khác | Hủy lịch hẹn để slot của bác sĩ đó trống | Người chỉ định đúng bác sĩ được chọn dù đăng ký sau; ca `urgent` vẫn được chọn trước; slot của bác sĩ khác thì chọn người chờ bác sĩ bất kỳ | #59, #60, #61 | ✅ Đạt |
| TC-02.3-01 | AC-02.3 Bỏ qua bệnh nhân trùng lịch | CT-06 | Người đứng đầu đã có lịch khoa khác cùng giờ | Hủy lịch hẹn để slot trống | Bỏ qua người đó (giữ `waiting`), chọn người kế tiếp (BR-WL-04) | #17 | ✅ Đạt |
| TC-02.4-01 | AC-02.4 Danh sách chờ rỗng | CT-06 | Slot trống, không ai chờ khoa đó | Hủy lịch hẹn để slot trống | Slot giữ `available`, ai cũng đặt được | #18 | ✅ Đạt |
| TC-02.x-01 | AC-02.1 (nguồn slot) | CT-06 | Có người chờ | Nhân viên tạo slot mới hoặc mở lại slot; slot đã qua giờ | Slot mới/mở lại được ghép ngay; slot đã qua giờ không được ghép | #20, #21 | ✅ Đạt |
| TC-02.x-C | AC-02.1 (đồng thời) | CT-06 | Hai slot trống cùng lúc, một ứng viên | Hủy hai lịch song song | Ứng viên chỉ được giữ một slot; slot còn lại `available` | #22 | ✅ Đạt |
| TC-03.0-01 | US-03 Xem đề xuất | CT-03, CT-05 | Có đề xuất `notified` | Bệnh nhân xem lượt chờ; người khác thử đặt slot đó | Thấy khung giờ, bác sĩ, thời gian còn lại; slot `reserved` không hiện công khai và không đặt được (409) | #26, #27 | ✅ Đạt |
| TC-03.1-01 | AC-03.1 Chấp nhận đề xuất | CT-07 | Đề xuất `notified`, còn hạn | Bệnh nhân chấp nhận, chọn khám trực tiếp | Trong một transaction: tạo lịch `booked`, slot `booked`, lượt chờ `accepted` | #32 | ✅ Đạt |
| TC-03.1-C | AC-03.1 (đồng thời) | CT-07 | Đề xuất `notified`, còn hạn | Bấm chấp nhận 5 lần cùng lúc | Chỉ tạo đúng 1 lịch hẹn | #33 | ✅ Đạt |
| TC-03.2-01 | AC-03.2 Từ chối đề xuất | CT-07 | Đề xuất `notified`, còn hạn | Bệnh nhân từ chối | Lượt chờ `declined`; slot chuyển ngay cho người kế tiếp, hoặc về `available` nếu không còn ai (BR-WL-06) | #37, #38 | ✅ Đạt |
| TC-03.3-01 | AC-03.3 Quá hạn 15 phút | CT-08 | Đề xuất `notified`, `expires_at` đã qua | Gọi hàm quét quá hạn | Lượt chờ `expired`; slot ghép cho người kế tiếp hoặc về `available`; đề xuất còn hạn không bị thu hồi (BR-WL-06) | #40, #41 | ✅ Đạt |
| TC-03.3-02 | AC-03.3 (khởi động lại) | CT-08 | Có đề xuất quá hạn trong lúc server tắt | Khởi động lại server | Lần quét khi khởi động thu hồi ngay các đề xuất quá hạn | — (đã có code: `timeoutSweeper` quét ngay khi khởi động) | ⬜ Chưa có test |
| TC-03.4-01 | AC-03.4 Nhân viên hủy slot đang giữ chỗ (bác sĩ bận) | CT-09 | Slot `reserved` đang chờ bệnh nhân phản hồi | Nhân viên hủy slot | Slot `unavailable`; lượt chờ về `waiting` với `priority = urgent` và được ưu tiên ở slot kế tiếp; không mở lại trực tiếp được slot đang giữ (BR-WL-08) | #42, #43, #44 | ✅ Đạt |
| TC-03.5-01 | AC-03.5 Chấp nhận trễ | CT-07 | Đề xuất vừa hết hạn hoặc slot vừa bị hủy | Bệnh nhân vẫn bấm chấp nhận | HTTP 409 *"Đề xuất đã hết hạn hoặc không còn khả dụng"*; dữ liệu không bị sai lệch | #34, #35 | ✅ Đạt |
| TC-03.5-02 | R-08 (quyền sở hữu) | CT-07 | Đề xuất của bệnh nhân khác | Bệnh nhân khác chấp nhận hoặc từ chối; nhân viên từ chối hộ | HTTP 404 với bệnh nhân khác, 403 với nhân viên từ chối hộ | #36 | ✅ Đạt |
| TC-09-01 | BR-WL-09 Khoảng đệm 30 phút | T037 | Có người chờ; slot còn 29 hoặc 31 phút tới giờ khám | Hủy lịch hẹn; đăng ký chờ; chạy tiến trình quét | 29 phút: không ghép, slot giữ `available`. 31 phút: ghép bình thường | #45 → #47 | ✅ Đạt |
| TC-10-01 | BR-WL-10 Nhân viên chấp nhận hộ | T036 | Đề xuất `notified`, còn hạn | Nhân viên chấp nhận; bệnh nhân tự chấp nhận | Lịch hẹn thuộc về bệnh nhân; `acceptedBy` là tài khoản đã bấm | #48, #49 | ✅ Đạt |
| TC-10-02 | BR-WL-10 (trạng thái) | T036 | Lượt đang `waiting`; đề xuất đã hết hạn; lượt không tồn tại | Nhân viên chấp nhận | HTTP 409; 409 `OFFER_NOT_AVAILABLE`; 404 | #50 | ✅ Đạt |
| TC-10-C | BR-WL-10 (đồng thời) | T036 | Đề xuất `notified`, còn hạn | Nhân viên và bệnh nhân cùng bấm chấp nhận | Một yêu cầu 200, một yêu cầu 409; chỉ 1 lịch hẹn | #51 | ✅ Đạt |
| TC-11-01 | BR-WL-11 Ngày muốn khám (đầu vào) | T039 | Bệnh nhân hoặc nhân viên đăng nhập | Đăng ký thiếu `desiredDate`; sai định dạng (`15/12/2026`, `2026-02-30`, `mai`, số); ngày quá khứ; staff đăng ký hộ thiếu ngày | HTTP 400 với từng thông báo tương ứng; không tạo lượt chờ | #77, #78 | ✅ Đạt |
| TC-11-02 | BR-WL-11 (ghép đúng ngày) | T039 | Hai người chờ cùng chuyên khoa: một người muốn ngày khác, một người đúng ngày slot | Slot trống (hủy lịch); đăng ký khi đã có slot trống; tiến trình quét | Chỉ người đúng ngày được đề xuất, kể cả khi đăng ký sau; người khác ngày vẫn `waiting` | #52 → #54 | ✅ Đạt |
| TC-11-03 | BR-WL-11 (hoàn trả) | T039 | Lượt được đề xuất rồi slot bị chặn vì bác sĩ bận | Nhân viên chặn slot | Lượt về `waiting`, `urgent` và **giữ nguyên ngày muốn khám** | #55 | ✅ Đạt |
| TC-11-04 | BR-WL-11 (lượt quá ngày, R9) | R9 | Lượt `waiting` có `desiredDate` đã qua; lượt hôm nay; lượt cũ không có ngày; lượt `notified` quá ngày | Tiến trình quét chạy | Chỉ lượt `waiting` quá ngày chuyển `expired` (và bệnh nhân đăng ký lại được chuyên khoa đó); lượt hôm nay, lượt cũ không ngày và đề xuất đang mở không bị đóng | #56, #57, #58 | ✅ Đạt |
| TC-12-01 | BR-WL-12 Chỉ đăng ký chờ khi hết slot (AC-01.6) | T040 | Chuyên khoa còn slot `available` chưa qua giờ trong ngày muốn khám | Bệnh nhân hoặc nhân viên đăng ký chờ | HTTP 409 `SLOTS_AVAILABLE`, không tạo lượt chờ, slot vẫn `available`. Slot ngày khác, của bác sĩ khác khi chỉ định bác sĩ, hoặc đã bị chặn thì không cản đăng ký | #23, #54, #74, #75 | ✅ Đạt |
| TC-13-01 | BR-WL-13 Bệnh nhân không tự gán `urgent` (AC-01.7) | T040 | Bệnh nhân đăng nhập | Gửi `priority: "urgent"`; gửi `normal` hoặc bỏ trống; gửi giá trị lạ | `urgent`: HTTP 403 `URGENT_NOT_ALLOWED`, không tạo lượt chờ; `normal`/bỏ trống: 201; giá trị lạ: 400 | #72, #73 | ✅ Đạt |
| TC-03.5-C | AC-03.5 (đồng thời) | CT-07, CT-08 | Đề xuất sắp hết hạn | Bệnh nhân chấp nhận đúng lúc tiến trình quét chạy | Chỉ một trong hai thắng; không vừa tạo lịch vừa nhả slot | — | ⬜ Chưa có test |

Test bổ sung ngoài AC: #23 → #25 (BR-WL-12 từ chối khi còn slot; T031 chỉ định bác sĩ; quét lượt còn sót theo urgent → FIFO), #28 (khởi động lại không xóa slot đang giữ), #29 → #31 (chặn slot chồng giờ, T035).

---

## 4. Ma trận truy vết AC → Test case

| AC | Loại | Test case | Test tự động | Trạng thái |
| --- | --- | --- | --- | --- |
| AC-01.1 | Happy Path | TC-01.1-01, TC-01.1-02 (+ TC-SEC-01, TC-AUTH-01) | #56, #57, #74 (+ #66, #73) | ✅ Đạt |
| AC-01.2 | Alternative | TC-01.2-01, TC-01.2-02, TC-01.2-03 | #58, #59, #60, #19, #24 | ✅ Đạt |
| AC-01.3 | Exception | TC-01.3-01 → TC-01.3-05 (có test đồng thời) | #61 → #65 | ✅ Đạt |
| AC-01.4 | Alternative (Staff) | TC-01.4-01 → TC-01.4-03 | #75 → #79 | ✅ Đạt (API; form giao diện chưa có test tự động) |
| AC-01.5 | Alternative (Cancel) | TC-01.5-01 → TC-01.5-03 | #81 → #85, #39 | ✅ Đạt |
| AC-02.1 → AC-02.4 | Ghép nối | TC-02.1-01 → TC-02.x-C | #15 → #18, #20 → #22 | ✅ Đạt |
| AC-03.1 → AC-03.5 | Phản hồi / quá hạn | TC-03.0-01 → TC-03.5-C | #26, #27, #32 → #38, #40 → #44 | ✅ Đạt; còn TC-03.3-02 và TC-03.5-C chưa có test |
| BR-WL-09, BR-WL-10 | Quy tắc bổ sung 15/12/2026 | TC-09-01, TC-10-01 → TC-10-C | #45 → #51 | ✅ Đạt |
| BR-WL-11 | Ngày muốn khám | TC-11-01 → TC-11-03 | #52 → #55, #71, #72 | ✅ Đạt |
| BR-WL-12 | Chỉ đăng ký chờ khi hết slot (AC-01.6) | TC-12-01 | #23, #54, #68, #69 | ✅ Đạt |
| BR-WL-13 | Bệnh nhân không tự gán `urgent` (AC-01.7) | TC-13-01 | #66, #67 | ✅ Đạt |

**Tổng kết:** 14/14 AC đều có test tự động và đều đạt. Còn 2 test case chưa tự động hóa: TC-03.3-02 (quét khi khởi động lại) và TC-03.5-C (chấp nhận đúng lúc quét quá hạn).

---

## 5. Cách chạy lại

Bộ test **xóa sạch dữ liệu** của database mà nó trỏ tới, nên dùng một PostgreSQL tạm (chạy ở thư mục gốc repo):

```bash
docker run -d --rm --name medbook-testdb -e POSTGRES_USER=medbook -e POSTGRES_PASSWORD=medbook \
  -e POSTGRES_DB=medbook -p 55440:5432 postgres:16-alpine
DATABASE_URL=postgres://medbook:medbook@localhost:55440/medbook npm test
docker stop medbook-testdb
```

Kết quả mong đợi: `tests 92 · pass 92 · fail 0`. Nếu thấy lỗi `ECONNREFUSED`, nghĩa là cơ sở dữ liệu chưa chạy; đây không phải lỗi test.

---

## 6. Human Review

- [ ] Mỗi AC đã có ít nhất một test case trỏ về nó chưa?
- [ ] Test case có kiểm tra **hành vi** theo AC, không phụ thuộc chi tiết cài đặt không?
- [ ] Các điểm lệch ở mục 2.5 đã được nhóm xác nhận chưa?
- [ ] Có cần bổ sung test cho TC-03.3-02 và TC-03.5-C trước khi bàn giao không?

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
