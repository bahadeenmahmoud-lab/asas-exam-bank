const $ = (id) => document.getElementById(id);
let bankResults = [];
let bankStudents = [];
const teacherSlug = new URLSearchParams(location.search).get('teacher') || 'asas';
const apiHeaders = { 'content-type': 'application/json', 'x-teacher-slug': teacherSlug };

async function api(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', ...options, headers: { ...apiHeaders, ...(options.headers || {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'تعذر تنفيذ الطلب.');
  return payload;
}

function csvDownload(filename, rows) {
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = '\uFEFF' + rows.map((row) => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

function excelDownload(filename, sheetName, headers, rows) {
  if (!window.XLSX) return csvDownload(filename.replace(/\.xlsx$/i, '.csv'), [headers, ...rows]);
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

function showAdmin(data) {
  $('loginPanel').hidden = true; $('adminPanel').hidden = false;
  $('studentCount').textContent = data.counts.students;
  $('attemptCount').textContent = data.counts.attempts;
  $('examCount').textContent = data.counts.exams;
  bankResults = data.results || [];
  const tbody = $('resultsBody'); tbody.replaceChildren();
  for (const row of bankResults) {
    const tr = document.createElement('tr');
    [row.full_name, row.phone, row.grade === 11 ? 'الأول الثانوي' : row.grade === 12 ? 'التوجيهي' : `الصف ${row.grade}`, row.subject, row.exam, `${row.score}/${row.total}`, new Date(row.completed_at).toLocaleString('ar-JO')].forEach((value) => { const td = document.createElement('td'); td.textContent = value; tr.append(td); });
    tbody.append(tr);
  }
}

async function refreshAdmin() {
  const [overview, students] = await Promise.all([api('/api/admin/overview'), api('/api/admin/students')]);
  bankStudents = students.students || []; showAdmin(overview); renderStudents();
}

const gradeSelect = $('examGrade');
const textbookPages = { 1: 68, 2: 69, 3: 70, 4: 71, 5: 72, 6: 73, 7: 74, 8: 75, 9: 76, 10: 77 };
const gradeValues = teacherSlug === 'mohammad-bataineh' ? [12] : teacherSlug === 'maher-abu-bakr' ? [11, 12] : Array.from({ length: 10 }, (_, i) => i + 1);
for (const grade of gradeValues) { const option = document.createElement('option'); option.value = String(grade); option.textContent = grade === 11 ? 'الأول الثانوي' : grade === 12 ? 'التوجيهي' : `الصف ${grade}`; gradeSelect.append(option); }
gradeSelect.addEventListener('change', () => { const page = textbookPages[gradeSelect.value]; $('sourceReference').value = page ? `https://nccd.gov.jo/ar/pages/TextBooksGrade/${page}` : ''; });
for (let number = 1; number <= 30; number++) {
  const fieldset = document.createElement('fieldset');
  if (number > 15) fieldset.dataset.finalOnly = 'true';
  fieldset.innerHTML = `<legend>السؤال ${number}</legend><label>نص السؤال<textarea class="q-prompt" required></textarea></label><label>الخيارات الأربعة — كل خيار في سطر<textarea class="q-options" required placeholder="الخيار الأول\nالخيار الثاني\nالخيار الثالث\nالخيار الرابع"></textarea></label><label>الإجابة الصحيحة<select class="q-answer"><option value="0">الخيار الأول</option><option value="1">الخيار الثاني</option><option value="2">الخيار الثالث</option><option value="3">الخيار الرابع</option></select></label><label>تفسير الإجابة<textarea class="q-explanation"></textarea></label>`;
  $('questionEditor').append(fieldset);
}

function syncQuestionCount() {
  const isFinal = $('examModel').value === '4';
  document.querySelectorAll('#questionEditor fieldset').forEach((field) => {
    const hidden = field.dataset.finalOnly === 'true' && !isFinal;
    field.hidden = hidden; field.disabled = hidden;
  });
}
$('examModel').addEventListener('change', syncQuestionCount); syncQuestionCount();
for (const grade of gradeValues) { const option = document.createElement('option'); option.value = String(grade); option.textContent = `الصف ${grade}`; $('finalGrade')?.append(option); }
$('buildFinalsBtn')?.addEventListener('click', async () => {
  const status = $('adminStatus'); status.className = 'status-line';
  const grade = Number($('finalGrade').value);
  status.textContent = 'جارٍ بناء الامتحانات النهائية…';
  try {
    const result = await api('/api/admin/build-finals', { method: 'POST', body: JSON.stringify({ grade, semester: 'الفصل الأول' }) });
    status.textContent = `تم بناء ${result.built.length} امتحان نهائي${result.built.length ? ': ' + result.built.join('، ') : ''}.${result.skipped.length ? ' تم تخطي: ' + result.skipped.join('، ') : ''}`;
    await refreshAdmin();
  } catch (error) { status.textContent = error.message; status.classList.add('error'); }
});

$('examForm').addEventListener('submit', async (event) => {
  event.preventDefault(); const status = $('adminStatus'); status.className = 'status-line'; status.textContent = 'جارٍ حفظ النموذج…';
  try {
    const questions = [...document.querySelectorAll('#questionEditor fieldset:not([disabled])')].map((field) => ({ prompt: field.querySelector('.q-prompt').value.trim(), options: field.querySelector('.q-options').value.split('\n').map((item) => item.trim()).filter(Boolean), correctIndex: Number(field.querySelector('.q-answer').value), explanation: field.querySelector('.q-explanation').value.trim() }));
    const payload = { grade: Number($('examGrade').value), subject: $('examSubject').value.trim(), semester: $('examSemester').value, unit: $('examUnit').value.trim(), lesson: $('examLesson').value.trim(), academicYear: $('academicYear').value.trim(), sourceReference: $('sourceReference').value.trim(), model: Number($('examModel').value), questions };
    await api('/api/admin/import-exam', { method: 'POST', body: JSON.stringify(payload) }); status.textContent = 'تم حفظ النموذج ونشره.'; $('examForm').reset(); syncQuestionCount(); await refreshAdmin();
  } catch (error) { status.textContent = error.message; status.classList.add('error'); }
});

$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault(); $('loginError').hidden = true;
  try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('adminPassword').value }) }); await refreshAdmin(); }
  catch (error) { $('loginError').textContent = error.message; $('loginError').hidden = false; }
});

