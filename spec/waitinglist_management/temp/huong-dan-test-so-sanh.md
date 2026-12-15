# Hướng dẫn test sự khác nhau giữa bản gốc và bản sau thay đổi

Tài liệu đi kèm [so-sanh-truoc-sau-thay-doi.md](so-sanh-truoc-sau-thay-doi.md).

> **Điều cần biết trước (cập nhật 15/12/2026):**
> - Bản sau thay đổi (4300) có mục **"Danh sách chờ"** cho cả bệnh nhân và nhân viên, nên test được gần hết bằng cách bấm nút (mục 0). Bản gốc (4301, nền cam) không có mục này. Riêng **nhân viên đăng ký hộ** chỉ test được qua API.
> - Đăng ký chờ khi chuyên khoa **còn slot trống** trong ngày muốn khám bị **từ chối** `409 SLOTS_AVAILABLE` (BR-WL-12). Dữ liệu mẫu còn slot, nên muốn tạo được lượt chờ phải chặn hết slot của chuyên khoa trước (mục 0.2 bước 1, hoặc bước 1c ở mục 3).
> - Bệnh nhân tự gửi `priority = urgent` bị từ chối `403 URGENT_NOT_ALLOWED` (AC-01.7); chỉ nhân viên được gán `urgent`.

## 0. Test bằng giao diện (dễ nhất)

Mở http://localhost:4301 (bản gốc) và http://localhost:4300 (sau thay đổi), đăng nhập `an@medbook.local` / `demo123` ở cả hai. Ở bản gốc, menu trái **không có** mục "Danh sách chờ".

### 0.1. Đăng ký và hủy (AC-01.x)

Ở bản 4300, bấm **"Danh sách chờ"** ở menu trái. Các dòng từ AC-01.1 trở xuống chỉ tạo được lượt chờ khi Tim mạch đã hết slot: làm trước bước 1 của mục 0.2 (nhân viên chặn giờ mọi slot Tim mạch), hoặc dùng tài khoản nhân viên chặn giờ rồi quay lại.

| AC | Thao tác | Kết quả mong đợi (ô kết quả dưới form) |
| --- | --- | --- |
| AC-01.6 | Ngay sau khi reset dữ liệu: chọn **Tim mạch**, ngày muốn khám là ngày mai, bấm **Đăng ký danh sách chờ** | Đỏ: "Bị từ chối · HTTP 409 · SLOTS_AVAILABLE · Vẫn còn slot trống phù hợp trong ngày muốn khám, vui lòng đặt lịch trực tiếp" |
| AC-01.1 | Chọn chuyên khoa **Tim mạch** (ô "Ngày muốn khám" đã điền sẵn hôm nay), để trống ô "Chỉ khám đúng một bác sĩ", bấm **Đăng ký danh sách chờ** | Xanh: "Thành công · HTTP 201 · Đã đăng ký danh sách chờ thành công"; "Lượt chờ của tôi" có dòng Tim mạch, "Có đề xuất" nếu còn slot trống, "Đang chờ" nếu đã hết |
| AC-01.3 | Bấm **Đăng ký danh sách chờ** lần nữa | Đỏ: "Bị từ chối · HTTP 409 · ALREADY_IN_WAITING_LIST · Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" |
| AC-01.2 | Bấm nút **"Chờ"** trên thẻ BS. Nguyễn Thu Mai (form tự điền Da liễu + bác sĩ), bấm **Đăng ký** | Xanh, HTTP 201; lượt chờ ghi "Chỉ BS. Nguyễn Thu Mai" |
| AC-01.2 (lỗi) | Chọn **Nhi khoa**, tick "Chỉ khám đúng một bác sĩ", không chọn bác sĩ, bấm **Đăng ký** | Đỏ: "HTTP 400 · Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| T039 | Xóa ô "Ngày muốn khám" rồi đăng ký; sau đó chọn một ngày ở quá khứ | Đỏ: "HTTP 400 · Thiếu desiredDate"; "HTTP 400 · Ngày muốn khám không được ở quá khứ" |
| AC-01.5 | Bấm **Hủy lượt chờ** ở dòng Tim mạch | Xanh: "HTTP 200 · Đã hủy lượt chờ thành công"; dòng chuyển "Đã hủy" |

