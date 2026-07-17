
import './style.css'
import { supabase } from './supabase'

const app = document.querySelector('#app')
let session = null
let activeView = 'dashboard'
let state = { projects: [], expenses: [], payroll: [], equipment: [], settings: null }
let channel = null

const toman = n => new Intl.NumberFormat('fa-IR').format(Math.round(Number(n)||0)) + ' تومان'
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]))
const uid = () => session.user.id
const toast = msg => { const e=document.querySelector('#toast'); if(!e)return; e.textContent=msg;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2200) }

function loginTemplate(){
  return `<section class="login"><div class="login-card">
    <div class="logo">M</div><h1 style="margin-top:18px">MONOMI OS</h1>
    <p class="muted">ورود به سیستم آنلاین و مشترک مونومی</p>
    <form id="loginForm">
      <label>ایمیل<input name="email" type="email" required></label>
      <label>رمز عبور<input name="password" type="password" minlength="6" required></label>
      <button class="primary">ورود</button>
    </form>
    <button id="signupBtn" class="ghost" style="width:100%;margin-top:10px">ساخت حساب اولیه</button>
    <p class="muted" style="font-size:11px;margin-top:15px">برای محمد و عرشیا حساب جداگانه ساخته می‌شود، اما داده‌های Workspace مشترک است.</p>
  </div></section><div id="toast" class="toast"></div>`
}

function shellTemplate(){
  return `<div class="shell">
    <aside class="side">
      <div class="brand"><div class="logo">M</div><div><strong>MONOMI OS</strong><small>Online Workspace</small></div></div>
      <nav>
        ${[['dashboard','داشبورد'],['projects','پروژه‌ها'],['expenses','هزینه‌ها'],['payroll','دستمزدها'],['equipment','تجهیزات'],['settings','تنظیمات']].map(([id,n])=>`<button class="nav ${id===activeView?'active':''}" data-view="${id}">${n}</button>`).join('')}
      </nav>
      <div class="side-bottom"><span class="online">● متصل و همگام</span><button id="logout" class="ghost">خروج</button></div>
    </aside>
    <main class="main">
      <header class="top"><div><h2 id="title"></h2><p>تغییرات به‌صورت لحظه‌ای برای اعضای مونومی نمایش داده می‌شود.</p></div><button id="quickAdd" class="primary">+ ثبت پروژه</button></header>
      <section id="dashboard" class="view"></section>
      <section id="projects" class="view"></section>
      <section id="expenses" class="view"></section>
      <section id="payroll" class="view"></section>
      <section id="equipment" class="view"></section>
      <section id="settings" class="view"></section>
    </main>
  </div><div id="modal" class="modal hidden"><div class="modal-card"><div class="modal-head"><h3 id="modalTitle"></h3><button id="modalClose" class="ghost">بستن</button></div><form id="modalForm" class="form"></form></div></div><div id="toast" class="toast"></div>`
}

async function loadAll(){
  const [projects,expenses,payroll,equipment,settings] = await Promise.all([
    supabase.from('projects').select('*').order('created_at',{ascending:false}),
    supabase.from('expenses').select('*').order('created_at',{ascending:false}),
    supabase.from('payroll').select('*').order('created_at',{ascending:false}),
    supabase.from('equipment').select('*').order('created_at',{ascending:false}),
    supabase.from('workspace_settings').select('*').limit(1).maybeSingle()
  ])
  for (const r of [projects,expenses,payroll,equipment,settings]) if(r.error) throw r.error
  state={projects:projects.data||[],expenses:expenses.data||[],payroll:payroll.data||[],equipment:equipment.data||[],settings:settings.data||{monomi_share:25,equipment_fund:50,office_fund:20,growth_fund:15,emergency_fund:15}}
  renderViews()
}

