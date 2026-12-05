import { getDatabase } from "@netlify/database";
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { ProxyAgent, fetch as proxyFetch } from "undici";

const db = getDatabase();
const SESSION_DAYS = 30;
const OTP_MINUTES = 5;
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow", ...headers }
});
const fail = (message, status = 400) => json({ error: message }, status);
const env = (name) => Netlify.env.get(name) || "";
const isLocalOtpDemo = () => env("NETLIFY_DEV") === "true" && env("CONTEXT") === "dev";
// Until an SMS provider is configured, every student uses the fixed code 123456.
// Setting SMS_WEBHOOK_URL and SMS_WEBHOOK_TOKEN switches to real random codes automatically.
const DEMO_OTP = "123456";
// مزوّد الرسائل: جورمول (JorMall). يتفعّل تلقائياً عند ضبط JORMALL_ACCNAME و JORMALL_ACCPASS و JORMALL_SENDERID في Netlify.
// بوابة رسائل التحقق (OTP) الرسمية من جورمول
const JORMALL_URL = "https://www.josms.net/SMSServices/Clients/Prof/SingleSMS/SMSService.asmx/SendSMS";
// مؤقتاً موقوف: بوابة جورمول ما بتقبل اتصال من خارج الأردن. بعد ما يفتحوها ضيف بـ Netlify المتغيّر SMS_LIVE بقيمة true
const jormallConfigured = () => env("SMS_LIVE") === "true" && Boolean(env("JORMALL_ACCNAME") && env("JORMALL_ACCPASS") && env("JORMALL_SENDERID"));
const smsConfigured = () => jormallConfigured() || Boolean(env("SMS_WEBHOOK_URL") && env("SMS_WEBHOOK_TOKEN"));
// الرسائل بتطلع من عنوان IP ثابت عن طريق SMS_PROXY_URL (مثل QuotaGuard)، لأن جورمول ما بتقبل إلا عناوين مسجّلة
let smsProxyAgent = null;
const smsFetch = (url, opts = {}) => {
const proxy = env("SMS_PROXY_URL");
if (!proxy) return fetch(url, opts);
if (!smsProxyAgent) smsProxyAgent = new ProxyAgent(proxy);
return proxyFetch(url, { ...opts, dispatcher: smsProxyAgent });
};
async function sendSms(phone, message) {
try {
if (jormallConfigured()) {
const form = new URLSearchParams({ senderid: env("JORMALL_SENDERID"), accname: env("JORMALL_ACCNAME"), accpass: env("JORMALL_ACCPASS"), numbers: `962${phone}`, msg: message, id: `${Date.now()}${randomInt(100, 1000)}` });
// نجرّب أكثر من عنوان لجورمول، وننتقل للتالي إذا ما قدرنا نتصل خلال 6 ثواني
const q = String.fromCharCode(63) + form.toString();
const urls = [JORMALL_URL];
for (const u of urls) {
try {
const r = await smsFetch(u + q, { method: "GET", signal: AbortSignal.timeout(9000) });
const text = await r.text().catch(() => "");
if (r.ok && /MsgID/i.test(text)) { console.log("JorMall SMS sent via", new URL(u).host); return true; }
console.error("JorMall SMS failed", new URL(u).host, r.status, text.replace(/<[^>]*>/g, " ").trim().slice(0, 200));
return false;
} catch (error) { console.error("JorMall unreachable", new URL(u).host, error?.cause?.code || error?.name || String(error)); }
}
return false;
}
const r = await fetch(env("SMS_WEBHOOK_URL"), { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env("SMS_WEBHOOK_TOKEN")}` }, body: JSON.stringify({ to: `+962${phone}`, message }) });
return r.ok;
} catch (error) {
console.error("SMS send error", error);
return false;
}
}
const otpDemoMode = () => isLocalOtpDemo() || !smsConfigured();
const otpSalt = () => env("OTP_SECRET") || (otpDemoMode() ? "temporary-demo-mode" : "");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const secureEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
};
const parseBody = async (req) => {
  try { return await req.json(); } catch { return null; }
};
const phoneOnly = (value) => String(value || "").replace(/\D/g, "").replace(/^00962/, "").replace(/^962/, "").replace(/^0/, "");
const validPhone = (phone) => /^7[789][0-9]{7}$/.test(phone);
const cookieValue = (req, name) => (req.headers.get("cookie") || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) || "";
const setCookie = (name, value, maxAge, sameSite = "Lax") => `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`;
// ينظف الاسم من الرموز التي قد تُستخدم في حقن الأكواد
const cleanName = (v) => String(v || "").replace(/[<>"'`\\\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 100);
// مفتاح مقارنة الأسماء: يتجاهل الهمزات والتاء المربوطة والمسافات
const nameKey = (v) => cleanName(v).toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s/g, "");
const clearCookie = (name) => `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
const clientIp = (req) => req.headers.get("x-nf-client-connection-ip")
  || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
const intEnv = (name, fallback) => {
  const value = Number.parseInt(env(name), 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};
// الحد الأعلى لمحاولات الطالب في الامتحان الواحد (للجميع)
const MAX_EXAM_ATTEMPTS = 2;
async function examAttemptsUsed(studentId, examId) {
  return Number((await db.sql`SELECT COUNT(*)::int AS n FROM exam_attempts WHERE student_id = ${studentId} AND exam_id = ${examId}`)[0]?.n || 0);
}
const attemptsExhausted = () => fail(`استنفدت محاولتيك في هذا الامتحان. لكل امتحان ${MAX_EXAM_ATTEMPTS} محاولتان فقط.`, 403);

// Counts one attempt in a bucket and reports whether the bucket is over its limit.
// Buckets are hashed so raw IPs and phone numbers are never stored here.
async function overLimit(bucket, max, windowSeconds) {
  const key = hash(`rl:${bucket}`);
  const rows = await db.sql`SELECT COUNT(*)::int AS count FROM rate_limit_events
    WHERE bucket = ${key} AND created_at > NOW() - (${windowSeconds} * INTERVAL '1 second')`;
  if (rows[0].count >= max) return true;
  await db.sql`INSERT INTO rate_limit_events (bucket) VALUES (${key})`;
  if (Math.random() < 0.02) await db.sql`DELETE FROM rate_limit_events WHERE created_at < NOW() - INTERVAL '2 days'`;
  return false;
}
const tooMany = (message = "طلبات كثيرة. حاول مرة أخرى بعد قليل.") => fail(message, 429);
const teacherSlugs = new Set(["asas", "mohammad-bataineh", "maher-abu-bakr"]);
const teacherFor = (req) => {
  const value = req.headers.get("x-teacher-slug") || "asas";
  return teacherSlugs.has(value) ? value : "asas";
};
const validGradeForTeacher = (slug, grade) => slug === "mohammad-bataineh"
  ? Number(grade) === 12
  : slug === "maher-abu-bakr"
    ? [11, 12].includes(Number(grade))
    : Number(grade) >= 1 && Number(grade) <= 10;
const FINAL_MODEL = 4;
const questionsForModel = (model) => Number(model) === FINAL_MODEL ? 30 : 15;
const examTitle = (model, subject) => Number(model) === FINAL_MODEL
  ? `الامتحان النهائي — ${subject}`
  : `الامتحان الجزئي ${model} — ${subject}`;
const subjectForTeacher = (slug) => slug === "mohammad-bataineh" ? "الأحياء"
  : slug === "maher-abu-bakr" ? "اللغة العربية" : "";

// ===== الحسابات وكلمات السر =====
// حساب واحد لكل رقم هاتف، وعليه طالب أو أكثر (إخوة). كلمة السر تُحفظ مشفّرة بـ scrypt.
const PASSWORD_MIN = 6;
const MAX_STUDENTS_PER_ACCOUNT = 6;
const validPassword = (p) => typeof p === "string" && p.length >= PASSWORD_MIN && p.length <= 100;
const hashPassword = (password) => {
const salt = randomBytes(16).toString("hex");
return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
};
const checkPassword = (password, stored) => {
const [kind, salt, digest] = String(stored || "").split("$");
if (kind !== "scrypt" || !salt || !digest) return false;
return secureEqual(scryptSync(String(password), salt, 64).toString("hex"), digest);
};
const publicStudent = (s) => ({ id: Number(s.id), full_name: s.full_name, grade: Number(s.grade), track: s.track || "" });
const accountStudents = (accountId) => db.sql`SELECT id, full_name, grade, track FROM students WHERE account_id = ${accountId} ORDER BY created_at, id`;
const findAccount = async (teacherSlug, phone) => (await db.sql`SELECT id, password_hash FROM accounts WHERE teacher_slug = ${teacherSlug} AND phone = ${phone}`)[0] || null;
async function startSession(accountId, studentId) {
const token = randomBytes(32).toString("base64url");
const ttl = SESSION_DAYS * 24 * 60 * 60;
await db.sql`INSERT INTO student_sessions (token_hash, student_id, account_id, expires_at) VALUES (${hash(token)}, ${studentId}, ${accountId}, NOW() + (${ttl} * INTERVAL '1 second'))`;
return setCookie("asas_student", token, ttl);
}
const PW_MSG = "يجب أن تتكون كلمة السر من 6 أحرف أو أرقام على الأقل.";
const TAKEN_MSG = "هذا الرقم مسجّل مسبقاً. ادخل برقمك وكلمة السر، أو اختر «نسيت كلمة السر».";
const NO_ACCOUNT_MSG = "لا يوجد حساب على هذا الرقم. سجّل حساباً جديداً.";

async function studentSession(req) {
const token = cookieValue(req, "asas_student");
if (!token) return null;
const rows = await db.sql`SELECT s.id, s.full_name, s.phone, s.grade, s.track, s.teacher_slug, COALESCE(ss.account_id, s.account_id) AS account_id
FROM student_sessions ss JOIN students s ON s.id = ss.student_id
WHERE ss.token_hash = ${hash(token)} AND ss.expires_at > NOW()`;
if (rows[0]?.teacher_slug !== teacherFor(req)) return null;
return rows[0] || null;
}

async function requireAdmin(req) {
  const token = cookieValue(req, "asas_admin");
  if (!token) return false;
  const rows = await db.sql`SELECT token_hash FROM admin_sessions
    WHERE token_hash = ${hash(token)} AND teacher_slug = ${teacherFor(req)} AND expires_at > NOW()`;
  return Boolean(rows[0]);
}

async function upsertExam(payload, teacherSlug = "asas") {
  const { grade, subject, semester = "الفصل الأول", unit = "", lesson = "", academicYear = "2026-2027", sourceReference = "", model, questions } = payload || {};
  if (!Number.isInteger(Number(grade)) || Number(grade) < 1 || Number(grade) > 12) throw new Error("الصف يجب أن يكون من 1 إلى 12.");
  if (!String(subject || "").trim()) throw new Error("اسم المادة مطلوب.");
  if (!String(unit || "").trim()) throw new Error("اسم الوحدة مطلوب.");
  if (!String(lesson || "").trim()) throw new Error("اسم الدرس مطلوب.");
  if (!validGradeForTeacher(teacherSlug, grade) || (subjectForTeacher(teacherSlug) && subject.trim() !== subjectForTeacher(teacherSlug))) throw new Error("الصف أو المادة غير متاحان لهذه النسخة.");
  if (!Number.isInteger(Number(model)) || Number(model) < 1 || Number(model) > FINAL_MODEL) throw new Error("رقم النموذج يجب أن يكون من 1 إلى 4 (4 = الامتحان النهائي).");
  const needed = questionsForModel(model);
  if (!Array.isArray(questions) || questions.length !== needed) throw new Error(Number(model) === FINAL_MODEL ? "يجب أن يحتوي الامتحان النهائي على 30 سؤالاً." : "يجب أن يحتوي كل امتحان جزئي على 15 سؤالاً.");
  for (const [i, q] of questions.entries()) {
    if (!String(q.prompt || "").trim() || !Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      throw new Error(`بيانات السؤال ${i + 1} غير مكتملة.`);
    }
  }
  const sub = await db.sql`INSERT INTO subjects (teacher_slug, grade, name) VALUES (${teacherSlug}, ${Number(grade)}, ${String(subject).trim()})
    ON CONFLICT (teacher_slug, grade, name) DO UPDATE SET active = TRUE RETURNING id`;
  const exam = await db.sql`INSERT INTO exams (teacher_slug, grade, subject_id, title, semester, unit, lesson, academic_year, source_reference, model, status)
    VALUES (${teacherSlug}, ${Number(grade)}, ${sub[0].id}, ${examTitle(model, String(subject).trim())}, ${semester}, ${String(unit)}, ${String(lesson)}, ${String(academicYear)}, ${String(sourceReference)}, ${Number(model)}, 'published')
    ON CONFLICT (teacher_slug, grade, subject_id, semester, academic_year, model) DO UPDATE SET title = EXCLUDED.title, unit = EXCLUDED.unit, lesson = EXCLUDED.lesson, source_reference = EXCLUDED.source_reference, status = 'published'
    RETURNING id`;
  await db.sql`DELETE FROM questions WHERE exam_id = ${exam[0].id}`;
  for (const [i, q] of questions.entries()) {
    await db.sql`INSERT INTO questions (exam_id, position, prompt, options, correct_index, explanation, lesson)
      VALUES (${exam[0].id}, ${i + 1}, ${String(q.prompt).trim()}, ${JSON.stringify(q.options)}::jsonb, ${q.correctIndex}, ${String(q.explanation || "")}, ${String(q.lesson || "").trim()})`;
  }
  return exam[0].id;
}

export default async (req) => {
  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const teacherSlug = teacherFor(req);
// حماية من طلبات المواقع الأخرى (CSRF): أي طلب تعديل يجب أن يأتي من نفس الموقع
if (req.method !== "GET" && req.method !== "HEAD") {
const origin = req.headers.get("origin");
if (origin) {
let originHost = "";
try { originHost = new URL(origin).host; } catch {}
const hosts = [url.host, req.headers.get("host"), req.headers.get("x-forwarded-host")].filter(Boolean);
if (!originHost || !hosts.includes(originHost)) return fail("طلب مرفوض.", 403);
}
}

    if (req.method === "GET" && path === "/api/health") {
      await db.sql`SELECT 1`;
      return json({ ok: true, service: "asas-exam-bank-api" });
    }

    if (req.method === "POST" && path === "/api/auth/request-code") {
const body = await parseBody(req);
const phone = phoneOnly(body?.phone);
const grade = Number(body?.grade);
const name = cleanName(body?.name);
// legacy: نسخ المعلمين القديمة التي لا ترسل كلمة سر (الموقع الرئيسي يتطلب كلمة سر دائماً)
const legacy = body?.password === undefined && teacherSlug !== "asas";
const purpose = body?.purpose === "reset" ? "reset" : "register";
if (!validPhone(phone)) return fail("أدخل رقم هاتف أردني صحيح.");
if (purpose === "reset" && !legacy) {
// استعادة كلمة السر برقم الهاتف فقط
} else if (!name || !Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("أدخل الاسم ورقم هاتف أردني وصفاً متاحاً بشكل صحيح.");
if (teacherSlug === "mohammad-bataineh" && body?.track && body.track !== "الأكاديمي") return fail("نسخة الأحياء مخصصة للمسار الأكاديمي.");
if (!legacy) {
if (!validPassword(body?.password)) return fail(PW_MSG);
const acct = await findAccount(teacherSlug, phone);
if (purpose === "register" && acct?.password_hash) return fail(TAKEN_MSG, 409);
if (purpose === "reset" && !acct) return fail(NO_ACCOUNT_MSG, 404);
}
const sentRecently = await db.sql`SELECT phone FROM verification_codes WHERE teacher_slug = ${teacherSlug} AND phone = ${phone} AND created_at > NOW() - INTERVAL '60 seconds'`;
if (sentRecently.length) return fail("انتظر دقيقة قبل طلب رمز جديد.", 429);
const ip = clientIp(req);
if (await overLimit(`otp-ip:${ip}`, intEnv("OTP_MAX_PER_IP_HOUR", 20), 3600)) return tooMany();
if (await overLimit(`otp-phone:${phone}`, intEnv("OTP_MAX_PER_PHONE_DAY", 5), 86400)) return tooMany("وصلت للحد اليومي لرسائل التحقق لهذا الرقم. حاول غداً.");
if (await overLimit("otp-global", intEnv("OTP_MAX_GLOBAL_HOUR", 300), 3600)) return fail("الخدمة مضغوطة حالياً. حاول بعد قليل.", 503);
const localDemo = otpDemoMode();
const code = localDemo ? DEMO_OTP : String(randomInt(100000, 1000000));
const salt = otpSalt();
if (!salt) return fail("إعداد التحقق غير مكتمل على الخادم.", 503);
const codeHash = hash(`${teacherSlug}:${phone}:${code}:${salt}`);
await db.sql`INSERT INTO verification_codes (teacher_slug, phone, code_hash, expires_at, attempts)
VALUES (${teacherSlug}, ${phone}, ${codeHash}, NOW() + (${OTP_MINUTES} * INTERVAL '1 minute'), 0)
ON CONFLICT (teacher_slug, phone) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0, created_at = NOW()`;
if (localDemo) return json({ ok: true, demo: true, message: `رمز التفعيل المؤقت: ${DEMO_OTP}` });
if (!(await sendSms(phone, `رمز التحقق لبنك الأسئلة: ${code} - لا تعطه لأحد.`))) return fail("تعذر إرسال رمز التحقق حالياً. حاول بعد قليل.", 502);
return json({ ok: true, message: "تم إرسال رمز التحقق." });
}

if (req.method === "POST" && path === "/api/auth/verify-code") {
const body = await parseBody(req);
const phone = phoneOnly(body?.phone);
const code = String(body?.code || "").replace(/\D/g, "").slice(0, 6);
if (await overLimit(`verify-ip:${clientIp(req)}`, intEnv("VERIFY_MAX_PER_IP_10MIN", 60), 600)) return tooMany();
if (!validPhone(phone) || code.length !== 6) return fail("رمز التحقق غير صحيح.", 401);
const rows = await db.sql`SELECT code_hash FROM verification_codes WHERE teacher_slug = ${teacherSlug} AND phone = ${phone} AND expires_at > NOW() AND attempts < 5`;
if (!rows[0]) return fail("انتهت صلاحية الرمز أو تجاوزت عدد المحاولات.", 401);
const expected = hash(`${teacherSlug}:${phone}:${code}:${otpSalt()}`);
if (!secureEqual(rows[0].code_hash, expected)) {
await db.sql`UPDATE verification_codes SET attempts = attempts + 1 WHERE teacher_slug = ${teacherSlug} AND phone = ${phone}`;
return fail("رمز التحقق غير صحيح.", 401);
}
const legacy = body?.password === undefined && teacherSlug !== "asas";
const purpose = !legacy && body?.purpose === "reset" ? "reset" : "register";
const password = body?.password;
if (!legacy && !validPassword(password)) return fail(PW_MSG);
const name = cleanName(body?.name);
if (!name && purpose !== "reset") return fail("اكتب اسم الطالب.");
let acct = await findAccount(teacherSlug, phone);
if (!legacy && purpose === "register" && acct?.password_hash) return fail(TAKEN_MSG, 409);
if (purpose === "reset" && !acct) return fail(NO_ACCOUNT_MSG, 404);
const existing = acct ? await accountStudents(acct.id) : [];
let student = existing.find((s) => nameKey(s.full_name) === nameKey(name)) || null;
if (purpose === "reset" && !student) student = existing[0] || null;
// حماية من سرقة الحساب: لاستعادة كلمة السر، أو ما دام رمز التحقق تجريبياً، يجب أن يطابق الاسم طالباً مسجّلاً على الرقم
if (existing.length && !student && (purpose === "reset" || otpDemoMode())) return fail("الاسم لا يطابق أي طالب مسجّل على هذا الرقم. اكتب الاسم كما سجّلته أول مرة، وبعد الدخول يمكنك إضافة إخوته.", 403);
const track = teacherSlug === "mohammad-bataineh" ? "الأكاديمي" : "";
const grade = Number(body?.grade);
if (!student) {
if (!Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("بيانات الطالب غير مكتملة.");
if (existing.length >= MAX_STUDENTS_PER_ACCOUNT) return fail("وصلت للحد الأعلى للطلاب على هذا الرقم.");
if (!acct) acct = (await db.sql`INSERT INTO accounts (teacher_slug, phone) VALUES (${teacherSlug}, ${phone})
ON CONFLICT (teacher_slug, phone) DO UPDATE SET phone = EXCLUDED.phone RETURNING id, password_hash`)[0];
student = (await db.sql`INSERT INTO students (teacher_slug, full_name, phone, grade, track, account_id)
VALUES (${teacherSlug}, ${name}, ${phone}, ${grade}, ${track}, ${acct.id}) RETURNING id, full_name, grade, track`)[0];
} else if (purpose === "register" && Number.isInteger(grade) && validGradeForTeacher(teacherSlug, grade)) {
student = (await db.sql`UPDATE students SET grade = ${grade}, last_seen_at = NOW() WHERE id = ${student.id} RETURNING id, full_name, grade, track`)[0];
}
await db.sql`DELETE FROM verification_codes WHERE teacher_slug = ${teacherSlug} AND phone = ${phone}`;
if (!legacy) {
await db.sql`UPDATE accounts SET password_hash = ${hashPassword(password)} WHERE id = ${acct.id}`;
// بعد تغيير كلمة السر نُخرج كل الأجهزة الأخرى
if (purpose === "reset") await db.sql`DELETE FROM student_sessions WHERE account_id = ${acct.id}`;
}
const cookie = await startSession(acct.id, student.id);
const students = await accountStudents(acct.id);
return json({ ok: true, student: publicStudent(student), students: students.map(publicStudent) }, 200, { "set-cookie": cookie });
}

// الدخول برقم الهاتف وكلمة السر
if (req.method === "POST" && path === "/api/auth/login") {
const body = await parseBody(req);
const phone = phoneOnly(body?.phone);
const password = String(body?.password || "").slice(0, 100);
if (await overLimit(`login-ip:${clientIp(req)}`, intEnv("LOGIN_MAX_PER_IP_15MIN", 20), 900)) return tooMany("محاولات دخول كثيرة. انتظر ربع ساعة وحاول مرة أخرى.");
if (!validPhone(phone) || !password) return fail("أدخل رقم الهاتف وكلمة السر.", 401);
if (await overLimit(`login-phone:${phone}`, intEnv("LOGIN_MAX_PER_PHONE_15MIN", 8), 900)) return tooMany("محاولات دخول كثيرة على هذا الرقم. انتظر ربع ساعة أو اختر «نسيت كلمة السر».");
const acct = await findAccount(teacherSlug, phone);
if (acct && !acct.password_hash) return fail("حسابك مسجّل قبل إضافة كلمات السر. اختر «نسيت كلمة السر» وعيّن كلمة سر جديدة.", 403);
if (!acct || !checkPassword(password, acct.password_hash)) return fail("رقم الهاتف أو كلمة السر غير صحيحة.", 401);
const students = await accountStudents(acct.id);
if (!students.length) return fail("لا يوجد طلاب على هذا الحساب.", 404);
const cookie = await startSession(acct.id, students[0].id);
return json({ ok: true, student: publicStudent(students[0]), students: students.map(publicStudent) }, 200, { "set-cookie": cookie });
}

// طلاب الحساب (الإخوة على نفس الرقم)
if (req.method === "GET" && path === "/api/auth/students") {
const student = await studentSession(req);
if (!student) return fail("سجّل الدخول أولاً.", 401);
const students = student.account_id ? await accountStudents(student.account_id) : [student];
return json({ current: Number(student.id), students: students.map(publicStudent) });
}

// اختيار الطالب الذي سيدرس الآن
if (req.method === "POST" && path === "/api/auth/select") {
const student = await studentSession(req);
if (!student || !student.account_id) return fail("سجّل الدخول أولاً.", 401);
const body = await parseBody(req);
const id = Number(body?.studentId);
const rows = Number.isInteger(id) ? await db.sql`SELECT id, full_name, grade, track FROM students
WHERE id = ${id} AND account_id = ${student.account_id} AND teacher_slug = ${teacherSlug}` : [];
if (!rows[0]) return fail("الطالب غير موجود على حسابك.", 404);
await db.sql`UPDATE student_sessions SET student_id = ${id} WHERE token_hash = ${hash(cookieValue(req, "asas_student"))}`;
return json({ ok: true, student: publicStudent(rows[0]) });
}

// إضافة أخ/أخت على نفس الحساب
if (req.method === "POST" && path === "/api/auth/add-student") {
const student = await studentSession(req);
if (!student || !student.account_id) return fail("سجّل الدخول أولاً.", 401);
if (await overLimit(`add-student:${student.account_id}`, 10, 86400)) return tooMany();
const body = await parseBody(req);
const name = cleanName(body?.name);
const grade = Number(body?.grade);
if (!name || name.length < 2 || !Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("اكتب اسم الطالب واختر صفه.");
const existing = await accountStudents(student.account_id);
if (existing.length >= MAX_STUDENTS_PER_ACCOUNT) return fail(`الحد الأعلى ${MAX_STUDENTS_PER_ACCOUNT} طلاب على الرقم نفسه.`);
if (existing.some((s) => nameKey(s.full_name) === nameKey(name))) return fail("هذا الطالب مضاف على حسابك من قبل.", 409);
const track = teacherSlug === "mohammad-bataineh" ? "الأكاديمي" : "";
const added = (await db.sql`INSERT INTO students (teacher_slug, full_name, phone, grade, track, account_id)
VALUES (${teacherSlug}, ${name}, ${student.phone}, ${grade}, ${track}, ${student.account_id}) RETURNING id, full_name, grade, track`)[0];
await db.sql`UPDATE student_sessions SET student_id = ${added.id} WHERE token_hash = ${hash(cookieValue(req, "asas_student"))}`;
return json({ ok: true, student: publicStudent(added), students: [...existing, added].map(publicStudent) });
}

if (req.method === "POST" && path === "/api/auth/logout") {
      const token = cookieValue(req, "asas_student");
      if (token) await db.sql`DELETE FROM student_sessions WHERE token_hash = ${hash(token)}`;
      return json({ ok: true }, 200, { "set-cookie": clearCookie("asas_student") });
    }

    if (req.method === "GET" && path === "/api/catalog") {
if (await overLimit(`catalog-ip:${clientIp(req)}`, intEnv("CATALOG_MAX_PER_IP_10MIN", 120), 600)) return tooMany();
      const grade = Number(url.searchParams.get("grade"));
      if (!Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("صف غير صالح.");
      const exams = await db.sql`SELECT e.id, e.grade, s.name AS subject, e.title, e.semester, e.unit, e.lesson, e.model,
          (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
        FROM exams e JOIN subjects s ON s.id = e.subject_id WHERE e.teacher_slug = ${teacherSlug} AND e.grade = ${grade} AND e.status = 'published'
        ORDER BY s.name, e.semester, e.model`;
      return json({ grade, exams });
    }

    if (req.method === "GET" && path === "/api/results") {
      const student = await studentSession(req);
      if (!student) return fail("سجّل الدخول أولاً.", 401);
      const results = await db.sql`SELECT a.id, a.exam_id, sub.name AS subject, e.title AS exam, a.score, a.total, a.completed_at
        FROM exam_attempts a JOIN exams e ON e.id = a.exam_id JOIN subjects sub ON sub.id = e.subject_id
        WHERE a.student_id = ${student.id} AND e.teacher_slug = ${teacherSlug} ORDER BY a.completed_at DESC LIMIT 100`;
      const counts = await db.sql`SELECT a.exam_id, COUNT(*)::int AS n FROM exam_attempts a JOIN exams e ON e.id = a.exam_id
        WHERE a.student_id = ${student.id} AND e.teacher_slug = ${teacherSlug} GROUP BY a.exam_id`;
      const attemptCounts = Object.fromEntries(counts.map((c) => [String(c.exam_id), Number(c.n)]));
      return json({ results, attemptCounts, maxAttempts: MAX_EXAM_ATTEMPTS });
    }

    // مراجعة محاولة واحدة: كل سؤال مع إجابة الطالب والإجابة الصحيحة
    if (req.method === "GET" && /^\/api\/attempts\/\d+$/.test(path)) {
      const student = await studentSession(req);
      if (!student) return fail("سجّل الدخول أولاً.", 401);
      const attemptId = Number(path.split("/").pop());
      const head = await db.sql`SELECT a.id, a.exam_id, a.score, a.total, a.completed_at, e.title AS exam, sub.name AS subject
        FROM exam_attempts a JOIN exams e ON e.id = a.exam_id JOIN subjects sub ON sub.id = e.subject_id
        WHERE a.id = ${attemptId} AND a.student_id = ${student.id} AND e.teacher_slug = ${teacherSlug}`;
      if (!head.length) return fail("المحاولة غير موجودة.", 404);
      const items = await db.sql`SELECT q.position, q.prompt, q.options, aa.selected_index, q.correct_index, aa.is_correct, q.explanation
        FROM attempt_answers aa JOIN questions q ON q.id = aa.question_id
        WHERE aa.attempt_id = ${attemptId} ORDER BY q.position`;
      return json({ attempt: head[0], items });
    }

    // أسئلة أخطأ فيها الطالب: من آخر محاولة له في كل نموذج، مع الإجابة الصحيحة ودرس السؤال
    if (req.method === "GET" && path === "/api/mistakes") {
      const student = await studentSession(req);
      if (!student) return fail("سجّل الدخول أولاً.", 401);
      if (await overLimit(`mistakes:${student.id}`, intEnv("MISTAKES_MAX_PER_STUDENT_HOUR", 30), 3600)) return tooMany();
const mistakes = await db.sql`WITH latest AS (
          SELECT DISTINCT ON (a.exam_id) a.id, a.exam_id, a.completed_at
          FROM exam_attempts a JOIN exams e ON e.id = a.exam_id
          WHERE a.student_id = ${student.id} AND e.teacher_slug = ${teacherSlug}
          ORDER BY a.exam_id, a.completed_at DESC
        )
        SELECT sub.name AS subject, e.title AS exam, e.model, e.unit,
          COALESCE(NULLIF(q.lesson, ''), e.lesson) AS lesson, (q.lesson <> '') AS exact_lesson,
          q.position, q.prompt, q.options, aa.selected_index, q.correct_index, q.explanation, l.completed_at
        FROM latest l
        JOIN attempt_answers aa ON aa.attempt_id = l.id AND aa.is_correct = FALSE
        JOIN questions q ON q.id = aa.question_id
        JOIN exams e ON e.id = l.exam_id
        JOIN subjects sub ON sub.id = e.subject_id
        ORDER BY sub.name, e.model, q.position
        LIMIT 500`;
      return json({ mistakes });
    }

    if (req.method === "GET" && path.startsWith("/api/exams/")) {
      const examId = Number(path.split("/").pop());
      const student = await studentSession(req);
      if (!student) return fail("سجّل الدخول أولاً.", 401);
      if (await overLimit(`exam-fetch:${student.id}`, intEnv("EXAM_FETCH_MAX_PER_STUDENT_HOUR", 60), 3600)) return tooMany("فتحت امتحانات كثيرة خلال وقت قصير. انتظر قليلاً ثم عد.");
const exams = await db.sql`SELECT id, grade FROM exams WHERE id = ${examId} AND teacher_slug = ${teacherSlug} AND status = 'published'`;
      if (!exams[0] || Number(exams[0].grade) !== Number(student.grade)) return fail("الامتحان غير متاح لهذا الصف.", 404);
      if (await examAttemptsUsed(student.id, examId) >= MAX_EXAM_ATTEMPTS) return attemptsExhausted();
      const questions = await db.sql`SELECT id, position, prompt, options FROM questions WHERE exam_id = ${examId} ORDER BY position`;
      return json({ examId, questions });
    }

    if (req.method === "POST" && path === "/api/attempts") {
      const student = await studentSession(req);
      if (!student) return fail("سجّل الدخول أولاً.", 401);
      const body = await parseBody(req);
      const examId = Number(body?.examId);
if (await overLimit(`attempt:${student.id}`, intEnv("ATTEMPT_MAX_PER_STUDENT_HOUR", 30), 3600) || await overLimit(`attempt-ip:${clientIp(req)}`, intEnv("ATTEMPT_MAX_PER_IP_HOUR", 120), 3600)) return tooMany("سلّمت امتحانات كثيرة خلال وقت قصير. انتظر قليلاً ثم عد.");
      const answers = body?.answers;
      if (!Number.isInteger(examId) || !Array.isArray(answers)) return fail("بيانات الامتحان غير مكتملة.");
      const questions = await db.sql`SELECT q.id, q.correct_index FROM questions q JOIN exams e ON e.id = q.exam_id
        WHERE e.id = ${examId} AND e.teacher_slug = ${teacherSlug} AND e.grade = ${student.grade} AND e.status = 'published' ORDER BY q.position`;
      if (!questions.length || answers.length !== questions.length) return fail("الامتحان أو الإجابات غير مكتملة.");
      const byId = new Map(answers.map((a) => [Number(a.questionId), Number(a.selectedIndex)]));
      const scored = questions.map((q) => ({ id: Number(q.id), choice: byId.get(Number(q.id)), correct: Number(q.correct_index) }));
      if (scored.some((a) => !Number.isInteger(a.choice) || a.choice < 0 || a.choice > 3)) return fail("إجابة غير صالحة.");
      const score = scored.filter((a) => a.choice === a.correct).length;
      // الإدخال مشروط بعدد المحاولات السابقة حتى لا تتجاوز الحد
      const attempt = await db.sql`INSERT INTO exam_attempts (student_id, exam_id, score, total)
        SELECT ${student.id}, ${examId}, ${score}, ${scored.length}
        WHERE (SELECT COUNT(*) FROM exam_attempts WHERE student_id = ${student.id} AND exam_id = ${examId}) < ${MAX_EXAM_ATTEMPTS}
        RETURNING id, score, total, completed_at`;
      if (!attempt.length) return attemptsExhausted();
      for (const a of scored) await db.sql`INSERT INTO attempt_answers (attempt_id, question_id, selected_index, is_correct)
        VALUES (${attempt[0].id}, ${a.id}, ${a.choice}, ${a.choice === a.correct})`;
      return json({ ok: true, result: attempt[0] });
    }

    if (req.method === "POST" && path === "/api/admin/login") {
      const body = await parseBody(req);
      const password = String(body?.password || "").slice(0, 200);
      if (await overLimit(`admin-ip:${clientIp(req)}`, 5, 900)) return tooMany("محاولات دخول كثيرة. انتظر ربع ساعة وحاول مرة أخرى.");
      if (await overLimit("admin-global", 30, 3600)) return tooMany("محاولات دخول كثيرة. جرّب لاحقاً.");
      const configured = env("ADMIN_PASSWORD");
      if (!configured) return fail("لم تُضبط كلمة مرور الإدارة بعد.", 503);
      if (!secureEqual(hash(password), hash(configured))) return fail("كلمة المرور غير صحيحة.", 401);
      const token = randomBytes(32).toString("base64url");
      const ttl = 8 * 60 * 60;
      await db.sql`INSERT INTO admin_sessions (token_hash, teacher_slug, expires_at) VALUES (${hash(token)}, ${teacherSlug}, NOW() + (${ttl} * INTERVAL '1 second'))`;
      return json({ ok: true }, 200, { "set-cookie": setCookie("asas_admin", token, ttl, "Strict") });
    }

    if (path.startsWith("/api/admin/") && !(await requireAdmin(req))) return fail("يلزم تسجيل دخول الإدارة.", 401);

    if (req.method === "GET" && path === "/api/admin/overview") {
      const [students, attempts, exams] = await Promise.all([
        db.sql`SELECT COUNT(*)::int AS count FROM students WHERE teacher_slug = ${teacherSlug}`,
        db.sql`SELECT COUNT(*)::int AS count FROM exam_attempts a JOIN students s ON s.id = a.student_id WHERE s.teacher_slug = ${teacherSlug}`,
        db.sql`SELECT COUNT(*)::int AS count FROM exams WHERE teacher_slug = ${teacherSlug}`
      ]);
      const results = await db.sql`SELECT s.full_name, s.phone, s.grade, sub.name AS subject, e.title AS exam,
          e.semester, e.unit, e.lesson, a.score, a.total, a.completed_at
        FROM exam_attempts a JOIN students s ON s.id = a.student_id JOIN exams e ON e.id = a.exam_id
        JOIN subjects sub ON sub.id = e.subject_id WHERE e.teacher_slug = ${teacherSlug} ORDER BY a.completed_at DESC LIMIT 500`;
      return json({ counts: { students: students[0].count, attempts: attempts[0].count, exams: exams[0].count }, results });
    }

    if (req.method === "GET" && path === "/api/admin/students") {
      const students = await db.sql`SELECT s.id, s.full_name, s.phone, s.grade, s.track, s.created_at,
          COUNT(a.id)::int AS attempts, COALESCE(MAX(a.completed_at), s.created_at) AS last_activity
        FROM students s LEFT JOIN exam_attempts a ON a.student_id = s.id
        WHERE s.teacher_slug = ${teacherSlug} GROUP BY s.id ORDER BY s.created_at DESC LIMIT 5000`;
      return json({ students });
    }

    // تعديل حساب طالب: الاسم والصف، وكلمة سر جديدة للحساب (اختياري)
if (req.method === "POST" && path === "/api/admin/update-student") {
const body = await parseBody(req);
const id = Number(body?.studentId);
const name = cleanName(body?.name);
const grade = Number(body?.grade);
if (!Number.isInteger(id) || !name || name.length < 2 || !Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("اكتب الاسم واختر الصف.");
const pw = body?.newPassword;
if (pw !== undefined && pw !== "" && !validPassword(pw)) return fail(PW_MSG);
const rows = await db.sql`UPDATE students SET full_name = ${name}, grade = ${grade} WHERE id = ${id} AND teacher_slug = ${teacherSlug} RETURNING account_id`;
if (!rows[0]) return fail("الطالب غير موجود.", 404);
if (pw) {
if (!rows[0].account_id) return fail("تم حفظ الاسم والصف، لكن هذا الطالب ليس له حساب لتغيير كلمة السر.");
await db.sql`UPDATE accounts SET password_hash = ${hashPassword(pw)} WHERE id = ${rows[0].account_id}`;
await db.sql`DELETE FROM student_sessions WHERE account_id = ${rows[0].account_id}`;
}
return json({ ok: true });
}

// فحص: شو عنوان الـ IP اللي بتطلع منه رسائل التحقق (للإدارة فقط)
if (req.method === "GET" && path === "/api/admin/sms-ip") {
try {
const r = await smsFetch("https://api.ipify.org?format=json", { signal: AbortSignal.timeout(8000) });
const data = await r.json();
return json({ ip: data.ip, viaProxy: Boolean(env("SMS_PROXY_URL")), smsLive: env("SMS_LIVE") === "true" });
} catch (error) { return fail("تعذر الفحص: " + (error?.cause?.code || error?.name || "خطأ"), 502); }
}

// حذف طالب ونتائجه نهائياً (ومعه الحساب إذا ما ضل عليه طلاب)
if (req.method === "POST" && path === "/api/admin/delete-student") {
const body = await parseBody(req);
const id = Number(body?.studentId);
if (!Number.isInteger(id)) return fail("طالب غير صالح.");
const removed = await db.sql`DELETE FROM students WHERE id = ${id} AND teacher_slug = ${teacherSlug} RETURNING account_id`;
if (!removed[0]) return fail("الطالب غير موجود.", 404);
if (removed[0].account_id) await db.sql`DELETE FROM accounts a WHERE a.id = ${removed[0].account_id} AND NOT EXISTS (SELECT 1 FROM students s WHERE s.account_id = a.id)`;
return json({ ok: true });
}

if (req.method === "POST" && path === "/api/admin/import-exam") {
      const body = await parseBody(req);
      try { const examId = await upsertExam(body, teacherSlug); return json({ ok: true, examId }); }
      catch (error) { return fail(error.message); }
    }

    if (req.method === "POST" && path === "/api/admin/import-bank") {
      const body = await parseBody(req);
      if (!Array.isArray(body?.exams) || !body.exams.length) return fail("ملف الاستيراد يجب أن يحتوي على قائمة exams.");
      const imported = [];
      for (const exam of body.exams) {
        try { imported.push(await upsertExam(exam, teacherSlug)); }
        catch (error) { return fail(`تعذر استيراد نموذج ${exam?.model || "؟"}: ${error.message}`); }
      }
      return json({ ok: true, imported: imported.length });
    }

    // يبني الامتحان النهائي (30 سؤالاً) لكل مادة ينقصها: 10 أسئلة عشوائية من كل امتحان جزئي
    if (req.method === "POST" && path === "/api/admin/build-finals") {
      const body = await parseBody(req);
      const grade = Number(body?.grade);
      const semester = String(body?.semester || "الفصل الأول");
      if (!Number.isInteger(grade) || !validGradeForTeacher(teacherSlug, grade)) return fail("صف غير صالح.");
      const groups = await db.sql`SELECT e.subject_id, sub.name AS subject, e.academic_year, MAX(e.source_reference) AS source_reference,
        ARRAY_AGG(e.id ORDER BY e.model) AS exam_ids, COUNT(*)::int AS partials,
        EXISTS (SELECT 1 FROM exams f WHERE f.teacher_slug = ${teacherSlug} AND f.grade = ${grade} AND f.subject_id = e.subject_id
          AND f.semester = ${semester} AND f.academic_year = e.academic_year AND f.model = ${FINAL_MODEL}) AS has_final
        FROM exams e JOIN subjects sub ON sub.id = e.subject_id
        WHERE e.teacher_slug = ${teacherSlug} AND e.grade = ${grade} AND e.semester = ${semester} AND e.model BETWEEN 1 AND 3 AND e.status = 'published'
        GROUP BY e.subject_id, sub.name, e.academic_year`;
      const built = [], skipped = [];
      for (const g of groups) {
        if (g.has_final) { skipped.push(`${g.subject} (موجود)`); continue; }
        if (g.partials !== 3) { skipped.push(`${g.subject} (ناقص امتحانات جزئية)`); continue; }
        const picked = [];
        for (const examId of g.exam_ids) {
          const rows = await db.sql`SELECT q.prompt, q.options, q.correct_index, q.explanation, COALESCE(NULLIF(q.lesson, ''), e.lesson) AS lesson
            FROM questions q JOIN exams e ON e.id = q.exam_id WHERE q.exam_id = ${examId} ORDER BY random() LIMIT 10`;
          picked.push(...rows);
        }
        if (picked.length !== 30) { skipped.push(`${g.subject} (أسئلة غير كافية)`); continue; }
        const exam = await db.sql`INSERT INTO exams (teacher_slug, grade, subject_id, title, semester, unit, lesson, academic_year, source_reference, model, status)
          VALUES (${teacherSlug}, ${grade}, ${g.subject_id}, ${examTitle(FINAL_MODEL, g.subject)}, ${semester}, 'شامل', 'جميع دروس الفصل', ${g.academic_year}, ${g.source_reference || ""}, ${FINAL_MODEL}, 'published')
          ON CONFLICT DO NOTHING RETURNING id`;
        if (!exam[0]) { skipped.push(`${g.subject} (موجود)`); continue; }
        for (const [i, q] of picked.entries()) {
          await db.sql`INSERT INTO questions (exam_id, position, prompt, options, correct_index, explanation, lesson)
            VALUES (${exam[0].id}, ${i + 1}, ${q.prompt}, ${JSON.stringify(q.options)}::jsonb, ${q.correct_index}, ${q.explanation}, ${q.lesson || ""})`;
        }
        built.push(g.subject);
      }
      return json({ ok: true, built, skipped });
    }

    if (req.method === "POST" && path === "/api/admin/logout") {
      const token = cookieValue(req, "asas_admin");
      if (token) await db.sql`DELETE FROM admin_sessions WHERE token_hash = ${hash(token)}`;
      return json({ ok: true }, 200, { "set-cookie": clearCookie("asas_admin") });
    }

    return fail("المسار غير موجود.", 404);
  } catch (error) {
    console.error("Asas API error", error);
    return fail("حدث خطأ في الخادم.", 500);
  }
};

export const config = { path: "/api/*" };