### 0.2. Ghép nối và phản hồi đề xuất (AC-02.x, AC-03.x)

Dùng hai cửa sổ trình duyệt (một cửa sổ ẩn danh): nhân viên `mai.staff@medbook.local` và bệnh nhân `an@medbook.local`. Nên đưa dữ liệu về ban đầu trước (mục 1.2).

| # | AC | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| 1 | — | Nhân viên: ở phần quản lý khung giờ, bấm **Chặn giờ** mọi slot Tim mạch còn trống (BS. Phạm Mạnh Hùng và BS. Hoàng Anh Tuấn, hôm nay và ngày mai) | Các slot chuyển sang trạng thái bận |
| 2 | AC-01.1 | Bệnh nhân An: đăng ký chờ **Tim mạch**, **Ngày muốn khám = ngày mai** (slot 09:00 ở bước 3 là của ngày mai) | "Đang chờ"; khung "Danh sách chờ" của nhân viên có An |
| 3 | AC-02.1 | Nhân viên: bấm **Mở lại** slot 09:00 ngày mai của BS. Hùng | Thông báo "Đã mở lại, slot được tạm giữ cho bệnh nhân trong danh sách chờ" |
| 4 | US-03 | An: chờ tối đa 15 giây | Banner đầu trang với giờ khám, bác sĩ và đếm ngược 15 phút |
| 5 | AC-03.4 | Nhân viên: bấm **Hủy slot (bác sĩ bận)** | Lượt của An về "Đang chờ", ở khung của nhân viên có nhãn "Khẩn" |
| 6 | AC-03.1 | Nhân viên **Mở lại** slot; An bấm **Có, nhận lịch** | Lượt chờ "Đã nhận lịch", lịch mới có trong "Lịch của tôi" |
| 7 | AC-03.2 | Làm lại từ đầu nhưng ở bước 6 An bấm **Không** | Lượt chờ "Đã từ chối"; slot chuyển cho người chờ kế tiếp, hoặc trống lại nếu không còn ai |
| 8 | AC-01.4 | Nhân viên: trong khung "Danh sách chờ", chọn bệnh nhân, chuyên khoa, **ngày muốn khám = ngày mai**, tick "Ca khẩn cấp", bấm **Đăng ký hộ**; bấm lần nữa | Lần đầu: "HTTP 201", dòng mới có nhãn "Khẩn" đứng đầu; lần hai: "HTTP 409 · ALREADY_IN_WAITING_LIST"; bỏ trống bệnh nhân: "HTTP 400 · Thiếu patientId" |
| 9 | BR-WL-10 | Làm lại từ đầu nhưng ở bước 6 nhân viên bấm **Nhận hộ** ở dòng của An trong khung "Danh sách chờ" | Thông báo "Đã nhận lịch hộ bệnh nhân"; An có lịch mới trong "Lịch của tôi" |

Test quá hạn (AC-03.3) mà không phải đợi 15 phút: xem mục 3, bước 10.

---

## 1. Chuẩn bị

### 1.1. Chạy cả hai hệ thống

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Thư mục | `medbook-goc` (clone riêng từ `NgDucLoc/medbook-speckit-hocvien`, commit `5aec64c`) | Thư mục gốc của repo này |
| Lệnh chạy | `docker compose -p medbook-goc up -d` | `docker compose up -d` |
| Địa chỉ | http://localhost:4301 | http://localhost:4300 |

Kiểm tra cả hai đã chạy:

```bash
curl -s -o /dev/null -w "gốc: %{http_code}\n" localhost:4301
curl -s -o /dev/null -w "mới: %{http_code}\n" localhost:4300
```

Cả hai phải in ra `200`.

### 1.2. Đưa dữ liệu bản mới về ban đầu (nên làm trước mỗi lần test)

Chạy ở thư mục gốc repo. Lệnh này xóa toàn bộ dữ liệu demo hiện có:

```bash
docker compose down -v && docker compose up -d
```

### 1.3. Cách xác thực

API dùng header giả lập `X-Demo-User-Id: <id tài khoản>`, không dùng token. Đây là **id tài khoản (`users.id`)**, không phải `patientId`.

