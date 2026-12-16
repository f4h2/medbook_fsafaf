# Step 4: Architecture Blueprint (Component & Responsibility Design)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

> **Cập nhật 15/12/2026:** Blueprint đã sửa theo mã nguồn hiện tại: tên file/hàm, DDL, API, định dạng lỗi, mã BR/AC. Khác biệt đáng chú ý so với bản 26/11/2026: logic ghép nối nằm ở `src/domain/slotMatching.js` (các service không gọi chéo nhau, theo constitution III); `patient_id` tham chiếu `patients(id)`; thêm cột `created_by`, `accepted_by`, index `uq_waiting_reserved_slot` và endpoint `GET /api/waiting-list`.
> **Cập nhật 16/12/2026:** thứ tự ghép đổi thành `Urgent > Doctor Match > FIFO` (Q18).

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
│ 1. TẦNG ROUTES & MIDDLEWARE:                                           │
│    • src/routes/waitingList.routes.js   [NEW] (6 REST endpoints mới)   │
│    • src/routes/appointments.routes.js  [REUSE]                        │
│    • src/routes/doctors.routes.js       [REUSE] (gồm các route slot)   │
│    • src/middleware/demoAuth.js         [REUSE] (Xác thực)             │
│    • src/middleware/requireRole.js      [REUSE] (Phân quyền)           │
│    • server.js (error middleware)       [EXTEND] (Thêm trường code)    │
│                                                                        │
│ 2. TẦNG SERVICES (Nghiệp vụ cốt lõi & Điều phối Transaction):          │
│    • src/services/waitingListService.js [NEW]                          │
│      - Đăng ký, xem, hủy; Chấp nhận / Từ chối đề xuất slot             │
│      - Kiểm tra quyền sở hữu IDOR (Bệnh nhân chỉ thao tác lượt mình)   │
│      - Thu hồi đề xuất quá hạn                                         │
│    • src/services/appointmentService.js [EXTEND]                       │
│      - Ghép slot cho người chờ khi lịch hẹn bị hủy                     │
│    • src/services/slotService.js        [EXTEND]                       │
│      - Ghép slot khi staff tạo hoặc mở lại slot                        │
│      - Hoàn trả lượt chờ khi slot đang tạm giữ bị hủy                  │
│    • src/domain/slotMatching.js         [NEW] (module dùng chung)      │
│      - matchSlot(): slot trống tìm người; matchEntry(): ngược lại      │
│      - Chạy trong transaction của service gọi nó                       │
│    • src/workers/timeoutSweeper.js      [NEW]                          │
│      - Tiến trình quét nền định kỳ mỗi 60s & lúc khởi động server      │
│                                                                        │
│ 3. TẦNG REPOSITORIES (Raw Parameterized SQL Data Access):              │
│    • src/repositories/waitingListRepository.js [NEW]                   │
│      - Truy vấn CRUD bảng waiting_list                                 │
│      - findMatchCandidate(): Urgent > Doctor Match > FIFO,             │
│        kèm FOR UPDATE SKIP LOCKED                                      │
│    • src/repositories/slotRepository.js        [EXTEND]                │
│      - findForUpdate(), findForMatching(), releaseReserved()           │
│    • src/repositories/appointmentRepository.js [REUSE]                 │
│      - Tạo lịch hẹn chính thức khi bệnh nhân chấp nhận offer           │
│    • src/repositories/patientRepository.js     [NEW]                   │
│      - Kiểm tra bệnh nhân khi staff đăng ký hộ                         │
│    • src/db/pool.js                            [REUSE]                 │
│      - Quản lý PostgreSQL Connection Pool                              │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ SQL Raw Parameterized ($1, $2)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   POSTGRESQL 16 DATABASE STORAGE                       │
│  • Bảng slots [EXTEND]: status thêm 'reserved', 'unavailable'          │
│  • Bảng waiting_list [NEW]: Lưu lượt chờ, Partial Unique Index         │
│  • Bảng appointments, patients, users, doctors, specializations [REUSE]│
└────────────────────────────────────────────────────────────────────────┘
```

### 1.2. Bảng Phân Tích Structural View

| Component | Reuse / New / Extend | Responsibility (Trách nhiệm chính) | Requirement liên quan |
| :--- | :---: | :--- | :--- |
| **`waitingList.routes.js`** | **New** | Định nghĩa 6 REST API endpoints cho danh sách chờ; tiếp nhận HTTP request, parse body và ánh xạ tới Service tương ứng. | US-01, US-03, US-04, US-07, US-08 |
| **`demoAuth.js`, `requireRole.js`** | **Reuse** | Trích xuất và xác thực thông tin định danh từ header `X-Demo-User-Id`; phân quyền actor (`patient`, `staff`). | US-01, US-04, US-07, US-08 |
| **`errors.js`, error middleware trong `server.js`** | **Extend** | Trả lỗi dạng `{ error: "<thông điệp tiếng Việt>" }`, bổ sung `code` cho lỗi nghiệp vụ có mã (không đổi định dạng của 16 endpoint cũ). | Toàn bộ US, ADR-005 |
| **`waitingListService.js`** | **New** | Nghiệp vụ danh sách chờ: đăng ký (gồm nhân viên đăng ký hộ), xem, hủy; kiểm tra quyền sở hữu IDOR; xử lý Chấp nhận/Từ chối đề xuất; đóng đề xuất quá hạn. | US-01, US-02, US-03, US-04, US-07, US-08, US-09; BR-WL-01, 02, 05, 06, 07 |
| **`slotMatching.js`** (`src/domain/`) | **New** | Ghép slot trống với người chờ: `matchSlot(client, slotId)` và `matchEntry(client, entryId)`. Không mở transaction, chỉ gọi Repository, để các service dùng chung mà không gọi chéo nhau. | US-05, US-10, US-11; AC-02.1..02.4; BR-WL-03, 04, 05 |
| **`appointmentService.js`** | **Extend** | Mở rộng hàm `cancelAppointment()`: sau khi nhả slot, gọi `matchSlot(client, slotId)` trong cùng transaction. | US-05, AC-02.1 |
| **`slotService.js`** | **Extend** | Mở rộng luồng quản lý slot: khi tạo slot mới hoặc mở lại slot khả dụng, kích hoạt ghép nối danh sách chờ; khi nhân viên hủy slot vì bác sĩ bận thì bảo lưu ưu tiên cho bệnh nhân. Chặn slot chồng giờ của cùng bác sĩ (409 `SLOT_OVERLAP`). | US-05, US-06; BR-WL-08 |
| **`timeoutSweeper.js`**| **New** | Tiến trình chạy nền định kỳ mỗi 60 giây và kích hoạt ngay lúc khởi động server (`startup scan`) để phát hiện các slot `reserved` quá hạn 15 phút, thu hồi và chuyển tiếp cho người sau; sau đó ghép các lượt `waiting` còn sót. | US-03, US-09; AC-03.3, BR-WL-06 |
| **`waitingListRepository.js`**| **New** | Thực thi raw parameterized SQL thao tác trực tiếp với bảng `waiting_list`; `findMatchCandidate` tìm ứng viên theo 3 tầng ưu tiên, bỏ qua người trùng lịch, kèm khóa `FOR UPDATE SKIP LOCKED`. | US-01, US-05, US-10, US-11; ADR-003, ADR-004 |
| **`slotRepository.js`** | **Extend** | `findForUpdate(client, slotId)` thực thi `SELECT ... FOR UPDATE` để khóa dòng an toàn; bổ sung `findForMatching`, `findAvailableForEntry`, `releaseReserved`. | US-03, US-11; BR-WL-05, ADR-004 |
| **`appointmentRepository.js`**| **Reuse**| Tái sử dụng hàm `create(client, ...)` để tạo bản ghi lịch khám chính thức trong cùng transaction khi bệnh nhân chấp nhận offer. | US-03; BR-WL-05 |
| **`pool.js`** (`src/db/`) | **Reuse** | Cung cấp connection pool PostgreSQL (`query`, `getClient`); service tự mở transaction (`BEGIN`, `COMMIT`, `ROLLBACK`) trên client lấy từ pool. | Toàn bộ US; ADR-001 |
| **Bảng `slots`** | **Extend** | Mở rộng ràng buộc `CHECK (status IN ('available', 'booked', 'unavailable', 'reserved'))` để cho phép trạng thái tạm giữ chỗ và bác sĩ bận. | US-03, US-06, US-11; BR-WL-05, BR-WL-08 |
| **Bảng `waiting_list`** | **New** | Lưu trữ toàn bộ dữ liệu lượt chờ, trạng thái đề xuất, mốc thời gian `notified_at`, `expires_at` và hai Partial Unique Index `uq_patient_active_waiting`, `uq_waiting_reserved_slot`. | US-01, US-02, US-03; BR-WL-01, BR-WL-02, BR-WL-05 |

---

## 2. Interaction View (Góc Nhìn Luồng Tương Tác Nghiệp Vụ)

### 2.1. Critical Business Flow Được Phân Tích
> **"Khi một appointment slot trở nên khả dụng, hệ thống lựa chọn bệnh nhân phù hợp, gửi offer và xử lý phản hồi."**

```text
Bệnh nhân A         AppointmentService      slotMatching /            SlotRepository      Bệnh nhân B
                                            WaitingListService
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