function metrics(p){
  const exp=state.expenses.filter(x=>x.project_code===p.code).reduce((a,x)=>a+Number(x.amount||0),0)
  const profit=Number(p.contract_amount||0)-exp
  const monomi=Math.max(0,profit*Number(state.settings.monomi_share||25)/100)
  return {exp,profit,monomi,receivable:Math.max(0,Number(p.contract_amount||0)-Number(p.received_amount||0))}
}
function totals(){return state.projects.reduce((a,p)=>{const m=metrics(p);a.contract+=Number(p.contract_amount||0);a.received+=Number(p.received_amount||0);a.receivable+=m.receivable;a.monomi+=m.monomi;return a},{contract:0,received:0,receivable:0,monomi:0})}

function renderViews(){
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'))
  document.querySelector(`#${activeView}`).classList.add('active')
  document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===activeView))
  const names={dashboard:'داشبورد مالی',projects:'پروژه‌ها',expenses:'هزینه‌ها',payroll:'تقسیم دستمزد',equipment:'تجهیزات',settings:'تنظیمات'}
  document.querySelector('#title').textContent=names[activeView]
  renderDashboard();renderProjects();renderExpenses();renderPayroll();renderEquipment();renderSettings()
}
function renderDashboard(){
  const t=totals()
  document.querySelector('#dashboard').innerHTML=`<div class="stats">
    <div class="stat"><span>کل قراردادها</span><strong>${toman(t.contract)}</strong></div>
    <div class="stat"><span>کل دریافتی</span><strong>${toman(t.received)}</strong></div>
    <div class="stat"><span>مطالبات</span><strong>${toman(t.receivable)}</strong></div>
    <div class="stat"><span>سهم مونومی</span><strong>${toman(t.monomi)}</strong></div>
  </div><div class="panel"><h3>آخرین پروژه‌ها</h3>${projectTable(state.projects.slice(0,6),false)}</div>`
}
function projectTable(rows,actions=true){return rows.length?`<table><thead><tr><th>کد</th><th>پروژه</th><th>مشتری</th><th>قرارداد</th><th>مطالبات</th><th>سهم مونومی</th><th>وضعیت</th>${actions?'<th></th>':''}</tr></thead><tbody>${rows.map(p=>{const m=metrics(p);return `<tr><td>${esc(p.code)}</td><td>${esc(p.name)}</td><td>${esc(p.client)}</td><td>${toman(p.contract_amount)}</td><td>${toman(m.receivable)}</td><td>${toman(m.monomi)}</td><td><span class="badge">${esc(p.status)}</span></td>${actions?`<td><button class="danger" data-delete="projects" data-id="${p.id}">حذف</button></td>`:''}</tr>`}).join('')}</tbody></table>`:'<p class="muted">هنوز موردی ثبت نشده است.</p>'}
function renderProjects(){document.querySelector('#projects').innerHTML=`<div class="actions"><span></span><button class="primary" data-add="project">+ پروژه جدید</button></div><div class="panel">${projectTable(state.projects)}</div>`}
function renderExpenses(){document.querySelector('#expenses').innerHTML=`<div class="actions"><span></span><button class="primary" data-add="expense">+ هزینه جدید</button></div><div class="panel">${state.expenses.length?`<table><thead><tr><th>پروژه</th><th>شرح</th><th>دسته</th><th>مبلغ</th><th>پرداخت‌کننده</th><th></th></tr></thead><tbody>${state.expenses.map(x=>`<tr><td>${esc(x.project_code)}</td><td>${esc(x.title)}</td><td>${esc(x.category)}</td><td>${toman(x.amount)}</td><td>${esc(x.payer)}</td><td><button class="danger" data-delete="expenses" data-id="${x.id}">حذف</button></td></tr>`).join('')}</tbody></table>`:'<p class="muted">هزینه‌ای ثبت نشده است.</p>'}</div>`}
function renderPayroll(){document.querySelector('#payroll').innerHTML=`<div class="actions"><span></span><button class="primary" data-add="payroll">+ دستمزد جدید</button></div><div class="panel">${state.payroll.length?`<table><thead><tr><th>پروژه</th><th>فرد</th><th>نقش</th><th>دستمزد</th><th>پرداخت‌شده</th><th>مانده</th><th></th></tr></thead><tbody>${state.payroll.map(x=>`<tr><td>${esc(x.project_code)}</td><td>${esc(x.person)}</td><td>${esc(x.role)}</td><td>${toman(x.amount)}</td><td>${toman(x.paid)}</td><td>${toman(Number(x.amount)-Number(x.paid))}</td><td><button class="danger" data-delete="payroll" data-id="${x.id}">حذف</button></td></tr>`).join('')}</tbody></table>`:'<p class="muted">دستمزدی ثبت نشده است.</p>'}</div>`}
function renderEquipment(){document.querySelector('#equipment').innerHTML=`<div class="actions"><span></span><button class="primary" data-add="equipment">+ تجهیز جدید</button></div><div class="panel">${state.equipment.length?`<table><thead><tr><th>کد</th><th>تجهیز</th><th>دسته</th><th>مالک</th><th>ارزش</th><th>وضعیت</th><th></th></tr></thead><tbody>${state.equipment.map(x=>`<tr><td>${esc(x.code)}</td><td>${esc(x.name)}</td><td>${esc(x.category)}</td><td>${esc(x.owner)}</td><td>${toman(x.current_value)}</td><td>${esc(x.status)}</td><td><button class="danger" data-delete="equipment" data-id="${x.id}">حذف</button></td></tr>`).join('')}</tbody></table>`:'<p class="muted">تجهیزی ثبت نشده است.</p>'}</div>`}
function renderSettings(){const s=state.settings;document.querySelector('#settings').innerHTML=`<div class="panel"><h3>تنظیمات مالی مشترک</h3><form id="settingsForm" class="form">
${[['monomi_share','سهم مونومی'],['equipment_fund','صندوق تجهیزات'],['office_fund','هزینه دفتر'],['growth_fund','تبلیغات و توسعه'],['emergency_fund','ذخیره اضطراری']].map(([k,n])=>`<label>${n}<input name="${k}" type="number" value="${s[k]}" min="0" max="100"></label>`).join('')}<button class="primary">ذخیره تنظیمات</button></form></div>`}