| Id tài khoản | Email | Vai trò | `patientId` |
| --- | --- | --- | --- |
| `1` | `an@medbook.local` | Bệnh nhân | 1 |
| `3` | `linh@medbook.local` | Bệnh nhân | 2 |
| `2` | `mai.staff@medbook.local` | Nhân viên | — |

Xem đầy đủ: `curl localhost:4300/api/demo-users`.

Chuyên khoa: `1` Tim mạch, `2` Da liễu, `3`, `4`, `5` (Cơ xương khớp)… Xem bằng `curl -H "X-Demo-User-Id: 1" localhost:4300/api/specializations`. Bác sĩ id `2` (BS. Nguyễn Thu Mai) thuộc chuyên khoa `2`.

---

## 2. Cách 1: chạy script tự động (nhanh nhất)

```bash
# ở thư mục gốc repo
bash test-so-sanh.sh
```

Script [test-so-sanh.sh](../../../test-so-sanh.sh) gửi **cùng một request** tới cả hai bản (19 kịch bản) và in kết quả cạnh nhau:

```
✅ AC-01.1 Đăng ký chờ Tim mạch   (bản mới mong đợi HTTP 201)
     Bản gốc      : 404 | Không tìm thấy API
     Sau thay đổi : 201 | Đã đăng ký danh sách chờ thành công
✅ AC-01.3 Đăng ký trùng   (bản mới mong đợi HTTP 409)
     Bản gốc      : 404 | Không tìm thấy API
     Sau thay đổi : 409 | Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này
```

- ✅ / ❌ chỉ chấm bản sau thay đổi. Bản gốc luôn trả `404 Không tìm thấy API` cho `/api/waiting-list`; đó chính là khác biệt cần chứng minh.
- Script tự chặn mọi slot còn trống của bản sau thay đổi ngay sau kịch bản AC-01.6, để các kịch bản đăng ký chờ phía sau tạo được lượt chờ.
- Lần chạy ngày 15/12/2026: 21/21 kịch bản đạt. Script chưa gồm phần ghép nối, chấp nhận và từ chối (xem mục 3, bước 9–10).
- **Phải reset dữ liệu (mục 1.2) trước khi chạy lại.** Các kịch bản hủy dùng lượt chờ id `1`, nên chạy lần 2 trên dữ liệu cũ sẽ ra ❌.

---

## 3. Cách 2: test thủ công từng kịch bản bằng `curl`

Đặt biến cho gọn (bỏ ký tự `#` trên dòng `URL` muốn dùng):

```bash
URL=localhost:4301   # bản gốc
# URL=localhost:4300   # bản sau thay đổi
J='Content-Type: application/json'
DAY=$(date +%F)                 # ngày muốn khám = hôm nay
TOMORROW=$(date -d '+1 day' +%F) # ngày mai (macOS: date -v+1d +%F); slot mẫu Tim mạch còn trống vào ngày này
```

Chạy từng lệnh dưới đây **hai lần**, mỗi lần với một `URL`, rồi so sánh kết quả.

### Bước 1: chức năng cũ vẫn chạy (hai bản phải giống nhau)

```bash
curl -s -H "X-Demo-User-Id: 1" $URL/api/specializations
curl -s -H "X-Demo-User-Id: 1" "$URL/api/doctors?specializationId=1"
```

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Kết quả | `200`, danh sách | `200`, danh sách giống hệt |

### Bước 1b: AC-01.6, còn slot trống thì không đăng ký chờ được

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list \
  -H "$J" -H "X-Demo-User-Id: 1" -d '{"desiredDate":"'$TOMORROW'","specializationId":1}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `409` `{"error":"Vẫn còn slot trống phù hợp trong ngày muốn khám, vui lòng đặt lịch trực tiếp","code":"SLOTS_AVAILABLE"}` (dữ liệu mẫu còn slot Tim mạch ngày mai) |

### Bước 1c: chặn hết slot để các bước sau tạo được lượt chờ (chỉ ở bản sau thay đổi)

