# Implementation Plan: Dynamic Appointment Rescheduling & Waiting List Management

**Branch**: `001-waitlist` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/001-waitlist/spec.md` + Architecture Blueprint tuần 2 (`specification/week2/activity2/Step4-ArchitectureBlueprint.md`).

## Summary

Bổ sung bảng `waiting_list` và module danh sách chờ theo đúng kiến trúc phân lớp hiện có của MedBook (`Route → Service → Repository`, SQL thuần tham số hóa). Feature được triển khai tăng dần theo các coding task trong `tasks.md`; Activity 1 tuần 3 chỉ hiện thực **CT-01 (đăng ký danh sách chờ cho bệnh nhân)**. Các phần ghép nối / `reserved` / sweeper chỉ được làm ở task sau.

## Technical Context

**Language/Version**: Node.js (môi trường chạy thật: v22.21.1; constitution ghi Node 20), CommonJS

**Primary Dependencies**: `express` 4, `pg` 8 — KHÔNG thêm dependency (constitution II)

**Storage**: PostgreSQL 16; migration idempotent trong `src/db/migrate.js` (`create ... if not exists`)

**Testing**: `node --test` + `fetch` gọi HTTP thật vào app, DB thật (`DATABASE_URL`), reset dữ liệu bằng `migrateAndSeed({ reset: true })`

**Target Platform**: Linux server / Docker Compose

**Project Type**: Web service + frontend vanilla trong `public/`

**Performance Goals**: Không có ngưỡng riêng cho CT-01

**Constraints**: 16 endpoint cũ giữ nguyên; lỗi tiếng Việt, không lộ SQL; kiểm tra quyền sở hữu ở Service

**Scale/Scope**: Demo giảng dạy

## Constitution Check

| Nguyên tắc | Áp dụng cho kế hoạch | Kết quả |
| --- | --- | --- |
| I. Giữ hợp đồng | Chỉ thêm `POST /api/waiting-list`; error handler chỉ **bổ sung** trường `code` khi có | Đạt |
| II. Không thêm dependency | Không sửa `dependencies`; chỉ chỉnh script `test` để chạy tuần tự các file test (cùng DB) | Đạt |
| III. Phân lớp | `waitingList.routes.js → waitingListService.js → waitingListRepository.js` (+ đọc `doctorRepository`). Service không gọi service khác | Đạt cho CT-01. **Vi phạm tiềm ẩn ở CT-06** (BP cho `appointmentService` gọi `waitingListService`) → [CẦN XÁC NHẬN] |
| IV. SQL tham số hóa | Mọi câu SQL dùng `$1..$n` | Đạt |
| V. Đồng thời an toàn | CT-01 không đổi `slots.status` nên không cần `FOR UPDATE`; chống trùng bằng partial unique index `uq_patient_active_waiting` (lớp phòng thủ cuối) | Đạt |
| VI. BR có mã | Mọi rule trỏ `BR-WL-xx`; chỗ thiếu gắn [CẦN XÁC NHẬN] | Đạt |
| VII. Tài liệu trước | spec/plan/tasks + task-plan + development-context viết trước khi sửa `src/`, `tests/`; cập nhật `doc/data-model.md` cùng migration | Đạt |
| VIII. Test từ AC | Mỗi AC của CT-01 ≥ 1 test; có test đồng thời cho unique index | Đạt (kế hoạch) |

## Project Structure

### Documentation (this feature)

```text
specs/001-waitlist/
├── spec.md
├── plan.md
└── tasks.md
```

(Không tạo `research.md`, `data-model.md`, `contracts/` riêng: DDL và API contract lấy từ Blueprint §3.2 và §4; hợp đồng API của CT-01 được đặc tả ở `Day03/activity1-development/api-specification.md`.)

### Source Code (repository root)

```text
src/
├── db/migrate.js                         # EXTEND: bảng waiting_list + index (CT-01)
├── db/seed.js                            # EXTEND: thêm waiting_list vào lệnh truncate khi reset
├── errors.js                             # EXTEND: httpError nhận thêm mã lỗi nghiệp vụ (tùy chọn)
├── repositories/waitingListRepository.js # NEW (CT-01)
├── repositories/doctorRepository.js      # EXTEND: tra cứu chuyên khoa / bác sĩ theo id
├── services/waitingListService.js        # NEW (CT-01)
└── routes/waitingList.routes.js          # NEW (CT-01)
server.js                                 # EXTEND: mount router + thêm `code` vào JSON lỗi nếu có
tests/waitlist.test.js                    # NEW (CT-01)
doc/data-model.md                         # EXTEND: mô tả bảng waiting_list
```

**Structure Decision**: Theo cấu trúc thật của repo (`src/routes/*.routes.js`, `src/middleware/`, `src/db/pool.js`), không theo tên file trong Blueprint (`waitingListRoutes.js`, `src/middlewares/`, `src/database/db.js`).

## Data Model (CT-01)

Theo BP §3.2, có hai điều chỉnh theo codebase:

```sql
create table if not exists waiting_list (
  id serial primary key,
  patient_id integer not null references patients(id) on delete cascade,  -- BP ghi users(id) [CẦN XÁC NHẬN]
  specialization_id integer not null references specializations(id) on delete cascade,
  doctor_id integer references doctors(id) on delete set null,
  any_doctor boolean not null default true,
  priority varchar(20) not null default 'normal' check (priority in ('normal','urgent')),
  status varchar(20) not null default 'waiting'
    check (status in ('waiting','notified','accepted','declined','expired','cancelled')),
  reserved_slot_id integer references slots(id) on delete set null,
  notified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_waiting_list_matching on waiting_list (specialization_id, status, priority desc, created_at asc);
create index if not exists idx_waiting_list_timeout on waiting_list (status, expires_at) where status = 'notified';
create unique index if not exists uq_patient_active_waiting on waiting_list (patient_id, specialization_id) where status in ('waiting','notified');
```

Phần `ALTER TABLE slots ... 'reserved','unavailable'` của BP **không** thuộc CT-01 (thuộc CT-05).

## Thiết kế ghép nối (CT-05 → CT-09)

```
appointmentService.cancelAppointment ─┐
slotService.createSlot / updateSlot ──┤
waitingListService.decline / cancel ──┼──> domain/slotMatching.matchSlot(client, slotId) ──> slotRepository, waitingListRepository
waitingListService.expireOverdueOffers┘                (trong transaction của nơi gọi)
workers/timeoutSweeper (setInterval 60s) ──> waitingListService.expireOverdueOffers()
```

- `matchSlot` không mở/đóng transaction: nơi gọi đã khóa và đổi slot trong cùng transaction nên việc giải phóng slot và đề xuất cho người kế tiếp là nguyên tử.
- Khóa: slot `FOR UPDATE`, ứng viên `FOR UPDATE SKIP LOCKED` (hai slot ghép đồng thời không chọn trùng một người); `uq_waiting_reserved_slot` là lớp phòng thủ cuối.
- Hạn đề xuất 15 phút (Q1) lưu ở `expires_at` trong DB; sweeper chỉ đọc DB nên bền vững qua restart (R-04).
- `slots` CHECK mới: `available | booked | reserved | unavailable` (R-03).

## Complexity Tracking

| Điểm lệch | Lý do | Phương án đơn giản hơn bị loại vì |
| --- | --- | --- |
| Sửa script `test` thành `node --test --test-concurrency=1 tests/*.test.js` | Node chạy các file test song song; hai file cùng `truncate` một DB sẽ phá nhau | Gộp test mới vào `tests/api.test.js` làm lẫn test cũ/mới, khó truy vết theo AC |
