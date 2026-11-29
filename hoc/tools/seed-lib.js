// Sinh SQL nội dung khởi đầu từ dữ liệu khóa FL012H (chạy được trong trình duyệt hoặc Node).
// Tệp này chỉ chứa mã, không chứa nội dung bài học.
// eslint-disable-next-line no-unused-vars
function buildSeed(d) {
const T1 = Object.fromEntries(d.T1.map((x) => [x.id, x]));
const T2 = Object.fromEntries(d.T2.map((x) => [x.id, x]));
const TK = Object.fromEntries(d.TK.map((x) => [x.id, x]));
const tk = (...ids) => ids.map((i) => TK[i]).filter(Boolean);

const regVi = { formal: 'trang trọng', informal: 'thân mật', 'semi-formal': 'bán trang trọng' };
const w1 = (id) => {
  const p = T1[id];
  return {
    type: 'write', key: id, task: 't1', min: 120, minutes: 20,
    title: `${p.purpose} · ${regVi[p.reg] || p.reg}`,
    prompt: { intro: `You have received ${p.from}. Read part of it below.`, letter: p.letter, task: p.task, points: p.points,
              footer: 'You should write at least 120 words. You do not need to include your address.' },
  };
};
const w2 = (id) => {
  const p = T2[id];
  return {
    type: 'write', key: id, task: 't2', min: 250, minutes: 40,
    title: `${d.T2TYPES[p.type].vi} · ${p.topic}`,
    prompt: { intro: `Read the following text from ${p.src}.`, letter: p.stim,
              task: `Write an essay to an educated reader to ${p.task}. Include reasons and any relevant examples to support your answer.`,
              footer: 'You should write at least 250 words.' },
  };
};
const plan = (type) => ({ type: 'plan', title: `Dàn ý: ${d.T2TYPES[type].vi} (${d.T2TYPES[type].en})`, ...d.T2PLANS[type] });
const frames = (title, items) => ({ type: 'frames', title, items });
const text = (md) => ({ type: 'text', md });
const tip = (md) => ({ type: 'tip', md });
const checklist = (task) => ({ type: 'checklist', task, title: task === 't1' ? 'Tự kiểm tra trước khi nộp (Task 1)' : 'Tự kiểm tra trước khi nộp (Task 2)', items: d.CHECK[task] });
const quiz = (title, items) => ({ type: 'quiz', title, items });

const L = [];
let sort = 0;
const add = (stage, slug, kind, task, title, summary, blocks) => L.push({ stage, slug, kind, task, title, summary, sort: ++sort, blocks });

// ---------------- CHẶNG 1 ----------------
add(1, 's1-exam', 'lesson', 'both', 'Bài thi Viết VSTEP và 4 tiêu chí chấm',
  'Cấu trúc bài thi, thời gian, cách giám khảo chấm và bài viết đầu vào.',
  [
    text('Bài thi Viết VSTEP (bậc 3–5) gồm **2 phần trong 60 phút**:\n- **Task 1 – Viết thư/email**: ít nhất **120 từ**, nên dành khoảng **20 phút**.\n- **Task 2 – Viết bài luận**: ít nhất **250 từ**, nên dành khoảng **40 phút**.\n\nTask 2 chiếm trọng số điểm lớn hơn Task 1, vì vậy khóa học dành nhiều thời gian hơn cho bài luận.'),
    text('Mỗi bài viết được chấm theo **4 tiêu chí**, thang 10:\n- **Hoàn thành yêu cầu** (Task Fulfillment): trả lời đủ các ý đề yêu cầu, đúng mục đích và giọng văn, đủ số từ.\n- **Tổ chức bài viết** (Organization): bố cục rõ, chia đoạn hợp lý, liên kết mạch lạc.\n- **Từ vựng** (Vocabulary): đủ, đúng, đa dạng, dùng kết hợp từ tự nhiên.\n- **Ngữ pháp** (Grammar): đa dạng cấu trúc câu và chính xác.'),
    { type: 'rubric', title: 'Bảng mô tả tiêu chí ở mức B1 và B2', rubric: d.RUBRIC_DEFAULT },
    tip('Điểm giáo viên chấm trên website là **điểm luyện tập** theo tiêu chí VSTEP, giúp bạn biết mình đang ở đâu. Đây không phải kết quả thi chính thức.'),
    text('**Bài viết đầu vào.** Hãy viết bài dưới đây trong 20 phút, chưa cần tra từ điển. Bài này giúp giảng viên biết điểm mạnh, điểm yếu của bạn để xếp lộ trình.'),
    { type: 'write', key: 'diag', task: 't1', min: 120, minutes: 20, title: 'Bài viết đầu vào',
      prompt: { task: d.SPECIAL.diag.text, footer: 'Write 120–150 words.' } },
  ]);

add(1, 's1-grammar', 'lesson', null, 'Câu đúng: 10 điểm ngữ pháp hay mất điểm',
  'Hòa hợp chủ – vị, thì, mạo từ, giới từ, mệnh đề quan hệ, câu điều kiện, bị động, câu phức, cấu trúc song song.',
  [
    text('Ở tiêu chí **Ngữ pháp**, giám khảo nhìn vào hai điều: bạn dùng được những cấu trúc nào (độ đa dạng) và dùng có chính xác không. Ở bậc B1, lỗi vẫn có nhưng không làm người đọc hiểu sai. Ở bậc B2, bạn cần kết hợp câu đơn và câu phức với ít lỗi.\n\nVới mỗi điểm ngữ pháp dưới đây: đọc quy tắc, xem lỗi thường gặp, rồi làm câu hỏi kiểm tra.'),
    { type: 'toolkit', items: d.TK.filter((x) => x.cat === 'grammar') },
    quiz('Luyện tập tổng hợp: chọn phương án đúng', d.GRAM_PRACTICE.map((g) => ({ s: g.s.replace(/\[(.+?)\]/, '___'), o: g.o, a: g.a, why: `Sửa phần [${g.s.match(/\[(.+?)\]/)?.[1] || ''}].` }))),
  ]);

add(1, 's1-vocab', 'lesson', null, 'Từ vựng học thuật và kết hợp từ',
  'Động từ học thuật, từ vựng theo chủ đề, kết hợp từ, họ từ, từ trang trọng và cụm từ cố định.',
  [
    text('Ở tiêu chí **Từ vựng**, bài B1 cần từ vựng đủ cho tình huống, lỗi chọn từ không cản trở người đọc. Bài B2 cần từ vựng linh hoạt, chính xác, có kết hợp từ (collocation) tự nhiên và ít lặp từ.\n\nMẹo: thay các động từ chung chung như *make, do, get* bằng động từ chính xác hơn, và học từ theo cụm thay vì từng từ riêng lẻ.'),
    { type: 'toolkit', items: d.TK.filter((x) => x.cat === 'vocab') },
    quiz('Luyện kết hợp từ: chọn từ đúng', d.VOC_PRACTICE.map(([s, o, a]) => ({ s, o, a }))),
  ]);

add(1, 's1-paragraph', 'lesson', null, 'Viết đoạn văn có câu chủ đề',
  'Câu chủ đề, câu hỗ trợ có giải thích và ví dụ, câu kết đoạn.',
  [
    text('Một đoạn văn tốt có 3 phần:\n- **Câu chủ đề** (topic sentence): nêu ý chính của cả đoạn.\n- **Câu hỗ trợ**: giải thích vì sao, đưa ví dụ cụ thể, nêu kết quả.\n- **Câu kết đoạn**: nhắc lại hoặc khép ý chính.\n\nĐây là nền tảng cho cả Task 1 (mỗi ý của đề là một đoạn) và Task 2 (mỗi đoạn thân bài là một luận điểm).'),
    text((d.WEEKS[0].periods.find((p) => /Paragraph/.test(p.t)) || {}).content || ''),
    frames('Cụm từ đưa ví dụ và giải thích', [...(TK['f-examples']?.en ? [TK['f-examples'].en] : []), ...(TK['f-reasons']?.en ? [TK['f-reasons'].en] : [])]),
    { type: 'write', key: 'para', task: 't2', min: 120, minutes: 20, title: 'Viết một đoạn văn hoàn chỉnh', prompt: { task: d.SPECIAL.para.text, footer: 'Write 120–150 words.' } },
  ]);

// ---------------- CHẶNG 2: TASK 1 ----------------
add(2, 's2-structure', 'lesson', 't1', 'Cấu trúc thư và giọng văn',
  'Mục đích, người nhận, bố cục thư, phân biệt văn phong trang trọng và thân mật.',
  [
    text('Trước khi viết thư, hãy trả lời 3 câu hỏi:\n- **Mục đích**: bạn viết để làm gì (hỏi thông tin, phàn nàn, xin lỗi, mời, khuyên…)?\n- **Người nhận**: người lạ, cơ quan (trang trọng) hay bạn bè, người thân (thân mật)?\n- **Các ý bắt buộc**: đề thường có 3–4 ý. Thiếu một ý là mất điểm Hoàn thành yêu cầu.\n\n**Bố cục thư:** lời chào → câu mở đầu nêu lý do viết → mỗi ý một đoạn → câu kết → lời chào cuối thư và tên.'),
    ...d.WEEKS[1].periods.filter((p) => p.content).slice(0, 3).map((p) => text(`**${p.t}**\n\n${p.content}`)),
    frames('Mẫu câu thư trang trọng', d.FRAMES_ED.t1.formal),
    frames('Mẫu câu thư thân mật', d.FRAMES_ED.t1.informal),
    quiz('Trang trọng hay thân mật?', d.REG_SORT.map(([s, r]) => ({ s, o: ['Trang trọng', 'Thân mật'], a: r === 'f' ? 0 : 1 }))),
    { type: 'order', title: 'Sắp xếp các phần của thư phàn nàn theo đúng thứ tự', items: d.REARRANGE },
    quiz('Chọn cách diễn đạt phù hợp với thư trang trọng', d.T1_GAPS.map((g) => ({ s: `${g.pre} ___ ${g.post}`.trim(), o: g.o, a: g.a }))),
    { type: 'reveal', title: 'Viết lại cho trang trọng (nghĩ trước, rồi bấm để xem gợi ý)', pairs: d.T1_REWRITE },
    quiz('Tìm lỗi thường gặp trong thư', d.T1_ERR),
  ]);

const m1 = d.T1_MODELS;
add(2, 's2-models', 'lesson', 't1', 'Phân tích bài mẫu Task 1: B1 và B2',
  'So sánh hai bài thư cùng đề để thấy khác biệt giữa B1 và B2 theo 4 tiêu chí.',
  [
    text('Đọc đề, rồi đọc hai bài mẫu. Hãy tự hỏi: bài B2 khác bài B1 ở đâu? Sau đó đối chiếu với bảng so sánh.'),
    { ...w1(m1.prompt), type: 'prompt' },
    { type: 'model', level: 'B1', title: 'Bài mẫu mức B1', text: m1.b1 },
    { type: 'model', level: 'B2', title: 'Bài mẫu mức B2', text: m1.b2 },
    { type: 'compare', title: 'Khác biệt theo 4 tiêu chí', rows: m1.compare },
    checklist('t1'),
  ]);

const t1Groups = [
  ['s2-info', 'Thư hỏi thông tin và đề nghị', 'Hỏi thông tin, giải thích, đề nghị một cách lịch sự.', ['t1-07', 't1-06'], ['f-request']],
  ['s2-complaint', 'Thư phàn nàn', 'Nêu vấn đề, hậu quả và yêu cầu cách giải quyết.', ['t1-02', 't1-12'], ['f-complaint']],
  ['s2-apology', 'Thư xin lỗi và từ chối lời mời', 'Xin lỗi, giải thích lý do, đề xuất cách bù đắp.', ['t1-03', 't1-11'], []],
  ['s2-invite', 'Thư mời và thư cảm ơn', 'Mời, nêu chi tiết sự kiện; cảm ơn và nói tác động.', ['t1-04', 't1-09'], []],
  ['s2-advice', 'Thư khuyên bảo và miêu tả', 'Đưa lời khuyên có lý do; miêu tả người, nơi chốn, trải nghiệm.', ['t1-05', 't1-08'], ['f-advice']],
  ['s2-apply', 'Thư ứng tuyển', 'Giới thiệu bản thân, kinh nghiệm và lý do phù hợp.', ['t1-10'], ['f-request']],
];
for (const [slug, title, summary, ids, fr] of t1Groups) {
  add(2, slug, 'practice', 't1', title, summary, [
    text(`**Mục tiêu:** ${summary}\n\nTrước khi viết: gạch chân mục đích, người nhận và **từng ý bắt buộc** trong đề. Lập dàn ý mỗi ý một đoạn, rồi mới viết. Bấm giờ 20 phút.`),
    ...(fr.length ? [{ type: 'toolkit', items: tk(...fr) }] : []),
    ...ids.map(w1),
    checklist('t1'),
  ]);
}

// ---------------- CHẶNG 3: TASK 2 ----------------
add(3, 's3-essay', 'lesson', 't2', 'Cấu trúc bài luận 4 đoạn',
  'Hiểu đề, mở bài và câu luận đề, đoạn thân bài, liên kết, kết bài.',
  [
    text('Bài luận Task 2 nên có **4 đoạn**:\n- **Mở bài**: giới thiệu chủ đề + **câu luận đề** (thesis) nêu rõ quan điểm hoặc hướng trả lời.\n- **Thân bài 1** và **Thân bài 2**: mỗi đoạn một luận điểm chính, có câu chủ đề, giải thích, ví dụ.\n- **Kết bài**: tóm tắt ý chính, nhắc lại quan điểm, không thêm ý mới.\n\nPhân bổ 40 phút: 5 phút đọc đề và lập dàn ý, 30 phút viết, 5 phút soát lỗi.'),
    ...d.WEEKS[3].periods.filter((p) => p.content).map((p) => text(`**${p.t}**\n\n${p.content}`)),
    frames('Mẫu câu cho bài luận', d.FRAMES_ED.t2),
    { type: 'toolkit', items: tk('f-examples', 'f-reasons', 'f-conclude') },
    checklist('t2'),
  ]);

const m2 = d.T2_MODELS;
const t2Order = [
  ['op', 's3-opinion', ['f-opinion', 'f-reasons']],
  ['disc', 's3-discussion', ['f-contrast']],
  ['ad', 's3-advdis', ['f-contrast', 'f-effects']],
  ['ps', 's3-problem', ['f-causes', 'f-solutions']],
  ['ce', 's3-cause', ['f-causes', 'f-effects']],
];
for (const [type, slug, fr] of t2Order) {
  const ty = d.T2TYPES[type];
  const prompts = d.T2.filter((x) => x.type === type).map((x) => x.id);
  const blocks = [
    text(`**Dạng đề: ${ty.vi}** (${ty.en}).`),
    plan(type),
    { type: 'toolkit', items: tk(...fr) },
  ];
  if (m2.prompt && T2[m2.prompt]?.type === type) {
    blocks.push({ ...w2(m2.prompt), type: 'prompt' });
    blocks.push({ type: 'model', level: 'B1', title: 'Bài mẫu mức B1', text: m2.b1 });
    if (m2.b2) blocks.push({ type: 'model', level: 'B2', title: 'Bài mẫu mức B2', text: m2.b2 });
    blocks.push({ type: 'compare', title: 'Bài B1 và bài B2 khác nhau ở đâu', rows: m2.compare });
  }
  blocks.push(text('**Luyện viết.** Chọn một đề, lập dàn ý 5 phút, viết trong 40 phút. Lưu bài để tự luyện, hoặc nộp để giảng viên chấm.'));
  blocks.push(...prompts.slice(0, 3).map(w2));
  blocks.push(checklist('t2'));
  add(3, slug, 'practice', 't2', `Bài luận ${ty.vi.toLowerCase()}`, d.T2PLANS[type].purpose, blocks);
}

// ---------------- CHẶNG 4: THI THỬ ----------------
add(4, 's4-edit', 'lesson', 'both', 'Tự sửa bài trước khi nộp',
  'Quy trình soát lỗi 5 phút cuối và các nhóm lỗi giám khảo hay gặp.',
  [
    text('Dành **5 phút cuối** mỗi phần để soát bài theo thứ tự:\n- Đủ các ý đề yêu cầu chưa? Đủ số từ chưa?\n- Mỗi đoạn có một ý chính rõ ràng chưa?\n- Động từ: chia thì và hòa hợp chủ – vị đúng chưa?\n- Danh từ: số ít, số nhiều, mạo từ a/an/the.\n- Chính tả, dấu câu, viết hoa.'),
    { type: 'list', title: 'Các nhóm lỗi giảng viên đánh dấu khi chữa bài', items: d.ERR_CATS.map((e) => (Array.isArray(e) ? `${e[1]} (${e[2]})` : String(e))) },
    checklist('t1'),
    checklist('t2'),
  ]);

const mocks = [['t1-07', 't2-03'], ['t1-12', 't2-09'], ['t1-11', 't2-15'], ['t1-10', 't2-17']];
mocks.forEach(([a, b], i) => {
  add(4, `s4-mock-${i + 1}`, 'mock', 'both', `Đề thi thử số ${i + 1}`, 'Làm đủ 2 phần trong 60 phút: Task 1 (20 phút) và Task 2 (40 phút).', [
    tip('Làm như thi thật: không tra từ điển, không dùng công cụ dịch hay AI. Bấm **Bắt đầu** để tính giờ cho từng phần.'),
    { ...w1(a), key: `mock${i + 1}-t1`, title: 'Task 1' },
    { ...w2(b), key: `mock${i + 1}-t2`, title: 'Task 2' },
  ]);
});

// ---------------- NGÂN HÀNG ĐỀ ----------------
const used = new Set(L.flatMap((l) => l.blocks.filter((b) => b.type === 'write').map((b) => b.key)));
const bank1 = d.T1.filter((x) => !used.has(x.id)).map((x) => w1(x.id));
const bank2 = d.T2.filter((x) => !used.has(x.id)).map((x) => w2(x.id));
add(5, 'bank-t1', 'practice', 't1', 'Ngân hàng đề Task 1', 'Các đề thư để luyện thêm.', [text('Các đề dưới đây để bạn luyện thêm. Giảng viên sẽ bổ sung đề mới định kỳ.'), ...bank1, checklist('t1')]);
add(5, 'bank-t2', 'practice', 't2', 'Ngân hàng đề Task 2', 'Các đề bài luận để luyện thêm.', [text('Các đề dưới đây để bạn luyện thêm. Giảng viên sẽ bổ sung đề mới định kỳ.'), ...bank2, checklist('t2')]);

// ---------------- SQL ----------------
const q = (s) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
let sql = `-- VSTEP Writing B1–B2 · Nội dung khởi đầu (soạn từ tài liệu FL012H, nâng cấp cho B1–B2)
-- TỆP RIÊNG TƯ: không đưa lên GitHub. Chạy sau 01_schema.sql trong Supabase → SQL Editor.
-- Chạy lại nhiều lần được: bài trùng mã (slug) sẽ được cập nhật nội dung.
`;
for (const l of L) {
  sql += `insert into public.lessons (slug, stage, sort, kind, task, title, summary, status, content) values (${q(l.slug)}, ${l.stage}, ${l.sort}, ${q(l.kind)}, ${q(l.task)}, ${q(l.title)}, ${q(l.summary)}, 'published', ${q(JSON.stringify({ blocks: l.blocks }))}::jsonb)
  on conflict (slug) do update set stage = excluded.stage, sort = excluded.sort, kind = excluded.kind, task = excluded.task, title = excluded.title, summary = excluded.summary, content = excluded.content;\n`;
}
return sql;
}
if (typeof module !== 'undefined') module.exports = { buildSeed };