```bash
for id in 1 3 4 5 6 8 9 10 11 12; do
  curl -s -o /dev/null -X PUT localhost:4300/api/slots/$id -H "$J" -H "X-Demo-User-Id: 2" -d '{"status":"unavailable"}'
done
```

### Bước 2: AC-01.1, bệnh nhân đăng ký danh sách chờ

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list \
  -H "$J" -H "X-Demo-User-Id: 1" -d '{"desiredDate":"'$DAY'","specializationId":1}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` `{"error":"Không tìm thấy API"}` | `201`, `status: "waiting"` (Tim mạch đã hết slot nhờ bước 1c), `priority: "normal"`, `anyDoctor: true`, `message: "Đã đăng ký danh sách chờ thành công"` |

### Bước 3: AC-01.3, đăng ký trùng chuyên khoa (chạy lại đúng lệnh bước 2)

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `409` `{"error":"Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này","code":"ALREADY_IN_WAITING_LIST"}` |

### Bước 4: AC-01.2, chỉ khám đúng một bác sĩ

```bash
# Hợp lệ: bác sĩ 2 thuộc chuyên khoa 2
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"desiredDate":"'$DAY'","specializationId":2,"anyDoctor":false,"doctorId":2}'
# Thiếu doctorId
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"desiredDate":"'$DAY'","specializationId":3,"anyDoctor":false}'
# Bác sĩ không thuộc chuyên khoa
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"desiredDate":"'$DAY'","specializationId":3,"anyDoctor":false,"doctorId":2}'
```

| Trường hợp | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Hợp lệ | `404` | `201`, `doctorId: 2`, `anyDoctor: false` |
| Thiếu `doctorId` | `404` | `400` "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| Sai chuyên khoa | `404` | `400` "Bác sĩ không thuộc chuyên khoa đã chọn" |

### Bước 5: AC-01.7, bệnh nhân không tự gán `urgent` được

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"desiredDate":"'$DAY'","specializationId":4,"priority":"urgent"}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `403` `{"error":"Chỉ nhân viên y tế mới được đăng ký ca khẩn cấp (urgent)","code":"URGENT_NOT_ALLOWED"}`, không tạo lượt chờ |

### Bước 6: AC-01.4, nhân viên đăng ký hộ với mức `urgent`

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 2" \
  -d '{"patientId":2,"desiredDate":"'$DAY'","specializationId":1,"priority":"urgent"}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `201`, `patientName: "Trần Hà Linh"`, `priority: "urgent"`, `createdBy: 2` (mã nhân viên tạo) |

Nếu bỏ `patientId`, bản mới trả `400 "Thiếu patientId"`.

### Bước 7: CT-03 và CT-10, xem danh sách chờ

```bash
# Bệnh nhân xem lượt chờ của mình
curl -s -w "  [HTTP %{http_code}]\n" -H "X-Demo-User-Id: 1" $URL/api/waiting-list/my
# Nhân viên xem danh sách chờ chuyên khoa Tim mạch
curl -s -w "  [HTTP %{http_code}]\n" -H "X-Demo-User-Id: 2" "$URL/api/waiting-list?specializationId=1"
# Bệnh nhân gọi API của nhân viên
curl -s -w "  [HTTP %{http_code}]\n" -H "X-Demo-User-Id: 1" $URL/api/waiting-list
```

| Trường hợp | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Bệnh nhân xem `/my` | `404` | `200`, chỉ các lượt của An |
| Nhân viên xem danh sách | `404` | `200`, lượt `urgent` đứng trước, sau đó theo thời gian đăng ký |
| Bệnh nhân gọi API nhân viên | `404` | `403` "Không đủ quyền" |

### Bước 8: AC-01.5 và BR-WL-07, hủy lượt chờ

```bash
# Linh thử hủy lượt của An -> phải bị chặn
curl -s -w "  [HTTP %{http_code}]\n" -X DELETE -H "X-Demo-User-Id: 3" $URL/api/waiting-list/1
# An hủy lượt của chính mình
curl -s -w "  [HTTP %{http_code}]\n" -X DELETE -H "X-Demo-User-Id: 1" $URL/api/waiting-list/1
# Hủy lại lần nữa
curl -s -w "  [HTTP %{http_code}]\n" -X DELETE -H "X-Demo-User-Id: 1" $URL/api/waiting-list/1
# Sau khi hủy, đăng ký lại Tim mạch được
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" -d '{"desiredDate":"'$DAY'","specializationId":1}'
```

