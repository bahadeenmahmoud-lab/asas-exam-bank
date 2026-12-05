const appConfig = window.ASAS_CONFIG || { slug: 'asas', grades: Array.from({length:10}, (_, i) => ({value:String(i+1), label:'الصف '+(i+1)})) };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grades = appConfig.grades;
const profileStorageKey = `asas-exam-profile-${appConfig.slug}`;
const resultsStorageKey = `asas-exam-results-${appConfig.slug}`;
const apiHeaders = {'content-type':'application/json','x-teacher-slug':appConfig.slug};
if (appConfig.theme) document.body.dataset.theme = appConfig.theme;
if (appConfig.teacherName) {
  document.title = `بنك أسئلة ${appConfig.teacherName} | بنك الأسئلة الأردني`;
  const banner = document.getElementById('teacherBanner');
  if (banner) {
    banner.hidden = false;
    banner.querySelector('img').src = appConfig.photo;
    banner.querySelector('img').alt = appConfig.teacherName;
    banner.querySelector('[data-teacher-name]').textContent = appConfig.teacherName;
    banner.querySelector('[data-subject]').textContent = appConfig.subject;
    banner.querySelector('[data-grades]').textContent = appConfig.gradeCaption;
    banner.querySelector('[data-bio]').textContent = appConfig.bio;
    const trust = document.querySelector('.hero-trust'); if (trust) trust.innerHTML = `<span>✓</span> المادة ${esc(appConfig.subject)} <b>•</b> ${esc(appConfig.gradeCaption)}`;
  }
}
const subjectMap = {
  '1':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم'],
  '2':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم'],
  '3':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية'],
  '4':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية'],
  '5':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية'],
  '6':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية'],
  '7':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية','المهارات الرقمية'],
  '8':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','العلوم','الدراسات الاجتماعية','المهارات الرقمية'],
  '9':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','الفيزياء','الكيمياء','الأحياء','تاريخ الأردن'],
  '10':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','الفيزياء','الكيمياء','الأحياء','تاريخ الأردن'],
  '11':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','الفيزياء','الكيمياء','الأحياء','علوم الأرض','تاريخ الأردن'],
  '12':['اللغة العربية','اللغة الإنجليزية','الرياضيات','التربية الإسلامية','الفيزياء','الكيمياء','الأحياء','علوم الأرض','تاريخ الأردن']
};
const questionSets = [
 {subject:'الرياضيات',title:'تدريب سريع في الرياضيات',type:'practice',description:'راجع مهاراتك الأساسية بأسئلة قصيرة.',questions:[
  {text:'ما ناتج ٣ × ٤؟',answers:['٧','١٢','١٦','١٠'],correct:1,explain:'٣ × ٤ = ١٢.'},
  {text:'إذا كان معك ١٥ ديناراً واشتريت كتاباً بـ ٦ دنانير، كم يتبقى؟',answers:['٩ دنانير','٨ دنانير','١٠ دنانير','٧ دنانير'],correct:0,explain:'١٥ − ٦ = ٩.'},
  {text:'أي كسر يساوي النصف؟',answers:['١⁄٣','٢⁄٣','٢⁄٤','٣⁄٤'],correct:2,explain:'٢⁄٤ تبسّط إلى ١⁄٢.'},
  {text:'ما محيط مربع طول ضلعه ٥ سم؟',answers:['١٠ سم','٢٠ سم','٢٥ سم','١٥ سم'],correct:1,explain:'محيط المربع = ٤ × طول الضلع.'},
  {text:'ما العدد الزوجي؟',answers:['١٣','١٧','٢٢','٢٥'],correct:2,explain:'العدد الزوجي يقبل القسمة على ٢ دون باقٍ.'}]},
 {subject:'اللغة العربية',title:'تدريب في اللغة العربية',type:'practice',description:'تدريب لغوي قصير على المفردات.',questions:[
  {text:'ما جمع كلمة «كتاب»؟',answers:['كتّاب','مكتبة','كتب','كاتبون'],correct:2,explain:'جمع كتاب هو كتب.'},
  {text:'أي الكلمات الآتية فعل؟',answers:['مدرسة','يكتب','قلم','واسع'],correct:1,explain:'يكتب فعل مضارع.'},
  {text:'ما ضد كلمة «قريب»؟',answers:['سريع','بعيد','جميل','قصير'],correct:1,explain:'ضد قريب هو بعيد.'},
  {text:'أي جملة تنتهي بعلامة استفهام؟',answers:['ما أجمل الربيع','أين كتابك؟','عاد الطالب إلى البيت','الصدق فضيلة'],correct:1,explain:'الجملة التي تسأل تنتهي بعلامة استفهام.'},
  {text:'ما نوع كلمة «المدرسة»؟',answers:['اسم','فعل','حرف','صفة'],correct:0,explain:'المدرسة اسم.'}]},
 {subject:'العلوم',title:'تدريب في العلوم',type:'practice',description:'أسئلة عامة للتدريب على المفاهيم العلمية.',questions:[
  {text:'ما الجزء الذي يمتص الماء من التربة في النبات؟',answers:['الورقة','الجذر','الزهرة','الثمرة'],correct:1,explain:'تمتص الجذور الماء والأملاح من التربة.'},
  {text:'أيّ مما يلي مصدر طبيعي للضوء؟',answers:['القمر','الشمس','المرآة','المصباح'],correct:1,explain:'الشمس مصدر طبيعي للضوء.'},
  {text:'في أي حالة تكون المياه على شكل بخار؟',answers:['الصلبة','السائلة','الغازية','المتجمدة'],correct:2,explain:'بخار الماء هو الحالة الغازية للماء.'},
  {text:'ما العضو الذي يضخ الدم إلى أنحاء الجسم؟',answers:['الرئة','القلب','المعدة','الدماغ'],correct:1,explain:'القلب يضخ الدم إلى أنحاء الجسم.'},
  {text:'أيّ الكائنات التالية يصنع غذاءه بنفسه غالباً؟',answers:['النبات الأخضر','السمكة','القط','العصفور'],correct:0,explain:'تصنع النباتات غذاءها باستخدام ضوء الشمس.'}]},
 {subject:'اللغة الإنجليزية',title:'تدريب باللغة الإنجليزية',type:'practice',description:'مفردات وقواعد أساسية.',questions:[
  {text:'Choose the correct plural of “book”.',answers:['bookes','books','bookies','book'],correct:1,explain:'The regular plural of book is books.'},
  {text:'Complete: She ___ to school every day.',answers:['go','goes','going','gone'],correct:1,explain:'With she/he/it in the present simple, add -s.'},
  {text:'What is the opposite of “hot”?',answers:['warm','cold','fast','new'],correct:1,explain:'The opposite of hot is cold.'},
  {text:'Choose the correct article: ___ apple.',answers:['A','An','The a','No article'],correct:1,explain:'Use “an” before a vowel sound.'},
  {text:'Which word is a color?',answers:['table','blue','run','school'],correct:1,explain:'Blue is a color.'}]},
 {subject:'التربية الإسلامية',title:'تدريب في التربية الإسلامية',type:'practice',description:'أسئلة مراجعة عامة.',questions:[
  {text:'كم عدد أركان الإسلام؟',answers:['ثلاثة','أربعة','خمسة','ستة'],correct:2,explain:'أركان الإسلام خمسة.'},
  {text:'ما الكتاب الذي أُنزل على النبي محمد ﷺ؟',answers:['التوراة','الإنجيل','الزبور','القرآن الكريم'],correct:3,explain:'القرآن الكريم أُنزل على النبي محمد ﷺ.'},
  {text:'أيّ مما يلي من آداب الحوار؟',answers:['مقاطعة الآخرين','الإنصات باحترام','رفع الصوت','السخرية'],correct:1,explain:'الإنصات واحترام الآخر من آداب الحوار.'},
  {text:'ما أول شهر في التقويم الهجري؟',answers:['رمضان','محرم','شوال','رجب'],correct:1,explain:'محرم هو أول شهور التقويم الهجري.'},
  {text:'ما اسم الصلاة التي تؤدى عند طلوع الفجر؟',answers:['الظهر','العصر','الفجر','العشاء'],correct:2,explain:'صلاة الفجر تؤدى بعد طلوع الفجر وقبل الشروق.'}]}
];
const el = (id)=>document.getElementById(id);
const registerForm=el('registerForm'),verifyForm=el('verifyForm'),gradeSelect=el('gradeSelect'),trackField=el('trackField'),trackSelect=el('trackSelect');
let backendReady=false,serverExams=[],answerSelections=[];
const backendProbe=fetch('/api/health',{cache:'no-store',headers:apiHeaders}).then(r=>r.ok).catch(()=>false);
backendProbe.then(ready=>{backendReady=ready;if(ready&&localStorage.getItem(profileStorageKey))loadServerExams()});
grades.forEach(g=>{const o=document.createElement('option');o.value=g.value;o.textContent=g.label;gradeSelect.append(o)});
function updateTrackField(){if(!trackField||!trackSelect)return;const enabled=['10','11','12'].includes(gradeSelect.value)&&appConfig.requireTrack!==false;trackField.hidden=!enabled;trackField.style.display=enabled?'':'none';trackSelect.required=enabled;if(!enabled)trackSelect.value=''}
gradeSelect.addEventListener('change',updateTrackField);
updateTrackField();
el('startBtn').addEventListener('click',()=>el('registration').scrollIntoView({behavior:'smooth'}));
function setError(id,msg){const node=el(id);node.textContent=msg;node.hidden=false}function clearError(id){el(id).hidden=true}
const loginForm=el('loginForm'),resetForm=el('resetForm');let pendingPassword='',pendingPurpose='register',pendingForm=null;
function hideAuthForms(){[registerForm,loginForm,resetForm,verifyForm].forEach(f=>{if(f)f.hidden=true})}
function showAuth(which){hideAuthForms();const f={register:registerForm,login:loginForm,reset:resetForm}[which]||registerForm;(f||registerForm).hidden=false;const stepper=document.querySelector('#registerCard .stepper');if(stepper)stepper.hidden=which==='login';el('stepTwo').classList.remove('active');el('stepOne').classList.add('active');const tr=el('tabRegister'),tl=el('tabLogin');if(tr)tr.classList.toggle('active',which==='register');if(tl)tl.classList.toggle('active',which!=='register')}
async function requestCode(profile,pw,purpose,errId,fromForm){backendReady=await backendProbe;if(!backendReady){setError(errId,'تعذّر الاتصال بالخادم. حاول مرة أخرى لاحقاً.');return}try{const r=await fetch('/api/auth/request-code',{method:'POST',headers:apiHeaders,body:JSON.stringify({...profile,password:pw,purpose})});const result=await r.json();if(!r.ok)throw new Error(result.error||'تعذر إرسال رمز التحقق.');const note=el('demoOtpNote');if(result.demo){note.textContent='رمز التفعيل حالياً للجميع: 123456';note.hidden=false}else note.hidden=true}catch(error){setError(errId,error.message);return}pendingPassword=pw;pendingPurpose=purpose;pendingForm=fromForm;sessionStorage.setItem('asas-pending-profile',JSON.stringify(profile));el('phonePreview').textContent=profile.phone;hideAuthForms();verifyForm.hidden=false;el('stepOne').classList.remove('active');el('stepTwo').classList.add('active');verifyForm.elements.otp.focus()}
registerForm.addEventListener('submit',async(e)=>{e.preventDefault();clearError('formError');if(!registerForm.reportValidity())return;const fd=new FormData(registerForm);const pw=String(fd.get('password')||'');if(fd.has('password2')&&pw!==String(fd.get('password2')||'')){setError('formError','كلمتا السر غير متطابقتين.');return}const profile={name:fd.get('name').trim(),phone:'+962'+fd.get('phone'),grade:fd.get('grade'),track:appConfig.trackValue||fd.get('track')||''};await requestCode(profile,pw,'register','formError',registerForm)});
el('backBtn').addEventListener('click',()=>{showAuth(pendingForm&&pendingForm===resetForm?'reset':'register')});
verifyForm.addEventListener('submit',async(e)=>{e.preventDefault();clearError('verifyError');const p=JSON.parse(sessionStorage.getItem('asas-pending-profile')||'{}');if(!p.phone||!pendingPassword){setError('verifyError','انتهت الجلسة. ارجع وأدخل بياناتك من جديد.');return}try{const r=await fetch('/api/auth/verify-code',{method:'POST',headers:apiHeaders,body:JSON.stringify({...p,code:verifyForm.elements.otp.value,password:pendingPassword,purpose:pendingPurpose})});const result=await r.json();if(!r.ok)throw new Error(result.error||'رمز التحقق غير صحيح.');pendingPassword='';sessionStorage.removeItem('asas-pending-profile');verifyForm.reset();if(pendingForm)pendingForm.reset();afterAuth(result,p.phone)}catch(error){setError('verifyError',error.message)}});
function showDashboard(p){el('hero').hidden=true;el('how').hidden=true;el('registration').hidden=true;el('dashboard').hidden=false;el('questionView').hidden=true;el('profileBtn').hidden=false;el('profileName').textContent=p.name;el('welcomeText').textContent=`أهلاً ${p.name}، هذه المواد المتاحة لـ ${gradeLabel(p.grade)}${p.track?' — '+p.track:''}.`;const subjects=appConfig.subject?[appConfig.subject]:(subjectMap[p.grade]||[]);fillSubjects(subjects);if(backendReady)loadServerExams();else renderExams();window.scrollTo({top:0,behavior:'smooth'})}
let examAttemptCounts={},maxExamAttempts=2;
async function loadServerExams(){try{const p=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');const [r,rr]=await Promise.all([fetch(`/api/catalog?grade=${encodeURIComponent(p.grade)}`,{cache:'no-store',headers:apiHeaders}),fetch('/api/results',{cache:'no-store',headers:apiHeaders})]);if(!r.ok)throw new Error();const data=await r.json(),resultData=rr.ok?await rr.json():{results:[]};serverExams=data.exams||[];examAttemptCounts=resultData.attemptCounts||{};if(resultData.maxAttempts)maxExamAttempts=Number(resultData.maxAttempts);const results=resultData.results||[],summary=el('studentResults');summary.hidden=!results.length;if(results.length)el('studentResultsText').textContent=`أنهيت ${results.length} نموذجاً. آخر نتيجة: ${results[0].score}/${results[0].total} في ${results[0].subject}.`;fillSubjects([...new Set(serverExams.map(x=>x.subject))]);renderExams()}catch{backendReady=false;renderExams()}}
function fillSubjects(list){const sel=el('subjectSelect');const current=sel.value;sel.innerHTML='<option value="">كل المواد</option>';list.forEach(s=>{const o=document.createElement('option');o.value=s;o.textContent=s;sel.append(o)});sel.value=list.includes(current)?current:'';renderSubjectChips()}
function renderSubjectChips(){const box=el('subjectChips');if(!box)return;const sel=el('subjectSelect');box.replaceChildren();[...sel.options].forEach(o=>{const b=document.createElement('button');b.type='button';const on=o.value===sel.value;b.className='subject-chip'+(on?' active':'');b.setAttribute('aria-pressed',String(on));b.textContent=o.textContent;b.addEventListener('click',()=>{sel.value=o.value;renderSubjectChips();renderExams()});box.append(b)})}
function gradeLabel(g){return g==='11'?'الأول الثانوي':g==='12'?'التوجيهي':'الصف '+g}
function renderExams(){const p=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');const selected=el('subjectSelect').value;const type=el('typeSelect').value;const grid=el('examGrid');grid.innerHTML='';if(backendReady){const data=serverExams.filter(q=>(!selected||q.subject===selected)&&(type==='all'||type==='exam'));if(!data.length){grid.innerHTML='<div class="empty-state">لا توجد امتحانات منشورة لهذه المادة بعد. جرّب مادة أخرى.</div>';return}data.forEach(q=>{const used=Number(examAttemptCounts[String(q.id)]||0),left=Math.max(0,maxExamAttempts-used);const card=document.createElement('article');card.className='exam-card';card.innerHTML=`<div class="exam-card-top"><span class="subject-icon">${esc(String(q.subject).slice(0,1))}</span><span class="exam-tag">${esc(q.semester)}</span></div><h3>${esc(q.title)}</h3><p>${q.unit ? `الوحدة: ${esc(q.unit)}` : esc(q.subject)}${q.lesson ? ` — الدرس: ${esc(q.lesson)}` : ""}</p><div class="exam-meta"><span>${esc(q.question_count)} سؤال</span><span>${Number(q.model)===4?'الامتحان النهائي':'الامتحان الجزئي '+esc(q.model)}</span></div><p class="attempts-left" style="margin:6px 0 0;font-size:.9em;color:${left?'#5b6b78':'#b3261e'}">${left?`المحاولات المتبقية: ${left} من ${maxExamAttempts}`:'انتهت محاولاتك في هذا الامتحان'}</p><button class="primary-btn"${left?'':' disabled style="opacity:.55;cursor:not-allowed"'}>${left?'ابدأ الحل':'انتهت المحاولات'}</button>`;card.dataset.attemptsLeft=String(left);if(left)card.querySelector('button').addEventListener('click',()=>startServerExam(q));grid.append(card)});return}const subjects=(subjectMap[p.grade]||[]).filter(s=>!selected||selected===s);const dataset=questionSets.filter(q=>subjects.includes(q.subject)&&(type==='all'||q.type===type));if(!dataset.length){grid.innerHTML='<div class="empty-state">لم نُضف امتحانات لهذه المادة بعد. جرّب مادة أخرى أو اختر «كل المواد».</div>';return}dataset.forEach((q,i)=>{const card=document.createElement('article');card.className='exam-card';const done=JSON.parse(localStorage.getItem(resultsStorageKey)||'{}')[p.grade+'|'+q.subject];card.innerHTML=`<div class="exam-card-top"><span class="subject-icon">${esc(q.subject.slice(0,1))}</span><span class="exam-tag">${done?`آخر نتيجة: ${esc(done.score)}/${esc(done.total)}`:'تدريب تجريبي'}</span></div><h3>${esc(q.title)}</h3><p>${esc(q.description)}</p><div class="exam-meta"><span>${q.questions.length} أسئلة</span><span>حوالي ٥ دقائق</span><span>اختيار من متعدد</span></div><button class="primary-btn">ابدأ الحل <span>←</span></button>`;card.querySelector('button').addEventListener('click',()=>startExam(dataset[i]));grid.append(card)})}
el('subjectSelect').addEventListener('change',renderExams);el('typeSelect').addEventListener('change',renderExams);el('profileBtn').addEventListener('click',()=>el('dashboard').scrollIntoView({behavior:'smooth'}));el('logoutBtn').addEventListener('click',async()=>{if(backendReady)await fetch('/api/auth/logout',{method:'POST',headers:apiHeaders}).catch(()=>{});localStorage.removeItem(profileStorageKey);el('dashboard').hidden=true;const pk=el('studentPicker');if(pk)pk.hidden=true;el('hero').hidden=false;el('how').hidden=false;el('registration').hidden=false;el('profileBtn').hidden=true;showAuth(loginForm?'login':'register');window.scrollTo({top:0,behavior:'smooth'})});
let activeExam=null,questionIndex=0,selectedAnswer=null,answered=false,score=0;
async function startServerExam(meta){try{const r=await fetch(`/api/exams/${meta.id}`,{cache:'no-store',headers:apiHeaders});const result=await r.json();if(!r.ok)throw new Error(result.error||'تعذر فتح الامتحان.');activeExam={...meta,questions:result.questions,backend:true};answerSelections=[];questionIndex=0;score=0;el('dashboard').hidden=true;el('questionView').hidden=false;showQuestion();window.scrollTo({top:0,behavior:'smooth'})}catch(error){showToast(error.message)}}
function startExam(q){activeExam={...q,backend:false};answerSelections=[];questionIndex=0;score=0;el('dashboard').hidden=true;el('questionView').hidden=false;showQuestion();window.scrollTo({top:0,behavior:'smooth'})}
function showQuestion(){selectedAnswer=null;answered=false;const q=activeExam.questions[questionIndex],choices=q.options||q.answers;el('questionSubject').textContent=activeExam.subject;el('questionCount').textContent=`السؤال ${questionIndex+1} من ${activeExam.questions.length}`;el('questionText').textContent=q.prompt||q.text;el('progressBar').style.width=((questionIndex+1)/activeExam.questions.length*100)+'%';el('feedback').hidden=true;el('nextQuestion').disabled=true;el('nextQuestion').innerHTML=activeExam.backend?'تثبيت الإجابة <span>←</span>':'تحقق من الإجابة <span>←</span>';const box=el('answers');box.innerHTML='';choices.forEach((a,i)=>{const b=document.createElement('button');b.className='answer-option';b.type='button';b.innerHTML=`<i>${'أبجد'[i]||i+1}</i><span>${esc(a)}</span>`;b.addEventListener('click',()=>{if(answered)return;selectedAnswer=i;el('nextQuestion').disabled=false;document.querySelectorAll('.answer-option').forEach(x=>x.classList.remove('selected'));b.classList.add('selected')});box.append(b)})}
el('nextQuestion').addEventListener('click',async()=>{if(selectedAnswer===null)return;if(answered){if(questionIndex===activeExam.questions.length-1){await finishExam();return}questionIndex++;showQuestion();return}answered=true;const q=activeExam.questions[questionIndex];if(activeExam.backend){answerSelections.push({questionId:q.id,selectedIndex:selectedAnswer});const f=el('feedback');f.className='answer-feedback good';f.textContent='تم تسجيل إجابتك. نتيجتك تظهر بعد إنهاء النموذج.';f.hidden=false}else{document.querySelectorAll('.answer-option').forEach((b,i)=>{if(i===q.correct)b.classList.add('correct');else if(i===selectedAnswer)b.classList.add('wrong')});const good=selectedAnswer===q.correct;if(good)score++;const f=el('feedback');f.className='answer-feedback '+(good?'good':'bad');f.textContent=(good?'إجابة صحيحة! ':'الإجابة الصحيحة: '+q.answers[q.correct]+'. ')+q.explain;f.hidden=false}el('nextQuestion').innerHTML=questionIndex===activeExam.questions.length-1?'عرض النتيجة <span>←</span>':'السؤال التالي <span>←</span>'});
async function finishExam(){const p=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');let finalScore=score,total=activeExam.questions.length;if(activeExam.backend){try{const r=await fetch('/api/attempts',{method:'POST',headers:apiHeaders,body:JSON.stringify({examId:activeExam.id,answers:answerSelections})});const result=await r.json();if(!r.ok)throw new Error(result.error||'تعذر حفظ النتيجة.');finalScore=Number(result.result.score);total=Number(result.result.total);window.__lastAttemptId=result.result.id}catch(error){showToast(error.message);return}}else{const all=JSON.parse(localStorage.getItem(resultsStorageKey)||'{}');all[p.grade+'|'+activeExam.subject]={score,total,date:new Date().toISOString()};localStorage.setItem(resultsStorageKey,JSON.stringify(all))}el('questionView').hidden=true;el('dashboard').hidden=false;if(backendReady)await loadServerExams();else renderExams();window.scrollTo({top:0,behavior:'smooth'});showToast(`أنهيت التدريب! نتيجتك ${finalScore}/${total} (${Math.round(finalScore/total*100)}%)`);if(activeExam&&activeExam.backend&&window.__lastAttemptId){const id=window.__lastAttemptId;window.__lastAttemptId=null;setTimeout(()=>window.openAttemptReview&&openAttemptReview(id),400)}}
el('backToExams').addEventListener('click',()=>{el('questionView').hidden=true;el('dashboard').hidden=false;window.scrollTo({top:0,behavior:'smooth'})});
let toastTimer;function showToast(message){const t=el('toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3200)}
const saved=localStorage.getItem(profileStorageKey);if(saved){try{showDashboard(JSON.parse(saved))}catch{localStorage.removeItem(profileStorageKey)}}
// ===== الدخول بكلمة السر، واختيار الطالب، وإضافة الإخوة =====
function afterAuth(result,phone){backendReady=true;const list=result.students||[result.student];if(list.length>1)showPicker(list,phone,false);else enterStudent(result.student,phone)}
function enterStudent(s,phone){const p={id:s.id,name:s.full_name,full_name:s.full_name,grade:String(s.grade),track:s.track||'',phone:phone||''};localStorage.setItem(profileStorageKey,JSON.stringify(p));const pk=el('studentPicker');if(pk)pk.hidden=true;showAuth(loginForm?'login':'register');showDashboard(p)}
function showPicker(students,phone,openAdd){const pk=el('studentPicker');if(!pk)return;['hero','how','registration','dashboard','questionView'].forEach(id=>{const n=el(id);if(n)n.hidden=true});el('profileBtn').hidden=true;pk.hidden=false;pk.dataset.phone=phone||'';clearError('pickerError');clearError('addError');const cur=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');el('pickerBack').hidden=!cur.id;const list=el('pickerList');list.replaceChildren();students.forEach(s=>{const b=document.createElement('button');b.type='button';b.className='picker-item'+(Number(cur.id)===Number(s.id)?' current':'');const av=document.createElement('span');av.className='pi-av';av.textContent=String(s.full_name).trim().charAt(0);const t=document.createElement('span');const nb=document.createElement('b');nb.textContent=s.full_name;const sm=document.createElement('small');sm.textContent=gradeLabel(String(s.grade))+(s.track?' — '+s.track:'');t.append(nb,sm);b.append(av,t);b.addEventListener('click',()=>selectStudent(s.id));list.append(b)});const f=el('addStudentForm');f.hidden=!openAdd;el('addStudentBtn').hidden=!!openAdd;window.scrollTo({top:0,behavior:'smooth'});if(openAdd)f.elements.name.focus()}
async function selectStudent(id){clearError('pickerError');try{const r=await fetch('/api/auth/select',{method:'POST',headers:apiHeaders,body:JSON.stringify({studentId:id})});const d=await r.json();if(!r.ok)throw new Error(d.error||'تعذّر اختيار الطالب.');enterStudent(d.student,el('studentPicker').dataset.phone)}catch(err){setError('pickerError',err.message)}}
async function openPicker(openAdd){try{const r=await fetch('/api/auth/students',{cache:'no-store',headers:apiHeaders});const d=await r.json();if(!r.ok)throw new Error(d.error||'سجّل الدخول من جديد.');const cur=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');showPicker(d.students,cur.phone,openAdd)}catch(err){showToast(err.message)}}
if(loginForm)loginForm.addEventListener('submit',async(e)=>{e.preventDefault();clearError('loginError');if(!loginForm.reportValidity())return;const fd=new FormData(loginForm);const phone='+962'+fd.get('phone');try{const r=await fetch('/api/auth/login',{method:'POST',headers:apiHeaders,body:JSON.stringify({phone,password:fd.get('password')})});const d=await r.json();if(!r.ok)throw new Error(d.error||'تعذّر الدخول.');loginForm.reset();afterAuth(d,phone)}catch(err){setError('loginError',err.message)}});
if(resetForm)resetForm.addEventListener('submit',async(e)=>{e.preventDefault();clearError('resetError');if(!resetForm.reportValidity())return;const fd=new FormData(resetForm);const pw=String(fd.get('password')||'');if(pw!==String(fd.get('password2')||'')){setError('resetError','كلمتا السر غير متطابقتين.');return}await requestCode({phone:'+962'+fd.get('phone')},pw,'reset','resetError',resetForm)});
[['tabRegister','register'],['tabLogin','login'],['forgotBtn','reset'],['backToLogin','login']].forEach(([id,w])=>{const b=el(id);if(b)b.addEventListener('click',()=>showAuth(w))});
if(el('switchStudentBtn'))el('switchStudentBtn').addEventListener('click',()=>openPicker(false));
if(el('addSiblingBtn'))el('addSiblingBtn').addEventListener('click',()=>openPicker(true));
if(el('addStudentBtn'))el('addStudentBtn').addEventListener('click',()=>{const f=el('addStudentForm');f.hidden=false;el('addStudentBtn').hidden=true;f.elements.name.focus()});
if(el('pickerBack'))el('pickerBack').addEventListener('click',()=>{el('studentPicker').hidden=true;const p=JSON.parse(localStorage.getItem(profileStorageKey)||'{}');if(p.grade)showDashboard(p)});
const addGrade=el('addGradeSelect');if(addGrade){grades.forEach(g=>{const o=document.createElement('option');o.value=g.value;o.textContent=g.label;addGrade.append(o)});const upd=()=>{const tf=el('addTrackField'),ts=el('addTrackSelect');if(!tf||!ts)return;const on=['10','11','12'].includes(addGrade.value)&&appConfig.requireTrack!==false;tf.hidden=!on;tf.style.display=on?'':'none';ts.required=on;if(!on)ts.value=''};addGrade.addEventListener('change',upd);upd()}
const addForm=el('addStudentForm');if(addForm)addForm.addEventListener('submit',async(e)=>{e.preventDefault();clearError('addError');if(!addForm.reportValidity())return;const fd=new FormData(addForm);try{const r=await fetch('/api/auth/add-student',{method:'POST',headers:apiHeaders,body:JSON.stringify({name:String(fd.get('name')).trim(),grade:fd.get('grade'),track:appConfig.trackValue||fd.get('track')||''})});const d=await r.json();if(!r.ok)throw new Error(d.error||'تعذّرت إضافة الطالب.');addForm.reset();showToast('تمت إضافة '+d.student.full_name);enterStudent(d.student,el('studentPicker').dataset.phone)}catch(err){setError('addError',err.message)}});

// ===== صفحة الطالب: المواد بوكسات، والضغط على المادة بيعرض امتحاناتها =====
(function () {
const st = document.createElement('style');
st.textContent = '#subjectChips{display:none!important}'
+ '#myProgress:not(.sd-open){display:none!important}'
+ '.subj-grid{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}'
+ '.subj-tile{display:flex;flex-direction:column;align-items:flex-start;gap:10px;text-align:right;background:#fff;border:2px solid #e3edf4;border-radius:20px;padding:20px;font:inherit;cursor:pointer;transition:transform .15s,box-shadow .15s,border-color .15s;box-shadow:0 6px 18px rgba(18,63,96,.06)}'
+ '.subj-tile:hover,.subj-tile:focus-visible{transform:translateY(-3px);border-color:var(--c);box-shadow:0 14px 28px rgba(18,63,96,.12);outline:none}'
+ '.subj-ic{width:56px;height:56px;border-radius:16px;background:var(--bg);display:grid;place-items:center;font-size:28px}'
+ '.subj-tile b{font-size:19px;color:#123f60}.subj-meta{font-size:13px;color:#5b6b7a}'
+ '.subj-bar{width:100%;height:8px;border-radius:8px;background:#edf2f6;overflow:hidden}.subj-bar i{display:block;height:100%;border-radius:8px;background:var(--c)}'
+ '.subj-head{grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:4px}'
+ '.subj-head h3{margin:0;font-size:22px;color:#123f60;display:flex;align-items:center;gap:10px}'
+ '.subj-back{border:1px solid #d6e3ec;background:#fff;border-radius:12px;padding:10px 16px;font:inherit;font-weight:700;color:#123f60;cursor:pointer}'
+ '.exam-done{display:inline-flex;align-items:center;gap:6px;background:#e8f7ef;color:#0c7a45;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700}'
+ '.prog-toggle{border:1px solid #d6e3ec;background:#fff;border-radius:12px;padding:10px 16px;font:inherit;font-weight:700;color:#123f60;cursor:pointer}'
+ '@media(max-width:520px){.subj-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.subj-tile{padding:16px}.subj-ic{width:48px;height:48px;font-size:24px}.subj-tile b{font-size:16px}}';
document.head.append(st);

// زر «تقدّمي ونتائجي» بدل ما تكون لوحة التقدّم مفتوحة دايماً
const actions = document.querySelector('#dashboard .dash-actions');
if (actions) {
const t = document.createElement('button'); t.type = 'button'; t.className = 'prog-toggle'; t.textContent = '📊 تقدّمي ونتائجي';
t.addEventListener('click', () => { const box = document.getElementById('myProgress'); if (!box) return; const open = box.classList.toggle('sd-open'); t.textContent = open ? '✕ إخفاء التقدّم' : '📊 تقدّمي ونتائجي'; if (open) box.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
actions.prepend(t);
}
})();

const SUBJ_LOOK = [['التربية الرياضية', '⚽', '#2e9b4f', '#eaf8ee'], ['عرب', '📖', '#e8457a', '#fff0f4'], ['رياض', '🔢', '#2f78e0', '#eef4ff'], ['علوم', '🔬', '#14a76c', '#e9fbf3'], ['إنجليز', '🔤', '#6f42e0', '#f3eeff'], ['إسلام', '🕌', '#0f9fb3', '#e7f9fc'], ['اجتماع', '🌍', '#e08a12', '#fff5e6'], ['مهني', '🛠️', '#8d6e63', '#f6f0ed'], ['رقمي', '💻', '#0b8fd0', '#e8f6fd'], ['فني', '🎨', '#d1497f', '#fdeef4'], ['فيزياء', '⚡', '#d98a06', '#fff7e6'], ['كيمياء', '⚗️', '#0e9f75', '#e7faf3'], ['أحياء', '🧬', '#1f9d4c', '#ebfbf0'], ['تاريخ', '🏛️', '#a16207', '#fbf4e6'], ['جغراف', '🗺️', '#3a7d44', '#edf7ee']];
function subjLook(name) { for (const [k, ic, c, bg] of SUBJ_LOOK) if (String(name).includes(k)) return { ic, c, bg }; return { ic: '📘', c: '#1f86c6', bg: '#eef4ff' }; }
let studentResults = [], resultsAt = 0;
async function refreshStudentResults(force) {
if (!force && Date.now() - resultsAt < 20000) return;
try { const r = await fetch('/api/results', { cache: 'no-store', headers: apiHeaders }); studentResults = r.ok ? ((await r.json()).results || []) : []; resultsAt = Date.now(); } catch { studentResults = []; }
}
function bestByExam() { const m = {}; for (const r of studentResults) { const p = r.total ? Math.round(r.score / r.total * 100) : 0; if (!(r.exam in m) || p > m[r.exam].p) m[r.exam] = { p, s: r.score, t: r.total }; } return m; }

const renderExamsCards = renderExams;
renderExams = function () {
if (!backendReady) return renderExamsCards();
const grid = el('examGrid'); const sel = el('subjectSelect').value; const best = bestByExam();
if (!sel) {
grid.innerHTML = '';
const subjects = [...new Set(serverExams.map((x) => x.subject))];
if (!subjects.length) { grid.innerHTML = '<div class="empty-state">لا توجد امتحانات منشورة لصفّك بعد.</div>'; return; }
const wrap = document.createElement('div'); wrap.className = 'subj-grid';
subjects.forEach((name) => {
const exams = serverExams.filter((x) => x.subject === name); const done = exams.filter((x) => x.title in best).length; const L = subjLook(name);
const b = document.createElement('button'); b.type = 'button'; b.className = 'subj-tile'; b.style.setProperty('--c', L.c); b.style.setProperty('--bg', L.bg);
const ic = document.createElement('span'); ic.className = 'subj-ic'; ic.textContent = L.ic; ic.setAttribute('aria-hidden', 'true');
const t = document.createElement('b'); t.textContent = name;
const meta = document.createElement('span'); meta.className = 'subj-meta'; meta.textContent = `${exams.length} امتحانات` + (done ? ` · أنجزت ${done}` : '');
const bar = document.createElement('span'); bar.className = 'subj-bar'; const fill = document.createElement('i'); fill.style.width = (exams.length ? Math.round(done / exams.length * 100) : 0) + '%'; bar.append(fill);
b.append(ic, t, meta, bar);
b.addEventListener('click', () => { el('subjectSelect').value = name; renderSubjectChips(); renderExams(); el('examGrid').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
wrap.append(b);
});
grid.append(wrap);
return;
}
renderExamsCards();
const L = subjLook(sel);
const head = document.createElement('div'); head.className = 'subj-head';
const back = document.createElement('button'); back.type = 'button'; back.className = 'subj-back'; back.textContent = '→ كل المواد';
back.addEventListener('click', () => { el('subjectSelect').value = ''; renderSubjectChips(); renderExams(); el('dashboard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
const h = document.createElement('h3'); const hi = document.createElement('span'); hi.textContent = L.ic; hi.setAttribute('aria-hidden', 'true'); h.append(hi, document.createTextNode(sel));
head.append(back, h); grid.prepend(head);
grid.querySelectorAll('.exam-card').forEach((card) => {
const title = card.querySelector('h3')?.textContent; const r = best[title]; if (!r) return;
const tag = document.createElement('span'); tag.className = 'exam-done'; tag.textContent = `✓ علامتك ${r.s}/${r.t}`;
card.querySelector('.exam-meta')?.append(tag);
const btn = card.querySelector('button'); if (btn && !btn.disabled) btn.textContent = card.dataset.attemptsLeft === '1' ? 'أعد الحل (المحاولة الأخيرة)' : 'أعد الحل';
const last = studentResults.find((x) => x.exam === title && x.id); if (last && btn && !card.querySelector('.rv-card-btn')) { const rb = document.createElement('button'); rb.type = 'button'; rb.className = (btn.className || '') + ' rv-card-btn'; rb.textContent = '📋 راجع أخطاءك'; rb.style.cssText = 'margin-top:8px;background:#eef4f9;color:#0f3a5c;border:1px solid #d6e3ee'; rb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openAttemptReview(last.id); }); btn.after(rb); }
});
};

const loadServerExamsBase = loadServerExams;
loadServerExams = async function () { await refreshStudentResults(true); return loadServerExamsBase.apply(this, arguments); };
if (localStorage.getItem(profileStorageKey)) refreshStudentResults(true).then(() => { if (backendReady && serverExams.length) renderExams(); });

// ===== مراجعة الإجابات بعد كل امتحان، وتبقى محفوظة في حساب الطالب =====
(function () {
const css = document.createElement('style');
css.textContent = `
.rv-ov{position:fixed;inset:0;background:rgba(15,58,92,.55);z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}
.rv-box{background:#fff;border-radius:18px;max-width:720px;width:100%;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.25);direction:rtl;text-align:right}
.rv-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px}
.rv-top h3{margin:0 0 4px;font-size:1.15rem;color:#0f3a5c}
.rv-sub{color:#5b6b7a;font-size:.92rem}
.rv-x{border:0;background:#eef4f9;border-radius:10px;width:36px;height:36px;font-size:18px;cursor:pointer;flex:none}
.rv-tabs{display:flex;gap:8px;margin:10px 0 14px;flex-wrap:wrap}
.rv-tabs button{border:1px solid #d6e3ee;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer;font:inherit}
.rv-tabs button.on{background:#1f86c6;color:#fff;border-color:#1f86c6}
.rv-q{border:1px solid #e3ebf2;border-radius:14px;padding:14px;margin-bottom:12px}
.rv-q.bad{border-color:#f3c2c8;background:#fffafa}.rv-q.good{border-color:#c6ead3}
.rv-qh{font-weight:700;margin-bottom:8px;color:#0f3a5c;line-height:1.7}
.rv-opt{padding:8px 12px;border-radius:10px;margin:5px 0;background:#f6f9fc;border:1px solid transparent}
.rv-opt.ok{background:#e9f8ef;border-color:#38a169;color:#1d6b3c;font-weight:700}
.rv-opt.no{background:#fdecee;border-color:#e05263;color:#a3263a}
.rv-exp{margin-top:8px;padding:8px 12px;background:#f1f7fc;border-radius:10px;font-size:.93rem;color:#2c4a63}
.rv-hist{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid #e3ebf2;border-radius:12px;padding:10px 12px;margin-bottom:8px}
.rv-hist button{border:0;background:#1f86c6;color:#fff;border-radius:10px;padding:7px 14px;cursor:pointer;font:inherit;white-space:nowrap}
.rv-empty{text-align:center;color:#5b6b7a;padding:20px}
`;
document.head.append(css);
const H = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = (o) => { if (Array.isArray(o)) return o; try { const p = JSON.parse(o); return Array.isArray(p) ? p : []; } catch { return []; } };
const fmtDate = (d) => { try { return new Date(d).toLocaleDateString('ar-JO', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return ''; } };
function modal() {
const ov = document.createElement('div'); ov.className = 'rv-ov';
const box = document.createElement('div'); box.className = 'rv-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
ov.append(box);
const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
const onKey = (e) => { if (e.key === 'Escape') close(); };
ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
document.addEventListener('keydown', onKey);
document.body.append(ov);
box.close = close;
return box;
}
window.openAttemptReview = async function (id) {
const box = modal(); box.innerHTML = '<div class="rv-empty">جارٍ تحميل المراجعة…</div>';
let data;
try { const r = await fetch('/api/attempts/' + encodeURIComponent(id), { cache: 'no-store', headers: apiHeaders }); data = await r.json(); if (!r.ok) throw new Error(data.error || 'تعذّر تحميل المراجعة.'); }
catch (e) { box.innerHTML = '<div class="rv-empty">' + H(e.message || 'تعذّر تحميل المراجعة.') + '</div>'; return; }
const a = data.attempt, items = (data.items || []).map((q, i) => ({ ...q, n: i + 1 }));
const wrong = items.filter((x) => !x.is_correct).length;
let mode = wrong ? 'wrong' : 'all';
const draw = () => {
const list = items.filter((x) => mode === 'all' || !x.is_correct);
const qs = list.map((q) => {
const o = opts(q.options), ci = Number(q.correct_index), si = Number(q.selected_index);
const ol = o.map((t, i) => '<div class="rv-opt ' + (i === ci ? 'ok' : (i === si ? 'no' : '')) + '">' + (i === ci ? '✓ ' : (i === si ? '✗ ' : '')) + H(t) + (i === si ? ' <small>(إجابتك)</small>' : '') + '</div>').join('');
return '<div class="rv-q ' + (q.is_correct ? 'good' : 'bad') + '"><div class="rv-qh">' + (q.is_correct ? '✅' : '❌') + ' السؤال ' + q.n + ': ' + H(q.prompt) + '</div>' + ol + (q.explanation ? '<div class="rv-exp">💡 ' + H(q.explanation) + '</div>' : '') + '</div>';
}).join('');
box.innerHTML = '<div class="rv-top"><div><h3>📋 مراجعة: ' + H(a.exam) + '</h3><div class="rv-sub">' + H(a.subject) + ' · علامتك ' + H(a.score) + '/' + H(a.total) + ' · ' + H(fmtDate(a.completed_at)) + '</div></div><button class="rv-x" type="button" aria-label="إغلاق">✕</button></div>'
+ '<div class="rv-tabs"><button type="button" data-m="wrong" class="' + (mode === 'wrong' ? 'on' : '') + '">❌ أخطائي (' + wrong + ')</button><button type="button" data-m="all" class="' + (mode === 'all' ? 'on' : '') + '">كل الأسئلة (' + items.length + ')</button></div>'
+ (qs || '<div class="rv-empty">🎉 لا توجد أخطاء في هذا الامتحان. أحسنت!</div>');
box.querySelector('.rv-x').onclick = box.close;
box.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { mode = b.dataset.m; draw(); box.parentNode.scrollTop = 0; }; });
};
draw();
};
window.openAttemptHistory = async function () {
const box = modal(); box.innerHTML = '<div class="rv-empty">جارٍ التحميل…</div>';
await refreshStudentResults(true);
const rs = studentResults.filter((r) => r.id);
box.innerHTML = '<div class="rv-top"><div><h3>📋 امتحاناتي السابقة</h3><div class="rv-sub">اختر أي امتحان لمراجعة إجاباتك وأخطائك.</div></div><button class="rv-x" type="button" aria-label="إغلاق">✕</button></div>'
+ (rs.length ? rs.map((r) => '<div class="rv-hist"><div><b>' + H(r.exam) + '</b><div class="rv-sub">' + H(r.subject) + ' · ' + H(r.score) + '/' + H(r.total) + ' · ' + H(fmtDate(r.completed_at)) + '</div></div><button type="button" data-id="' + H(r.id) + '">راجع</button></div>').join('') : '<div class="rv-empty">لم تحلّ أي امتحان بعد.</div>');
box.querySelector('.rv-x').onclick = box.close;
box.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { box.close(); openAttemptReview(b.dataset.id); }; });
};
const acts = document.querySelector('#dashboard .dash-actions');
if (acts && !document.getElementById('historyBtn')) {
const hb = document.createElement('button'); hb.type = 'button'; hb.id = 'historyBtn';
const ref = document.getElementById('switchStudentBtn'); if (ref) hb.className = ref.className;
hb.textContent = '📋 امتحاناتي وأخطائي'; hb.addEventListener('click', () => openAttemptHistory());
acts.prepend(hb);
}
})();