function field(row, arabic, english) { return row[arabic] ?? row[english] ?? ''; }
function xlsxRowsToExams(rows) {
  const groups = new Map();
  for (const row of rows) {
    const grade = Number(field(row, 'الصف', 'grade'));
    const subject = String(field(row, 'المادة', 'subject')).trim();
    const semester = String(field(row, 'الفصل', 'semester') || 'الفصل الأول').trim();
    const unit = String(field(row, 'الوحدة', 'unit')).trim();
    const lesson = String(field(row, 'الدرس', 'lesson')).trim();
    const model = Number(field(row, 'رقم النموذج', 'model'));
    const academicYear = String(field(row, 'السنة الدراسية', 'academicYear') || '2026-2027').trim();
    const sourceReference = String(field(row, 'مرجع المنهاج', 'sourceReference')).trim();
    const prompt = String(field(row, 'نص السؤال', 'prompt')).trim();
    if (!prompt) continue;
    const key = JSON.stringify([grade, subject, semester, unit, lesson, model, academicYear]);
    if (!groups.has(key)) groups.set(key, { grade, subject, semester, unit, lesson, model, academicYear, sourceReference, questions: [] });
    const correctRaw = field(row, 'الإجابة الصحيحة (1-4)', 'correctIndex');
    const correctIndex = row.correctIndex !== undefined ? Number(row.correctIndex) : Number(correctRaw) - 1;
    groups.get(key).questions.push({ prompt, options: [1,2,3,4].map((n) => String(field(row, `الخيار ${n}`, `option${n}`)).trim()), correctIndex, explanation: String(field(row, 'تفسير الإجابة', 'explanation')).trim() });
  }
  return [...groups.values()];
}

$('importBtn').addEventListener('click', async () => {
  const file = $('importFile').files[0]; const status = $('adminStatus'); status.className = 'status-line';
  if (!file) { status.textContent = 'اختر ملف Excel أو JSON أولاً.'; status.classList.add('error'); return; }
  try {
    let exams;
    if (/\.json$/i.test(file.name)) { const payload = JSON.parse(await file.text()); exams = payload.exams; }
    else { if (!window.XLSX) throw new Error('تعذر تحميل قارئ Excel. نزّل الملف بصيغة CSV أو أعد المحاولة.'); const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const sheet = workbook.Sheets[workbook.SheetNames[0]]; exams = xlsxRowsToExams(XLSX.utils.sheet_to_json(sheet, { defval: '' })); }
    if (!Array.isArray(exams) || !exams.length) throw new Error('لم أجد نماذج صالحة في الملف.');
    const result = await api('/api/admin/import-bank', { method: 'POST', body: JSON.stringify({ exams }) }); status.textContent = `تم رفع ${result.imported} نموذج بنجاح.`; await refreshAdmin();
  } catch (error) { status.textContent = error.message; status.classList.add('error'); }
});