| Trường hợp | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Hủy lượt của người khác | `404` | `404` "Không tìm thấy lượt chờ" (không tiết lộ lượt đó có tồn tại) |
| Hủy lượt của mình | `404` | `200`, `status: "cancelled"`, "Đã hủy lượt chờ thành công" |
| Hủy lại | `404` | `409`, `code: "WAITING_LIST_NOT_ACTIVE"` |
| Đăng ký lại sau khi hủy | `404` | `201` |

### Bước 9: AC-02.1, AC-03.1, AC-03.2, ghép nối và phản hồi đề xuất (chỉ có ở bản mới)

Đưa dữ liệu về ban đầu (mục 1.2), đặt `URL=localhost:4300` rồi chạy lần lượt:

```bash
# Nhân viên chặn mọi slot Tim mạch (slot 1, 3, 8)
for s in 1 3 8; do
  curl -s -o /dev/null -w "slot $s [HTTP %{http_code}]\n" -X PUT $URL/api/slots/$s -H "$J" -H "X-Demo-User-Id: 2" -d '{"status":"unavailable"}'
done
# An (normal) đăng ký trước, Linh (urgent) được đăng ký hộ sau -> cả hai "waiting"
curl -s -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" -d '{"desiredDate":"'$TOMORROW'","specializationId":1}'; echo
curl -s -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 2" -d '{"patientId":2,"desiredDate":"'$TOMORROW'","specializationId":1,"priority":"urgent"}'; echo
# Nhân viên mở lại slot 3 -> tạm giữ cho Linh
curl -s -X PUT $URL/api/slots/3 -H "$J" -H "X-Demo-User-Id: 2" -d '{"status":"available"}'; echo
curl -s -H "X-Demo-User-Id: 3" $URL/api/waiting-list/my; echo
# Linh (lượt 2) từ chối -> slot chuyển cho An (lượt 1)
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list/2/decline -H "$J" -H "X-Demo-User-Id: 3" -d '{}'
# An chấp nhận, rồi chấp nhận lần nữa
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list/1/accept -H "$J" -H "X-Demo-User-Id: 1" -d '{"type":"in_person"}'
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list/1/accept -H "$J" -H "X-Demo-User-Id: 1" -d '{}'
```

| Trường hợp | Kết quả ở bản mới |
| --- | --- |
| Mở lại slot 3 | `200`, slot có `status: "reserved"` |
| Linh xem `/my` | `status: "notified"`, `expiresInSeconds` khoảng 900 |
| Linh từ chối | `200`, `status: "declined"`, "Đã từ chối đề xuất, slot được chuyển cho người kế tiếp" |
| An chấp nhận | `200`, `entry.status: "accepted"`, `appointment.status: "booked"` |
| An chấp nhận lần nữa | `409`, `code: "OFFER_NOT_AVAILABLE"` |

Nhân viên chấp nhận hộ (BR-WL-10): làm lại từ đầu, nhưng thay lệnh từ chối của Linh bằng:

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list/2/accept -H "$J" -H "X-Demo-User-Id: 2" -d '{}'
```

Kết quả: `200`, `entry.acceptedBy: 2`, lịch hẹn thuộc về Linh.

### Bước 10: AC-03.3, đề xuất quá hạn (chỉ có ở bản mới)

Khi đang có một lượt `notified`, kéo hạn về quá khứ rồi chờ tối đa 60 giây cho tiến trình quét:

```bash
docker compose exec db psql -U medbook -d medbook \
  -c "update waiting_list set expires_at = now() - interval '1 second' where status = 'notified'"
