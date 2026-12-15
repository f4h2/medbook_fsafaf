# Tài khoản và dữ liệu mẫu để test MedBook

Dữ liệu mẫu giống nhau ở cả hai bản. Lấy từ `src/db/seed.js`, đã kiểm tra trên hệ thống đang chạy ngày 09/12/2026.

| | Bản gốc | Bản sau thay đổi |
| --- | --- | --- |
| Địa chỉ | http://localhost:4301 (nền cam, nhãn "BẢN GỐC") | http://localhost:4300 |
| Danh sách chờ | Không có (API trả `404`) | Có (giao diện và API) |

> **Mật khẩu chung cho mọi tài khoản: `demo123`**
> Đây là bản demo phục vụ giảng dạy: mật khẩu lưu dạng chữ thường, xác thực bằng header giả lập (ADR-002).

---

## 1. Tài khoản

### Bệnh nhân (`patient`)

| Id tài khoản (`X-Demo-User-Id`) | Họ tên | Email | `patientId` |
| --- | --- | --- | --- |
| `1` | Nguyễn Minh An | `an@medbook.local` | 1 |
| `3` | Trần Hà Linh | `linh@medbook.local` | 2 |
| `4` | Lê Quang Huy | `huy@medbook.local` | 3 |
| `5` | Phạm Thảo Nhi | `nhi@medbook.local` | 4 |
| `6` | Đỗ Hoàng Nam | `nam@medbook.local` | 5 |

**Làm được (cả hai bản):** tìm bác sĩ, xem giờ trống, giữ chỗ, hủy lịch của mình.

**Chỉ ở bản sau thay đổi (giao diện, mục "Danh sách chờ", hoặc API):**
- Đăng ký danh sách chờ cho chính mình. Mức ưu tiên luôn là `normal`.
- Xem lượt chờ của mình (`GET /api/waiting-list/my`).
- Hủy lượt chờ của mình.
- Nhận đề xuất slot kèm đếm ngược 15 phút, chấp nhận hoặc từ chối (`POST /api/waiting-list/:id/accept`, `/decline`).

### Nhân viên (`staff`)

| Id tài khoản (`X-Demo-User-Id`) | Họ tên | Email |
| --- | --- | --- |
| `2` | Điều phối viên Mai | `mai.staff@medbook.local` |
| `7` | Trưởng ca Khánh | `khanh.staff@medbook.local` |
| `8` | Lễ tân Lan | `lan.staff@medbook.local` |

**Làm được (cả hai bản):** xem toàn bộ lịch hẹn, xác nhận hoặc hủy lịch, quản lý khung giờ (thêm, sửa, chặn giờ).

**Chỉ ở bản sau thay đổi:**
- Xem danh sách chờ theo chuyên khoa (giao diện hoặc `GET /api/waiting-list`).
- Hủy hộ lượt chờ của bất kỳ bệnh nhân nào (giao diện hoặc API).
- Chấp nhận đề xuất hộ bệnh nhân: nút "Nhận hộ" hoặc `POST /api/waiting-list/:id/accept`. Không từ chối hộ được.
- Hủy slot đang tạm giữ vì bác sĩ bận: nút "Hủy slot (bác sĩ bận)".
- Đăng ký chờ hộ bệnh nhân bằng `patientId`, được chọn mức `normal` hoặc `urgent` (form "Đăng ký hộ" hoặc API).

---

## 2. Cách dùng tài khoản

### Trên giao diện web

1. Mở trang.
2. Chọn tài khoản trong ô **"Tài khoản có sẵn"** hoặc gõ email.
3. Nhập mật khẩu `demo123`.

### Khi gọi API (curl, Postman, DevTools)

Không cần đăng nhập. Gửi header `X-Demo-User-Id` với giá trị là **id tài khoản** (cột đầu tiên trong các bảng trên). **Không dùng `patientId` cho header này.**

```bash
DAY=$(date +%F)   # ngày muốn khám (bắt buộc, không ở quá khứ)
# Dữ liệu mẫu còn slot trống nên lệnh dưới trả 409 SLOTS_AVAILABLE; chặn hết slot của chuyên khoa trước (BR-WL-12)
curl -s -X POST localhost:4300/api/waiting-list \
  -H "Content-Type: application/json" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":1,"desiredDate":"'$DAY'"}'
```

`patientId` chỉ dùng khi **nhân viên đăng ký hộ**. Ví dụ, Mai đăng ký cho Linh:

```bash
curl -s -X POST localhost:4300/api/waiting-list \
  -H "Content-Type: application/json" -H "X-Demo-User-Id: 2" \
  -d '{"patientId":2,"specializationId":1,"desiredDate":"'$DAY'","priority":"urgent"}'
```

Xem lại danh sách tài khoản: `curl localhost:4300/api/demo-users`.

---

## 3. Chuyên khoa và bác sĩ

