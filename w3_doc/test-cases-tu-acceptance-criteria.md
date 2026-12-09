# Test Case xuất phát từ Acceptance Criteria — Chức năng Danh sách chờ (MedBook)

**Nguồn Acceptance Criteria:** `AcceptanceCriteria.md`, bộ spec tuần 2 của nhóm do Phạm Đàm Quân soạn (repo `ZeroGxMax/it5433-vibe-coding`, thư mục `documents/week2/activity1/`; bản sao trong `medbook/specification/week2/activity1/`).
**Phạm vi hiện thực tuần 3:** coding task **CT-01 — Bệnh nhân đăng ký danh sách chờ** (US-01; AC-01.1, AC-01.2, AC-01.3; BR-WL-01, BR-WL-02).
**Kết quả chạy gần nhất:** `npm test` trên `medbook/` cho **27 tests · 27 pass · 0 fail** (14 test cũ + 13 test mới của CT-01).

---

## 1. Nguyên tắc thiết kế

- Mỗi test case bắt nguồn từ **một Acceptance Criteria** (Given – When – Then), không bắt nguồn từ việc đọc code (constitution, nguyên tắc VIII).
- Mỗi AC có **ít nhất một test case cho luồng chính**, và thêm test case cho các biên hoặc ngoại lệ suy ra trực tiếp từ AC đó.
- Luồng nào chạm tới ràng buộc duy nhất trong cơ sở dữ liệu thì phải có **test đồng thời**.
- Dữ liệu test lấy từ seed của MedBook: bệnh nhân 1 (user 1), bệnh nhân 2 (user 3), nhân viên (user 2); chuyên khoa 1 = Tim mạch, 2 = Da liễu; bác sĩ 1 = BS. Phạm Mạnh Hùng (Tim mạch), bác sĩ 2 = BS. Nguyễn Thu Mai (Da liễu), bác sĩ 4 = BS. Hoàng Anh Tuấn (Tim mạch).

**Quy ước mã:** `TC-<mã AC>-<số thứ tự>`, ví dụ `TC-01.1-01` là test case số 1 của AC-01.1.
**Cột "Test tự động":** số thứ tự test trong kết quả `npm test` (file `medbook/tests/waitlist.test.js`).

---

## 2. Test case cho phạm vi CT-01 (đã tự động hóa và đã chạy)

### 2.1. AC-01.1 — Happy Path: đăng ký chờ với bất kỳ bác sĩ nào

> **Given** bệnh nhân đã đăng nhập, chuyên khoa Tim mạch hết slot trống. **When** bệnh nhân đăng ký danh sách chờ khoa Tim mạch với tùy chọn bất kỳ bác sĩ (`any_doctor = true`). **Then** hệ thống tạo lượt chờ `waiting`, ưu tiên `normal`, `created_at = now()`, và báo đăng ký thành công.

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.1-01 | Đăng ký thành công với bất kỳ bác sĩ | Bệnh nhân 1 đã đăng nhập, chưa có lượt chờ | `POST /api/waiting-list` với `{ specializationId: 1, anyDoctor: true }` | HTTP 201; `status = waiting`, `priority = normal`, `anyDoctor = true`, `doctorId = null`; `created_at` lệch so với hiện tại dưới 60 giây | #15 | ✅ Đạt |
| TC-01.1-02 | Không gửi tùy chọn bác sĩ thì mặc định là bất kỳ bác sĩ (BR-WL-02) | Như trên | `{ specializationId: 1 }`, không có `anyDoctor` | HTTP 201; `anyDoctor = true` | #16 | ✅ Đạt |

### 2.2. AC-01.2 — Alternative: chỉ định đúng một bác sĩ

> **Given** bệnh nhân muốn khám đúng một bác sĩ quen thuộc của khoa Tim mạch. **When** bệnh nhân chọn bác sĩ đó và chọn "Chỉ khám đúng bác sĩ này" (`any_doctor = false`). **Then** hệ thống lưu lượt chờ với đúng `doctor_id`, `any_doctor = false`, trạng thái `waiting` (BR-WL-02).

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.2-01 | Chỉ định bác sĩ hợp lệ | Bệnh nhân 1 chưa có lượt chờ | `{ specializationId: 1, doctorId: 1, anyDoctor: false }` | HTTP 201; `doctorId = 1`, `doctorName = "BS. Phạm Mạnh Hùng"`, `anyDoctor = false`, `status = waiting` | #17 | ✅ Đạt |
| TC-01.2-02 | Chọn "chỉ bác sĩ này" nhưng không gửi bác sĩ | Như trên | `{ specializationId: 1, anyDoctor: false }` | HTTP 400, thông báo yêu cầu chọn bác sĩ; không tạo lượt chờ nào | #18 | ✅ Đạt |
| TC-01.2-03 | Bác sĩ không thuộc chuyên khoa đã chọn | Như trên | `{ specializationId: 1, doctorId: 2, anyDoctor: false }` (bác sĩ 2 thuộc Da liễu) | HTTP 400, `"Bác sĩ không thuộc chuyên khoa đã chọn"` | #19 | ✅ Đạt |

