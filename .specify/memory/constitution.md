<!--
Sync Impact Report:
- Version change: Initial template -> 1.0.0
- Ratification Date: 2026-11-25
- Last Amended: 2026-11-25
- Principles defined:
  - I. Không phá hợp đồng đang chạy (Preserve Existing Contracts)
  - II. Không thêm dependency runtime (Zero New Runtime Dependencies)
  - III. Kiến trúc phân lớp, không nhảy tầng (Strict Layered Architecture)
  - IV. SQL thuần, tham số hóa, không ORM (Raw Parameterized SQL)
  - V. Đổi trạng thái đồng thời phải an toàn (Concurrency & Safe State Transitions)
  - VI. Không quy tắc nghiệp vụ nào thiếu mã và nguồn quyết định (Traceable Business Rules)
  - VII. Tài liệu trước, code sau (Spec-First & Documentation Precedes Code)
  - VIII. Kiểm thử từ tiêu chí chấp nhận, không từ code (Acceptance Criteria-Driven Testing)
- Sections added:
  - Ràng buộc kỹ thuật bổ sung (Technical Constraints)
  - Quy trình phát triển & Điểm kiểm soát chất lượng (Development Workflow & Quality Gates)
- Deferred TODOs: None
-->

# MedBook Constitution

## Core Principles

### I. Không phá hợp đồng đang chạy (Preserve Existing Contracts)
16 endpoint hiện có PHẢI giữ nguyên request, response và mã lỗi HTTP. Thay đổi chỉ được phép **thêm** endpoint mới, tuyệt đối KHÔNG sửa đổi endpoint cũ. 14 test tích hợp hiện có (`tests/api.test.js`) PHẢI luôn luôn xanh (PASS); một phần việc không giữ được 14 test này xanh thì coi như chưa hoàn thành, bất kể tính năng mới đã chạy được hay chưa. *Lý do:* MedBook là bản demo giảng dạy, không có môi trường thử riêng; hỏng hệ thống đang chạy là hỏng buổi học.

### II. Không thêm dependency runtime (Zero New Runtime Dependencies)
Hệ thống chỉ dùng duy nhất hai dependency runtime cốt lõi: `express` và `pg`. Tuyệt đối KHÔNG thêm bất kỳ thư viện runtime nào khác (không ORM, không message queue ngoài, không framework UI). *Lý do:* Dự án cam kết chạy bằng một lệnh `docker compose up`, không có bước build, không có ma trận tương thích phức tạp để bảo trì.

### III. Kiến trúc phân lớp, không nhảy tầng (Strict Layered Architecture)
Tuân thủ luồng phân tầng một chiều nghiêm ngặt: `Route -> Service -> Repository`.
- **Route:** Chỉ nhận và trả HTTP rồi gọi service tương ứng; Route KHÔNG viết SQL hay chứa luật nghiệp vụ.
- **Service:** Chứa toàn bộ luật nghiệp vụ, tính toán logic và quản lý giao dịch (transaction); Service KHÔNG đụng đối tượng request/response. Service KHÔNG được gọi chéo Service khác, chỉ gọi xuống Repository để tránh phụ thuộc vòng.
- **Repository:** Chỉ chứa câu lệnh SQL thuần tham số hóa; Repository KHÔNG quyết định mã lỗi HTTP hay chứa luật nghiệp vụ.

### IV. SQL thuần, tham số hóa, không ORM (Raw Parameterized SQL)
Mọi câu lệnh truy vấn SQL PHẢI sử dụng tham số hóa (`$1, $2, ...`). Nghiêm cấm tuyệt đối việc cộng/nối chuỗi giá trị từ người dùng vào câu lệnh SQL để phòng chống triệt để lỗi SQL Injection. Không đưa ORM hay query builder vào dự án.

### V. Đổi trạng thái đồng thời phải an toàn (Concurrency & Safe State Transitions)
Mọi thao tác thay đổi trạng thái khung giờ (`slots.status`) PHẢI nằm trong một giao dịch cơ sở dữ liệu và bắt buộc sử dụng khóa dòng `SELECT ... FOR UPDATE` trước khi đọc và ghi (tuân thủ ADR-004). Mọi phép chuyển trạng thái đơn lẻ khác PHẢI dùng câu lệnh cập nhật có điều kiện. Ràng buộc duy nhất ở mức cơ sở dữ liệu (Partial Unique Index) PHẢI là lớp phòng thủ cuối cùng chống trùng lịch; không được chỉ dựa vào kiểm tra ở tầng service.

