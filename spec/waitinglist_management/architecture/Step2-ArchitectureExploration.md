# Step 2: Architecture Alternatives (Khám Phá Các Phương Án Kiến Trúc)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

> **Ghi chú 15/12/2026:** tài liệu này giữ nguyên làm bản ghi quá trình so sánh phương án; tên file và tên hàm là dự kiến lúc thiết kế. Tên thật trong mã nguồn xem `Step4-ArchitectureBlueprint.md`.

---

## 1. Không Gian Thiết Kế Kiến Trúc (Design Exploration Space)

Để tránh việc thiên vị vào một giải pháp định sẵn và bảo đảm khám phá thấu đáo các hướng tiếp cận, nhóm Architect đề xuất **03 phương án kiến trúc khác biệt về bản chất tổ chức và phối hợp thành phần hệ thống**, cân nhắc kỹ lưỡng 5 tiêu chí ưu tiên:
1. Tái sử dụng (Reuse) tối đa các thành phần hiện có.
2. Giảm thiểu tác động đến các luồng chức năng đang vận hành (đặc biệt là quy trình khám và đặt lịch cốt lõi).
3. Hạn chế biến động cơ sở dữ liệu và giữ nguyên các Public API hiện hữu.
4. Duy trì tính tương thích ngược (Backward Compatibility) tuyệt đối cho 14 integration test hiện có.
5. Không bổ sung component/service hoặc dependency mới nếu không có lý do kiến trúc bắt buộc.

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        03 PHƯƠNG ÁN KIẾN TRÚC MỞ RỘNG MEDBOOK                          │
├──────────────────────────┬─────────────────────────────┬───────────────────────────────┤
│    OPTION A              │    OPTION B                 │    OPTION C                   │
│  (Monolith - Memory Timer│  (Monolith - Persistent DB  │  (Distributed Event-Driven    │
│   In-Process Queue)      │   Sweeper Architecture)     │   Message Queue Architecture) │
├──────────────────────────┼─────────────────────────────┼───────────────────────────────┤
│ • Bộ đếm 15p trong RAM   │ • Thời hạn 15p lưu vào DB   │ • Tách rời Service qua Queue  │
│ • Ghép nối nội bộ        │ • Worker quét nền định kỳ   │ • Dùng Redis + BullMQ         │
│ • Tối giản, phát triển   │ • Bền vững, 0 dependency    │ • Mở rộng quy mô cực cao      │
│   nhanh nhất             │ • Khóa PostgreSQL an toàn   │ • Hạ tầng phức tạp, vi phạm HP│
└──────────────────────────┴─────────────────────────────┴───────────────────────────────┘
```

---

## 2. Phân Tích Chi Tiết Từng Phương Án Kiến Trúc

### 2.1. Option A: Monolithic In-Memory Timer Architecture (Mở rộng Monolith với Bộ đếm RAM)
- **Ý tưởng kiến trúc chính:** Mở rộng trực tiếp bên trong ứng dụng Monolith Node.js/Express hiện tại. Việc quản lý thời hạn đếm ngược 15 phút của đề xuất slot được lưu giữ và điều phối hoàn toàn trong bộ nhớ RAM của tiến trình thông qua hàm native `setTimeout()` và Event Emitter của Node.js.
- **Các component/service hiện có được Reuse:**
  - `src/middlewares/authMiddleware.js`, `src/middlewares/errorHandler.js`.
  - `src/services/slotService.js`, `src/repositories/slotRepository.js`.
  - `src/database/db.js` (PostgreSQL connection pool).
- **Các component/service cần Extend hoặc bổ sung mới:**
  - *Extend:* Bảng `slots` (thêm giá trị `reserved` vào CHECK constraint), `appointmentService.js` (kích hoạt ghép nối).
  - *New:* Bảng `waiting_list`, `src/services/waitingListService.js`, `src/routes/waitingListRoutes.js`, Module quản lý timer trong bộ nhớ `InMemoryTimerManager.js`.
- **Cách tích hợp với hệ thống hiện tại:** Tích hợp đồng bộ trong cùng một tiến trình (In-Process Call). Khi `appointmentService.cancelAppointment()` hoàn tất, hàm này gọi trực tiếp `waitingListService.matchAndReserveSlot()` và khởi tạo `setTimeout(cleanupCallback, 15 * 60 * 1000)`.
- **Những thay đổi chính đối với API, interaction hoặc data:**
  - Bổ sung bảng `waiting_list`. Thêm các REST endpoints mới cho danh sách chờ.
  - Interaction: Đếm ngược 15 phút do tiến trình Node.js chủ động gọi callback giải phóng slot.
- **Requirement / AC / BR chính mà phương án giải quyết:**
  - US-01, US-02, US-03, US-04, US-05, US-07, US-08; `BR-WL-01`, `BR-WL-02`, `BR-WL-03`, `BR-WL-04`, `BR-WL-05`.
- **Ưu điểm:**
  - Cực kỳ đơn giản, thời gian hiện thực hóa nhanh nhất.
  - Đúng chuẩn micro-second chính xác cho mốc 15 phút khi server chạy liên tục.
  - Không cần thêm bảng cron hay tiến trình quét định kỳ.
- **Hạn chế:**
  - **Mất toàn bộ trạng thái khi Restart:** Nếu server bị crash, khởi động lại hoặc redeploy, toàn bộ các `setTimeout()` trong RAM sẽ biến mất. Các slot đang ở trạng thái `reserved` sẽ bị treo vĩnh viễn và không bao giờ được giải phóng.
  - Không thể chạy môi trường đa tiến trình (Multi-instance / Cluster) vì RAM giữa các process không chia sẻ được với nhau.
- **Trade-off và rủi ro chính:**
  - *Trade-off:* Đổi sự đơn giản trong lập trình lấy **độ tin cậy và tính bền vững (Reliability & Durability) rất thấp**.
  - *Rủi ro chính:* Rủi ro treo slot khám y tế khi môi trường production xảy ra restart đột ngột.

---

### 2.2. Option B: Monolithic Persistent Database-Backed Sweeper Architecture (Mở rộng Monolith với Quét Dữ Liệu Bền Vững)
- **Ý tưởng kiến trúc chính:** Mở rộng bên trong Monolith hiện tại nhưng chuyển toàn bộ việc quản lý trạng thái, thời hạn và tính nhất quán dữ liệu về tầng cơ sở dữ liệu bền vững (PostgreSQL). Thời điểm hết hạn được tính toán và lưu trực tiếp vào cơ sở dữ liệu (`expires_at = notified_at + interval '15 minutes'`). Sử dụng một tiến trình nền nội bộ nhẹ nhàng (`TimeoutSweeperWorker`) chạy bằng native `setInterval` (chu kỳ 60 giây) kết hợp quét dọn ngay lúc khởi động (`startup scan`) để phát hiện và thu hồi các slot quá hạn. Mọi thao tác tranh chấp được bảo vệ bằng cơ chế khóa dòng PostgreSQL (`SELECT ... FOR UPDATE` theo ADR-004).
- **Các component/service hiện có được Reuse:**
  - Tái sử dụng tối đa hạ tầng sẵn có: `authMiddleware.js`, `errorHandler.js`, `db.js`, `slotService.js`, `slotRepository.js`, `appointmentService.js`, `appointmentRepository.js`.
- **Các component/service cần Extend hoặc bổ sung mới:**
  - *Extend:* Bảng `slots` (cập nhật ràng buộc `slots_status_check` thêm `'reserved'`), bổ sung hàm `findAndLockSlotById` trong `slotRepository.js`.
  - *New:* Bảng `waiting_list` (kèm Partial Unique Index `uq_patient_active_waiting`), `src/repositories/waitingListRepository.js`, `src/services/waitingListService.js`, `src/routes/waitingListRoutes.js`, `src/workers/timeoutSweeperWorker.js`.
- **Cách tích hợp với hệ thống hiện tại:** Tích hợp qua Service Layer nội bộ và Database Transaction. Trong transaction hủy lịch khám, gọi `waitingListService.matchWaitingListForSlot()`. Worker quét nền chạy độc lập trong cùng Node process, kết nối qua connection pool sẵn có.
- **Những thay đổi chính đối với API, interaction hoặc data:**
  - Mở rộng ràng buộc bảng `slots`; tạo mới bảng `waiting_list`.
  - Bổ sung 5 REST API cho danh sách chờ. Các API hiện tại giữ nguyên chữ ký (Signature).
- **Requirement / AC / BR chính mà phương án giải quyết:**
  - Bao phủ toàn diện 100%: US-01 đến US-11, AC-01 đến AC-11, và toàn bộ quy tắc `BR-WL-01` đến `BR-WL-08`.
- **Ưu điểm:**
  - **Tính bền vững tuyệt đối (100% Durability):** Dù server có crash hay khởi động lại 100 lần thì mốc `expires_at` vẫn nằm an toàn trong PostgreSQL; ngay khi bật dậy, startup scan sẽ dọn dẹp các slot quá hạn ngay tức khắc.
  - **Tuân thủ tuyệt đối Hiến pháp MedBook:** Không cài đặt bất kỳ thư viện hay hệ thống bên ngoài nào (0 external runtime dependency).
  - Ngăn ngừa triệt để Double Booking nhờ khóa dòng `SELECT ... FOR UPDATE`.
  - Đảm bảo tương thích ngược 100% với 14 test hiện có.
- **Hạn chế:**
  - Độ chính xác của việc thu hồi slot có độ trễ dao động từ 1 đến 60 giây (tùy thuộc vào thời điểm kích hoạt của chu kỳ worker 60s).
- **Trade-off và rủi ro chính:**
  - *Trade-off:* Chấp nhận độ trễ thu hồi trong phạm vi $\le 60$ giây để đổi lấy **tính bền vững của dữ liệu, chi phí vận hành bằng 0 và không phá vỡ kiến trúc**.
  - *Rủi ro chính:* Cần đảm bảo migration schema bảng `slots` diễn ra an toàn để không vi phạm ràng buộc CHECK cũ của hệ thống đang chạy.

---

### 2.3. Option C: Distributed Event-Driven & Queue Architecture (Kiến Trúc Hàng Đợi Phân Tán)
- **Ý tưởng kiến trúc chính:** Tách rời hoàn toàn chức năng Waiting List và quản trị đặt lịch thông qua mô hình hướng sự kiện phân tán (Event-Driven Architecture). Sử dụng một Message Broker bên ngoài (như RabbitMQ hoặc Apache Kafka) kết hợp dịch vụ In-Memory Queue (Redis + BullMQ) để điều phối các Delayed Job đếm ngược 15 phút. Khi có lịch hẹn bị hủy, Monolith phát ra sự kiện `AppointmentCancelledEvent`, một Worker Service riêng biệt sẽ lắng nghe sự kiện, truy vấn thuật toán và đẩy job đếm ngược 15 phút vào Redis Queue.
- **Các component/service hiện có được Reuse:**
  - Thực thể cơ sở dữ liệu cốt lõi (`doctors`, `patients`, `specializations`).
  - Auth Service hiện tại đóng vai trò xác thực ở API Gateway.
- **Các component/service cần Extend hoặc bổ sung mới:**
  - *New:* Cài đặt Redis Server, RabbitMQ Server; xây dựng dịch vụ độc lập `WaitingListMicroservice`; cài đặt thư viện `bullmq`, `amqplib`, `ioredis`; xây dựng cơ chế Saga Orchestrator để điều phối giao dịch phân tán giữa 2 database.
  - *Extend:* Bổ sung Event Publisher vào `appointmentService.js`.
- **Cách tích hợp với hệ thống hiện tại:** Tích hợp bất đồng bộ hoàn toàn qua Message Broker (Publish/Subscribe Pattern). Không còn gọi hàm trực tiếp.
- **Những thay đổi chính đối với API, interaction hoặc data:**
  - Tách cơ sở dữ liệu hoặc phân vùng schema riêng biệt cho Waiting List.
  - Chuyển đổi mô hình tương tác giữa các service từ Request/Response đồng bộ sang Event Sourcing / Asynchronous Messaging.
- **Requirement / AC / BR chính mà phương án giải quyết:**
  - US-01, US-02, US-03, US-05, US-09, US-11; hỗ trợ mở rộng rất tốt cho US-12 (Push Notifications trên diện rộng).
- **Ưu điểm:**
  - Khả năng mở rộng quy mô độc lập (High Scalability): Có thể scale hàng trăm worker xử lý hàng triệu lượt đăng ký chờ mà không làm chậm hệ thống quản lý phòng khám cốt lõi.
  - Độ chính xác của delayed job đếm ngược 15 phút đạt mức mili-giây và có sẵn giao diện quản trị hàng đợi (Bull Dashboard).
- **Hạn chế:**
  - **Vi phạm trực tiếp Hiến pháp MedBook (Nguyên tắc II):** Cấm bổ sung runtime dependencies ngoài Node.js + Express + PostgreSQL.
  - **Độ phức tạp vượt ngưỡng cần thiết (Over-Engineering):** Hệ thống phòng khám MedBook có quy mô vừa và nhỏ (< 100 TPS), việc đưa thêm Redis, RabbitMQ và Distributed Transaction (Saga) sẽ làm tăng vọt chi phí vận hành, bảo trì và gỡ lỗi.
  - Dữ liệu rơi vào trạng thái Eventual Consistency (nhất quán cuối cùng), có nguy cơ slot đã được người khác đặt nhưng bản tin event chưa kịp tới nơi.
- **Trade-off và rủi ro chính:**
  - *Trade-off:* Đổi lấy năng lực mở rộng siêu lớn nhưng **phải đánh đổi tính đơn giản, vi phạm ràng buộc kỹ thuật của dự án và làm tăng rủi ro lỗi mạng phân tán (Network Partition/Split Brain)**.
  - *Rủi ro chính:* Mất tính nhất quán dữ liệu tức thời, phát sinh chi phí vận hành server hạ tầng.

---

## 3. Bảng So Sánh Các Phương Án Kiến Trúc (Architecture Alternatives)

| Tiêu chí so sánh | Option A: Monolith (In-Memory Timer) | Option B: Monolith (Persistent DB Sweeper) | Option C: Distributed (Event-Driven Queue) |
| :--- | :--- | :--- | :--- |
| **Ý tưởng chính** | Xử lý ghép nối trong tiến trình Express hiện tại; quản lý đếm ngược 15 phút bằng `setTimeout()` trong bộ nhớ RAM. | Xử lý ghép nối trong Monolith; lưu mốc `expires_at` bền vững trong PostgreSQL; Worker nội bộ quét định kỳ 60s và lúc startup; khóa dòng `SELECT ... FOR UPDATE`. | Tách thành Waiting List Service riêng biệt; dùng Redis + BullMQ quản lý delayed job 15 phút; giao tiếp bất đồng bộ qua RabbitMQ event bus. |
| **Reuse** | `authMiddleware`, `errorHandler`, `slotService`, `appointmentService`, pg connection pool. | Tối đa hóa: `authMiddleware`, `errorHandler`, `slotRepository`, `appointmentRepository`, pg pool, toàn bộ route hiện có. | Chỉ tái sử dụng cấu trúc thực thể Database cốt lõi (`doctors`, `patients`) và Auth token ở Gateway. |
| **Extend / New** | • *Extend:* Bảng `slots` (thêm `reserved`), `appointmentService.js`<br>• *New:* Bảng `waiting_list`, `waitingListService.js`, `InMemoryTimerManager.js`. | • *Extend:* Bảng `slots` (ràng buộc `slots_status_check`), `slotRepository.js`<br>• *New:* Bảng `waiting_list`, `waitingListRepository.js`, `waitingListService.js`, `timeoutSweeperWorker.js`. | • *New:* Cài Redis, RabbitMQ, BullMQ, dịch vụ `WaitingListWorker`, cơ chế Saga distributed transaction.<br>• *Extend:* Bổ sung Event Publisher vào Monolith. |
| **Integration Approach** | Gọi hàm đồng bộ trực tiếp trong cùng một tiến trình Node.js (In-Process Direct Call). | Tích hợp qua Service Layer nội bộ và bao bọc trong Database Transaction có khóa dòng. | Tích hợp bất đồng bộ qua cơ chế Publish/Subscribe (Message Broker Pub/Sub). |
| **Requirement (US / AC / BR)** | US-01, US-02, US-03, US-04, US-05, US-07, US-08<br>BR-WL-01, BR-WL-02, BR-WL-03, BR-WL-04. | **Bao phủ 100%:** US-01 đến US-11; AC-01 đến AC-11; BR-WL-01 đến BR-WL-08. | US-01, US-02, US-03, US-05, US-09, US-11 (Hỗ trợ mở rộng US-12 Push Notification). |
| **Trade-off** | Phát triển cực nhanh, code tối giản $\leftrightarrow$ Tính bền vững (Durability) bằng 0 khi server restart. | Chấp nhận độ trễ thu hồi tối đa 60 giây $\leftrightarrow$ Đảm bảo 100% độ bền dữ liệu, 0 chi phí thêm hạ tầng, chuẩn Hiến pháp dự án. | Năng lực scale tải cực lớn $\leftrightarrow$ Chi phí hạ tầng cao, vi phạm Hiến pháp MedBook, phức tạp hóa vận hành. |
| **Risk / Assumption** | **Rủi ro cao:** Server crash/restart làm mất sạch timer, slot bị kẹt ở `reserved` vĩnh viễn; không scale ngang được nhiều instance. | **Rủi ro thấp:** Thêm query nhẹ mỗi 60s vào DB. *Cần xác nhận:* Stakeholder đồng thuận việc slot hết hạn có thể được thu hồi sau 15 phút từ 1-60 giây. | **Rủi ro rất cao:** Vi phạm Hiến pháp MedBook (Nguyên tắc II); bất đồng bộ gây lỗi Double Booking do Eventual Consistency; lỗi kết nối mạng giữa các dịch vụ. |

---

*Ghi chú: Bước này chỉ dừng lại ở việc khám phá và lập ma trận đánh giá khách quan 03 phương án. Quyết định lựa chọn chính thức (Architecture Decision Record - ADR) và đánh giá trọng số kỹ thuật sẽ được tiến hành tại Bước 3.*