Bước 4–8 do `slotMatching.matchSlot()` thực hiện trong transaction hủy lịch; bước 10–15 do `waitingListService` xử lý.

Ngoài luồng trên, khi bệnh nhân **vừa đăng ký**: nếu còn slot trống phù hợp trong ngày muốn khám thì `registerWaitingList` từ chối `409 SLOTS_AVAILABLE` (`BR-WL-12`, Q16, thay cách "đề xuất ngay" của T031 ngày 09/12/2026). `slotMatching.matchEntry()` vẫn được gọi sau khi tạo lượt chờ, chỉ làm lớp bảo vệ khi một slot vừa trống đúng lúc đăng ký.

### 2.2. Bảng Tương Tác Chi Tiết

#### A. Main Flow (Luồng Thành Công - Happy Path)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Bệnh nhân A** | Gửi yêu cầu hủy lịch hẹn khám hiện tại | `POST /api/appointments/:id/cancel` | **Input:** `appointmentId`<br>**Output:** `{ data: <lịch hẹn> }` | Lịch hẹn chuyển sang `cancelled` |
| **2** | **`appointmentService`** | Hủy lịch hẹn, giải phóng slot về trạng thái khả dụng | Database Update | **Input:** `appointmentId`<br>**Output:** `slotId` được giải phóng | `slots.status = 'available'` |
| **3** | **`appointmentService`** | Gọi ghép danh sách chờ cho slot vừa trống | `matchSlot(client, slotId)` trong cùng transaction | **Input:** `slotId` | Không đổi state |
| **4** | **`slotMatching`** | Thực thi thuật toán ưu tiên 3 tầng (`Urgent > Doctor Match > FIFO`) để tìm ứng viên tốt nhất | SQL Query với `FOR UPDATE SKIP LOCKED` | **Input:** `slotId`, `specializationId`<br>**Output:** Bản ghi của Bệnh nhân B | `waiting_list` của ứng viên được lock dòng |
| **5** | **`slotMatching`** | Khóa tạm slot sang `reserved` và ghi nhận đề xuất đếm ngược 15 phút | Transaction Commit | **Input:** `slotId`, `patientB_id`<br>**Output:** `expires_at = NOW() + 15m` | • `slots.status = 'reserved'`<br>• `waiting_list.status = 'notified'` |
| **6** | **Bệnh nhân B** | Truy cập hệ thống hoặc làm mới trang, nhìn thấy banner đề xuất kèm đồng hồ đếm ngược | `GET /api/waiting-list/my` | **Input:** Header `X-Demo-User-Id`<br>**Output:** Thông tin slot và thời gian đếm ngược còn lại | Không đổi state |
| **7** | **Bệnh nhân B** | Bấm nút "Chấp nhận" trước khi hết 15 phút | `POST /api/waiting-list/:id/accept` | **Input:** `waitingListId`<br>**Output:** Lịch hẹn chính thức mới | Khởi tạo Transaction có khóa `SELECT ... FOR UPDATE` |
| **8** | **`waitingListService`** | Khóa slot, tạo bản ghi `appointments` mới và cập nhật trạng thái hoàn tất | SQL Transaction Commit | **Input:** `slotId`, `patientB_id`<br>**Output:** `{ data: { entry, appointment }, message }` | • `slots.status = 'booked'`<br>• `appointments` tạo mới<br>• `waiting_list.status = 'accepted'` |