### 2.3. AC-01.3 — Exception: chặn đăng ký trùng

> **Given** bệnh nhân đang có lượt chờ `waiting` ở khoa Tim mạch. **When** bệnh nhân gửi thêm một yêu cầu đăng ký chờ khoa Tim mạch. **Then** hệ thống từ chối nhờ ràng buộc duy nhất `uq_patient_active_waiting`, trả mã `ALREADY_IN_WAITING_LIST` kèm thông báo *"Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này"* (BR-WL-01).

| Mã | Mục tiêu | Tiền điều kiện | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.3-01 | Đăng ký lần hai cùng chuyên khoa bị chặn | Bệnh nhân 1 đã có lượt chờ khoa Tim mạch | Gửi lần 2 `{ specializationId: 1, doctorId: 4, anyDoctor: false }` | HTTP 409; `code = ALREADY_IN_WAITING_LIST`; đúng thông báo của AC; vẫn chỉ có 1 lượt chờ hoạt động | #20 | ✅ Đạt |
| TC-01.3-02 | **Đồng thời:** nhiều yêu cầu trùng gửi cùng lúc | Bệnh nhân 1 chưa có lượt chờ | Gửi song song 5 yêu cầu `{ specializationId: 1 }` | Đúng 1 yêu cầu HTTP 201, 4 yêu cầu HTTP 409 `ALREADY_IN_WAITING_LIST`; cơ sở dữ liệu còn đúng 1 lượt chờ hoạt động | #21 | ✅ Đạt |
| TC-01.3-03 | Biên: cùng bệnh nhân, **khác chuyên khoa** thì vẫn được đăng ký | Bệnh nhân 1 chưa có lượt chờ | Đăng ký khoa 1, sau đó đăng ký khoa 2 | Cả hai HTTP 201 (giới hạn tính theo từng chuyên khoa) | #22 | ✅ Đạt |
| TC-01.3-04 | Biên: **bệnh nhân khác**, cùng chuyên khoa thì vẫn được đăng ký | Hai bệnh nhân chưa có lượt chờ | Bệnh nhân 1 rồi bệnh nhân 2 cùng đăng ký khoa 1 | Cả hai HTTP 201 | #23 | ✅ Đạt |
| TC-01.3-05 | Biên: lượt chờ **đã đóng** không chặn đăng ký mới | Bệnh nhân 1 có lượt chờ khoa 1 ở trạng thái `expired` (dựng bằng SQL vì chưa có API đóng lượt) | Đăng ký lại khoa 1 | HTTP 201, tạo lượt chờ mới (id khác lượt cũ) | #24 | ✅ Đạt |

### 2.4. Test case bổ sung từ Business Rules và yêu cầu bảo mật (không trực tiếp từ AC)

Các test case này không có AC riêng nhưng bảo vệ những điều kiện mà AC-01.x ngầm giả định.

| Mã | Căn cứ | Mục tiêu | Dữ liệu / Bước thực hiện | Kết quả mong đợi | Test tự động | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| TC-SEC-01 | AC-01.1 ("ưu tiên `normal`") + Security Review rủi ro 1.2 | Bệnh nhân không tự nâng mình lên ca khẩn cấp | `{ specializationId: 1, priority: "urgent" }` | HTTP 201; `priority = normal` | #25 | ✅ Đạt |
| TC-IN-01 | Ràng buộc đầu vào | Thiếu chuyên khoa hoặc chuyên khoa không tồn tại | `{}` và `{ specializationId: 999 }` | HTTP 400 `"Thiếu specializationId"`; HTTP 404 `"Không tìm thấy chuyên khoa"` | #26 | ✅ Đạt |
| TC-AUTH-01 | AC-01.1 ("bệnh nhân đã đăng nhập") | Chưa đăng nhập hoặc sai vai trò | Không gửi tài khoản demo; dùng tài khoản nhân viên | HTTP 401; HTTP 403 `"Không đủ quyền"` (nhân viên đăng ký hộ thuộc CT-02) | #27 | ✅ Đạt |

### 2.5. Điểm lệch giữa AC và hiện thực CT-01 (cần nhóm xác nhận)