const formConfigs={
 project:{title:'ثبت پروژه',table:'projects',fields:[['code','کد پروژه','text'],['name','نام پروژه','text'],['client','مشتری','text'],['contract_amount','مبلغ قرارداد','number'],['received_amount','دریافتی','number'],['manager','مسئول','select',['محمد','عرشیا','محمد و عرشیا']],['status','وضعیت','select',['در مذاکره','در حال انجام','منتظر تایید','تحویل شده','تسویه شده','لغو شده']]]},
 expense:{title:'ثبت هزینه',table:'expenses',fields:[['project_code','کد پروژه','text'],['title','شرح','text'],['category','دسته','select',['رفت‌وآمد','غذا','لوکیشن','بازیگر','دستیار','اجاره تجهیزات','تعمیرات','هزینه دفتر','سایر']],['amount','مبلغ','number'],['payer','پرداخت‌کننده','select',['محمد','عرشیا','مونومی']]]},
 payroll:{title:'ثبت دستمزد',table:'payroll',fields:[['project_code','کد پروژه','text'],['person','فرد','select',['محمد','عرشیا','نیروی دیگر']],['role','نقش','select',['مدیریت مشتری','سناریونویسی','فیلم‌برداری','نورپردازی','صدابرداری','تدوین','اصلاحات','طراحی کاور','سایر']],['amount','دستمزد','number'],['paid','پرداخت‌شده','number']]},
 equipment:{title:'ثبت تجهیز',table:'equipment',fields:[['code','کد تجهیز','text'],['name','نام تجهیز','text'],['category','دسته','text'],['owner','مالک','select',['مونومی','محمد','عرشیا','مشترک']],['current_value','ارزش فعلی','number'],['status','وضعیت','select',['سالم','نیاز به بررسی','در تعمیر','خراب','فروخته شده']]]}
}
function openModal(type){
  const c=formConfigs[type];document.querySelector('#modalTitle').textContent=c.title
  document.querySelector('#modalForm').innerHTML=c.fields.map(([k,n,t,opts])=>`<label>${n}${t==='select'?`<select name="${k}">${opts.map(o=>`<option>${o}</option>`).join('')}</select>`:`<input name="${k}" type="${t}" required>`}</label>`).join('')+'<button class="primary">ذخیره</button>'
  document.querySelector('#modal').classList.remove('hidden')
  document.querySelector('#modalForm').onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.created_by=uid();for(const k of ['contract_amount','received_amount','amount','paid','current_value'])if(k in data)data[k]=Number(data[k]||0);data.workspace_id=state.settings.workspace_id;const {error}=await supabase.from(c.table).insert(data);if(error)return toast(error.message);document.querySelector('#modal').classList.add('hidden');toast('ذخیره شد')}
}
async function remove(table,id){if(!confirm('حذف شود؟'))return;const {error}=await supabase.from(table).delete().eq('id',id);if(error)toast(error.message)}

