# Step 4: Architecture Blueprint (Component & Responsibility Design)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Structural View (Góc Nhìn Cấu Trúc Thành Phần)

### 1.1. Sơ Đồ Kiến Trúc Phân Tầng Hệ Thống
Hệ thống tuân thủ kiến trúc phân tầng 3 lớp (3-tier Layered Architecture) của MedBook, tận dụng tối đa các thành phần hiện có và chỉ mở rộng/thêm mới các module bắt buộc:

```text
[Trình duyệt Bệnh nhân / Nhân viên Y tế (Vanilla HTML/CSS/JS)]
                             │
                             │ HTTP/REST + Header X-Demo-User-Id
                             ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      EXPRESS.JS APPLICATION (NODE 20)                  │
│                                                                        │
│ 1. TẦNG ROUTES & CONTROLLERS:                                          │
│    • src/routes/waitingListRoutes.js    [NEW] (5 REST endpoints mới)   │
│    • src/routes/appointmentRoutes.js    [REUSE]                        │
│    • src/routes/slotRoutes.js           [REUSE]                        │
│    • src/middlewares/authMiddleware.js  [REUSE] (Xác thực & phân quyền)│
│    • src/middlewares/errorHandler.js    [REUSE] (Chuẩn hóa lỗi JSON)   │
│                                                                        │
│ 2. TẦNG SERVICES (Nghiệp vụ cốt lõi & Điều phối Transaction):          │
│    • src/services/waitingListService.js [NEW]                          │
│      - Thuật toán ưu tiên 3 tầng: Urgent > FIFO > Doctor Match         │
│      - Kiểm tra quyền sở hữu IDOR (Bệnh nhân chỉ thao tác lượt mình)   │
│      - Điều phối Chấp nhận / Từ chối đề xuất slot                      │
│    • src/services/appointmentService.js [EXTEND]                       │
│      - Kích hoạt trigger tìm ứng viên khi bệnh nhân hủy lịch hẹn       │
│    • src/services/slotService.js        [EXTEND]                       │
│      - Kích hoạt trigger tìm ứng viên khi staff mở slot trống mới      │
│      - Xử lý hoàn trả lượt chờ khi bác sĩ hủy slot đột xuất            │
│    • src/workers/timeoutSweeperWorker.js[NEW]                          │
│      - Tiến trình quét nền định kỳ mỗi 60s & lúc khởi động server      │
│                                                                        │
│ 3. TẦNG REPOSITORIES (Raw Parameterized SQL Data Access):              │
│    • src/repositories/waitingListRepository.js [NEW]                   │
│      - Truy vấn CRUD bảng waiting_list                                 │
│      - findEligibleCandidate() kèm FOR UPDATE SKIP LOCKED              │
│    • src/repositories/slotRepository.js        [EXTEND]                │
│      - Bổ sung findAndLockSlotById() với SELECT ... FOR UPDATE         │
│      - Cập nhật trạng thái slot sang 'reserved'                        │
│    • src/repositories/appointmentRepository.js [REUSE]                 │
│      - Tạo lịch hẹn chính thức khi bệnh nhân chấp nhận offer           │
│    • src/database/db.js                        [REUSE]                 │
│      - Quản lý PostgreSQL Connection Pool                              │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ SQL Raw Parameterized ($1, $2)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   POSTGRESQL 16 DATABASE STORAGE                       │
│  • Bảng slots [EXTEND]: Sửa constraint slots_status_check thêm 'reserved'│
│  • Bảng waiting_list [NEW]: Lưu lượt chờ, Partial Unique Index         │
│  • Bảng appointments, users, doctors, specializations [REUSE]          │
└────────────────────────────────────────────────────────────────────────┘
```

### 1.2. Bảng Phân Tích Structural View