| AC | Nội dung trong AC | Hiện thực / Test | Đề xuất |
| --- | --- | --- | --- |
| AC-01.1 | Given "chuyên khoa hết slot trống" | API không kiểm tra điều kiện này; vẫn cho đăng ký khi khoa còn slot. Không có Business Rule nào quy định việc chặn. | [CẦN XÁC NHẬN] Có chặn đăng ký khi khoa còn slot không. Nếu có, cần thêm Business Rule và test case. |
| AC-01.1 | Hiển thị *"Đã đăng ký danh sách chờ thành công"* | API trả HTTP 201 kèm dữ liệu lượt chờ, không trả câu thông báo; câu này thuộc giao diện (CT-11). | Kiểm thử câu thông báo khi làm CT-11 (giao diện). |
| AC-01.2 | Ví dụ "Bác sĩ Nguyễn Văn Hùng, `doctor_id = 2`, khoa Tim mạch" | Seed thực tế: bác sĩ 2 là BS. Nguyễn Thu Mai (Da liễu); bác sĩ Tim mạch là BS. Phạm Mạnh Hùng (id 1). Test dùng id 1. | Cập nhật ví dụ trong AC cho khớp seed. |
| AC-01.2 | "Chỉ ghép nối khi chính bác sĩ đó có slot trống" | Phần ghép nối thuộc CT-06; CT-01 chỉ kiểm chứng việc lưu đúng `doctor_id` và `any_doctor = false`. | Kiểm chứng khi làm CT-06 (xem TC-02.x bên dưới). |

---

## 3. Test case cho các AC còn lại (đã thiết kế, chưa hiện thực)

Các AC dưới đây thuộc những coding task tiếp theo. Test case được thiết kế sẵn từ AC để dùng khi hiện thực task, và để QA ở Activity 2 biết phần nào **chưa kiểm thử được**.

| Mã | AC | Task | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01.4-01 | AC-01.4 Nhân viên đăng ký hộ ca khẩn cấp | CT-02 | Nhân viên đăng nhập; có bệnh nhân cần khám gấp | Nhân viên đăng ký chờ thay bệnh nhân với `priority = urgent` | Lượt chờ có `priority = urgent`, lưu mã nhân viên tạo, đứng nhóm ưu tiên cao nhất (BR-WL-03) | ⬜ Chưa hiện thực |
| TC-01.4-02 | AC-01.4 (bảo vệ) | CT-02 | Bệnh nhân đăng nhập | Bệnh nhân gọi chức năng đăng ký hộ | Bị từ chối (HTTP 403) | ⬜ Chưa hiện thực |
| TC-01.5-01 | AC-01.5 Bệnh nhân hủy lượt chờ | CT-04 | Bệnh nhân có lượt chờ `waiting` | Bệnh nhân hủy lượt chờ của mình | `status = cancelled`; báo hủy thành công; lượt không còn được xét ghép nối (BR-WL-07) | ⬜ Chưa hiện thực |
| TC-01.5-02 | AC-01.5 (quyền sở hữu) | CT-04 | Bệnh nhân 2 có lượt chờ | Bệnh nhân 1 hủy lượt chờ của bệnh nhân 2 | Bị từ chối; lượt chờ của bệnh nhân 2 giữ nguyên (BR-WL-07) | ⬜ Chưa hiện thực |
| TC-02.1-01 | AC-02.1 Ưu tiên `urgent` trước `normal` | CT-06 | Slot Tim mạch vừa trống; An (`normal`, chờ 08:00), Bình (`urgent`, chờ 08:30) | Kích hoạt ghép nối | Chọn Bình; slot `reserved`; lượt của Bình `notified`; `expires_at = now() + 15 phút` (BR-WL-03, BR-WL-05) | ⬜ Chưa hiện thực |
| TC-02.2-01 | AC-02.2 Cùng mức ưu tiên thì đến trước được trước | CT-06 | C (`normal`, 08:00), D (`normal`, 08:15) | Kích hoạt ghép nối | Chọn C; slot `reserved` cho C trong 15 phút | ⬜ Chưa hiện thực |
| TC-02.3-01 | AC-02.3 Bỏ qua bệnh nhân trùng lịch | CT-06 | Người đứng đầu đã có lịch `booked` khoa khác cùng giờ | Kích hoạt ghép nối | Bỏ qua người đó (giữ `waiting`), chọn người kế tiếp (BR-WL-04) | ⬜ Chưa hiện thực |
| TC-02.4-01 | AC-02.4 Danh sách chờ rỗng | CT-06 | Slot trống, không ai chờ khoa đó | Kích hoạt ghép nối | Slot giữ `available`, ai cũng đặt được | ⬜ Chưa hiện thực |
| TC-02.x-C | AC-02.1 (đồng thời) | CT-06 | Hai slot trống cùng lúc, một ứng viên | Kích hoạt ghép nối song song | Ứng viên chỉ được giữ một slot; không có slot nào bị giữ hai lần | ⬜ Chưa hiện thực |
| TC-03.1-01 | AC-03.1 Chấp nhận đề xuất | CT-07 | Đề xuất `notified`, còn hạn | Bệnh nhân chấp nhận, chọn khám trực tiếp | Trong một transaction: tạo lịch `booked`, slot `booked`, lượt chờ `accepted` | ⬜ Chưa hiện thực |
| TC-03.2-01 | AC-03.2 Từ chối đề xuất | CT-07 | Đề xuất `notified`, còn hạn | Bệnh nhân từ chối | Lượt chờ `declined`; slot về `available`; ghép nối ngay cho người kế tiếp (BR-WL-06) | ⬜ Chưa hiện thực |
| TC-03.3-01 | AC-03.3 Quá hạn 15 phút | CT-08 | Đề xuất `notified`, `expires_at` đã qua | Tiến trình quét quá hạn chạy | Lượt chờ `expired`; slot về `available`; ghép nối cho người kế tiếp (BR-WL-06) | ⬜ Chưa hiện thực |
| TC-03.3-02 | AC-03.3 (khởi động lại) | CT-08 | Có đề xuất quá hạn trong lúc server tắt | Khởi động lại server | Lần quét khi khởi động thu hồi ngay các đề xuất quá hạn | ⬜ Chưa hiện thực |
| TC-03.4-01 | AC-03.4 Bác sĩ hủy slot đang giữ chỗ | CT-09 | Slot `reserved` đang chờ bệnh nhân phản hồi | Nhân viên hủy slot | Slot `unavailable`; đề xuất bị hủy; lượt chờ về `waiting` với ưu tiên cao (BR-WL-08) | ⬜ Chưa hiện thực |
| TC-03.5-01 | AC-03.5 Chấp nhận trễ | CT-07 | Đề xuất vừa hết hạn hoặc slot vừa bị hủy | Bệnh nhân vẫn bấm chấp nhận | HTTP 409 *"Đề xuất đã hết hạn hoặc không còn khả dụng"*; dữ liệu không bị sai lệch | ⬜ Chưa hiện thực |
| TC-03.5-C | AC-03.5 (đồng thời) | CT-07, CT-08 | Đề xuất sắp hết hạn | Bệnh nhân chấp nhận đúng lúc tiến trình quét chạy | Chỉ một trong hai thắng; không vừa tạo lịch vừa nhả slot | ⬜ Chưa hiện thực |

