/* Profile & Project Library — chỉ chứa thông tin đã được xác nhận trong PRD.
 * Ô dạng [..] là thông tin người học tự điền trong màn My Portfolio. */
window.EFPD = window.EFPD || {};

EFPD.defaultProfile = {
  name: "",
  role: "UI/UX Designer / Product Designer",
  years: "3+",
  education: "Business Administration – Marketing",
  previousRole: "Graphic Designer",
  industries: ["Camera", "SaaS", "Attendance", "Real Estate", "Mobile Game"],
  strengths: ["UX Research", "Product Thinking", "Problem-solving"],
  experience: ["End-to-end design process", "Agile Scrum", "Design Handoff", "Design QA"],
  designSystem: ["FPT", "House Now", "AI Agent", "Vibe coding", "AI-assisted Design System"],
  achievements: ["Designathon 2026 Winner", "TOEIC 765"],
  goal: "",
  notes: "",
};

EFPD.projects = [
  {
    id: "attendance",
    name: "FPT VMSmart – Attendance 2.0",
    vi: "Hệ thống chấm công",
    summary: {
      en: "An attendance system that supports fixed shifts, alternating-week shifts, flexible shift scheduling, reports, and a mobile app.",
      vi: "Hệ thống chấm công hỗ trợ ca cố định, ca cách tuần, phân ca linh hoạt, báo cáo và ứng dụng mobile.",
    },
    topics: ["Problem-solving", "Prioritization", "Stakeholder management", "Trade-offs"],
    keyDecision: {
      en: "I separated the UI for fixed shifts and flexible shifts.",
      vi: "Tách giao diện phân ca cố định và phân ca linh hoạt.",
    },
    bestFor: ["challenging project", "design decisions"],
  },
  {
    id: "dashboard",
    name: "FPT VMSmart – Dashboard",
    vi: "Dashboard phân tích",
    summary: {
      en: "An analytics dashboard with people counting, heatmaps, demographics, and branch comparison.",
      vi: "Dashboard phân tích gồm đếm người, heatmap, nhân khẩu học và so sánh chi nhánh.",
    },
    topics: ["Data visualization", "B2B", "Success metrics"],
    bestFor: ["success metrics"],
  },
  {
    id: "housenow",
    name: "House Now – Real Estate Platform",
    vi: "Nền tảng bất động sản",
    summary: {
      en: "A real estate website with property listings, a design system, and an AI-agent workflow.",
      vi: "Website bất động sản với tin đăng, Design System và quy trình làm việc với AI Agent.",
    },
    topics: ["AI workflow", "Design consistency", "Web & Mobile"],
    bestFor: ["AI workflow"],
  },
  {
    id: "soban",
    name: "Designathon 2026 – Sổ Bán",
    vi: "Giải pháp POS cho warung",
    summary: {
      en: "A POS solution for family-run warungs in Jakarta: credit sales, WhatsApp debt reminders, offline mode, and OCR.",
      vi: "Giải pháp POS cho warung gia đình tại Jakarta: bán chịu, nhắc nợ qua WhatsApp, offline, OCR.",
    },
    topics: ["Research", "Product strategy", "Teamwork", "Achievements"],
    bestFor: ["market research", "biggest achievement"],
  },
  {
    id: "choichu",
    name: "Chơi Chữ – Mobile Game",
    vi: "Trò chơi chữ tiếng Việt",
    summary: {
      en: "A Vietnamese word puzzle game for mobile.",
      vi: "Trò chơi giải đố chữ tiếng Việt trên mobile.",
    },
    topics: ["UI design", "Gamification", "Visual design"],
    bestFor: ["visual design"],
  },
];