$('templateExcel').addEventListener('click', () => {
  const headers = ['الصف','المادة','الفصل','الوحدة','الدرس','السنة الدراسية','رقم النموذج','مرجع المنهاج','رقم السؤال','نص السؤال','الخيار 1','الخيار 2','الخيار 3','الخيار 4','الإجابة الصحيحة (1-4)','تفسير الإجابة'];
  const rows = Array.from({ length: 15 }, (_, i) => ['', '', 'الفصل الأول', '', '', '2026-2027', 1, '', i + 1, '', '', '', '', '', '', '']);
  excelDownload('قالب-أسئلة-الامتحانات.xlsx', 'الأسئلة', headers, rows);
});

$('studentsCsv').addEventListener('click', () => excelDownload('بيانات-الطلاب.xlsx', 'الطلاب', ['الاسم','الهاتف','الصف','المسار','عدد المحاولات','تاريخ التسجيل','آخر نشاط'], bankStudents.map((s) => [s.full_name, s.phone, s.grade === 11 ? 'الأول الثانوي' : s.grade === 12 ? 'التوجيهي' : s.grade, s.track, s.attempts, s.created_at, s.last_activity])));
$('resultsCsv').addEventListener('click', () => excelDownload('نتائج-الطلاب.xlsx', 'النتائج', ['الطالب','الهاتف','الصف','المادة','الفصل','الوحدة','الدرس','الامتحان','العلامة','العلامة الكاملة','التاريخ'], bankResults.map((r) => [r.full_name, r.phone, r.grade === 11 ? 'الأول الثانوي' : r.grade === 12 ? 'التوجيهي' : r.grade, r.subject, r.semester, r.unit, r.lesson, r.exam, r.score, r.total, r.completed_at])));
$('logoutBtn').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => {}); location.reload(); });

// ===== جدول الطلاب وحذف طالب =====
const gradeName = (g) => g === 11 ? 'الأول الثانوي' : g === 12 ? 'التوجيهي' : `الصف ${g}`;
function renderStudents() {
const tbody = $('studentsBody'); if (!tbody) return; tbody.replaceChildren();
const q = ($('studentSearch')?.value || '').trim();
const digits = q.replace(/\D/g, '').replace(/^0/, '');
const list = bankStudents.filter((s) => !q || String(s.full_name).includes(q) || (digits && String(s.phone).includes(digits)));
for (const s of list.slice(0, 300)) {
const tr = document.createElement('tr');
[s.full_name, s.phone, gradeName(Number(s.grade)), s.attempts, new Date(s.created_at).toLocaleDateString('ar-JO')].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.append(td); });
const td = document.createElement('td'); const b = document.createElement('button'); b.type = 'button'; b.textContent = 'حذف';
b.style.cssText = 'border:1px solid #e8b4ad;background:#fff5f3;color:#a8463b;border-radius:9px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap';
b.addEventListener('click', () => deleteStudent(s, b)); const e = document.createElement('button'); e.type = 'button'; e.textContent = 'تعديل'; e.style.cssText = 'border:1px solid #cfe0ec;background:#f2f8fc;color:#123f60;border-radius:9px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap;margin-inline-end:6px'; e.addEventListener('click', () => window.openStudentEdit && window.openStudentEdit(s)); td.append(e, b); tr.append(td); tbody.append(tr);
}
if (!list.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 6; td.textContent = 'لا يوجد طلاب مطابقون.'; tr.append(td); tbody.append(tr); }
}
async function deleteStudent(s, btn) {
const status = $('studentsStatus');
if (btn.dataset.confirm !== '1') {
btn.dataset.confirm = '1'; btn.textContent = 'هل أنت متأكد؟ اضغط مرة أخرى'; btn.style.background = '#a8463b'; btn.style.color = '#fff';
setTimeout(() => { if (btn.isConnected && !btn.disabled) { btn.dataset.confirm = ''; btn.textContent = 'حذف'; btn.style.background = '#fff5f3'; btn.style.color = '#a8463b'; } }, 5000);
return;
}
btn.disabled = true; status.className = 'status-line';
try {
await api('/api/admin/delete-student', { method: 'POST', body: JSON.stringify({ studentId: s.id }) });
status.textContent = `تم حذف الطالب «${s.full_name}» ونتائجه.`;
await refreshAdmin();
} catch (error) { btn.disabled = false; status.textContent = error.message; status.classList.add('error'); }
}
$('studentSearch')?.addEventListener('input', renderStudents);