function bindApp(){
  document.addEventListener('click',async e=>{
    const nav=e.target.closest('[data-view]');if(nav){activeView=nav.dataset.view;renderViews()}
    const add=e.target.closest('[data-add]');if(add)openModal(add.dataset.add)
    const del=e.target.closest('[data-delete]');if(del)remove(del.dataset.delete,del.dataset.id)
  })
  document.querySelector('#quickAdd').onclick=()=>openModal('project')
  document.querySelector('#modalClose').onclick=()=>document.querySelector('#modal').classList.add('hidden')
  document.querySelector('#logout').onclick=()=>supabase.auth.signOut()
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='settingsForm')return
    e.preventDefault();const d=Object.fromEntries(new FormData(e.target));Object.keys(d).forEach(k=>d[k]=Number(d[k]))
    if(d.equipment_fund+d.office_fund+d.growth_fund+d.emergency_fund!==100)return toast('جمع صندوق‌ها باید ۱۰۰٪ باشد')
    const payload={...d,workspace_id:state.settings.workspace_id,updated_by:uid()}
    const {error}=await supabase.from('workspace_settings').update(payload).eq('id',state.settings.id)
    if(error)toast(error.message);else toast('تنظیمات ذخیره شد')
  })
}
function subscribeRealtime(){
  if(channel)supabase.removeChannel(channel)
  channel=supabase.channel('monomi-live')
  ;['projects','expenses','payroll','equipment','workspace_settings'].forEach(table=>{
    channel.on('postgres_changes',{event:'*',schema:'public',table},()=>loadAll().catch(e=>toast(e.message)))
  })
  channel.subscribe()
}

async function render(){
  const {data}=await supabase.auth.getSession();session=data.session
  if(!session){
    app.innerHTML=loginTemplate()
    document.querySelector('#loginForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));const {error}=await supabase.auth.signInWithPassword(d);if(error)toast(error.message)}
    document.querySelector('#signupBtn').onclick=async()=>{const f=document.querySelector('#loginForm');const d=Object.fromEntries(new FormData(f));if(!d.email||!d.password)return toast('ایمیل و رمز را وارد کن');const {error}=await supabase.auth.signUp(d);if(error)toast(error.message);else toast('حساب ساخته شد؛ ایمیل را تایید کن')}
    return
  }
  app.innerHTML=shellTemplate();bindApp()
  try{await loadAll();subscribeRealtime()}catch(e){toast(e.message)}
}
supabase.auth.onAuthStateChange((_event,newSession)=>{session=newSession;render()})
render()