| Component | Reuse / New / Extend | Responsibility (Trách nhiệm chính) | Requirement liên quan |
| :--- | :---: | :--- | :--- |
| **`waitingListRoutes.js`** | **New** | Định nghĩa 5 REST API endpoints cho danh sách chờ; tiếp nhận HTTP request, parse body và ánh xạ tới Service tương ứng. | US-01, US-03, US-04, US-07, US-08 |
| **`authMiddleware.js`** | **Reuse** | Trích xuất và xác thực thông tin định danh từ header `X-Demo-User-Id`; phân quyền actor (`patient`, `staff`, `doctor`, `admin`). | US-01, US-04, US-07, US-08 |
| **`errorHandler.js`** | **Reuse** | Bắt và chuẩn hóa toàn bộ lỗi hệ thống/nghiệp vụ theo định dạng JSON đồng nhất `{ error: { code, message } }` bằng tiếng Việt. | Toàn bộ US, ADR-005 |
| **`waitingListService.js`** | **New** | Trái tim nghiệp vụ của tính năng: thực thi thuật toán ưu tiên 3 tầng (`Urgent > FIFO > Doctor Match`); kiểm tra quyền sở hữu IDOR; xử lý Chấp nhận/Từ chối đề xuất; kiểm tra xung đột lịch khám cá nhân. | US-01, US-02, US-03, US-05, US-10; BR-WL-01..05 |
| **`appointmentService.js`** | **Extend** | Mở rộng hàm `cancelAppointment()`: sau khi hủy lịch hẹn thành công, phát tín hiệu kích hoạt `waitingListService.matchWaitingListForSlot(slotId)`. | US-05, AC-05.1 |
| **`slotService.js`** | **Extend** | Mở rộng luồng quản lý slot: khi tạo slot mới hoặc mở lại slot khả dụng, kích hoạt ghép nối danh sách chờ; khi bác sĩ hủy slot thì bảo lưu ưu tiên cho bệnh nhân. | US-05, US-06; BR-WL-08 |
| **`timeoutSweeperWorker.js`**| **New** | Tiến trình chạy nền định kỳ mỗi 60 giây và kích hoạt ngay lúc khởi động server (`startup scan`) để phát hiện các slot `reserved` quá hạn 15 phút, thu hồi và chuyển tiếp cho người sau. | US-03, US-09; AC-03.4, BR-WL-02 |
| **`waitingListRepository.js`**| **New** | Thực thi raw parameterized SQL thao tác trực tiếp với bảng `waiting_list`; cung cấp hàm tìm kiếm ứng viên kèm khóa `FOR UPDATE SKIP LOCKED`. | US-01, US-05, US-11; ADR-003, ADR-004 |
| **`slotRepository.js`** | **Extend** | Bổ sung hàm `findAndLockSlotById(client, slotId)` thực thi `SELECT ... FOR UPDATE` để khóa dòng an toàn; cập nhật slot sang `reserved`. | US-03, US-11; BR-WL-06, ADR-004 |
| **`appointmentRepository.js`**| **Reuse**| Tái sử dụng hàm `createAppointment()` để tạo bản ghi lịch khám chính thức trong cùng transaction khi bệnh nhân chấp nhận offer. | US-03; BR-WL-05 |
| **`db.js`** | **Reuse** | Cung cấp connection pool PostgreSQL và hàm helper quản lý transaction (`BEGIN`, `COMMIT`, `ROLLBACK`). | Toàn bộ US; ADR-001 |
| **Bảng `slots`** | **Extend** | Mở rộng ràng buộc `CHECK (status IN ('available', 'booked', 'unavailable', 'reserved'))` để cho phép trạng thái tạm giữ chỗ. | US-03, US-11; BR-WL-06 |
| **Bảng `waiting_list`** | **New** | Lưu trữ toàn bộ dữ liệu lượt chờ, trạng thái đề xuất, mốc thời gian `notified_at`, `expires_at` và Partial Unique Index `uq_patient_active_waiting`. | US-01, US-02, US-03; BR-WL-01, BR-WL-02 |

---

## 2. Interaction View (Góc Nhìn Luồng Tương Tác Nghiệp Vụ)

### 2.1. Critical Business Flow Được Phân Tích
> **"Khi một appointment slot trở nên khả dụng, hệ thống lựa chọn bệnh nhân phù hợp, gửi offer và xử lý phản hồi."**

```text
Bệnh nhân A         AppointmentService      WaitingListService        SlotRepository      Bệnh nhân B
     │                      │                       │                       │                  │
     │── 1. POST /cancel ──►│                       │                       │                  │
     │                      │── 2. Cancel Appt      │                       │                  │
     │                      │── 3. UPDATE slot=avail│                       │                  │
     │                      │── 4. Trigger Matching►│                       │                  │
     │                      │                       │── 5. Tìm ứng viên (3 tầng)               │
     │                      │                       │── 6. Chọn trúng B     │                  │
     │                      │                       │── 7. Lock slot=resrv ─►│                  │
     │                      │                       │── 8. waiting=notified │                  │
     │                      │                       │      (expires_at +15m)│                  │
     │                      │                       │                       │                  │
     │                      │                       │── 9. Gửi Offer Banner───────────────────►│
     │                      │                       │                       │                  │
     │                      │                       │◄─ 10. POST /accept (hoặc /decline)───────│
     │                      │                       │── 11. Transaction Lock (ADR-004)         │
     │                      │                       │── 12. UPDATE slot=booked────────────────►│
     │                      │                       │── 13. INSERT appointment (booked)        │
     │                      │                       │── 14. UPDATE waiting=accepted            │
     │                      │                       │── 15. Trả kết quả thành công────────────►│
```