| `specializationId` | Chuyên khoa | `doctorId`: bác sĩ (phòng) |
| --- | --- | --- |
| `1` | Tim mạch | `1`: BS. Phạm Mạnh Hùng (A-201) · `4`: BS. Hoàng Anh Tuấn (A-204) |
| `2` | Da liễu | `2`: BS. Nguyễn Thu Mai (B-105) |
| `3` | Nhi khoa | `3`: BS. Lê Minh Quân (C-302) |
| `4` | Tai mũi họng | `5`: BS. Vũ Ngọc Hà (B-210) |
| `5` | Cơ xương khớp | `6`: BS. Đặng Quốc Bảo (C-118) |

Dùng khi test **AC-01.2** (chỉ khám đúng một bác sĩ):
- **Hợp lệ:** `{"specializationId":1,"anyDoctor":false,"doctorId":1}`, vì BS. Hùng thuộc Tim mạch (đúng ví dụ trong AC).
- **Sai chuyên khoa:** `{"specializationId":3,"anyDoctor":false,"doctorId":2}`, vì BS. Mai thuộc Da liễu chứ không phải Nhi khoa. Kết quả: `400`.

Slot mẫu còn trống theo chuyên khoa (dùng khi test ghép nối; slot đã qua giờ, còn dưới 30 phút tới giờ khám, hoặc khác ngày muốn khám thì không được ghép):

| Chuyên khoa | Slot id: bác sĩ, thời gian |
| --- | --- |
| Tim mạch | `1`: bác sĩ 1, hôm nay 08:00 · `3`: bác sĩ 1, ngày mai 09:00 · `8`: bác sĩ 4, ngày mai 15:30 |
| Da liễu | `4`: bác sĩ 2, hôm nay 10:00 · `5`: bác sĩ 2, ngày mai 10:30 |
| Nhi khoa | `6`: bác sĩ 3, hôm nay 14:00 |
| Tai mũi họng | `9`: bác sĩ 5, hôm nay 09:30 · `10`: bác sĩ 5, ngày mai 13:30 |
| Cơ xương khớp | `11`: bác sĩ 6, hôm nay 16:00 · `12`: bác sĩ 6, ngày kia 08:00 |

---

## 4. Gợi ý tổ hợp tài khoản theo kịch bản

| Kịch bản | Tài khoản dùng | Ghi chú |
| --- | --- | --- |
| AC-01.1 Đăng ký chờ | An (`1`) | Tim mạch, `specializationId: 1` |
| AC-01.3 Đăng ký trùng | An (`1`) | Gửi lại đúng request AC-01.1 |
| BR-WL-01 Người khác cùng chuyên khoa | Huy (`4`) hoặc Nhi (`5`) | Vẫn đăng ký được Tim mạch |
| AC-01.4 Nhân viên đăng ký hộ, `urgent` | Mai (`2`), cho Linh (`patientId: 2`) | Kết quả có `createdBy: 2` |
| CT-10 Nhân viên xem danh sách chờ | Khánh (`7`) hoặc Lan (`8`) | Thấy lượt `urgent` của Linh đứng đầu |
| CT-10 Phân quyền | An (`1`) gọi `GET /api/waiting-list` | `403 Không đủ quyền` |
| BR-WL-07 Hủy lượt của người khác | Linh (`3`) hủy lượt của An | `404`, không lộ dữ liệu |
| AC-01.5 Hủy lượt của mình | An (`1`) | `200`, `cancelled` |
| Nhân viên hủy hộ | Lan (`8`) hủy lượt bất kỳ | `200` |
| AC-02.1 Ghép nối, `urgent` trước | An (`1`) tự đăng ký; Mai (`2`) đăng ký hộ Linh `urgent`, rồi mở lại slot 3 | Cần chặn slot 1, 3, 8 trước. Slot thành `reserved`, Linh được đề xuất |
| AC-03.2 Từ chối | Linh (`3`) | Slot chuyển cho An |
| AC-03.1 Chấp nhận | An (`1`) | Có lịch hẹn mới, lượt chờ `accepted` |
| BR-WL-10 Nhân viên chấp nhận hộ | Mai (`2`) chấp nhận lượt của An hoặc Linh | Kết quả có `acceptedBy: 2`, lịch hẹn thuộc về bệnh nhân |
| AC-03.4 Bác sĩ bận | Mai (`2`) đổi slot đang `reserved` sang `unavailable` | Lượt chờ về `waiting`, `urgent` |

---

## 5. Đưa dữ liệu về ban đầu

Reset sẽ xóa lượt chờ, lịch hẹn và slot đã tạo khi test, rồi nạp lại dữ liệu mẫu.

```bash
# Bản sau thay đổi (4300), chạy ở thư mục gốc repo
docker compose down -v && docker compose up -d

# Bản gốc (4301)
cd <đường dẫn tới medbook-goc>
docker compose -p medbook-goc down -v && docker compose -p medbook-goc up -d
```
