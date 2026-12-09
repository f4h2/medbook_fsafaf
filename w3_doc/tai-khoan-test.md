# Tài khoản và dữ liệu mẫu để test MedBook

Dữ liệu mẫu giống nhau ở cả hai bản. Lấy từ `src/db/seed.js`, đã kiểm tra trên hệ thống đang chạy ngày 09/12/2026.

| | Bản gốc | Bản sau thay đổi |
| --- | --- | --- |
| Địa chỉ | http://localhost:4301 (nền cam, nhãn "BẢN GỐC") | http://localhost:4300 |
| Danh sách chờ | Không có (API trả `404`) | Có (qua API) |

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

**Chỉ ở bản sau thay đổi (qua API):**
- Đăng ký danh sách chờ cho chính mình. Mức ưu tiên luôn là `normal`.
- Xem lượt chờ của mình (`GET /api/waiting-list/my`).
- Hủy lượt chờ của mình.

### Nhân viên (`staff`)

| Id tài khoản (`X-Demo-User-Id`) | Họ tên | Email |
| --- | --- | --- |
| `2` | Điều phối viên Mai | `mai.staff@medbook.local` |
| `7` | Trưởng ca Khánh | `khanh.staff@medbook.local` |
| `8` | Lễ tân Lan | `lan.staff@medbook.local` |

**Làm được (cả hai bản):** xem toàn bộ lịch hẹn, xác nhận hoặc hủy lịch, quản lý khung giờ (thêm, sửa, chặn giờ).

**Chỉ ở bản sau thay đổi (qua API):**
- Đăng ký chờ hộ bệnh nhân bằng `patientId`, được chọn mức `normal` hoặc `urgent`.
- Xem danh sách chờ theo chuyên khoa (`GET /api/waiting-list`).
- Hủy hộ lượt chờ của bất kỳ bệnh nhân nào.

---

## 2. Cách dùng tài khoản

### Trên giao diện web

1. Mở trang.
2. Chọn tài khoản trong ô **"Tài khoản có sẵn"** hoặc gõ email.
3. Nhập mật khẩu `demo123`.

### Khi gọi API (curl, Postman, DevTools)

Không cần đăng nhập. Gửi header `X-Demo-User-Id` với giá trị là **id tài khoản** (cột đầu tiên trong các bảng trên). **Không dùng `patientId` cho header này.**

```bash
curl -s -X POST localhost:4300/api/waiting-list \
  -H "Content-Type: application/json" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":1}'
```

`patientId` chỉ dùng khi **nhân viên đăng ký hộ**. Ví dụ, Mai đăng ký cho Linh:

```bash
curl -s -X POST localhost:4300/api/waiting-list \
  -H "Content-Type: application/json" -H "X-Demo-User-Id: 2" \
  -d '{"patientId":2,"specializationId":1,"priority":"urgent"}'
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

---

## 5. Đưa dữ liệu về ban đầu

Reset sẽ xóa lượt chờ, lịch hẹn và slot đã tạo khi test, rồi nạp lại dữ liệu mẫu.

```bash
# Bản sau thay đổi (4300)
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/tuan3_bai_nap/source-code
docker compose down -v && docker compose up -d

# Bản gốc (4301)
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/medbook-goc
docker compose -p medbook-goc down -v && docker compose -p medbook-goc up -d
```
