# Hướng dẫn test sự khác nhau giữa bản gốc và bản sau thay đổi

Tài liệu đi kèm [so-sanh-truoc-sau-thay-doi.md](so-sanh-truoc-sau-thay-doi.md).

> **Điều cần biết trước:** từ 09/12/2026, bản sau thay đổi (4300) có thêm mục **"Danh sách chờ"** trên giao diện bệnh nhân, nên test CT-01 được bằng cách bấm nút (xem mục 0). Bản gốc (4301, nền cam) không có mục này. Phần nhân viên (đăng ký hộ, xem danh sách chờ) vẫn chỉ test được qua **API**: dùng script, `curl`, hoặc DevTools / Postman.

## 0. Test CT-01 bằng giao diện (dễ nhất)

1. Mở http://localhost:4301 (bản gốc) và http://localhost:4300 (sau thay đổi), đăng nhập `an@medbook.local` / `demo123` ở cả hai.
2. Ở bản gốc: menu trái **không có** mục "Danh sách chờ", tức là chưa có chức năng.
3. Ở bản 4300, bấm **"Danh sách chờ"** ở menu trái:

| AC | Thao tác | Kết quả mong đợi (ô kết quả dưới form) |
| --- | --- | --- |
| AC-01.1 | Chọn chuyên khoa **Tim mạch**, để trống ô "Chỉ khám đúng một bác sĩ", bấm **Đăng ký danh sách chờ** | Xanh: "Thành công · HTTP 201 · Đã đăng ký danh sách chờ thành công"; "Lượt chờ của tôi" có dòng Tim mạch, "Đang chờ" |
| AC-01.3 | Bấm **Đăng ký danh sách chờ** lần nữa | Đỏ: "Bị từ chối · HTTP 409 · ALREADY_IN_WAITING_LIST · Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" |
| AC-01.2 | Bấm nút **"Chờ"** trên thẻ BS. Nguyễn Thu Mai (form tự điền Da liễu + bác sĩ), bấm **Đăng ký** | Xanh, HTTP 201; lượt chờ ghi "Chỉ BS. Nguyễn Thu Mai" |
| AC-01.2 (lỗi) | Chọn **Nhi khoa**, tick "Chỉ khám đúng một bác sĩ", không chọn bác sĩ, bấm **Đăng ký** | Đỏ: "HTTP 400 · Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| AC-01.5 | Bấm **Hủy lượt chờ** ở dòng Tim mạch | Xanh: "HTTP 200 · Đã hủy lượt chờ thành công"; dòng chuyển "Đã hủy" |


---

## 1. Chuẩn bị

### 1.1. Chạy cả hai hệ thống

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Thư mục | `/home/loc/Downloads/VNPT/20261-IT5433-1-26-2/medbook-goc` | `/home/loc/Downloads/VNPT/20261-IT5433-1-26-2/tuan3_bai_nap/source-code` |
| Lệnh chạy | `docker compose -p medbook-goc up -d` | `docker compose up -d` |
| Địa chỉ | http://localhost:4301 | http://localhost:4300 |

Kiểm tra cả hai đã chạy:

```bash
curl -s -o /dev/null -w "gốc: %{http_code}\n" localhost:4301
curl -s -o /dev/null -w "mới: %{http_code}\n" localhost:4300
```

Cả hai phải in ra `200`.

### 1.2. Đưa dữ liệu bản mới về ban đầu (nên làm trước mỗi lần test)

```bash
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/tuan3_bai_nap/source-code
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
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/tuan3_bai_nap
bash test-so-sanh.sh
```

Script [test-so-sanh.sh](test-so-sanh.sh) gửi **cùng một request** tới cả hai bản (19 kịch bản) và in kết quả cạnh nhau:

```
✅ AC-01.1 Đăng ký chờ Tim mạch   (bản mới mong đợi HTTP 201)
     Bản gốc      : 404 | Không tìm thấy API
     Sau thay đổi : 201 | Đã đăng ký danh sách chờ thành công
✅ AC-01.3 Đăng ký trùng   (bản mới mong đợi HTTP 409)
     Bản gốc      : 404 | Không tìm thấy API
     Sau thay đổi : 409 | Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này
```

- ✅ / ❌ chỉ chấm bản sau thay đổi. Bản gốc luôn trả `404 Không tìm thấy API` cho `/api/waiting-list`; đó chính là khác biệt cần chứng minh.
- **Phải reset dữ liệu (mục 1.2) trước khi chạy lại.** Các kịch bản hủy dùng lượt chờ id `1`, nên chạy lần 2 trên dữ liệu cũ sẽ ra ❌.

---

## 3. Cách 2: test thủ công từng kịch bản bằng `curl`

Đặt biến cho gọn (bỏ ký tự `#` trên dòng `URL` muốn dùng):

```bash
URL=localhost:4301   # bản gốc
# URL=localhost:4300   # bản sau thay đổi
J='Content-Type: application/json'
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

### Bước 2: AC-01.1, bệnh nhân đăng ký danh sách chờ

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list \
  -H "$J" -H "X-Demo-User-Id: 1" -d '{"specializationId":1}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` `{"error":"Không tìm thấy API"}` | `201`, `status: "waiting"`, `priority: "normal"`, `anyDoctor: true`, `message: "Đã đăng ký danh sách chờ thành công"` |

