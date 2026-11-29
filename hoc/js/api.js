// Lớp kết nối Supabase. Phân quyền thật sự nằm trong cơ sở dữ liệu (supabase/01_schema.sql).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { one } from './util.js';

export const configured = !SUPABASE_URL.includes('YOUR-PROJECT') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');
const sb = configured && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'vstep-writing-auth' },
    })
  : null;

const must = ({ data, error }) => { if (error) throw error; return data; };
const siteUrl = () => location.origin + location.pathname;

// ---------- Tài khoản ----------
export async function getSession() { return sb ? must(await sb.auth.getSession()).session : null; }
export function onAuth(cb) { if (sb) sb.auth.onAuthStateChange((event, session) => cb(event, session)); }
export async function checkCode(code) { return must(await sb.rpc('check_join_code', { p_code: code })); }
export async function signUp({ email, password, fullName, code, goal }) {
  return must(await sb.auth.signUp({ email, password, options: { data: { full_name: fullName, join_code: code, goal }, emailRedirectTo: siteUrl() } }));
}
export async function signIn(email, password) { return must(await sb.auth.signInWithPassword({ email, password })); }
export async function signOut() { await sb.auth.signOut(); }
export async function sendReset(email) { return must(await sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() })); }
export async function updatePassword(password) { return must(await sb.auth.updateUser({ password })); }
export async function getMyProfile(id) { return must(await sb.from('profiles').select('*').eq('id', id).maybeSingle()); }
export async function updateMyProfile(name, goal) { return must(await sb.rpc('update_my_profile', { p_name: name, p_goal: goal })); }
export async function reviewsLeft() { return must(await sb.rpc('reviews_left')); }

// ---------- Bài học ----------
const LIST = 'id, slug, stage, sort, kind, task, level, title, summary, status, publish_at, updated_at';
export async function listLessons() { return must(await sb.from('lessons').select(LIST).order('stage').order('sort')); }
export async function getLesson(id) { return must(await sb.from('lessons').select('*').eq('id', id).maybeSingle()); }
export async function saveLesson(l) {
  const row = { ...l }; delete row.created_at; delete row.updated_at;
  if (row.id) { const id = row.id; delete row.id; return must(await sb.from('lessons').update(row).eq('id', id).select().single()); }
  delete row.id; return must(await sb.from('lessons').insert(row).select().single());
}
export async function deleteLesson(id) { must(await sb.from('lessons').delete().eq('id', id)); }

export async function listProgress(userId) { return must(await sb.from('progress').select('lesson_id, done_at').eq('student_id', userId)); }
export async function setDone(userId, lessonId, done) {
  if (done) must(await sb.from('progress').upsert({ student_id: userId, lesson_id: lessonId }));
  else must(await sb.from('progress').delete().eq('student_id', userId).eq('lesson_id', lessonId));
}

// ---------- Bài viết ----------
const SUB = '*, lessons(id, title, stage), feedback(*), profiles(full_name, email, goal, package, cohort)';
const norm = (s) => ({ ...s, feedback: one(s.feedback), lessons: one(s.lessons), profiles: one(s.profiles) });
export async function saveDraft({ id, userId, lessonId, task, taskLabel, prompt, body, wordCount, seconds }) {
  const row = { body, word_count: wordCount, seconds_spent: seconds ?? null };
  if (id) return must(await sb.from('submissions').update(row).eq('id', id).select().single());
  return must(await sb.from('submissions').insert({ ...row, student_id: userId, lesson_id: lessonId, task, task_label: taskLabel, prompt }).select().single());
}
export async function submitForReview(id, note) { return must(await sb.rpc('submit_for_review', { p_submission: id, p_note: note || '' })); }
export async function deleteSubmission(id) { must(await sb.from('submissions').delete().eq('id', id)); }
export async function listMySubs(userId) {
  return must(await sb.from('submissions').select(SUB).eq('student_id', userId).order('updated_at', { ascending: false })).map(norm);
}
export async function listAllSubs({ status } = {}) {
  let q = sb.from('submissions').select(SUB).order('submitted_at', { ascending: true, nullsFirst: false }).limit(500);
  if (status) q = q.in('status', status);
  return must(await q).map(norm);
}
export async function getSub(id) { const s = must(await sb.from('submissions').select(SUB).eq('id', id).maybeSingle()); return s ? norm(s) : null; }

// ---------- Phản hồi ----------
export async function saveFeedback(submissionId, teacherId, fields, release) {
  const row = { submission_id: submissionId, teacher_id: teacherId, ...fields };
  if (release) row.released = true;
  return must(await sb.from('feedback').upsert(row, { onConflict: 'submission_id' }).select().single());
}
export async function markSeen(id) { await sb.rpc('mark_feedback_seen', { p_feedback: id }); }

// ---------- Mã tham gia ----------
export async function listCodes() {
  return must(await sb.from('join_codes').select('id, code_hint, package, access_months, review_quota, label, cohort, expires_at, max_uses, used_count, revoked, created_at')
    .eq('role', 'student').order('created_at', { ascending: false }));
}
export async function createCode(o) {
  return must(await sb.rpc('create_join_code', {
    p_label: o.label, p_cohort: o.cohort, p_package: o.package, p_access_months: o.months,
    p_review_quota: o.quota, p_expires_at: o.expiresAt, p_max_uses: o.maxUses,
  }));
}
export async function setCodeRevoked(id, revoked) { must(await sb.from('join_codes').update({ revoked }).eq('id', id)); }

// ---------- Học viên ----------
export async function listStudents() { return must(await sb.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false })); }
export async function updateStudent(id, patch) { must(await sb.from('profiles').update(patch).eq('id', id)); }
export async function setStudentPassword(id, pw) { must(await sb.rpc('teacher_set_password', { p_user: id, p_password: pw })); }
export async function countSubsByStudent() {
  const rows = must(await sb.from('submissions').select('student_id, status'));
  const m = {};
  for (const r of rows) { const x = (m[r.student_id] ||= { saved: 0, submitted: 0, reviewed: 0 }); x[r.status]++; }
  return m;
}