### 2.2. Bảng Tương Tác Chi Tiết

#### A. Main Flow (Luồng Thành Công - Happy Path)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Bệnh nhân A** | Gửi yêu cầu hủy lịch hẹn khám hiện tại | `POST /api/appointments/:id/cancel` | **Input:** `appointmentId`<br>**Output:** `{ status: 'success' }` | Lịch hẹn chuyển sang `cancelled` |
| **2** | **`appointmentService`** | Hủy lịch hẹn, giải phóng slot về trạng thái khả dụng | Database Update | **Input:** `appointmentId`<br>**Output:** `slotId` được giải phóng | `slots.status = 'available'` |
| **3** | **`appointmentService`** | Phát tín hiệu kích hoạt ghép danh sách chờ cho slot vừa trống | In-process Event / Function Call | **Input:** `slotId`, `specializationId`, `doctorId` | Không đổi state |
| **4** | **`waitingListService`** | Thực thi thuật toán ưu tiên 3 tầng (`Urgent > FIFO > Doctor Match`) để tìm ứng viên tốt nhất | SQL Query với `FOR UPDATE SKIP LOCKED` | **Input:** `slotId`, `specializationId`<br>**Output:** Bản ghi của Bệnh nhân B | `waiting_list` của ứng viên được lock dòng |
| **5** | **`waitingListService`** | Khóa tạm slot sang `reserved` và ghi nhận đề xuất đếm ngược 15 phút | Transaction Commit | **Input:** `slotId`, `patientB_id`<br>**Output:** `expires_at = NOW() + 15m` | • `slots.status = 'reserved'`<br>• `waiting_list.status = 'notified'` |
| **6** | **Bệnh nhân B** | Truy cập hệ thống hoặc làm mới trang, nhìn thấy banner đề xuất kèm đồng hồ đếm ngược | `GET /api/waiting-list/my` | **Input:** Header `X-Demo-User-Id`<br>**Output:** Thông tin slot và thời gian đếm ngược còn lại | Không đổi state |
| **7** | **Bệnh nhân B** | Bấm nút "Chấp nhận" trước khi hết 15 phút | `POST /api/waiting-list/:id/accept` | **Input:** `waitingListId`<br>**Output:** Lịch hẹn chính thức mới | Khởi tạo Transaction có khóa `SELECT ... FOR UPDATE` |
| **8** | **`waitingListService`** | Khóa slot, tạo bản ghi `appointments` mới và cập nhật trạng thái hoàn tất | SQL Transaction Commit | **Input:** `slotId`, `patientB_id`<br>**Output:** `{ appointmentId, status: 'booked' }` | • `slots.status = 'booked'`<br>• `appointments` tạo mới<br>• `waiting_list.status = 'accepted'` |

#### B. Alternative Flow (Bệnh Nhân Bấm Từ Chối Đề Xuất)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **7a** | **Bệnh nhân B** | Bấm nút "Từ chối" vì khung giờ không phù hợp | `POST /api/waiting-list/:id/decline` | **Input:** `waitingListId`<br>**Output:** `{ status: 'declined' }` | Khởi tạo Transaction xử lý từ chối |
| **8a** | **`waitingListService`** | Đóng lượt chờ của Bệnh nhân B (`declined`), trả slot về `available` | Database Transaction | **Input:** `waitingListId`, `slotId`<br>**Output:** Slot được giải phóng | • `waiting_list.status = 'declined'`<br>• `slots.status = 'available'` |
| **9a** | **`waitingListService`** | Kích hoạt ngay lập tức thuật toán ghép nối cho ứng viên tiếp theo trong danh sách | Internal Function Call | **Input:** `slotId`<br>**Output:** Tìm Bệnh nhân C (nếu có) | Lặp lại Step 4–6 cho ứng viên tiếp theo |

