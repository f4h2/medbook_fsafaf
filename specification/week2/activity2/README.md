# Activity 2 Master Package: Architecture & System Design
**Dự án**: MedBook – Waiting List Management  
**Môn học**: AI-Driven Software Engineering (Vibe Coding)  
**Học viên**: Phạm Đàm Quân (Mã học viên: `20252609M`)  

---

## 1. Giới Thiệu Gói Tài Liệu
Thư mục này chứa đầy đủ các file đặc tả kiến trúc dạng `.md` cho từng bước trong **Activity 2** theo đúng chuẩn của giáo trình **Workbook 2 (WB-2)**.

Toàn bộ các file trong thư mục này, kết hợp cùng gói đặc tả tại `week2/activity1/`, sẽ đóng vai trò là **Đầu vào trực tiếp (Input) cho WB3 tuần sau** (giai đoạn AI-Driven Development & Quality Engineering).

---

## 2. Danh Mục Các File Đặc Tả Từng Bước (Spec Files)

| Bước thực hiện | File đặc tả Markdown (.md) | Nội dung tóm tắt |
| :--- | :--- | :--- |
| **Bước 1: Impact Analysis** | [`Step1-ImpactAnalysis.md`](Step1-ImpactAnalysis.md) | Phân tích các thành phần bị ảnh hưởng, phân loại Reuse / Extend / New. |
| **Bước 2: Architecture Alternatives** | [`Step2-ArchitectureExploration.md`](Step2-ArchitectureExploration.md) | Khám phá 3 phương án kiến trúc khác nhau (Timer RAM, DB Sweeper, Distributed Queue). |
| **Bước 3: Architecture Decision** | [`Step3-ArchitectureDecision.md`](Step3-ArchitectureDecision.md) | Bảng Trade-off Matrix có trọng số và quyết định chọn Monolith mở rộng. |
| **Bước 4: Architecture Blueprint** | [`Step4-ArchitectureBlueprint.md`](Step4-ArchitectureBlueprint.md) | Toàn diện 3 Views: Structural View, Interaction View, Data & State View và hợp đồng API. |
| **Bước 5.1: Security & Reliability** | [`Step5-SecurityAndReliabilityReview.md`](Step5-SecurityAndReliabilityReview.md) | Đánh giá 4 góc nhìn kỹ thuật và 3 tình huống bắt buộc. |
| **Bước 5.2: Requirement Traceability** | [`Step5-RequirementTraceabilityReview.md`](Step5-RequirementTraceabilityReview.md) | Ma trận truy vết yêu cầu (Requirement Traceability Matrix) và đánh giá reviewer. |

--- | :--- | :--- |
| **Bước 1: Impact Analysis** | [`Step1-ImpactAnalysis.md`](Step1-ImpactAnalysis.md) | Phân tích các thành phần bị ảnh hưởng, phân loại Reuse / Extend / New. |
| **Bước 2: Architecture Alternatives** | [`Step2-ArchitectureExploration.md`](Step2-ArchitectureExploration.md) | Khám phá 3 phương án kiến trúc khác nhau (Timer RAM, DB Sweeper, Distributed Queue). |
| **Bước 3: Architecture Decision** | [`Step3-ArchitectureDecision.md`](Step3-ArchitectureDecision.md) | Bảng Trade-off Matrix có trọng số và quyết định chọn Monolith mở rộng. |
| **Bước 4: Architecture Blueprint** | [`Step4-ArchitectureBlueprint.md`](Step4-ArchitectureBlueprint.md) | Toàn diện 3 Views: Structural View, Interaction View, Data & State View và hợp đồng API. |
| **Bước 5: Security & Reliability Review** | [`Step5-SecurityAndReliabilityReview.md`](Step5-SecurityAndReliabilityReview.md) | Đánh giá 4 góc nhìn kỹ thuật, 3 tình huống bắt buộc và ma trận truy vết 100% yêu cầu. |

--- | :--- | :--- |
| **Bước 1: Impact Analysis** | [`Step1-ImpactAnalysis.md`](Step1-ImpactAnalysis.md) | Phân tích các thành phần bị ảnh hưởng, phân loại Reuse / Extend / New. |
| **Bước 2: Architecture Alternatives** | [`Step2-ArchitectureExploration.md`](Step2-ArchitectureExploration.md) | Khám phá 3 phương án kiến trúc khác nhau (Timer RAM, DB Sweeper, Distributed Queue). |
| **Bước 3: Architecture Decision** | [`Step3-ArchitectureDecision.md`](Step3-ArchitectureDecision.md) | Bảng Trade-off Matrix có trọng số và quyết định chọn Monolith mở rộng. |
| **Bước 4: Architecture Blueprint** | [`Step4-ArchitectureBlueprint.md`](Step4-ArchitectureBlueprint.md) | Toàn diện 3 Views: Structural View, Interaction View, Data & State View và hợp đồng API. |
| **Bước 5.1: Security & Reliability** | [`Step5-SecurityReliabilityReview.md`](Step5-SecurityReliabilityReview.md) | Đánh giá an toàn đồng thời (khóa `SELECT FOR UPDATE`), rớt mạng và quá hạn 15 phút. |
| **Bước 5.2: Traceability** | [`Step5-RequirementTraceabilityReview.md`](Step5-RequirementTraceabilityReview.md) | Ma trận truy vết 100% từ Requirement sang Component phụ trách. |

---

## 3. Sẵn Sàng Làm Đầu Vào Cho WB3
Khi bước sang **WB3 (Hiện thực & Kiểm thử với AI)**:
- AI Developer chỉ cần đọc các file này để nắm trọn vẹn:
  1. Cần tạo component/service nào (`Step4-ArchitectureBlueprint.md` - Mục 1).
  2. Logic tương tác và khóa transaction (`Step4-ArchitectureBlueprint.md` - Mục 2).
  3. Schema PostgreSQL và migration DDL (`Step4-ArchitectureBlueprint.md` - Mục 3).
  4. Hợp đồng REST API và mã lỗi tiếng Việt (`Step4-ArchitectureBlueprint.md` - Mục 4).
  5. Đánh giá bảo mật và ma trận truy vết (`Step5-SecurityReliabilityReview.md` & `Step5-RequirementTraceabilityReview.md`).