```

Kết quả: lượt đó thành `expired`, slot chuyển cho người chờ kế tiếp hoặc về `available`.

---

## 4. Cách 3: test trong trình duyệt (DevTools) hoặc Postman

### DevTools

1. Mở http://localhost:4301 (bản gốc) ở một tab và http://localhost:4300 (bản mới) ở tab khác.
2. Ở mỗi tab, nhấn **F12**, chọn **Console**, rồi dán đoạn sau:

```js
const r = await fetch("/api/waiting-list", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Demo-User-Id": "1" },
  body: JSON.stringify({ specializationId: 1, desiredDate: new Date().toLocaleDateString("sv") }),
});
console.log(r.status, await r.json());
```

3. Kết quả mong đợi:
   - Tab bản gốc in `404 {error: 'Không tìm thấy API'}`.
   - Tab bản mới in `201 {data: {...status: 'notified' hoặc 'waiting'}, message: 'Đã đăng ký danh sách chờ thành công'}`.

Đổi `method`, đường dẫn và `body` theo các bước ở mục 3 để thử các kịch bản khác.

### Postman

Tạo request `POST http://localhost:4300/api/waiting-list`:
- Tab **Headers**: thêm `X-Demo-User-Id: 1` và `Content-Type: application/json`.
- Tab **Body** (chọn raw, JSON): `{"specializationId":1,"desiredDate":"2026-12-16"}` (đổi thành một ngày từ hôm nay trở đi).

Nhân bản request rồi đổi cổng sang `4301` để so sánh.

---

## 5. Kiểm tra trực tiếp trong database

Bản mới có bảng `waiting_list`; bản gốc không có.

```bash
# Bản gốc
docker exec -it medbook-goc-db-1 psql -U medbook -d medbook -c "\dt"
# Sau thay đổi
docker compose exec db psql -U medbook -d medbook -c "\dt"
docker compose exec db psql -U medbook -d medbook \
  -c "select id, patient_id, specialization_id, doctor_id, any_doctor, priority, status, reserved_slot_id, expires_at, created_by from waiting_list order by id"
```

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| `\dt` | 6 bảng | 7 bảng (thêm `waiting_list`) |
| `select ... from waiting_list` | Lỗi: `relation "waiting_list" does not exist` | Các lượt chờ vừa tạo khi test |

---

## 6. Chạy bộ test tự động của từng bản

Bộ test **xóa sạch dữ liệu** của database mà nó trỏ tới, nên hãy chạy trên một PostgreSQL tạm, **không** chạy vào database demo:

```bash
# PostgreSQL tạm ở cổng 55440
docker run -d --rm --name medbook-testdb -e POSTGRES_USER=medbook -e POSTGRES_PASSWORD=medbook \
  -e POSTGRES_DB=medbook -p 55440:5432 postgres:16-alpine
export DATABASE_URL=postgres://medbook:medbook@localhost:55440/medbook

# Bản sau thay đổi (chạy ở thư mục gốc repo)
npm install   # nếu chưa có node_modules
npm test      # mong đợi: tests 86, pass 86, fail 0

# Bản gốc (dùng chung schema nên xóa schema trước)
docker exec medbook-testdb psql -U medbook -d medbook -c "drop schema public cascade; create schema public;"
cd <đường dẫn tới medbook-goc>
npm install
npm test      # mong đợi: tests 14, pass 14, fail 0

docker stop medbook-testdb
```

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Số test | 14 | 86 (14 cũ + 41 trong `tests/matching.test.js` + 31 trong `tests/waitlist.test.js`) |
| Kết quả | 14/14 pass (09/12/2026) | 86/86 pass (15/12/2026) |

---

## 7. Những gì **không** khác nhau hoặc chưa có (đừng mất công tìm)

- **Đăng nhập, tìm bác sĩ, đặt lịch, xác nhận lịch:** hoạt động giống nhau. Hủy lịch và quản lý slot trông giống nhau khi không có ai chờ; khi có người chờ, bản mới tự ghép slot.
- **Form "Đăng ký hộ" của nhân viên:** chỉ có ở bản mới (khung "Danh sách chờ"); bản gốc không có. Cũng làm được qua API (bước 6).
- **Slot ở ngày khác ngày muốn khám không được ghép:** đúng thiết kế (BR-WL-11). Bệnh nhân đăng ký ngày nào thì chỉ nhận đề xuất slot ngày đó.
- **Slot còn dưới 30 phút tới giờ khám không được ghép:** đúng thiết kế (BR-WL-09), không phải lỗi. Slot vẫn còn trống để đặt tự do.