#### B. Alternative Flow (Bệnh Nhân Bấm Từ Chối Đề Xuất)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **7a** | **Bệnh nhân B** | Bấm nút "Từ chối" vì khung giờ không phù hợp | `POST /api/waiting-list/:id/decline` | **Input:** `waitingListId`<br>**Output:** `{ data: <lượt chờ>, message }` | Khởi tạo Transaction xử lý từ chối |
| **8a** | **`waitingListService`** | Đóng lượt chờ của Bệnh nhân B (`declined`), trả slot về `available` | Database Transaction | **Input:** `waitingListId`, `slotId`<br>**Output:** Slot được giải phóng | • `waiting_list.status = 'declined'`<br>• `slots.status = 'available'` |
| **9a** | **`slotMatching`** | Kích hoạt ngay lập tức thuật toán ghép nối cho ứng viên tiếp theo trong danh sách | `matchSlot(client, slotId)` | **Input:** `slotId`<br>**Output:** Tìm Bệnh nhân C (nếu có) | Lặp lại Step 4–6 cho ứng viên tiếp theo |

#### C. Exception Flow 1 (Bệnh Nhân Quá Hạn 15 Phút Không Phản Hồi - Timeout)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **E1.1**| **`timeoutSweeper`**| Tiến trình nền quét định kỳ mỗi 60 giây phát hiện slot `reserved` có `expires_at < CURRENT_TIMESTAMP` | Internal Worker Interval Query | **Input:** `NOW()`<br>**Output:** Danh sách các lượt chờ bị quá hạn | Bắt đầu Transaction thu hồi |
| **E1.2**| **`waitingListService`** | Đóng lượt chờ của Bệnh nhân B (`expired`), thu hồi slot về `available` | SQL Update với `SELECT ... FOR UPDATE` | **Input:** `waitingListId`, `slotId`<br>**Output:** Slot được giải phóng | • `waiting_list.status = 'expired'`<br>• `slots.status = 'available'` |
| **E1.3**| **`slotMatching`** | Tự động kích hoạt tìm kiếm ứng viên kế tiếp trong hàng đợi | `matchSlot(client, slotId)` | **Input:** `slotId`<br>**Output:** Chuyển slot cho Bệnh nhân C | Lặp lại quy trình đề xuất cho người sau |