### Bước 3: AC-01.3, đăng ký trùng chuyên khoa (chạy lại đúng lệnh bước 2)

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `409` `{"error":"Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này","code":"ALREADY_IN_WAITING_LIST"}` |

### Bước 4: AC-01.2, chỉ khám đúng một bác sĩ

```bash
# Hợp lệ: bác sĩ 2 thuộc chuyên khoa 2
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":2,"anyDoctor":false,"doctorId":2}'
# Thiếu doctorId
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":3,"anyDoctor":false}'
# Bác sĩ không thuộc chuyên khoa
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":3,"anyDoctor":false,"doctorId":2}'
```

| Trường hợp | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Hợp lệ | `404` | `201`, `doctorId: 2`, `anyDoctor: false` |
| Thiếu `doctorId` | `404` | `400` "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| Sai chuyên khoa | `404` | `400` "Bác sĩ không thuộc chuyên khoa đã chọn" |

### Bước 5: SEC 1.2, bệnh nhân không tự gán `urgent` được

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" \
  -d '{"specializationId":4,"priority":"urgent"}'
```

| Bản gốc | Sau thay đổi |
| --- | --- |
| `404` | `201` nhưng `priority: "normal"` (bị ép về `normal`) |

### Bước 6: AC-01.4, nhân viên đăng ký hộ với mức `urgent`

```bash
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 2" \
  -d '{"patientId":2,"specializationId":1,"priority":"urgent"}'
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
curl -s -w "  [HTTP %{http_code}]\n" -X POST $URL/api/waiting-list -H "$J" -H "X-Demo-User-Id: 1" -d '{"specializationId":1}'
```

| Trường hợp | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Hủy lượt của người khác | `404` | `404` "Không tìm thấy lượt chờ" (không tiết lộ lượt đó có tồn tại) |
| Hủy lượt của mình | `404` | `200`, `status: "cancelled"`, "Đã hủy lượt chờ thành công" |
| Hủy lại | `404` | `409`, `code: "WAITING_LIST_NOT_ACTIVE"` |
| Đăng ký lại sau khi hủy | `404` | `201` |

---

## 4. Cách 3: test trong trình duyệt (DevTools) hoặc Postman

### DevTools

1. Mở http://localhost:4301 (bản gốc) ở một tab và http://localhost:4300 (bản mới) ở tab khác.
2. Ở mỗi tab, nhấn **F12**, chọn **Console**, rồi dán đoạn sau:

```js
const r = await fetch("/api/waiting-list", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Demo-User-Id": "1" },
  body: JSON.stringify({ specializationId: 1 }),
});
console.log(r.status, await r.json());
```

3. Kết quả mong đợi:
   - Tab bản gốc in `404 {error: 'Không tìm thấy API'}`.
   - Tab bản mới in `201 {data: {...status: 'waiting'}, message: 'Đã đăng ký danh sách chờ thành công'}`.

Đổi `method`, đường dẫn và `body` theo các bước ở mục 3 để thử các kịch bản khác.

### Postman

Tạo request `POST http://localhost:4300/api/waiting-list`:
- Tab **Headers**: thêm `X-Demo-User-Id: 1` và `Content-Type: application/json`.
- Tab **Body** (chọn raw, JSON): `{"specializationId":1}`.

Nhân bản request rồi đổi cổng sang `4301` để so sánh.

---

## 5. Kiểm tra trực tiếp trong database

Bản mới có bảng `waiting_list`; bản gốc không có.

```bash
# Bản gốc
docker exec -it medbook-goc-db-1 psql -U medbook -d medbook -c "\dt"
# Sau thay đổi
docker exec -it source-code-db-1 psql -U medbook -d medbook -c "\dt"
docker exec -it source-code-db-1 psql -U medbook -d medbook \
  -c "select id, patient_id, specialization_id, doctor_id, any_doctor, priority, status, created_by from waiting_list order by id"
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

# Bản sau thay đổi
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/tuan3_bai_nap/source-code
npm install   # nếu chưa có node_modules
npm test      # mong đợi: tests 40, pass 40, fail 0

# Bản gốc (dùng chung schema nên xóa schema trước)
docker exec medbook-testdb psql -U medbook -d medbook -c "drop schema public cascade; create schema public;"
cd /home/loc/Downloads/VNPT/20261-IT5433-1-26-2/medbook-goc
npm install
npm test      # mong đợi: tests 14, pass 14, fail 0

docker stop medbook-testdb
```

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Số test | 14 | 40 (14 cũ + 26 mới trong `tests/waitlist.test.js`) |
| Kết quả | 14/14 pass | 40/40 pass |

---

## 7. Những gì **không** khác nhau (đừng mất công tìm)

- **Giao diện nhân viên:** chưa có phần danh sách chờ ở cả hai bản (đăng ký hộ, xem danh sách chỉ qua API).
- **Đặt lịch, hủy lịch, xác nhận lịch, quản lý slot:** hoạt động giống nhau.
- **Ghép slot tự động, giữ chỗ 15 phút, chấp nhận/từ chối đề xuất (AC-02.x, AC-03.x):** chưa có ở cả hai bản. Ví dụ: hủy một lịch hẹn ở bản mới **không** tự đề xuất slot cho người đang chờ.