// ===== لوحة الإدارة: صفحة رئيسية من بوكسات، وكل بوكس بيفتح قسمه =====
(function () {
const css = document.createElement('style');
css.textContent = '.admin-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:8px 0 24px}'
+ '.admin-tile{display:flex;flex-direction:column;align-items:flex-start;gap:8px;text-align:right;background:#fff;border:1px solid #e2ebf0;border-radius:18px;padding:22px;font:inherit;cursor:pointer;box-shadow:0 8px 24px rgba(19,63,94,.06);transition:transform .15s,box-shadow .15s,border-color .15s}'
+ '.admin-tile:hover{transform:translateY(-3px);border-color:#1f86c6;box-shadow:0 14px 30px rgba(19,63,94,.12)}'
+ '.admin-tile .t-ic{width:52px;height:52px;border-radius:14px;background:#eaf3fa;display:grid;place-items:center;font-size:26px}'
+ '.admin-tile b{font-size:19px;color:#123f60}.admin-tile small{font-size:13px;color:#5d7384;line-height:1.6}'
+ '.admin-viewbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:4px 0 14px}.admin-viewbar h2{margin:0;color:#123f60;font-size:24px}'
+ '.admin-back{border:1px solid #dce7ed;background:#fff;border-radius:11px;padding:9px 14px;color:#123f60;font:inherit;font-weight:700;cursor:pointer}'
+ '.edit-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;background:#f3f8fb;border-radius:14px;padding:16px;margin:0 0 14px}'
+ '.edit-form label{display:grid;gap:5px;font-size:13px;font-weight:700;color:#455e70}.edit-form input,.edit-form select{min-height:43px;border:1px solid #dce7ed;border-radius:10px;padding:8px 11px;font:inherit;background:#fff}'
+ '.edit-form .row{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap;align-items:center}'
+ '@media(max-width:800px){.admin-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.edit-form{grid-template-columns:1fr}}@media(max-width:520px){.admin-tiles{grid-template-columns:1fr}}';
document.head.append(css);

const sec = (id) => { const n = $(id); return n ? n.closest('section.admin-card') : null; };
const P = {
exam: { el: sec('examForm'), icon: '📝', title: 'إضافة امتحان', desc: 'أضف نموذج امتحان جديد سؤال سؤال.' },
import: { el: sec('importFile'), icon: '📤', title: 'رفع الأسئلة', desc: 'ارفع ملف Excel أو JSON، وابنِ الامتحان النهائي.' },
students: { el: sec('studentsBody'), icon: '👥', title: 'معلومات الطلاب', desc: 'ابحث عن طالب، واطّلع على بياناته، واحذف الحسابات.' },
edit: { el: sec('studentsBody'), icon: '✏️', title: 'تعديل حساب طالب', desc: 'غيّر اسم الطالب أو صفه أو كلمة السر.' },
results: { el: sec('resultsBody'), icon: '📊', title: 'نتائج الطلاب', desc: 'آخر نتائج الامتحانات وتنزيلها Excel.' },
downloads: { el: null, icon: '⬇️', title: 'تنزيل البيانات', desc: 'بيانات الطلاب والنتائج وقالب الأسئلة بملفات Excel.' }
};
const panel = $('adminPanel'); const stats = panel && panel.querySelector('.admin-grid');
if (!panel || !stats || !P.exam.el) return;

// قسم تنزيل البيانات
const dl = document.createElement('section'); dl.className = 'admin-card';
dl.innerHTML = '<h2>تنزيل البيانات</h2><p>نزّل البيانات بملفات Excel.</p><div class="admin-tools" id="dlTools"></div>';
panel.append(dl); P.downloads.el = dl;
['studentsCsv', 'resultsCsv', 'templateExcel'].forEach((id) => { const b = $(id); if (b) $('dlTools').append(b); });

// شريط العودة والعنوان + رسالة الحالة المشتركة
const bar = document.createElement('div'); bar.className = 'admin-viewbar'; bar.hidden = true;
const back = document.createElement('button'); back.type = 'button'; back.className = 'admin-back'; back.textContent = '→ رجوع إلى القائمة';
const h = document.createElement('h2'); bar.append(back, h);
stats.after(bar);
const status = $('adminStatus'); if (status) bar.after(status);

// البوكسات
const tiles = document.createElement('div'); tiles.className = 'admin-tiles';
Object.entries(P).forEach(([key, p]) => {
if (!p.el) return;
const b = document.createElement('button'); b.type = 'button'; b.className = 'admin-tile';
const ic = document.createElement('span'); ic.className = 't-ic'; ic.textContent = p.icon;
const t = document.createElement('b'); t.textContent = p.title;
const d = document.createElement('small'); d.textContent = p.desc;
b.append(ic, t, d); b.addEventListener('click', () => show(key)); tiles.append(b);
});
bar.before(tiles);

const sections = [...new Set(Object.values(P).map((p) => p.el).filter(Boolean))];
sections.forEach((s) => { s.style.marginTop = '0'; });
function home() { sections.forEach((s) => { s.hidden = true; }); bar.hidden = true; tiles.hidden = false; if (status) { status.textContent = ''; status.hidden = true; } closeEdit(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function show(key) {
const p = P[key]; sections.forEach((s) => { s.hidden = s !== p.el; });
tiles.hidden = true; bar.hidden = false; h.textContent = p.title; if (status) status.hidden = false;
const st = $('studentsStatus');
if (key === 'edit' && st) { st.className = 'status-line'; st.textContent = 'ابحث عن الطالب، واضغط «تعديل» بجانب اسمه.'; setTimeout(() => $('studentSearch')?.focus(), 50); }
else if (key === 'students' && st) st.textContent = '';
window.scrollTo({ top: 0, behavior: 'smooth' });
}
back.addEventListener('click', home);

// نموذج تعديل حساب طالب
const sBox = P.students.el; let editing = null;
const f = document.createElement('form'); f.className = 'edit-form'; f.hidden = true;
f.innerHTML = '<label>اسم الطالب<input name="name" required minlength="2" maxlength="100"></label>'
+ '<label>الصف<select name="grade" required></select></label>'
+ '<label>كلمة سر جديدة (اختياري)<input name="pw" type="password" minlength="6" maxlength="100" autocomplete="new-password" placeholder="اتركها فارغة إذا لم ترد تغييرها"></label>'
+ '<div class="row"><button class="primary-btn" type="submit">حفظ التعديل</button><button class="admin-back" type="button" data-cancel>إلغاء</button><small style="color:#5d7384">كلمة السر الجديدة تنطبق على جميع الإخوة المسجّلين على الرقم نفسه، وتُخرجهم من جميع الأجهزة.</small></div>';
gradeValues.forEach((g) => { const o = document.createElement('option'); o.value = String(g); o.textContent = g === 11 ? 'الأول الثانوي' : g === 12 ? 'التوجيهي' : `الصف ${g}`; f.elements.grade.append(o); });
const tableWrap = sBox.querySelector('.table-wrap'); sBox.insertBefore(f, tableWrap);
function closeEdit() { editing = null; f.hidden = true; f.reset(); }
f.querySelector('[data-cancel]').addEventListener('click', closeEdit);
window.openStudentEdit = (s) => {
editing = s; f.hidden = false; f.elements.name.value = s.full_name; f.elements.grade.value = String(s.grade); f.elements.pw.value = '';
const st = $('studentsStatus'); st.className = 'status-line'; st.textContent = `تعديل حساب «${s.full_name}» — ${s.phone}`;
f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.elements.name.focus();
};
f.addEventListener('submit', async (e) => {
e.preventDefault(); if (!editing) return; const st = $('studentsStatus'); st.className = 'status-line';
try {
const body = { studentId: editing.id, name: f.elements.name.value.trim(), grade: Number(f.elements.grade.value) };
if (f.elements.pw.value) body.newPassword = f.elements.pw.value;
await api('/api/admin/update-student', { method: 'POST', body: JSON.stringify(body) });
st.textContent = `تم حفظ تعديلات «${body.name}»${body.newPassword ? ' وتغيير كلمة السر' : ''}.`;
closeEdit(); await refreshAdmin();
} catch (error) { st.textContent = error.message; st.classList.add('error'); }
});

home();
})();

// إذا جلسة الإدارة لسا شغالة، افتح اللوحة مباشرة بدون كلمة المرور
refreshAdmin().catch(() => {});