#### D. Exception Flow 2 (Bác Sĩ Bận Đột Xuất Hủy Slot Khám Đang Reserved)
| Step | Actor / Comp. | Action | API / Event | Input / Output chính | State được tạo hoặc thay đổi |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **E2.1**| **Nhân viên y tế** | Khóa slot khám do ca cấp cứu đột xuất | `PUT /api/slots/:id` | **Input:** `slotId`, `status: 'unavailable'`<br>**Output:** Cập nhật thành công | Slot chuyển sang `unavailable` |
| **E2.2**| **`slotService`** | Phát hiện slot đang ở `reserved` chờ Bệnh nhân B | Kiểm tra trong transaction, khóa `FOR UPDATE` | **Input:** `slotId`<br>**Output:** Nhận diện có lượt chờ đang liên kết | Kích hoạt quy tắc bảo lưu `BR-WL-08` |
| **E2.3**| **`slotService`** | Hủy đề xuất hiện tại, **hoàn trả lượt chờ của B về `waiting` với mức ưu tiên cao**, rồi thử ghép ngay slot trống khác | `waitingListRepository.restoreToWaiting()`, `matchEntry()` | **Input:** `waitingListId`<br>**Output:** Bản ghi chờ được bảo lưu | `waiting_list.status = 'waiting'`, `priority = 'urgent'` |