#### C. Exception Flow 1 (Bệnh Nhân Quá Hạn 15 Phút Không Phản Hồi - Timeout)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **E1.1**| **`timeoutSweeperWorker`**| Tiến trình nền quét định kỳ mỗi 60 giây phát hiện slot `reserved` có `expires_at < CURRENT_TIMESTAMP` | Internal Worker Interval Query | **Input:** `NOW()`<br>**Output:** Danh sách các lượt chờ bị quá hạn | Bắt đầu Transaction thu hồi |
| **E1.2**| **`waitingListService`** | Đóng lượt chờ của Bệnh nhân B (`expired`), thu hồi slot về `available` | SQL Update với `SELECT ... FOR UPDATE` | **Input:** `waitingListId`, `slotId`<br>**Output:** Slot được giải phóng | • `waiting_list.status = 'expired'`<br>• `slots.status = 'available'` |
| **E1.3**| **`waitingListService`** | Tự động kích hoạt tìm kiếm ứng viên kế tiếp trong hàng đợi | Internal Function Call | **Input:** `slotId`<br>**Output:** Chuyển slot cho Bệnh nhân C | Lặp lại quy trình đề xuất cho người sau |

#### D. Exception Flow 2 (Bác Sĩ Bận Đột Xuất Hủy Slot Khám Đang Reserved)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **E2.1**| **Nhân viên y tế / Bác sĩ** | Khóa slot khám do ca cấp cứu đột xuất | `PATCH /api/slots/:id` | **Input:** `slotId`, `status: 'unavailable'`<br>**Output:** Cập nhật thành công | Slot chuyển sang `unavailable` |
| **E2.2**| **`slotService`** | Phát hiện slot đang ở `reserved` chờ Bệnh nhân B | Database Trigger / Check | **Input:** `slotId`<br>**Output:** Nhận diện có lượt chờ đang liên kết | Kích hoạt quy tắc bảo lưu `BR-WL-08` |
| **E2.3**| **`waitingListService`** | Hủy đề xuất hiện tại, **hoàn trả lượt chờ của B về `waiting` với mức ưu tiên cao** | SQL Update | **Input:** `waitingListId`<br>**Output:** Bản ghi chờ được bảo lưu | `waiting_list.status = 'waiting'`, `priority = 'urgent'` |

---

## 3. Data & State View (Góc Nhìn Dữ Liệu & Máy Trạng Thái)

### 3.1. Bảng Phân Tích Thực Thể Dữ Liệu

| Entity (Thực thể) | Reuse / Extend / New | Purpose (Mục đích sử dụng) | Requirement / Rule tương ứng |
| :--- | :---: | :--- | :--- |
| **`waiting_list`** | **New** | Bảng mới lưu trữ các yêu cầu chờ khám của bệnh nhân, mức ưu tiên, thời điểm thông báo và hạn chót phản hồi 15 phút. | US-01, US-02, US-03, US-04, US-07; BR-WL-01, BR-WL-02 |
| **`slots`** | **Extend** | Mở rộng ràng buộc `CHECK (status IN (...))` để hỗ trợ thêm trạng thái `'reserved'` (tạm khóa giữ chỗ trong 15 phút). | US-03, US-05, US-11; BR-WL-06, ADR-004 |
| **`appointments`** | **Reuse** | Tái sử dụng nguyên vẹn cấu trúc bảng để ghi nhận lịch khám chính thức khi bệnh nhân chấp nhận đề xuất (`status = 'booked'`). | US-03, US-05; BR-WL-05 |
| **`users` (patients/staff)** | **Reuse** | Tái sử dụng để liên kết khóa ngoại `patient_id` và xác thực định danh người dùng. | US-01, US-08; ADR-001 |
| **`doctors`** | **Reuse** | Tái sử dụng để liên kết khóa ngoại `doctor_id` (nếu bệnh nhân chọn đích danh bác sĩ). | US-01, US-02; BR-WL-03 |
| **`specializations`** | **Reuse** | Tái sử dụng để nhóm danh sách chờ theo chuyên khoa khám bệnh (`specialization_id`). | US-01; BR-WL-01, BR-WL-03 |

### 3.2. Chi Tiết Lược Đồ Dữ Liệu PostgreSQL (DDL Specifications)