---

## 4. Ma trận truy vết AC → Test case

| AC | Loại | Test case | Đã tự động hóa | Trạng thái |
| --- | --- | --- | --- | --- |
| AC-01.1 | Happy Path | TC-01.1-01, TC-01.1-02 (+ TC-SEC-01, TC-AUTH-01) | #15, #16 (+ #25, #27) | ✅ Đạt |
| AC-01.2 | Alternative | TC-01.2-01, TC-01.2-02, TC-01.2-03 | #17, #18, #19 | ✅ Đạt |
| AC-01.3 | Exception | TC-01.3-01 → TC-01.3-05 (có test đồng thời) | #20 → #24 | ✅ Đạt |
| AC-01.4 | Alternative (Staff) | TC-01.4-01, TC-01.4-02 | — | ⬜ CT-02 |
| AC-01.5 | Alternative (Cancel) | TC-01.5-01, TC-01.5-02 | — | ⬜ CT-04 |
| AC-02.1 → AC-02.4 | Ghép nối | TC-02.1-01, TC-02.2-01, TC-02.3-01, TC-02.4-01, TC-02.x-C | — | ⬜ CT-06 |
| AC-03.1 → AC-03.5 | Phản hồi / quá hạn | TC-03.1-01 → TC-03.5-C | — | ⬜ CT-07, CT-08, CT-09 |

**Tổng kết:** 3/3 AC thuộc phạm vi CT-01 đều có test case và cả 13 test tự động đều đạt. 11 AC còn lại đã có 16 test case thiết kế sẵn, chờ các task tiếp theo.

---

## 5. Cách chạy lại

```bash
cd medbook
docker start tuan3-bainap-db      # hoặc docker compose up -d db (cổng 55432)
DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook npm test
```

Kết quả mong đợi: `# tests 27 · # pass 27 · # fail 0`. Nếu thấy lỗi `ECONNREFUSED`, nghĩa là cơ sở dữ liệu chưa chạy; đây không phải lỗi test.

---

## 6. Human Review

- [ ] Mỗi AC thuộc CT-01 đã có ít nhất một test case trỏ về nó chưa?
- [ ] Test case có kiểm tra **hành vi** theo AC, không phụ thuộc chi tiết cài đặt không?
- [ ] Các điểm lệch ở mục 2.5 đã được nhóm xác nhận chưa?
- [ ] Test case thiết kế sẵn cho AC còn lại (mục 3) có đủ để dùng ở các task sau và ở Activity 2 không?

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