---

## 3. Data & State View (Góc Nhìn Dữ Liệu & Máy Trạng Thái)

### 3.1. Bảng Phân Tích Thực Thể Dữ Liệu

| Entity (Thực thể) | Reuse / Extend / New | Purpose (Mục đích sử dụng) | Requirement / Rule tương ứng |
| :--- | :---: | :--- | :--- |
| **`waiting_list`** | **New** | Bảng mới lưu trữ các yêu cầu chờ khám của bệnh nhân, mức ưu tiên, thời điểm thông báo và hạn chót phản hồi 15 phút. | US-01, US-02, US-03, US-04, US-07; BR-WL-01, BR-WL-02 |
| **`slots`** | **Extend** | Mở rộng ràng buộc `CHECK (status IN (...))` để hỗ trợ thêm trạng thái `'reserved'` (tạm khóa giữ chỗ trong 15 phút) và `'unavailable'` (bác sĩ bận). | US-03, US-05, US-06, US-11; BR-WL-05, BR-WL-08, ADR-004 |
| **`appointments`** | **Reuse** | Tái sử dụng nguyên vẹn cấu trúc bảng để ghi nhận lịch khám chính thức khi bệnh nhân chấp nhận đề xuất (`status = 'booked'`). | US-03, US-05; BR-WL-05 |
| **`patients`** | **Reuse** | Tái sử dụng để liên kết khóa ngoại `patient_id` (giống `appointments`). | US-01 |
| **`users`** | **Reuse** | Xác thực định danh người dùng; khóa ngoại `created_by` lưu người tạo lượt chờ, `accepted_by` lưu người bấm chấp nhận. | US-01, US-07, US-08; ADR-001 |
| **`doctors`** | **Reuse** | Tái sử dụng để liên kết khóa ngoại `doctor_id` (nếu bệnh nhân chọn đích danh bác sĩ). | US-01, US-02; BR-WL-03 |
| **`specializations`** | **Reuse** | Tái sử dụng để nhóm danh sách chờ theo chuyên khoa khám bệnh (`specialization_id`). | US-01; BR-WL-01, BR-WL-03 |

### 3.2. Chi Tiết Lược Đồ Dữ Liệu PostgreSQL (DDL Specifications)

```sql
-- 1. Bảng mới: waiting_list
CREATE TABLE IF NOT EXISTS waiting_list (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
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
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,  -- Người tạo: bệnh nhân hoặc nhân viên đăng ký hộ
  desired_date DATE,                                           -- Ngày muốn khám (BR-WL-11); NULL = ngày nào cũng được (lượt cũ)
  accepted_by INTEGER REFERENCES users(id) ON DELETE SET NULL, -- Người bấm chấp nhận: bệnh nhân hoặc nhân viên (BR-WL-10)
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index tối ưu hóa thuật toán ghép nối ưu tiên 3 tầng: Urgent > Doctor Match > FIFO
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

-- 3. Partial Unique Index: một slot chỉ được đề xuất cho đúng một lượt chờ tại một thời điểm
CREATE UNIQUE INDEX IF NOT EXISTS uq_waiting_reserved_slot
  ON waiting_list (reserved_slot_id)
  WHERE status = 'notified';

-- 4. Mở rộng ràng buộc bảng slots hiện có
ALTER TABLE slots DROP CONSTRAINT IF EXISTS slots_status_check;
ALTER TABLE slots ADD CONSTRAINT slots_status_check 
  CHECK (status IN ('available', 'booked', 'unavailable', 'reserved'));
```

