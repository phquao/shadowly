/* Week 2 — Design Process & UX Research
 * IPA: giọng Mỹ. Trọng âm: âm tiết VIẾT HOA. [..] = người học tự điền. */
window.EFPD = window.EFPD || {};
EFPD.lessons = EFPD.lessons || [];

EFPD.lessons.push(
/* ───────────── Day 7 ───────────── */
{
  id: "d07", day: 7, week: 2, type: "lesson",
  title: { en: "End-to-end design process", vi: "Quy trình thiết kế từ đầu đến cuối" },
  objective: { en: "Describe your design process step by step, using a real project.", vi: "Mô tả quy trình thiết kế từng bước, gắn với dự án thật." },
  output: { en: "A 2–3 minute process walkthrough with linking words.", vi: "Trình bày quy trình 2–3 phút có từ nối." },
  vocab: [
    { id: "v-understand-the-problem", en: "understand the problem", ipa: "/ˌʌndərˈstænd ðə ˈprɑːbləm/", stress: "un-der-STAND · PROB-lem", vi: "hiểu vấn đề", ex: { en: "First, I make sure I understand the problem.", vi: "Đầu tiên, tôi đảm bảo mình hiểu vấn đề." } },
    { id: "v-conduct-user-research", en: "conduct user research", ipa: "/kənˈdʌkt ˈjuːzər ˈriːsɜːrtʃ/", stress: "con-DUCT · RE-search", vi: "thực hiện nghiên cứu người dùng", ex: { en: "I conduct user research to learn how people work today.", vi: "Tôi nghiên cứu người dùng để biết họ đang làm việc thế nào." } },
    { id: "v-define-core-problem", en: "define the core problem", ipa: "/dɪˈfaɪn ðə kɔːr ˈprɑːbləm/", stress: "de-FINE · CORE", vi: "xác định vấn đề cốt lõi", ex: { en: "Then I define the core problem with the team.", vi: "Sau đó tôi cùng team xác định vấn đề cốt lõi." } },
    { id: "v-explore-ideas", en: "explore ideas", ipa: "/ɪkˈsplɔːr aɪˈdiːəz/", stress: "ex-PLORE · i-DE-as", vi: "khám phá ý tưởng", ex: { en: "I explore several ideas before choosing one direction.", vi: "Tôi khám phá vài ý tưởng trước khi chọn một hướng." } },
    { id: "v-create-wireframes", en: "create wireframes", ipa: "/kriˈeɪt ˈwaɪərˌfreɪmz/", stress: "cre-ATE · WIRE-frames", vi: "tạo wireframe", ex: { en: "I create wireframes to test the structure quickly.", vi: "Tôi tạo wireframe để kiểm tra cấu trúc nhanh." } },
    { id: "v-build-prototype", en: "build a prototype", ipa: "/bɪld ə ˈproʊtəˌtaɪp/", stress: "PRO-to-type", vi: "làm prototype", ex: { en: "I build a clickable prototype for testing.", vi: "Tôi làm prototype bấm được để kiểm thử." } },
    { id: "v-test-with-users", en: "test with users", ipa: "/tɛst wɪð ˈjuːzərz/", stress: "TEST · U-sers", vi: "kiểm thử với người dùng", ex: { en: "We test with users before development starts.", vi: "Chúng tôi kiểm thử với người dùng trước khi bắt đầu code." } },
    { id: "v-iterate-on", en: "iterate on the design", ipa: "/ˈɪtəreɪt ɑːn ðə dɪˈzaɪn/", stress: "IT-er-ate", vi: "chỉnh sửa thiết kế qua nhiều vòng", ex: { en: "Based on feedback, I iterate on the design.", vi: "Dựa trên phản hồi, tôi chỉnh sửa thiết kế qua nhiều vòng." } },
  ],
  grammar: [
    {
      id: "g-sequencing", pattern: "First, … Then, … After that, … Finally, …",
      explainVi: "Từ nối thứ tự giúp người nghe theo kịp. Đặt dấu phẩy sau từ nối. Dùng Present Simple vì đang mô tả cách bạn thường làm.",
      examples: [
        { en: "First, I try to understand the problem and the business goal.", vi: "Đầu tiên, tôi cố hiểu vấn đề và mục tiêu kinh doanh." },
        { en: "Then, I conduct user research.", vi: "Sau đó, tôi nghiên cứu người dùng." },
        { en: "After that, I create wireframes and a prototype.", vi: "Tiếp theo, tôi làm wireframe và prototype." },
        { en: "Finally, I hand off the designs and do design QA.", vi: "Cuối cùng, tôi bàn giao thiết kế và kiểm tra chất lượng." },
      ],
      mistakes: [
        { wrong: "After that I go to make wireframe.", right: "After that, I create wireframes.", whyVi: "Không dùng \"go to make\"; wireframe đếm được → số nhiều." },
        { wrong: "Finally, I handoff to developer.", right: "Finally, I hand off the designs to the developers.", whyVi: "Động từ là \"hand off\" (2 từ); \"handoff\" là danh từ." },
      ],
    },
    {
      id: "g-it-depends", pattern: "It depends on… / Usually, … but if…, I…",
      explainVi: "Cho thấy bạn linh hoạt, không áp quy trình cứng nhắc — điều interviewer muốn nghe.",
      examples: [
        { en: "It depends on the project and the timeline.", vi: "Tuỳ vào dự án và thời gian." },
        { en: "Usually, I start with research, but if the deadline is tight, I use existing data.", vi: "Thường tôi bắt đầu bằng nghiên cứu, nhưng nếu deadline gấp, tôi dùng dữ liệu sẵn có." },
      ],
      mistakes: [
        { wrong: "It depends of the project.", right: "It depends on the project.", whyVi: "depend ON." },
      ],
    },
  ],
  shadowing: [
    { en: "My process depends on the project, but it usually has five steps.", vi: "Quy trình của tôi tuỳ dự án, nhưng thường có năm bước." },
    { en: "First, I try to understand the problem and the business goal.", vi: "Đầu tiên, tôi cố hiểu vấn đề và mục tiêu kinh doanh." },
    { en: "Then, I conduct user research to understand user behavior.", vi: "Sau đó, tôi nghiên cứu để hiểu hành vi người dùng." },
    { en: "After that, I explore ideas, create wireframes, and build a prototype.", vi: "Tiếp theo, tôi khám phá ý tưởng, làm wireframe và prototype." },
    { en: "Finally, I hand off the designs and do design QA with developers.", vi: "Cuối cùng, tôi bàn giao thiết kế và kiểm tra cùng dev." },
  ],
  building: [
    { id: "b07-1", kind: "order", tokens: ["First,", "I", "try", "to", "understand", "the", "problem."], answer: "First, I try to understand the problem.", vi: "Đầu tiên, tôi cố hiểu vấn đề." },
    { id: "b07-2", kind: "order", tokens: ["Based", "on", "feedback,", "I", "iterate", "on", "the", "design."], answer: "Based on feedback, I iterate on the design.", vi: "Dựa trên phản hồi, tôi chỉnh sửa thiết kế." },
    { id: "b07-3", kind: "fill", text: "It depends ___ the project and the timeline.", answers: ["on"], options: ["on", "of", "in", "at"], vi: "Tuỳ vào dự án và thời gian." },
    { id: "b07-4", kind: "fix", wrong: "Finally, I handoff to developer.", answer: "Finally, I hand off the designs to the developers.", explainVi: "hand off (động từ) + tân ngữ." },
    { id: "b07-5", kind: "fix", wrong: "After that I go to make wireframe.", answer: "After that, I create wireframes.", explainVi: "create wireframes; dấu phẩy sau từ nối." },
    { id: "b07-6", kind: "complete", start: "In the Attendance 2.0 project, the research showed that…", hintVi: "Một phát hiện thật đã ảnh hưởng thiết kế (không bịa số liệu).", sample: "In the Attendance 2.0 project, the research showed that fixed shifts and flexible shifts needed very different flows." },
  ],
  translation: [
    { id: "t07-1", vi: "Quy trình của tôi tuỳ vào dự án, nhưng thường bắt đầu bằng việc hiểu vấn đề.", basic: "My process depends on the project, but it usually starts with understanding the problem.", advanced: "I adapt my process to each project, but I always start by making sure we're solving the right problem.", keys: ["depends on", "starts with"] },
    { id: "t07-2", vi: "Sau đó tôi làm wireframe và prototype để kiểm thử với người dùng.", basic: "Then I create wireframes and a prototype to test with users.", advanced: "From there, I move into wireframes and a prototype so we can validate the idea with users early.", keys: ["to + V (mục đích)", "test with users"] },
    { id: "t07-3", vi: "Cuối cùng tôi bàn giao cho dev và kiểm tra lại UI sau khi code.", basic: "Finally, I hand off the designs to developers and check the UI after development.", advanced: "Finally, I hand off to engineering and run design QA to make sure the build matches the design.", keys: ["hand off", "design QA"] },
  ],
  speaking: {
    question: { en: "Can you walk me through your design process?", vi: "Bạn có thể trình bày quy trình thiết kế của mình không?" },
    variants: ["How do you usually approach a new design project?", "What does your design process look like?", "How would you start a project from scratch?"],
    points: [
      { en: "It depends — but usually 5 steps", vi: "Tuỳ dự án — thường 5 bước" },
      { en: "Understand → Research → Define → Design & prototype → Test, hand off, QA", vi: "Hiểu → Nghiên cứu → Xác định → Thiết kế & prototype → Kiểm thử, bàn giao, QA" },
      { en: "One real example from Attendance 2.0", vi: "Một ví dụ thật từ Attendance 2.0" },
      { en: "How you adapt when time is short", vi: "Bạn điều chỉnh thế nào khi thiếu thời gian" },
    ],
    structure: ["Overview sentence", "Steps with linking words", "Real example", "Flexibility"],
    phrases: ["It depends on…", "First, … Then, … After that, … Finally, …", "to + V / in order to + V", "Based on…, I…"],
    seconds: [120, 180],
    sampleBasic: "My process depends on the project, but it usually has five steps. First, I try to understand the problem and the business goal. I talk with the PO and stakeholders. Then, I conduct user research to understand user behavior and pain points. After that, I define the core problem with the team. Next, I explore ideas, create wireframes, and build a prototype. I test it with users and iterate on the design. Finally, I hand off the designs to developers and do design QA. For example, in Attendance 2.0, research helped me see that fixed shifts and flexible shifts needed different flows. When the deadline is tight, I keep the steps but make each one smaller.",
    sampleAdvanced: "I don't follow a rigid process — it depends on the problem and the timeline — but there's a pattern I come back to. I start by aligning with the PO and stakeholders on the business goal and what success looks like. Then I spend time with users, or with existing data if time is short, to understand how they actually work. From there, I define the core problem with the team before jumping into solutions. Once we agree on the problem, I explore a few directions, move into wireframes and a prototype, and validate them with users. After iterating, I hand off with clear specs and stay involved through design QA. In Attendance 2.0, that early research is what led me to separate the fixed-shift and flexible-shift flows instead of forcing them into one screen.",
    followUps: [
      { en: "What do you do when there's no time for research?", vi: "Bạn làm gì khi không có thời gian nghiên cứu?" },
      { en: "Which step do you think is the most important? Why?", vi: "Bước nào quan trọng nhất? Vì sao?" },
      { en: "How do you involve developers in your process?", vi: "Bạn đưa dev vào quy trình thế nào?" },
    ],
    projects: ["attendance"],
  },
},

/* ───────────── Day 8 ───────────── */
{
  id: "d08", day: 8, week: 2, type: "lesson",
  title: { en: "Understanding requirements", vi: "Hiểu yêu cầu" },
  objective: { en: "Ask clear, polite questions to clarify requirements and scope.", vi: "Hỏi câu rõ ràng, lịch sự để làm rõ yêu cầu và phạm vi." },
  output: { en: "Ask 5 clarifying questions and explain how you handle unclear requirements.", vi: "Đặt 5 câu hỏi làm rõ và giải thích cách xử lý yêu cầu chưa rõ." },
  vocab: [
    { id: "v-clarify-requirements", en: "clarify the requirements", ipa: "/ˈklærəˌfaɪ ðə rɪˈkwaɪərmənts/", stress: "CLAR-i-fy · re-QUIRE-ments", vi: "làm rõ yêu cầu", ex: { en: "Before designing, I clarify the requirements with the PO.", vi: "Trước khi thiết kế, tôi làm rõ yêu cầu với PO." } },
    { id: "v-scope", en: "the scope of the project", ipa: "/ðə skoʊp əv ðə ˈprɑːdʒɛkt/", stress: "SCOPE · PRO-ject", vi: "phạm vi dự án", ex: { en: "We agreed on the scope of the first release.", vi: "Chúng tôi thống nhất phạm vi của bản phát hành đầu tiên." } },
    { id: "v-user-stories", en: "user stories", ipa: "/ˈjuːzər ˈstɔːriz/", stress: "U-ser STO-ries", vi: "user story (mô tả nhu cầu theo góc nhìn người dùng)", ex: { en: "The PO writes user stories for each feature.", vi: "PO viết user story cho từng tính năng." } },
    { id: "v-acceptance-criteria", en: "acceptance criteria", ipa: "/əkˈsɛptəns kraɪˈtɪriə/", stress: "ac-CEP-tance cri-TE-ri-a", vi: "tiêu chí nghiệm thu", ex: { en: "I check the acceptance criteria before I start designing.", vi: "Tôi xem tiêu chí nghiệm thu trước khi bắt đầu thiết kế." } },
    { id: "v-edge-cases", en: "edge cases", ipa: "/ɛdʒ ˈkeɪsɪz/", stress: "EDGE CA-ses", vi: "trường hợp biên, ngoại lệ", ex: { en: "I list edge cases, like a shift that crosses midnight.", vi: "Tôi liệt kê trường hợp biên, như ca làm qua nửa đêm." } },
    { id: "v-align-with", en: "align with stakeholders", ipa: "/əˈlaɪn wɪð ˈsteɪkˌhoʊldərz/", stress: "a-LIGN · STAKE-hold-ers", vi: "thống nhất với các bên liên quan", ex: { en: "I align with stakeholders on the goal before designing.", vi: "Tôi thống nhất mục tiêu với các bên trước khi thiết kế." } },
    { id: "v-make-assumptions", en: "make assumptions", ipa: "/meɪk əˈsʌmpʃənz/", stress: "as-SUMP-tions", vi: "đưa ra giả định", ex: { en: "I try not to make assumptions without checking.", vi: "Tôi cố không đưa ra giả định khi chưa kiểm tra." } },
    { id: "v-just-to-make-sure", en: "Just to make sure I understand, …", ipa: "/dʒʌst tu meɪk ʃʊr aɪ ˌʌndərˈstænd/", stress: "MAKE SURE · un-der-STAND", vi: "Để chắc là tôi hiểu đúng, …", ex: { en: "Just to make sure I understand, managers can edit shifts after they're published?", vi: "Để chắc tôi hiểu đúng, quản lý có thể sửa ca sau khi đã công bố?" } },
  ],
  grammar: [
    {
      id: "g-clarifying-questions", pattern: "Could you clarify…? / What happens if…? / Just to make sure…",
      explainVi: "Câu hỏi làm rõ lịch sự: dùng Could you…?, What happens if…?, hoặc nhắc lại để xác nhận. Câu hỏi gián tiếp (Could you tell me what…) giữ trật tự S + V.",
      examples: [
        { en: "Could you clarify who will use this feature?", vi: "Anh/chị làm rõ giúp ai sẽ dùng tính năng này?" },
        { en: "What happens if an employee works two shifts in one day?", vi: "Chuyện gì xảy ra nếu nhân viên làm hai ca trong một ngày?" },
        { en: "Could you tell me what the deadline is?", vi: "Anh/chị cho biết deadline là khi nào?" },
      ],
      mistakes: [
        { wrong: "Can you explain me the requirement?", right: "Can you explain the requirement to me?", whyVi: "explain + sth + to + sb." },
        { wrong: "Could you tell me what is the deadline?", right: "Could you tell me what the deadline is?", whyVi: "Câu hỏi gián tiếp: S + V (the deadline is)." },
        { wrong: "I want to confirm about the deadline.", right: "I want to confirm the deadline.", whyVi: "confirm + tân ngữ trực tiếp, không cần \"about\"." },
      ],
    },
    {
      id: "g-to-make-sure", pattern: "To make sure…, I… / In order to + V, I…",
      explainVi: "Nêu mục đích của hành động. \"In order to\" trang trọng hơn \"to\".",
      examples: [
        { en: "To make sure we're aligned, I share a short summary after the meeting.", vi: "Để chắc mọi người thống nhất, tôi gửi tóm tắt sau buổi họp." },
        { en: "In order to avoid rework, I review edge cases with developers early.", vi: "Để tránh làm lại, tôi xem các trường hợp biên với dev từ sớm." },
      ],
      mistakes: [
        { wrong: "For make sure, I ask the PO.", right: "To make sure, I ask the PO.", whyVi: "Mục đích: to + V, không phải for + V." },
      ],
    },
  ],
  shadowing: [
    { en: "Before I start designing, I clarify the requirements with the PO.", vi: "Trước khi thiết kế, tôi làm rõ yêu cầu với PO." },
    { en: "Could you clarify who will use this feature?", vi: "Anh/chị làm rõ giúp ai sẽ dùng tính năng này?" },
    { en: "What happens if an employee works two shifts in one day?", vi: "Chuyện gì xảy ra nếu nhân viên làm hai ca trong một ngày?" },
    { en: "Just to make sure I understand, this is only for the first release, right?", vi: "Để chắc tôi hiểu đúng, cái này chỉ cho bản đầu tiên, đúng không?" },
    { en: "To make sure we're aligned, I'll send a short summary after this meeting.", vi: "Để chắc mọi người thống nhất, tôi sẽ gửi tóm tắt sau buổi họp." },
  ],
  building: [
    { id: "b08-1", kind: "order", tokens: ["Could", "you", "clarify", "who", "will", "use", "this", "feature?"], answer: "Could you clarify who will use this feature?", vi: "Anh/chị làm rõ giúp ai sẽ dùng tính năng này?" },
    { id: "b08-2", kind: "order", tokens: ["Could", "you", "tell", "me", "what", "the", "deadline", "is?"], answer: "Could you tell me what the deadline is?", vi: "Anh/chị cho biết deadline là khi nào?" },
    { id: "b08-3", kind: "fill", text: "Can you explain the requirement ___ me?", answers: ["to"], options: ["to", "for", "with", "at"], vi: "Anh/chị giải thích yêu cầu cho tôi được không?" },
    { id: "b08-4", kind: "fix", wrong: "I want to confirm about the deadline.", answer: "I want to confirm the deadline.", explainVi: "confirm + tân ngữ trực tiếp." },
    { id: "b08-5", kind: "fix", wrong: "For make sure, I ask the PO again.", answer: "To make sure, I ask the PO again.", explainVi: "Mục đích: to + V." },
    { id: "b08-6", kind: "complete", start: "What happens if…", hintVi: "Đặt 1 câu hỏi về trường hợp biên trong một dự án của bạn.", sample: "What happens if a manager changes a shift after employees have already checked in?" },
  ],
  translation: [
    { id: "t08-1", vi: "Khi yêu cầu chưa rõ, tôi sẽ hỏi lại PO thay vì tự đoán.", basic: "When the requirements are unclear, I ask the PO instead of guessing.", advanced: "When requirements are unclear, I'd rather ask the right questions early than design based on assumptions.", keys: ["instead of + V-ing", "assumptions"] },
    { id: "t08-2", vi: "Để chắc là tôi hiểu đúng, tính năng này chỉ dành cho quản lý phải không?", basic: "Just to make sure I understand, this feature is only for managers, right?", advanced: "Just to confirm my understanding — this feature is only for managers in the first release, correct?", keys: ["Just to make sure", "right? / correct?"] },
    { id: "t08-3", vi: "Tôi liệt kê các trường hợp biên và xem lại với dev từ sớm.", basic: "I list the edge cases and review them with developers early.", advanced: "I map out the edge cases and walk through them with developers early to avoid rework later.", keys: ["edge cases", "early"] },
  ],
  speaking: {
    question: { en: "How do you handle unclear requirements?", vi: "Bạn xử lý yêu cầu chưa rõ ràng như thế nào?" },
    variants: ["What do you do when the brief is vague?", "How do you make sure you understand what stakeholders want?", "Tell me about a time the requirements were unclear."],
    points: [
      { en: "Don't guess — ask early", vi: "Không đoán — hỏi sớm" },
      { en: "Types of questions: who, why, what if", vi: "Loại câu hỏi: ai, vì sao, nếu… thì sao" },
      { en: "List edge cases, align with PO & devs", vi: "Liệt kê trường hợp biên, thống nhất với PO & dev" },
      { en: "Example: shift rules in Attendance 2.0", vi: "Ví dụ: quy tắc ca trong Attendance 2.0" },
      { en: "Summarize in writing", vi: "Tóm tắt bằng văn bản" },
    ],
    structure: ["Principle", "What you ask", "Example", "How you confirm"],
    phrases: ["Instead of guessing, I…", "Could you clarify…?", "What happens if…?", "To make sure we're aligned, I…"],
    seconds: [60, 90],
    sampleBasic: "When the requirements are unclear, I don't guess. I ask the PO and stakeholders questions early. I ask who will use the feature, why we need it, and what happens in special cases. For example, in Attendance 2.0, there were fixed shifts, alternating-week shifts, and flexible shifts. I asked many questions about each type before I designed the flow. After the meeting, I write a short summary to make sure we're aligned.",
    sampleAdvanced: "My rule is simple: I'd rather ask early than redesign later. When a brief is vague, I go back to the PO with three kinds of questions — who the users are, what problem we're actually solving, and what happens in the edge cases. On Attendance 2.0, the shift logic was complicated: fixed shifts, alternating-week shifts, and flexible scheduling all behaved differently. Walking through those rules with the team early is what shaped the final flow. I always close the loop with a short written summary so everyone, including developers, is aligned.",
    followUps: [
      { en: "What if the PO doesn't know the answer either?", vi: "Nếu PO cũng không biết câu trả lời thì sao?" },
      { en: "How do you document requirements?", vi: "Bạn ghi lại yêu cầu thế nào?" },
      { en: "Have you ever started designing before the requirements were final?", vi: "Bạn đã bao giờ thiết kế trước khi yêu cầu chốt chưa?" },
    ],
    projects: ["attendance"],
  },
},

/* ───────────── Day 9 ───────────── */
{
  id: "d09", day: 9, week: 2, type: "lesson",
  title: { en: "User research & user interviews", vi: "Nghiên cứu và phỏng vấn người dùng" },
  objective: { en: "Explain how you plan and run user interviews, and ask good open questions.", vi: "Giải thích cách lên kế hoạch, thực hiện phỏng vấn người dùng và đặt câu hỏi mở tốt." },
  output: { en: "Describe your research approach and write 5 open interview questions.", vi: "Mô tả cách nghiên cứu và viết 5 câu hỏi phỏng vấn mở." },
  vocab: [
    { id: "v-conduct-user-interviews", en: "conduct user interviews", ipa: "/kənˈdʌkt ˈjuːzər ˈɪntərˌvjuːz/", stress: "con-DUCT · IN-ter-views", vi: "thực hiện phỏng vấn người dùng", ex: { en: "I conducted user interviews with [shop owners].", vi: "Tôi phỏng vấn người dùng là [chủ tiệm]." } },
    { id: "v-recruit-participants", en: "recruit participants", ipa: "/rɪˈkruːt pɑːrˈtɪsəpənts/", stress: "re-CRUIT · par-TI-ci-pants", vi: "tuyển người tham gia", ex: { en: "We recruited participants who use the system every day.", vi: "Chúng tôi tuyển người tham gia dùng hệ thống hằng ngày." } },
    { id: "v-open-ended-questions", en: "open-ended questions", ipa: "/ˌoʊpən ˈɛndɪd ˈkwɛstʃənz/", stress: "O-pen-END-ed", vi: "câu hỏi mở", ex: { en: "I ask open-ended questions, not yes-or-no questions.", vi: "Tôi hỏi câu hỏi mở, không hỏi có/không." } },
    { id: "v-observe-behavior", en: "observe user behavior", ipa: "/əbˈzɜːrv ˈjuːzər bɪˈheɪvjər/", stress: "ob-SERVE · be-HAV-ior", vi: "quan sát hành vi người dùng", ex: { en: "I observe user behavior, not only what users say.", vi: "Tôi quan sát hành vi, không chỉ lời người dùng nói." } },
    { id: "v-take-notes", en: "take notes", ipa: "/teɪk noʊts/", stress: "TAKE NOTES", vi: "ghi chú", ex: { en: "A teammate takes notes while I ask questions.", vi: "Một đồng đội ghi chú trong khi tôi hỏi." } },
    { id: "v-find-patterns", en: "find patterns", ipa: "/faɪnd ˈpætərnz/", stress: "PAT-terns", vi: "tìm điểm chung, xu hướng", ex: { en: "After the interviews, I look for patterns in the answers.", vi: "Sau phỏng vấn, tôi tìm điểm chung trong câu trả lời." } },
    { id: "v-synthesize-findings", en: "synthesize the findings", ipa: "/ˈsɪnθəˌsaɪz ðə ˈfaɪndɪŋz/", stress: "SYN-the-size · FIND-ings", vi: "tổng hợp kết quả", ex: { en: "I synthesize the findings using an affinity map.", vi: "Tôi tổng hợp kết quả bằng affinity map." } },
    { id: "v-identify-pain-points", en: "identify user pain points", ipa: "/aɪˈdɛntəˌfaɪ ˈjuːzər peɪn pɔɪnts/", stress: "i-DEN-ti-fy · PAIN points", vi: "xác định vấn đề người dùng gặp phải", ex: { en: "I conducted user research to identify user pain points.", vi: "Tôi nghiên cứu người dùng để xác định vấn đề họ gặp phải." } },
  ],
  grammar: [
    {
      id: "g-wh-open", pattern: "Open Wh-questions: How do you…? / What do you do when…? / Tell me about the last time…",
      explainVi: "Câu hỏi mở bắt đầu bằng How/What/Why/Tell me about… để người dùng kể chuyện. Câu hỏi trực tiếp: Wh + do/does + S + V. Tránh câu dẫn dắt như \"Do you like…?\".",
      examples: [
        { en: "How do you usually record sales during the day?", vi: "Anh/chị thường ghi lại doanh số trong ngày thế nào?" },
        { en: "What do you do when a customer can't pay right away?", vi: "Anh/chị làm gì khi khách chưa trả tiền ngay được?" },
        { en: "Tell me about the last time you had a problem with your schedule.", vi: "Kể tôi nghe lần gần nhất anh/chị gặp vấn đề với lịch làm." },
      ],
      mistakes: [
        { wrong: "How you usually check attendance?", right: "How do you usually check attendance?", whyVi: "Câu hỏi trực tiếp cần trợ động từ do/does." },
        { wrong: "Why you don't use the app?", right: "Why don't you use the app?", whyVi: "Đảo trợ động từ lên trước chủ ngữ." },
        { wrong: "Can you tell me what do you do first?", right: "Can you tell me what you do first?", whyVi: "Câu hỏi gián tiếp: không đảo, không dùng do." },
      ],
    },
  ],
  shadowing: [
    { en: "I conduct user research to understand how people really work.", vi: "Tôi nghiên cứu người dùng để hiểu cách họ thực sự làm việc." },
    { en: "I usually start with a few user interviews.", vi: "Tôi thường bắt đầu với vài buổi phỏng vấn người dùng." },
    { en: "I ask open-ended questions, like \"How do you usually do this?\"", vi: "Tôi hỏi câu hỏi mở, như \"Anh/chị thường làm việc này thế nào?\"" },
    { en: "After the interviews, I synthesize the findings and look for patterns.", vi: "Sau phỏng vấn, tôi tổng hợp kết quả và tìm điểm chung." },
    { en: "This helps me identify the most important pain points.", vi: "Điều này giúp tôi xác định các vấn đề quan trọng nhất." },
  ],
  building: [
    { id: "b09-1", kind: "order", tokens: ["How", "do", "you", "usually", "check", "attendance?"], answer: "How do you usually check attendance?", vi: "Anh/chị thường chấm công thế nào?" },
    { id: "b09-2", kind: "order", tokens: ["I", "conducted", "user", "research", "to", "identify", "user", "pain", "points."], answer: "I conducted user research to identify user pain points.", vi: "Tôi nghiên cứu người dùng để xác định vấn đề họ gặp phải." },
    { id: "b09-3", kind: "fill", text: "What do you do ___ a customer can't pay right away?", answers: ["when"], options: ["when", "what", "which", "who"], vi: "Anh/chị làm gì khi khách chưa trả tiền ngay được?" },
    { id: "b09-4", kind: "fix", wrong: "Why you don't use the app?", answer: "Why don't you use the app?", explainVi: "Đảo trợ động từ: Why don't you…" },
    { id: "b09-5", kind: "fix", wrong: "Can you tell me what do you do first?", answer: "Can you tell me what you do first?", explainVi: "Câu hỏi gián tiếp giữ S + V." },
    { id: "b09-6", kind: "complete", start: "Tell me about the last time…", hintVi: "Viết 1 câu hỏi mở cho người dùng của một dự án bạn đã làm.", sample: "Tell me about the last time you had to change an employee's shift at the last minute." },
  ],
  translation: [
    { id: "t09-1", vi: "Tôi phỏng vấn người dùng để hiểu họ đang làm việc thế nào.", basic: "I interview users to understand how they work today.", advanced: "I run user interviews to understand people's current workflow and where it breaks down.", keys: ["to + V", "how they work"] },
    { id: "t09-2", vi: "Tôi hỏi câu hỏi mở thay vì câu hỏi có/không.", basic: "I ask open-ended questions instead of yes-or-no questions.", advanced: "I avoid yes-or-no and leading questions, and focus on open-ended ones that get people to tell stories.", keys: ["open-ended", "instead of"] },
    { id: "t09-3", vi: "Sau đó tôi tổng hợp kết quả để tìm ra những vấn đề chung.", basic: "Then I synthesize the findings to find common problems.", advanced: "Afterwards, I synthesize the findings to surface the patterns and pain points that matter most.", keys: ["synthesize the findings", "patterns"] },
  ],
  speaking: {
    question: { en: "How do you conduct user research?", vi: "Bạn thực hiện nghiên cứu người dùng như thế nào?" },
    variants: ["Tell me about a research project you ran.", "What research methods do you use?", "How do you decide which research method to use?"],
    points: [
      { en: "Goal: what you need to learn", vi: "Mục tiêu: cần biết điều gì" },
      { en: "Method: [interviews / surveys / observation / desk research]", vi: "Phương pháp: [phỏng vấn / khảo sát / quan sát / nghiên cứu tài liệu]" },
      { en: "How you ask: open-ended questions", vi: "Cách hỏi: câu hỏi mở" },
      { en: "Synthesis: patterns → pain points", vi: "Tổng hợp: điểm chung → vấn đề" },
      { en: "Example: Designathon (warung owners) or Attendance", vi: "Ví dụ: Designathon (chủ warung) hoặc Attendance" },
    ],
    structure: ["Research goal", "Method & participants", "How you run it", "Synthesis", "Impact on design"],
    phrases: ["I conduct user research to…", "I usually start with…", "I ask open-ended questions, like…", "After that, I synthesize…", "This helps me identify…"],
    seconds: [90, 120],
    sampleBasic: "First, I decide what I need to learn. Then I choose a method, for example [user interviews or a survey]. In interviews, I ask open-ended questions, like \"How do you usually do this?\" or \"Tell me about the last time…\". A teammate takes notes. After that, I synthesize the findings and look for patterns. This helps me identify the main pain points. For example, in Designathon 2026, we studied small family shops in Jakarta, and we learned about [a key finding, e.g. how they sell on credit].",
    sampleAdvanced: "I always start with the question I need to answer, because that decides the method. If I need to understand behavior and motivation, I run [user interviews]; if I need to check how common something is, I use [a survey or existing data]. In interviews, I keep questions open and ask for real stories — \"Tell me about the last time…\" — because what people do often differs from what they say. Then I synthesize the notes, usually with an affinity map, to find patterns. For Designathon 2026, we were designing for warung owners in Jakarta, a market none of us knew, so research was what shaped [features like credit tracking and WhatsApp reminders].",
    followUps: [
      { en: "How many users do you usually interview?", vi: "Bạn thường phỏng vấn bao nhiêu người?" },
      { en: "What if users say one thing but do another?", vi: "Nếu người dùng nói một đằng làm một nẻo thì sao?" },
      { en: "How did you do research for a market you didn't know?", vi: "Bạn nghiên cứu thị trường mình không biết như thế nào?" },
    ],
    projects: ["soban", "attendance"],
  },
},

/* ───────────── Day 10 ───────────── */
{
  id: "d10", day: 10, week: 2, type: "lesson",
  title: { en: "Competitor analysis", vi: "Phân tích đối thủ" },
  objective: { en: "Compare products clearly and turn the analysis into design opportunities.", vi: "So sánh sản phẩm rõ ràng và biến phân tích thành cơ hội thiết kế." },
  output: { en: "Explain how you analyze competitors with comparison structures.", vi: "Giải thích cách phân tích đối thủ bằng cấu trúc so sánh." },
  vocab: [
    { id: "v-analyze-competitors", en: "analyze competitors", ipa: "/ˈænəˌlaɪz kəmˈpɛtɪtərz/", stress: "AN-a-lyze · com-PET-i-tors", vi: "phân tích đối thủ", ex: { en: "I analyze competitors to learn common patterns.", vi: "Tôi phân tích đối thủ để học các pattern phổ biến." } },
    { id: "v-direct-indirect", en: "direct and indirect competitors", ipa: "/dəˈrɛkt ænd ˌɪndəˈrɛkt kəmˈpɛtɪtərz/", stress: "di-RECT · in-di-RECT", vi: "đối thủ trực tiếp và gián tiếp", ex: { en: "I look at both direct and indirect competitors.", vi: "Tôi xem cả đối thủ trực tiếp và gián tiếp." } },
    { id: "v-common-patterns", en: "common patterns", ipa: "/ˈkɑːmən ˈpætərnz/", stress: "COM-mon PAT-terns", vi: "mẫu thiết kế phổ biến", ex: { en: "Users expect common patterns, like filters on a listing page.", vi: "Người dùng quen các pattern phổ biến, như bộ lọc ở trang danh sách." } },
    { id: "v-find-opportunities", en: "find opportunities", ipa: "/faɪnd ˌɑːpərˈtuːnətiz/", stress: "op-por-TU-ni-ties", vi: "tìm cơ hội", ex: { en: "The goal is to find opportunities, not to copy.", vi: "Mục tiêu là tìm cơ hội, không phải sao chép." } },
    { id: "v-benchmark-against", en: "benchmark against", ipa: "/ˈbɛntʃˌmɑːrk əˈɡɛnst/", stress: "BENCH-mark", vi: "đối chiếu, so chuẩn với", ex: { en: "We benchmarked our search flow against two other platforms.", vi: "Chúng tôi đối chiếu luồng tìm kiếm với hai nền tảng khác." } },
    { id: "v-stand-out", en: "stand out from", ipa: "/stænd aʊt frʌm/", stress: "STAND OUT", vi: "nổi bật so với", ex: { en: "We wanted our listing page to stand out from other sites.", vi: "Chúng tôi muốn trang tin đăng nổi bật so với các trang khác." } },
    { id: "v-gap-in-market", en: "a gap in the market", ipa: "/ə ɡæp ɪn ðə ˈmɑːrkɪt/", stress: "GAP · MAR-ket", vi: "khoảng trống thị trường", ex: { en: "We found a gap in the market for offline-first POS apps.", vi: "Chúng tôi thấy khoảng trống thị trường cho app POS ưu tiên offline." } },
    { id: "v-compared-to", en: "compared to…", ipa: "/kəmˈpɛrd tu/", stress: "com-PARED", vi: "so với…", ex: { en: "Compared to other apps, ours needs fewer steps.", vi: "So với app khác, app của chúng tôi cần ít bước hơn." } },
  ],
  grammar: [
    {
      id: "g-comparison", pattern: "Compared to X, Y is…er / more… / Unlike X, Y…",
      explainVi: "So sánh hơn: tính từ ngắn + -er (easier, faster); tính từ dài: more + adj (more complex). Không dùng \"more\" với dạng -er. \"Unlike X\" để nêu khác biệt.",
      examples: [
        { en: "Compared to Competitor A, Competitor B is easier to use.", vi: "So với A, B dễ dùng hơn." },
        { en: "Their filter is more flexible, but it's also more complex.", vi: "Bộ lọc của họ linh hoạt hơn nhưng cũng phức tạp hơn." },
        { en: "Unlike most POS apps, our solution works offline.", vi: "Không như đa số app POS, giải pháp của chúng tôi chạy offline." },
      ],
      mistakes: [
        { wrong: "This flow is more easier.", right: "This flow is easier.", whyVi: "Không dùng more + -er." },
        { wrong: "Compare with other apps, ours is faster.", right: "Compared with other apps, ours is faster.", whyVi: "Dùng phân từ: Compared with/to." },
        { wrong: "Our app is different with theirs.", right: "Our app is different from theirs.", whyVi: "different FROM." },
      ],
    },
    {
      id: "g-i-noticed-that", pattern: "I noticed that… / One thing I learned is that…",
      explainVi: "Dùng để nêu insight từ phân tích — làm câu trả lời có chiều sâu hơn liệt kê.",
      examples: [
        { en: "I noticed that most platforms hide the price filter.", vi: "Tôi để ý thấy đa số nền tảng ẩn bộ lọc giá." },
      ],
      mistakes: [
        { wrong: "I noticed most of platform hide filter.", right: "I noticed that most platforms hide the filter.", whyVi: "most + danh từ số nhiều; chia động từ theo số nhiều." },
      ],
    },
  ],
  shadowing: [
    { en: "I analyze competitors to understand common patterns and user expectations.", vi: "Tôi phân tích đối thủ để hiểu pattern phổ biến và kỳ vọng người dùng." },
    { en: "I look at both direct and indirect competitors.", vi: "Tôi xem cả đối thủ trực tiếp và gián tiếp." },
    { en: "Compared to other platforms, their search flow is much simpler.", vi: "So với các nền tảng khác, luồng tìm kiếm của họ đơn giản hơn nhiều." },
    { en: "I noticed that most apps don't work well offline.", vi: "Tôi để ý thấy đa số app không chạy tốt khi offline." },
    { en: "The goal is to find opportunities, not to copy other products.", vi: "Mục tiêu là tìm cơ hội, không phải sao chép sản phẩm khác." },
  ],
  building: [
    { id: "b10-1", kind: "order", tokens: ["Unlike", "most", "POS", "apps,", "our", "solution", "works", "offline."], answer: "Unlike most POS apps, our solution works offline.", vi: "Không như đa số app POS, giải pháp của chúng tôi chạy offline." },
    { id: "b10-2", kind: "order", tokens: ["The", "goal", "is", "to", "find", "opportunities,", "not", "to", "copy."], answer: "The goal is to find opportunities, not to copy.", vi: "Mục tiêu là tìm cơ hội, không phải sao chép." },
    { id: "b10-3", kind: "fill", text: "Our app is different ___ theirs.", answers: ["from"], options: ["from", "with", "than", "to"], vi: "App của chúng tôi khác app của họ." },
    { id: "b10-4", kind: "fix", wrong: "This new flow is more easier for managers.", answer: "This new flow is easier for managers.", explainVi: "Bỏ \"more\"." },
    { id: "b10-5", kind: "fix", wrong: "Compare with other apps, ours has fewer steps.", answer: "Compared with other apps, ours has fewer steps.", explainVi: "Compared with/to." },
    { id: "b10-6", kind: "complete", start: "When I analyzed real estate platforms for House Now, I noticed that…", hintVi: "Một quan sát về pattern (tìm kiếm, tin đăng, bộ lọc…). Không cần số liệu.", sample: "When I analyzed real estate platforms for House Now, I noticed that [most of them put filters first, but users often start by browsing photos]." },
  ],
  translation: [
    { id: "t10-1", vi: "Tôi phân tích đối thủ để hiểu người dùng đã quen với những pattern nào.", basic: "I analyze competitors to understand which patterns users already know.", advanced: "I look at competitors to understand the mental models users already bring with them.", keys: ["to + V", "patterns users know"] },
    { id: "t10-2", vi: "So với các nền tảng khác, luồng của họ ít bước hơn.", basic: "Compared to other platforms, their flow has fewer steps.", advanced: "Compared with other platforms, their flow is noticeably shorter.", keys: ["Compared to/with", "fewer steps"] },
    { id: "t10-3", vi: "Mục tiêu không phải sao chép mà là tìm khoảng trống.", basic: "The goal is not to copy but to find gaps.", advanced: "The point isn't to copy what others do, but to spot the gaps we can fill.", keys: ["not … but …", "gaps"] },
  ],
  speaking: {
    question: { en: "How do you do competitor analysis?", vi: "Bạn phân tích đối thủ như thế nào?" },
    variants: ["Do you look at other products before designing?", "How do you use competitor research in your design?", "Tell me about a competitor analysis you did."],
    points: [
      { en: "Why: learn patterns & expectations", vi: "Vì sao: học pattern & kỳ vọng người dùng" },
      { en: "Who: direct & indirect competitors", vi: "Ai: đối thủ trực tiếp & gián tiếp" },
      { en: "What you compare: flows, features, strengths/weaknesses", vi: "So sánh gì: luồng, tính năng, điểm mạnh/yếu" },
      { en: "Output: opportunities, not copying", vi: "Đầu ra: cơ hội, không sao chép" },
      { en: "Example: House Now or Sổ Bán", vi: "Ví dụ: House Now hoặc Sổ Bán" },
    ],
    structure: ["Purpose", "Selection", "Comparison criteria", "Insight", "Decision it led to"],
    phrases: ["I analyze competitors to…", "I look at both direct and indirect…", "Compared to…", "I noticed that…", "The goal is to…, not to…"],
    seconds: [60, 90],
    sampleBasic: "I analyze competitors to understand common patterns and what users expect. I look at direct competitors and also indirect ones. I compare their main flows, features, strengths, and weaknesses. Then I look for opportunities. The goal is not to copy. For example, for House Now, I looked at [other real estate platforms]. I noticed that [an insight]. That helped us decide [a design decision].",
    sampleAdvanced: "For me, competitor analysis is about understanding the expectations users already have, not about copying. I usually pick a few direct competitors plus one or two indirect ones, and compare them on the key flows — for a real estate platform like House Now, that's search, filtering, and the listing detail page. I note what works, what feels frustrating, and where everyone does the same thing. Those patterns tell me what users expect; the gaps tell me where we can stand out. In Designathon 2026, for example, [describe the gap you found among existing POS solutions].",
    followUps: [
      { en: "How do you avoid just copying competitors?", vi: "Làm sao để không chỉ sao chép đối thủ?" },
      { en: "What tools or templates do you use?", vi: "Bạn dùng công cụ hay template nào?" },
      { en: "What if a competitor does something users love but it's hard to build?", vi: "Nếu đối thủ có thứ người dùng thích nhưng khó làm thì sao?" },
    ],
    projects: ["housenow", "soban"],
  },
},

/* ───────────── Day 11 ───────────── */
{
  id: "d11", day: 11, week: 2, type: "lesson",
  title: { en: "User persona, pain points & problem statement", vi: "Chân dung, điểm đau và xác định vấn đề" },
  objective: { en: "Turn research into a persona, clear pain points, and a problem statement.", vi: "Biến kết quả nghiên cứu thành persona, pain point và problem statement rõ ràng." },
  output: { en: "Write and say one problem statement + one \"How might we\" question.", vi: "Viết và nói 1 problem statement + 1 câu \"How might we\"." },
  vocab: [
    { id: "v-create-persona", en: "create a user persona", ipa: "/kriˈeɪt ə ˈjuːzər pərˈsoʊnə/", stress: "per-SO-na", vi: "tạo chân dung người dùng", ex: { en: "I create a user persona based on research data.", vi: "Tôi tạo chân dung người dùng dựa trên dữ liệu nghiên cứu." } },
    { id: "v-user-needs", en: "user needs", ipa: "/ˈjuːzər niːdz/", stress: "U-ser NEEDS", vi: "nhu cầu người dùng", ex: { en: "The design should start from user needs.", vi: "Thiết kế nên bắt đầu từ nhu cầu người dùng." } },
    { id: "v-pain-points", en: "pain points", ipa: "/peɪn pɔɪnts/", stress: "PAIN points", vi: "điểm đau, vấn đề người dùng gặp", ex: { en: "Their biggest pain point is tracking customers who buy on credit.", vi: "Điểm đau lớn nhất của họ là theo dõi khách mua chịu." } },
    { id: "v-goals-frustrations", en: "goals and frustrations", ipa: "/ɡoʊlz ænd frʌˈstreɪʃənz/", stress: "GOALS · frus-TRA-tions", vi: "mục tiêu và sự bực bội", ex: { en: "The persona shows the user's goals and frustrations.", vi: "Persona thể hiện mục tiêu và sự bực bội của người dùng." } },
    { id: "v-problem-statement", en: "write a problem statement", ipa: "/raɪt ə ˈprɑːbləm ˈsteɪtmənt/", stress: "PROB-lem STATE-ment", vi: "viết câu xác định vấn đề", ex: { en: "We wrote a problem statement before sketching any ideas.", vi: "Chúng tôi viết problem statement trước khi phác ý tưởng." } },
    { id: "v-how-might-we", en: "How might we…?", ipa: "/haʊ maɪt wi/", stress: "HOW MIGHT WE", vi: "Làm thế nào chúng ta có thể…?", ex: { en: "How might we help shop owners remember who owes them money?", vi: "Làm sao giúp chủ tiệm nhớ ai đang nợ tiền?" } },
    { id: "v-root-cause", en: "the root cause", ipa: "/ðə ruːt kɔːz/", stress: "ROOT CAUSE", vi: "nguyên nhân gốc", ex: { en: "We need to find the root cause, not just fix the symptom.", vi: "Cần tìm nguyên nhân gốc, không chỉ sửa triệu chứng." } },
    { id: "v-based-on-research", en: "based on research", ipa: "/beɪst ɑːn ˈriːsɜːrtʃ/", stress: "BASED · RE-search", vi: "dựa trên nghiên cứu", ex: { en: "The persona is based on research, not on assumptions.", vi: "Persona dựa trên nghiên cứu, không dựa trên giả định." } },
  ],
  grammar: [
    {
      id: "g-problem-statement", pattern: "[User] needs a way to [need] because [insight].",
      explainVi: "Công thức problem statement phổ biến. Chủ ngữ số ít → needs; số nhiều → need. Phần \"because\" là insight từ nghiên cứu.",
      examples: [
        { en: "Shift managers need a faster way to assign flexible shifts because they plan schedules every week.", vi: "Quản lý ca cần cách phân ca linh hoạt nhanh hơn vì họ lên lịch mỗi tuần. (Ví dụ minh họa)" },
        { en: "A warung owner needs a simple way to track credit sales because [insight from research].", vi: "Chủ warung cần cách đơn giản để theo dõi bán chịu vì [insight từ nghiên cứu]." },
      ],
      mistakes: [
        { wrong: "User need a way to track debts.", right: "Users need a way to track debts. / The user needs a way to track debts.", whyVi: "Hoà hợp chủ ngữ – động từ." },
      ],
    },
    {
      id: "g-how-might-we", pattern: "How might we + V…? / … so that …",
      explainVi: "\"How might we\" + V nguyên mẫu (không có \"to\"). \"So that\" nêu kết quả mong muốn.",
      examples: [
        { en: "How might we help owners remember who owes them money?", vi: "Làm sao giúp chủ tiệm nhớ ai nợ tiền?" },
        { en: "We added reminders so that owners don't have to remember everything.", vi: "Chúng tôi thêm nhắc nhở để chủ tiệm không phải nhớ hết." },
      ],
      mistakes: [
        { wrong: "How might we to help users?", right: "How might we help users?", whyVi: "might + V nguyên mẫu." },
        { wrong: "We added reminders so owners doesn't forget.", right: "We added reminders so that owners don't forget.", whyVi: "owners (số nhiều) → don't." },
      ],
    },
  ],
  shadowing: [
    { en: "Based on the research, I created a simple user persona.", vi: "Dựa trên nghiên cứu, tôi tạo một persona đơn giản." },
    { en: "The persona shows the user's goals, behaviors, and frustrations.", vi: "Persona thể hiện mục tiêu, hành vi và sự bực bội của người dùng." },
    { en: "Then I listed the main pain points and found the root cause.", vi: "Sau đó tôi liệt kê pain point chính và tìm nguyên nhân gốc." },
    { en: "A warung owner needs a simple way to track credit sales.", vi: "Chủ warung cần cách đơn giản để theo dõi bán chịu." },
    { en: "How might we help owners remember who owes them money?", vi: "Làm sao giúp chủ tiệm nhớ ai đang nợ tiền?" },
  ],
  building: [
    { id: "b11-1", kind: "order", tokens: ["How", "might", "we", "help", "users", "save", "time?"], answer: "How might we help users save time?", vi: "Làm sao giúp người dùng tiết kiệm thời gian?" },
    { id: "b11-2", kind: "order", tokens: ["The", "persona", "is", "based", "on", "research,", "not", "assumptions."], answer: "The persona is based on research, not assumptions.", vi: "Persona dựa trên nghiên cứu, không phải giả định." },
    { id: "b11-3", kind: "fill", text: "A warung owner ___ a simple way to track credit sales.", answers: ["needs"], options: ["need", "needs", "needing", "is need"], vi: "Chủ warung cần cách đơn giản để theo dõi bán chịu." },
    { id: "b11-4", kind: "fix", wrong: "How might we to make the flow simpler?", answer: "How might we make the flow simpler?", explainVi: "might + V (bỏ \"to\")." },
    { id: "b11-5", kind: "fix", wrong: "We added reminders so owners doesn't forget.", answer: "We added reminders so that owners don't forget.", explainVi: "owners → don't." },
    { id: "b11-6", kind: "complete", start: "[User] needs a way to … because …", hintVi: "Viết problem statement cho 1 dự án của bạn. Phần because phải là insight thật.", sample: "Shift managers need a quicker way to plan flexible shifts because they rebuild the schedule every week." },
  ],
  translation: [
    { id: "t11-1", vi: "Persona của tôi dựa trên dữ liệu nghiên cứu, không phải giả định.", basic: "My persona is based on research data, not assumptions.", advanced: "I make sure every persona is grounded in research data rather than our own assumptions.", keys: ["based on / grounded in", "not / rather than"] },
    { id: "t11-2", vi: "Điểm đau lớn nhất là chủ tiệm khó theo dõi khách mua chịu.", basic: "The biggest pain point is that owners find it hard to track customers who buy on credit.", advanced: "The core pain point was keeping track of credit sales — who owes what, and since when.", keys: ["pain point", "buy on credit"] },
    { id: "t11-3", vi: "Làm sao giúp chủ tiệm nhắc khách trả nợ mà không ngại?", basic: "How might we help owners remind customers to pay without feeling awkward?", advanced: "How might we make debt reminders feel natural for both the owner and the customer?", keys: ["How might we", "without + V-ing"] },
  ],
  speaking: {
    question: { en: "How do you turn research into a clear problem to solve?", vi: "Bạn biến kết quả nghiên cứu thành vấn đề cần giải quyết như thế nào?" },
    variants: ["How do you identify user pain points?", "Do you use personas? How?", "How do you write a problem statement?"],
    points: [
      { en: "Synthesize research → persona (goals, behaviors, frustrations)", vi: "Tổng hợp nghiên cứu → persona (mục tiêu, hành vi, sự bực bội)" },
      { en: "List & prioritize pain points", vi: "Liệt kê & ưu tiên pain point" },
      { en: "Find the root cause", vi: "Tìm nguyên nhân gốc" },
      { en: "Problem statement + How might we", vi: "Problem statement + How might we" },
      { en: "Example: Sổ Bán (credit sales, reminders)", vi: "Ví dụ: Sổ Bán (bán chịu, nhắc nợ)" },
    ],
    structure: ["From data", "Persona", "Pain points → root cause", "Problem statement", "HMW → ideas"],
    phrases: ["Based on the research, …", "The biggest pain point is…", "[User] needs a way to… because…", "How might we…?", "so that…"],
    seconds: [60, 120],
    sampleBasic: "After research, I group the findings and create a simple persona. The persona shows the user's goals, behaviors, and frustrations. Then I list the pain points and choose the most important ones. I try to find the root cause. After that, I write a problem statement. For example, in Sổ Bán, a warung owner needs a simple way to track credit sales because [insight]. Then we asked: \"How might we help owners remember who owes them money?\" This led to ideas like WhatsApp reminders.",
    sampleAdvanced: "I start by clustering the research notes until clear patterns appear. From those, I build a lightweight persona — not demographics for their own sake, but goals, behaviors, and frustrations. Then I prioritize the pain points and push to the root cause, because the obvious problem is often a symptom. Only then do I write a problem statement. In Sổ Bán, for instance, the statement was roughly: a warung owner needs a simple way to track credit sales because [insight]. Reframing that as \"How might we make debt reminders feel natural?\" is what led us to [ideas like] WhatsApp reminders.",
    followUps: [
      { en: "How do you know you've found the root cause?", vi: "Làm sao biết đã tìm ra nguyên nhân gốc?" },
      { en: "What do you do if stakeholders disagree with the problem statement?", vi: "Nếu stakeholder không đồng ý problem statement thì sao?" },
      { en: "Are personas still useful? Why or why not?", vi: "Persona còn hữu ích không? Vì sao?" },
    ],
    projects: ["soban"],
  },
},

/* ───────────── Day 12 — Review ───────────── */
{
  id: "d12", day: 12, week: 2, type: "review",
  title: { en: "Review & Research Interview", vi: "Ôn tập và phỏng vấn về nghiên cứu" },
  objective: { en: "Present your process in 3 minutes and answer research follow-ups.", vi: "Trình bày quy trình trong 3 phút và trả lời câu hỏi đào sâu về nghiên cứu." },
  output: { en: "A 20-minute research-focused mock interview + self-review.", vi: "Phỏng vấn thử 20 phút về nghiên cứu + tự đánh giá." },
  reviewFrom: ["d07", "d08", "d09", "d10", "d11"],
  interview: [
    { en: "Can you walk me through your design process?", vi: "Trình bày quy trình thiết kế của bạn.", followUps: ["Which step is the most important to you?", "What do you skip when the deadline is tight?"] },
    { en: "How do you handle unclear requirements?", vi: "Bạn xử lý yêu cầu chưa rõ thế nào?", followUps: ["Give me a real example."] },
    { en: "How do you conduct user research?", vi: "Bạn nghiên cứu người dùng thế nào?", followUps: ["How do you recruit participants?", "What if users say one thing but do another?"] },
    { en: "Tell me about a time research changed your design.", vi: "Kể về lần nghiên cứu làm thay đổi thiết kế của bạn.", followUps: ["What would you do differently now?"] },
    { en: "How do you analyze competitors?", vi: "Bạn phân tích đối thủ thế nào?", followUps: ["How do you avoid copying?"] },
    { en: "How do you identify user pain points?", vi: "Bạn xác định pain point thế nào?", followUps: ["How do you prioritize them?"] },
    { en: "How did you research a market you didn't know, like in Designathon?", vi: "Bạn nghiên cứu thị trường mình không biết thế nào, như ở Designathon?", followUps: ["What was the most surprising finding?"] },
  ],
  checklist: ["Trình bày quy trình 2–3 phút có từ nối", "Có ví dụ thật cho mỗi câu", "Dùng câu hỏi Wh- đúng ngữ pháp", "Phân biệt dữ liệu thật và giả định", "Không bịa số liệu", "Trả lời follow-up ngắn gọn, đúng trọng tâm"],
  prepPhrases: ["That's a great question.", "Let me give you an example.", "To be honest, …", "If I did it again, I would…", "The key thing I learned was…"],
},
);