```sql
-- 1. Bảng mới: waiting_list
CREATE TABLE IF NOT EXISTS waiting_list (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  specialization_id INTEGER NOT NULL REFERENCES specializations(id) ON DELETE CASCADE,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL, -- NULL nếu any_doctor = true
  any_doctor BOOLEAN NOT NULL DEFAULT true,                    -- Chấp nhận bất kỳ bác sĩ cùng chuyên khoa
  priority VARCHAR(20) NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'urgent')),
  status VARCHAR(20) NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'notified', 'accepted', 'declined', 'expired', 'cancelled')),
  reserved_slot_id INTEGER REFERENCES slots(id) ON DELETE SET NULL, -- Slot đang tạm giữ
  notified_at TIMESTAMPTZ,                                     -- Thời điểm gửi đề xuất
  expires_at TIMESTAMPTZ,                                      -- Hạn chót phản hồi (notified_at + 15m)
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index tối ưu hóa thuật toán ghép nối ưu tiên 3 tầng: Urgent > FIFO > Doctor Match
CREATE INDEX IF NOT EXISTS idx_waiting_list_matching 
  ON waiting_list (specialization_id, status, priority DESC, created_at ASC);

-- Index hỗ trợ worker quét timeout 15 phút chạy siêu tốc (< 5ms)
CREATE INDEX IF NOT EXISTS idx_waiting_list_timeout 
  ON waiting_list (status, expires_at) 
  WHERE status = 'notified';

-- 2. Partial Unique Index: Mỗi bệnh nhân chỉ được 1 lượt chờ hoạt động / chuyên khoa (BR-WL-01)
CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_active_waiting 
  ON waiting_list (patient_id, specialization_id) 
  WHERE status IN ('waiting', 'notified');

-- 3. Mở rộng ràng buộc bảng slots hiện có
ALTER TABLE slots DROP CONSTRAINT IF EXISTS slots_status_check;
ALTER TABLE slots ADD CONSTRAINT slots_status_check 
  CHECK (status IN ('available', 'booked', 'unavailable', 'reserved'));
```

### 3.3. Quản Lý Máy Trạng Thái (State Machine)
- **Vòng đời lượt chờ (`waiting_list.status`):**
  `waiting` $\rightarrow$ `notified` $\rightarrow$ `accepted` (thành công) / `declined` (bệnh nhân từ chối) / `expired` (quá hạn 15 phút) / `cancelled` (chủ động hủy).
  *(Đặc biệt: Trường hợp bác sĩ hủy slot đang reserved, lượt chờ được bảo lưu hoàn trả: `notified` $\rightarrow$ `waiting` với `priority = 'urgent'` theo `BR-WL-08`).*
- **Vòng đời khung giờ khám (`slots.status`):**
  `available` $\rightarrow$ `reserved` (tạm khóa 15 phút) $\rightarrow$ `booked` (chấp nhận) HOẶC `available` (từ chối/timeout) HOẶC `unavailable` (bác sĩ bận).

### 3.4. Ràng Buộc Nhất Quán & Đồng Thời (Concurrency & Idempotency)
- **Khóa dòng PostgreSQL (ADR-004):** Mọi thao tác đổi trạng thái slot và tạo lịch hẹn phải thực thi trong transaction kèm `SELECT * FROM slots WHERE id = $1 FOR UPDATE`.
- **Tính Idempotent:** `UPDATE waiting_list SET status = 'accepted' WHERE id = $1 AND status = 'notified'` đảm bảo bệnh nhân click đúp không bị tạo 2 lịch hẹn.

---

## 4. Phụ Lục Hợp Đồng API (REST API Catalogue)

Tất cả các API sử dụng tiền tố `/api/waiting-list`, xác thực qua Header `X-Demo-User-Id`. Toàn bộ thông báo lỗi trả về bằng **tiếng Việt có dấu** chuẩn hóa theo Hiến pháp MedBook (ADR-005).

1. `POST /api/waiting-list`: Đăng ký vào danh sách chờ (`specializationId`, `doctorId`, `anyDoctor`, `priority`).
2. `GET /api/waiting-list/my`: Lấy danh sách lượt chờ cá nhân và banner đề xuất slot kèm thời gian đếm ngược còn lại.
3. `POST /api/waiting-list/:id/accept`: Chấp nhận đề xuất slot (tạo lịch hẹn chính thức trong `appointments`).
4. `POST /api/waiting-list/:id/decline`: Từ chối đề xuất slot (giải phóng slot và chuyển tiếp cho người sau).
5. `DELETE /api/waiting-list/:id`: Hủy lượt chờ (dành cho bệnh nhân tự hủy hoặc nhân viên y tế hủy hộ).

---

## 5. Human Checkpoint Review
- **Component Boundary:** Ranh giới giữa `waitingListService`, `appointmentService` và `slotService` rõ ràng, tách bạch trách nhiệm, không gọi vòng.
- **Tuân thủ quy tắc Reuse:** Tận dụng 100% `authMiddleware`, `errorHandler`, `db pool`, `appointmentRepository` sẵn có.
- **Traceability:** 100% các thành phần, luồng tương tác và thực thể dữ liệu đều truy vết trực tiếp về US-01..11, AC-01..11 và BR-WL-01..08.