### 3.3. Quản Lý Máy Trạng Thái (State Machine)
- **Vòng đời lượt chờ (`waiting_list.status`):**
  `waiting` $\rightarrow$ `notified` $\rightarrow$ `accepted` (thành công) / `declined` (bệnh nhân từ chối) / `expired` (quá hạn 15 phút) / `cancelled` (chủ động hủy).
  *(Đặc biệt: Trường hợp nhân viên hủy slot đang reserved vì bác sĩ bận, lượt chờ được bảo lưu hoàn trả: `notified` $\rightarrow$ `waiting` với `priority = 'urgent'` theo `BR-WL-08`).*
- **Vòng đời khung giờ khám (`slots.status`):**
  `available` $\rightarrow$ `reserved` (tạm khóa 15 phút) $\rightarrow$ `booked` (chấp nhận) HOẶC `available` (từ chối/timeout) HOẶC `unavailable` (bác sĩ bận).

### 3.4. Ràng Buộc Nhất Quán & Đồng Thời (Concurrency & Idempotency)
- **Khóa dòng PostgreSQL (ADR-004):** Mọi thao tác đổi trạng thái slot và tạo lịch hẹn phải thực thi trong transaction kèm `SELECT * FROM slots WHERE id = $1 FOR UPDATE`.
- **Tính Idempotent:** khi chấp nhận, service khóa lượt chờ (`FOR UPDATE`), kiểm tra còn `notified` và chưa quá `expires_at`, rồi khóa slot và kiểm tra còn `reserved`. Yêu cầu đến sau nhận 409 `OFFER_NOT_AVAILABLE`, nên click đúp không tạo 2 lịch hẹn.

---

## 4. Phụ Lục Hợp Đồng API (REST API Catalogue)

Tất cả các API sử dụng tiền tố `/api/waiting-list`, xác thực qua Header `X-Demo-User-Id`. Toàn bộ thông báo lỗi trả về bằng **tiếng Việt có dấu** chuẩn hóa theo Hiến pháp MedBook (ADR-005).

1. `POST /api/waiting-list`: Đăng ký vào danh sách chờ (`specializationId`, `desiredDate`, `doctorId`, `anyDoctor`); nhân viên đăng ký hộ gửi thêm `patientId`, `priority`.
2. `GET /api/waiting-list/my`: Lấy danh sách lượt chờ cá nhân và đề xuất slot kèm thời gian đếm ngược còn lại.
3. `GET /api/waiting-list`: Nhân viên xem danh sách chờ theo thứ tự xét, lọc `specializationId`, `status`.
4. `DELETE /api/waiting-list/:id`: Hủy lượt chờ (dành cho bệnh nhân tự hủy hoặc nhân viên y tế hủy hộ).
5. `POST /api/waiting-list/:id/accept`: Chấp nhận đề xuất slot (tạo lịch hẹn chính thức trong `appointments`); nhân viên được chấp nhận hộ (`BR-WL-10`).
6. `POST /api/waiting-list/:id/decline`: Từ chối đề xuất slot (giải phóng slot và chuyển tiếp cho người sau).

Request, response và mã lỗi chi tiết: `api-specification.md`.

---

## 5. Human Checkpoint Review
- **Component Boundary:** Ranh giới giữa `waitingListService`, `appointmentService` và `slotService` rõ ràng, tách bạch trách nhiệm; phần ghép nối dùng chung nằm ở `slotMatching` nên không có service gọi chéo.
- **Tuân thủ quy tắc Reuse:** Tận dụng `demoAuth`, `requireRole`, `httpError`, `db pool`, `appointmentRepository` sẵn có.
- **Traceability:** 100% các thành phần, luồng tương tác và thực thể dữ liệu đều truy vết trực tiếp về US-01..11, AC-01.1..AC-03.5 và BR-WL-01..08.