### VI. Không quy tắc nghiệp vụ nào thiếu mã và nguồn quyết định (Traceable Business Rules)
Mọi quy tắc nghiệp vụ PHẢI có một mã định danh duy nhất (VD: `BR-WL-01`), ghi rõ nguồn quyết định và thành phần chịu trách nhiệm. Khi thiếu thông tin để ra quyết định, PHẢI dừng lại và gắn nhãn `[CẦN XÁC NHẬN]`, nêu rõ: thiếu gì, vì sao quan trọng, ai nên trả lời — tuyệt đối KHÔNG được tự đặt ra quy tắc rồi trình bày như đã chốt.

### VII. Tài liệu trước, code sau (Spec-First & Documentation Precedes Code)
Khi phát hiện tài liệu yêu cầu (Spec) hoặc thiết kế kiến trúc (Plan) bị sai hoặc thiếu sót trong quá trình viết code, PHẢI dừng lại để cập nhật và đưa qua cổng phê duyệt tài liệu trước, rồi mới sửa code theo tài liệu đã sửa. Tuyệt đối KHÔNG sửa code cho "đúng ý" rồi để tài liệu lệch phía sau gây trôi lệch ngữ cảnh (Context Drift).

### VIII. Kiểm thử từ tiêu chí chấp nhận, không từ code (Acceptance Criteria-Driven Testing)
Mỗi tiêu chí chấp nhận (Acceptance Criteria - AC) PHẢI có ít nhất một ca kiểm thử trỏ đúng về nó; ca test được viết ra nhằm chứng minh tiêu chí, không được viết bằng cách quan sát code rồi mô tả lại hành vi của nó. Luồng nào chạm tới ràng buộc duy nhất ở cơ sở dữ liệu PHẢI có kiểm thử đồng thời (nhiều yêu cầu cùng lúc).

---

## Ràng buộc kỹ thuật bổ sung (Technical Constraints)

- **Ngăn xếp công nghệ:** Node.js 20, Express 4, PostgreSQL 16, giao diện HTML/CSS/JavaScript thuần (ES module, không framework, không bước build).
- **Xác thực demo:** Sử dụng cơ chế header `X-Demo-User-Id`. Mọi kiểm tra **quyền sở hữu dữ liệu** (ví dụ "lịch hẹn/lượt chờ này có thuộc về người đang gọi không") PHẢI thực hiện chặt chẽ ở tầng **Service**, không được dựa vào vai trò hay header để bảo đảm an toàn.
- **Thông báo lỗi:** Phải viết bằng tiếng Việt rõ ràng, ngắn gọn, tuyệt đối không để lộ câu lệnh SQL, tên bảng hay dấu vết kỹ thuật của cơ sở dữ liệu ra bên ngoài.
- **Dữ liệu mẫu (Seed Data):** Quá trình khởi tạo và nạp dữ liệu mẫu phải chạy lại được nhiều lần mà không bị lỗi (idempotent), và KHÔNG BAO GIỜ được ghi đè hay xóa mất dữ liệu do người dùng tạo ra trong phiên làm việc.

---

## Quy trình phát triển & Điểm kiểm soát chất lượng (Development Workflow & Quality Gates)

1. Mọi phần việc mới đều phải tuân thủ chuỗi phát triển theo đặc tả: `Constitution -> Specify -> Clarify -> Plan -> Checklist -> Tasks -> Analyze -> Implement -> Converge`.
2. Bắt buộc vượt qua cổng kiểm tra `analyze` và duyệt `checklist` trước khi bắt đầu viết code ở bước `implement`.
3. 14 test tích hợp cũ và toàn bộ test hồi quy phải luôn luôn vượt qua trước khi tạo pull request hoặc gộp vào nhánh chính.

---

## Governance

1. Constitution này có giá trị cao nhất, thay thế và ràng buộc mọi tài liệu đặc tả (`spec.md`), kế hoạch kỹ thuật (`plan.md`), phân chia công việc (`tasks.md`) và mã nguồn của dự án MedBook.
2. Mọi sửa đổi đối với Constitution phải được ghi nhận lý do, đánh số phiên bản ngữ nghĩa (Semantic Versioning) và được phê duyệt.
3. Trong trường hợp có mâu thuẫn giữa yêu cầu tính năng mới và Constitution, các nguyên tắc trong Constitution là ưu tiên cao nhất.

**Version**: 1.0.0 | **Ratified**: 2026-11-25 | **Last Amended**: 2026-11-25
