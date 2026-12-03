import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, CalendarDays, Car, Check, Clock3, Coffee, Coins, Edit2, Film, GraduationCap, HeartPulse, Home, Package, PiggyBank, Play, Plus, Settings, ShoppingBag, SlidersHorizontal, Square, Tag, Trash2, TrendingUp, Volume2, VolumeX, Wallet, X, Zap } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './App.css';
import splashArtwork from './assets/splash-wallet.webp';
import packageInfo from '../package.json';
import { currentTimeZone, dismissDeliveredReminder, formatNextReminder, getReminderRuntimeStatus, initializeReminderNotifications, isNativeNotificationPlatform, loadReminderPreferences, persistReminderPreferences, previewRingtone, requestNotificationPermission, RINGTONES, scheduleSnooze, sendTestNotification, stopRingtonePreview, syncReminderSchedule } from './reminders';

const CURRENCIES = [{code:'BDT',symbol:'৳',name:'Bangladeshi Taka'},{code:'USD',symbol:'$',name:'US Dollar'},{code:'EUR',symbol:'€',name:'Euro'},{code:'GBP',symbol:'£',name:'British Pound'},{code:'JPY',symbol:'¥',name:'Japanese Yen'}];
const BASE_CATEGORIES = [
  {id:'food',name:'Food & Drinks',icon:Coffee,color:'#ef4770'},{id:'transport',name:'Transport',icon:Car,color:'#1687f8'},
  {id:'shopping',name:'Shopping',icon:ShoppingBag,color:'#12ae72'},{id:'entertainment',name:'Entertainment',icon:Film,color:'#8b5cf6'},
  {id:'housing',name:'Rent & Housing',icon:Home,color:'#f08a24'},{id:'utilities',name:'Utilities',icon:Zap,color:'#19a89d'},
  {id:'health',name:'Health & Medical',icon:HeartPulse,color:'#e5484d'},{id:'education',name:'Education',icon:GraduationCap,color:'#667eea'},
  {id:'savings',name:'Savings',icon:PiggyBank,color:'#20a060'},{id:'other',name:'Other',icon:Package,color:'#64748b'}
];
const pad=v=>String(v).padStart(2,'0');
const dateKey=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const monthKey=d=>dateKey(d).slice(0,7);
const parseDate=v=>new Date(`${v}T12:00:00`);
const addDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const money=v=>Number(v||0).toLocaleString(undefined,{maximumFractionDigits:2});
const monthName=v=>parseDate(`${v}-01`).toLocaleDateString(undefined,{month:'long',year:'numeric'});
const dayCount=(a,b)=>Math.max(1,Math.round((parseDate(b)-parseDate(a))/86400000)+1);
const presetRange=p=>{const t=new Date();if(p==='today')return{from:dateKey(t),to:dateKey(t)};if(p==='week'){const o=(t.getDay()+6)%7;return{from:dateKey(addDays(t,-o)),to:dateKey(t)}}if(p==='lastMonth')return{from:dateKey(new Date(t.getFullYear(),t.getMonth()-1,1)),to:dateKey(new Date(t.getFullYear(),t.getMonth(),0))};return{from:dateKey(new Date(t.getFullYear(),t.getMonth(),1)),to:dateKey(new Date(t.getFullYear(),t.getMonth()+1,0))}};
const monthsBetween=(a,b)=>{const s=parseDate(a),e=parseDate(b),c=new Date(s.getFullYear(),s.getMonth(),1),out=[];while(c<=e){out.push(monthKey(c));c.setMonth(c.getMonth()+1)}return out};

function App(){
  const [showSplash,setShowSplash]=useState(true);
  const [expenses,setExpenses]=useState(()=>JSON.parse(localStorage.getItem('expenses')||'[]'));
  const [budgets,setBudgets]=useState(()=>{const s=localStorage.getItem('monthlyBudgets');if(s)return JSON.parse(s);const old=Number(localStorage.getItem('initialBalance')||0);return old?{[monthKey(new Date())]:old}:{}});
  const [currency,setCurrency]=useState(()=>localStorage.getItem('onboardingCompleted')==='true'?JSON.parse(localStorage.getItem('currency')||JSON.stringify(CURRENCIES[0])):CURRENCIES[0]);
  const [name,setName]=useState(()=>localStorage.getItem('userName')||'');
  const [avatar,setAvatar]=useState(()=>localStorage.getItem('userAvatar')||'');
  const [customCats,setCustomCats]=useState(()=>JSON.parse(localStorage.getItem('customCategories')||'[]'));
  const [reminderPrefs,setReminderPrefs]=useState(loadReminderPreferences);
  const [reminderStatus,setReminderStatus]=useState({permission:'checking',next:null,native:isNativeNotificationPlatform()});
  const [onboarding,setOnboarding]=useState(()=>localStorage.getItem('onboardingCompleted')!=='true');
  const [tab,setTab]=useState('home'),[filtersOpen,setFiltersOpen]=useState(false),[settingsOpen,setSettingsOpen]=useState(false),[reminderOpen,setReminderOpen]=useState(false),[expenseOpen,setExpenseOpen]=useState(false),[budgetOpen,setBudgetOpen]=useState(false);
  const [editingId,setEditingId]=useState(null),[preset,setPreset]=useState('month'),[range,setRange]=useState(()=>presetRange('month')),[customRange,setCustomRange]=useState(()=>presetRange('month'));
  const [form,setForm]=useState({title:'',amount:'',category:'other',date:dateKey(new Date())});
  const expensesRef=useRef(expenses),reminderPrefsRef=useRef(reminderPrefs);
  const categories=useMemo(()=>[...BASE_CATEGORIES,...customCats.map(c=>({...c,icon:Package}))],[customCats]);
  useEffect(()=>{expensesRef.current=expenses;reminderPrefsRef.current=reminderPrefs},[expenses,reminderPrefs]);
  useEffect(()=>localStorage.setItem('expenses',JSON.stringify(expenses)),[expenses]);
  useEffect(()=>localStorage.setItem('monthlyBudgets',JSON.stringify(budgets)),[budgets]);
  useEffect(()=>localStorage.setItem('currency',JSON.stringify(currency)),[currency]);
  useEffect(()=>localStorage.setItem('userName',name),[name]);
  useEffect(()=>localStorage.setItem('userAvatar',avatar),[avatar]);
  useEffect(()=>localStorage.setItem('customCategories',JSON.stringify(customCats)),[customCats]);
  useEffect(()=>{const timer=window.setTimeout(()=>setShowSplash(false),1800);return()=>window.clearTimeout(timer)},[]);
  useEffect(()=>{let disposed=false,handle;const refresh=async()=>{if(document.visibilityState==='visible'){const prefs=loadReminderPreferences();const status=await syncReminderSchedule(prefs,expensesRef.current);if(!disposed)setReminderStatus(status)}};initializeReminderNotifications(async event=>{await dismissDeliveredReminder(event.notification?.id);if(event.actionId==='snooze'){await scheduleSnooze(reminderPrefsRef.current);setReminderStatus(await getReminderRuntimeStatus());return}if(event.actionId==='dismiss')return;const today=dateKey(new Date());setTab('home');setFiltersOpen(false);setSettingsOpen(false);setReminderOpen(false);setBudgetOpen(false);setEditingId(null);setForm({title:'',amount:'',category:'other',date:today});setExpenseOpen(true)}).then(value=>{if(disposed)value?.remove();else handle=value}).catch(()=>{});getReminderRuntimeStatus().then(status=>!disposed&&setReminderStatus(status));document.addEventListener('visibilitychange',refresh);return()=>{disposed=true;handle?.remove();document.removeEventListener('visibilitychange',refresh)}},[]);
  useEffect(()=>{let active=true;syncReminderSchedule(reminderPrefs,expenses).then(status=>active&&setReminderStatus(status)).catch(()=>{});return()=>{active=false}},[reminderPrefs,expenses]);
  const filtered=useMemo(()=>expenses.filter(e=>e.date>=range.from&&e.date<=range.to),[expenses,range]);
  const spent=useMemo(()=>filtered.reduce((s,e)=>s+Number(e.amount||0),0),[filtered]);
  const months=useMemo(()=>monthsBetween(range.from,range.to),[range]);
  const budget=useMemo(()=>months.reduce((s,m)=>s+Number(budgets[m]||0),0),[months,budgets]);
  const balance=budget-spent,average=spent/dayCount(range.from,range.to);
  const catData=useMemo(()=>categories.map(c=>{const value=filtered.filter(e=>e.category===c.id).reduce((s,e)=>s+Number(e.amount||0),0);return{...c,value,percentage:spent?value/spent*100:0}}).filter(c=>c.value).sort((a,b)=>b.value-a.value),[categories,filtered,spent]);
  const trend=useMemo(()=>{if(range.from.slice(0,7)===range.to.slice(0,7)){const daily=new Map();filtered.forEach(e=>daily.set(e.date,(daily.get(e.date)||0)+Number(e.amount||0)));return [...daily.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({label:String(parseDate(date).getDate()),value}))}return months.map(m=>({label:parseDate(`${m}-01`).toLocaleDateString(undefined,{month:'short'}),value:filtered.filter(e=>e.date.startsWith(m)).reduce((s,e)=>s+Number(e.amount||0),0)})).filter(item=>item.value>0)},[filtered,range,months]);
  const rangeLabel=useMemo(()=>range.from.slice(0,7)===range.to.slice(0,7)&&range.from.endsWith('-01')?monthName(range.from.slice(0,7)):`${parseDate(range.from).toLocaleDateString(undefined,{month:'short',day:'numeric'})} – ${parseDate(range.to).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}`,[range]);
  const choosePreset=p=>{setPreset(p);if(p!=='custom')setRange(presetRange(p))};
  const applyCustom=()=>{if(customRange.from&&customRange.to&&customRange.from<=customRange.to){setRange(customRange);setPreset('custom');setFiltersOpen(false)}};
  const reset=()=>{const r=presetRange('month');setRange(r);setCustomRange(r);setPreset('month');setFiltersOpen(false)};
  const addExpense=()=>{const t=dateKey(new Date());setEditingId(null);setForm({title:'',amount:'',category:'other',date:t>=range.from&&t<=range.to?t:range.from});setExpenseOpen(true)};
  const editExpense=e=>{setEditingId(e.id);setForm({title:e.title,amount:e.amount,category:e.category,date:e.date});setExpenseOpen(true)};
  const saveExpense=e=>{e.preventDefault();const fallback=categories.find(c=>c.id===form.category)?.name||'Expense';const next={...form,title:form.title.trim()||fallback,amount:Number(form.amount)};setExpenses(v=>editingId?v.map(x=>x.id===editingId?{...next,id:editingId}:x):[...v,{...next,id:Date.now()}]);setExpenseOpen(false)};
  const removeExpense=id=>{setExpenses(v=>v.filter(e=>e.id!==id));if(editingId===id)setExpenseOpen(false)};
  const addCategory=n=>{const clean=n.trim();if(!clean)return null;const old=categories.find(c=>c.name.toLowerCase()===clean.toLowerCase());if(old)return old.id;const id=`custom-${Date.now()}`;setCustomCats(v=>[...v,{id,name:clean,color:'#64748b'}]);return id};
  const saveReminder=useCallback(async preferences=>{const saved={...preferences,includeToday:dateKey(new Date())};persistReminderPreferences(saved);setReminderPrefs(saved);const status=await syncReminderSchedule(saved,expenses,{requestPermission:saved.enabled});setReminderStatus(status);return status},[expenses]);
  const grantReminderPermission=async()=>{await requestNotificationPermission();const status=await syncReminderSchedule(reminderPrefsRef.current,expensesRef.current);setReminderStatus(status);return status};
  const openReminderSettings=async()=>{try{let status=await getReminderRuntimeStatus();if(status.permission!=='granted'){await requestNotificationPermission();status=await getReminderRuntimeStatus()}setReminderStatus(status);if(status.permission==='granted')setReminderOpen(true)}catch{setReminderOpen(false)}};
  return <><OpeningSplash visible={showSplash}/><main className="app-shell">
    <Header name={name} avatar={avatar} setAvatar={setAvatar} reminderEnabled={reminderPrefs.enabled} onReminder={openReminderSettings} onSettings={()=>setSettingsOpen(true)}/>
    <button className="range-selector" onClick={()=>setFiltersOpen(true)}><CalendarDays size={20}/><span>{rangeLabel}</span><SlidersHorizontal size={18}/></button>
    {tab==='home'?<HomeView budget={budget} spent={spent} balance={balance} currency={currency} trend={trend} catData={catData} transactions={filtered} categories={categories} onEditBudget={()=>setBudgetOpen(true)} onEdit={editExpense} onDelete={removeExpense}/>:<ReportsView budget={budget} spent={spent} balance={balance} average={average} currency={currency} trend={trend} catData={catData} transactions={filtered} categories={categories} onEdit={editExpense} onDelete={removeExpense}/>} 
    {filtersOpen&&<FilterModal preset={preset} choose={choosePreset} range={customRange} setRange={setCustomRange} apply={preset==='custom'?applyCustom:()=>setFiltersOpen(false)} reset={reset} close={()=>setFiltersOpen(false)}/>} 
    {expenseOpen&&<ExpenseModal editingId={editingId} form={form} setForm={setForm} save={saveExpense} close={()=>setExpenseOpen(false)} remove={removeExpense} currency={currency} categories={categories} addCategory={addCategory}/>} 
    {budgetOpen&&<BudgetModal month={range.from.slice(0,7)} value={budgets[range.from.slice(0,7)]||0} currency={currency} close={()=>setBudgetOpen(false)} save={v=>{setBudgets(x=>({...x,[range.from.slice(0,7)]:v}));setBudgetOpen(false)}}/>}
    {reminderOpen&&<ReminderModal preferences={reminderPrefs} status={reminderStatus} expenses={expenses} onSave={saveReminder} onPermission={grantReminderPermission} onStatus={setReminderStatus} close={()=>setReminderOpen(false)}/>} 
    {settingsOpen&&<SettingsModal name={name} setName={setName} currency={currency} setCurrency={setCurrency} close={()=>setSettingsOpen(false)}/>} 
    {onboarding&&<OnboardingModal complete={(n,c)=>{setName(n);setCurrency(c);localStorage.setItem('onboardingCompleted','true');setOnboarding(false)}}/>}
  </main>{!filtersOpen&&!settingsOpen&&!reminderOpen&&!expenseOpen&&!budgetOpen&&!onboarding&&<BottomNav tab={tab} setTab={setTab} onAdd={addExpense}/>}</>;
}

const OpeningSplash=({visible})=>visible?<div className="opening-splash" role="status" aria-label="Opening Expense Tracker"><img src={splashArtwork} alt=""/><div className="splash-flash"/><div className="splash-brand"><strong>Expense Tracker</strong><span>Track smarter. Spend better.</span></div><small className="splash-version">Version {packageInfo.version}</small></div>:null;
const Header=({name,avatar,setAvatar,reminderEnabled,onReminder,onSettings})=>{const ref=useRef(null),display=name||'Your Name',initials=display.split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase(),h=new Date().getHours(),g=h<12?'Good morning':h<18?'Good afternoon':'Good evening';return <header className="profile-header"><button className="avatar-button" onClick={()=>ref.current?.click()}>{avatar?<img src={avatar} alt=""/>:initials}</button><input ref={ref} hidden type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f?.type.startsWith('image/')){const r=new FileReader();r.onload=()=>setAvatar(String(r.result||''));r.readAsDataURL(f)}}}/><div className="profile-copy"><span>{g},</span><strong>{display}</strong></div><div className="header-actions"><button onClick={onReminder} aria-label="Daily reminder settings"><Bell size={21}/>{reminderEnabled&&<i/>}</button><button onClick={onSettings} aria-label="Settings"><Settings size={21}/></button></div></header>};
const Stat=({label,value,icon,tone,edit})=><div className={`summary-stat ${tone} ${edit?'editable':''}`} onClick={edit} role={edit?'button':undefined} tabIndex={edit?0:undefined} onKeyDown={event=>edit&&event.key==='Enter'&&edit()}><span className="stat-icon">{React.createElement(icon,{size:19})}</span><div className="stat-copy"><small>{label}</small><strong className={tone==='danger'?'danger-text':''}>{value}</strong></div></div>;
const Trend=({data,currency})=><div className="trend-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{top:24,right:6,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="#dce7f5" strokeDasharray="5 5"/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval={0}/><YAxis tickLine={false} axisLine={false} fontSize={10} width={34} domain={[0,max=>max?Math.ceil(max*1.2):1]} tickFormatter={v=>v>=1000?`${Math.round(v/1000)}K`:v}/><Tooltip formatter={v=>[`${currency.symbol}${money(v)}`,'Spent']}/><Bar dataKey="value" radius={[6,6,2,2]} maxBarSize={65}>{data.map((item,index)=><Cell key={`${item.label}-${index}`} fill={index===data.length-1?'#0878f9':'#91c3f4'}/>) }<LabelList dataKey="value" position="top" fill="#0f172a" fontSize={10} fontWeight={700} formatter={value=>value>0?`${currency.symbol}${value>=1000?`${Math.round(value/1000)}K`:money(value)}`:''}/></Bar></BarChart></ResponsiveContainer></div>;
const Summary=({budget,spent,balance,currency,trend,onEditBudget})=><section className="summary-card"><div className="summary-stats"><Stat label="Budget" value={`${currency.symbol}${money(budget)}`} icon={Wallet} tone="blue" edit={onEditBudget}/><Stat label="Spent" value={`${currency.symbol}${money(spent)}`} icon={Coins} tone="violet"/><Stat label="Balance" value={`${balance<0?'-':''}${currency.symbol}${money(Math.abs(balance))}`} icon={TrendingUp} tone={balance<0?'danger':'green'}/></div><Trend data={trend} currency={currency}/></section>;
const Categories=({data,currency,detailed})=><section className="content-section"><div className="section-title-row"><h2>{detailed?'Category breakdown':'Spending by category'}</h2></div>{data.length?(detailed?<div className="category-lines">{data.map(c=><div className="category-line" key={c.id}><div><strong>{c.name}</strong><span>{currency.symbol}{money(c.value)} <small>{c.percentage.toFixed(0)}%</small></span></div><div className="category-track"><i style={{width:`${Math.max(2,c.percentage)}%`,background:c.color}}/></div></div>)}</div>:<div className="category-grid">{data.map(c=><div className="category-card" key={c.id}><span style={{color:c.color,background:`${c.color}14`}}>{React.createElement(c.icon,{size:21})}</span><strong>{c.name}</strong><b>{c.percentage.toFixed(0)}%</b></div>)}</div>):<Empty text="No category spending in this range."/>}</section>;
const Transactions=({items,categories,currency,onEdit,onDelete,limit})=>{const list=[...items].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit||items.length);return <section className="content-section"><div className="section-title-row"><h2><Clock3 size={19}/> Transactions</h2><span>{items.length} total</span></div>{list.length?<div className="transaction-list">{list.map(e=>{const c=categories.find(x=>x.id===e.category)||BASE_CATEGORIES[9];return <article className="transaction-row interactive" key={e.id} role="button" tabIndex={0} onClick={()=>onEdit(e)} onKeyDown={event=>(event.key==='Enter'||event.key===' ')&&onEdit(e)}><div className="transaction-icon" style={{color:c.color}}>{React.createElement(c.icon,{size:20})}</div><div className="transaction-copy"><strong>{e.title||c.name}</strong><span>{c.name} · {parseDate(e.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</span></div><b>-{currency.symbol}{money(e.amount)}</b><div className="row-actions"><button aria-label="Edit expense" onClick={event=>{event.stopPropagation();onEdit(e)}}><Edit2 size={16}/></button><button aria-label="Delete expense" onClick={event=>{event.stopPropagation();onDelete(e.id)}}><Trash2 size={16}/></button></div></article>})}</div>:<Empty text="No transactions in this range."/>}</section>};
const Empty=({text})=><div className="empty-state"><Package size={27}/><p>{text}</p></div>;
const HomeView=p=><><Summary {...p}/><Categories data={p.catData} currency={p.currency}/><Transactions items={p.transactions} categories={p.categories} currency={p.currency} onEdit={p.onEdit} onDelete={p.onDelete} limit={5}/></>;
const ReportsView=p=><div className="reports-view"><div className="report-heading"><span>Reports</span><h1>Spending overview</h1></div><div className="report-stats">{[['Budget',p.budget],['Expenses',p.spent],['Balance',p.balance],['Daily average',p.average]].map(([l,v])=><div key={l}><span>{l}</span><strong className={l==='Balance'&&v<0?'danger-text':''}>{v<0?'-':''}{p.currency.symbol}{money(Math.abs(v))}</strong></div>)}</div><section className="report-chart-card"><div className="section-title-row"><h2>Spending trend</h2></div><Trend data={p.trend} currency={p.currency}/></section><Categories data={p.catData} currency={p.currency} detailed/><Transactions items={p.transactions} categories={p.categories} currency={p.currency} onEdit={p.onEdit} onDelete={p.onDelete}/></div>;
const BottomNav=({tab,setTab,onAdd})=><nav className="bottom-nav"><button className={tab==='home'?'active':''} onClick={()=>setTab('home')}><Home size={22}/><span>Home</span></button><button className="add-nav" onClick={onAdd}><Plus size={30}/></button><button className={tab==='reports'?'active':''} onClick={()=>setTab('reports')}><TrendingUp size={22}/><span>Reports</span></button></nav>;
const Modal=({children,close,className='',closeOnBackdrop=true})=><div className="modal-overlay" onMouseDown={e=>closeOnBackdrop&&e.target===e.currentTarget&&close?.()}><div className={`modal-card ${className}`}>{close&&<button className="close-btn" onClick={close}><X size={19}/></button>}{children}</div></div>;
const Heading=({icon,title,text})=><div className="modal-heading">{React.createElement(icon,{size:23})}<div><h2>{title}</h2><p>{text}</p></div></div>;

const FilterModal=({preset,choose,range,setRange,apply,reset,close})=><Modal close={close} className="filter-modal"><Heading icon={SlidersHorizontal} title="Filter spending" text="Choose a preset or custom date range."/><div className="preset-grid">{[['today','Today'],['week','This Week'],['month','This Month'],['lastMonth','Last Month'],['custom','Custom Range']].map(([v,l])=><button key={v} className={preset===v?'active':''} onClick={()=>choose(v)}>{l}</button>)}</div><div className="date-range-grid"><label>From<input type="date" value={range.from} onChange={e=>setRange(x=>({...x,from:e.target.value}))}/></label><label>To<input type="date" value={range.to} onChange={e=>setRange(x=>({...x,to:e.target.value}))}/></label></div><div className="modal-actions"><button className="secondary-btn" onClick={reset}>Reset</button><button className="primary-btn" onClick={apply}>Apply</button></div></Modal>;

const ExpenseModal=({editingId,form,setForm,save,close,remove,currency,categories,addCategory})=>{
  const [adding,setAdding]=useState(false),[catName,setCatName]=useState('');
  const create=()=>{const id=addCategory(catName);if(id){setForm(x=>({...x,category:id}));setAdding(false);setCatName('')}};
  return <Modal close={close} className="expense-modal easy-expense-modal">
    <Heading icon={Wallet} title={editingId?'Edit expense':'New expense'} text={editingId?'Update or delete this expense.':'Add your expense in a few seconds.'}/>
    <form onSubmit={save}>
      <label className="amount-label">Expense amount<div className="amount-entry"><span>{currency.symbol}</span><input autoFocus type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>setForm(x=>({...x,amount:e.target.value}))} placeholder="0.00" required/></div></label>
      <fieldset className="category-picker"><legend>Category</legend><div>{categories.map(category=><button type="button" key={category.id} className={form.category===category.id?'active':''} onClick={()=>setForm(x=>({...x,category:category.id}))} style={{'--category-color':category.color}}>{React.createElement(category.icon,{size:18})}<span>{category.name.replace(' & Drinks','').replace('Rent & ','')}</span></button>)}<button type="button" className="new-category-choice" onClick={()=>setAdding(true)}><Plus size={18}/><span>New</span></button></div></fieldset>
      {adding&&<div className="inline-add"><input value={catName} onChange={e=>setCatName(e.target.value)} placeholder="New category name" autoFocus/><button type="button" onClick={create}>Add</button></div>}
      <label>Description <span className="optional-label">(optional)</span><div className="field-with-icon"><Tag size={18}/><input value={form.title} onChange={e=>setForm(x=>({...x,title:e.target.value}))} placeholder="What was this for?"/></div></label>
      <label>Expense date<div className="field-with-icon"><CalendarDays size={18}/><input type="date" value={form.date} onChange={e=>setForm(x=>({...x,date:e.target.value}))} required/></div></label>
      <button className="primary-btn full-btn expense-save"><Check size={17}/>{editingId?'Update expense':`Save expense${form.amount?` · ${currency.symbol}${money(form.amount)}`:''}`}</button>
      {editingId&&<button type="button" className="delete-btn" onClick={()=>remove(editingId)}><Trash2 size={16}/> Delete expense</button>}
    </form>
  </Modal>
};

const ReminderSwitch=({checked,onChange,label,text,icon:Icon})=><div className="reminder-setting-row"><span className="reminder-setting-icon">{Icon&&<Icon size={18}/>}</span><div><strong>{label}</strong><small>{text}</small></div><button type="button" className={`reminder-switch ${checked?'active':''}`} role="switch" aria-checked={checked} aria-label={label} onClick={()=>onChange(!checked)}><i/></button></div>;

const ReminderModal=({preferences,status,onSave,onPermission,onStatus,close})=>{
  const [draft,setDraft]=useState(preferences),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[previewing,setPreviewing]=useState(false);
  const initialDraft=useRef(true);
  const permissionGranted=status.permission==='granted';
  const permissionLabel=status.permission==='checking'?'Checking…':permissionGranted?'Allowed':status.permission==='unsupported'?'Unavailable':'Not allowed';
  const run=async(type,task)=>{setBusy(type);setMessage('');try{const result=await task();if(result)onStatus(result);setMessage(type==='test'?'Test notification sent.':'Reminder settings saved.')}catch(error){setMessage(error?.message||'Unable to update reminders.')}finally{setBusy('')}};
  const grant=()=>run('permission',onPermission);
  const test=()=>run('test',async()=>{await sendTestNotification(draft);return getReminderRuntimeStatus()});
  const playPreview=async ringtone=>{stopRingtonePreview();setPreviewing(true);try{await previewRingtone(ringtone,()=>setPreviewing(false))}catch{setPreviewing(false)}};
  const togglePreview=()=>{if(previewing){stopRingtonePreview();setPreviewing(false)}else playPreview(draft.ringtone)};
  const changeRingtone=event=>{const ringtone=event.target.value;setDraft(value=>({...value,ringtone}));playPreview(ringtone)};
  useEffect(()=>{if(initialDraft.current){initialDraft.current=false;return}const timer=window.setTimeout(async()=>{setBusy('save');setMessage('');try{const result=await onSave(draft);if(result)onStatus(result);setMessage('Saved automatically.')}catch(error){setMessage(error?.message||'Unable to update reminders.')}finally{setBusy('')}},250);return()=>window.clearTimeout(timer)},[draft,onSave,onStatus]);
  useEffect(()=>()=>stopRingtonePreview(),[]);
  return <Modal close={close} closeOnBackdrop={false} className="reminder-modal">
    <Heading icon={BellRing} title="Daily reminder" text="A quick nudge to keep your expenses complete."/>
    <div className="reminder-status-grid">
      <div><small>Permission</small><strong className={permissionGranted?'status-ok':'status-warn'}>{permissionLabel}</strong></div>
      <div><small>Next reminder</small><strong>{draft.enabled?formatNextReminder(status.next):'Turned off'}</strong></div>
    </div>
    <ReminderSwitch checked={draft.enabled} onChange={enabled=>setDraft(value=>({...value,enabled}))} label="Daily reminder" text="Works offline after it is scheduled." icon={Bell}/>
    <label className="reminder-time-label">Reminder time <span>{currentTimeZone()}</span><input type="time" value={draft.time} onChange={event=>setDraft(value=>({...value,time:event.target.value}))}/></label>
    <ReminderSwitch checked={draft.smart} onChange={smart=>setDraft(value=>({...value,smart}))} label="Smart reminder" text="Only remind me if I have not added an expense today." icon={Check}/>
    <ReminderSwitch checked={draft.soundEnabled} onChange={soundEnabled=>setDraft(value=>({...value,soundEnabled}))} label="Reminder sound" text="Use a bundled ringtone with the notification." icon={draft.soundEnabled?Volume2:VolumeX}/>
    <fieldset className={`ringtone-picker ${draft.soundEnabled?'':'disabled'}`} disabled={!draft.soundEnabled}>
      <legend>Ringtone</legend>
      <div className="ringtone-select-row"><div className="ringtone-select"><Volume2 size={17}/><select value={draft.ringtone} onChange={changeRingtone}>{RINGTONES.map(ringtone=><option value={ringtone.id} key={ringtone.id}>{ringtone.name}</option>)}</select></div><button type="button" className={`ringtone-preview ${previewing?'playing':''}`} aria-label={previewing?'Stop ringtone preview':'Preview selected ringtone'} onClick={togglePreview}>{previewing?<Square size={14} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}<span>{previewing?'Stop':'Preview'}</span></button></div>
    </fieldset>
    {!permissionGranted&&<button type="button" className="permission-btn" onClick={grant} disabled={Boolean(busy)}><Bell size={16}/>{busy==='permission'?'Requesting…':'Allow notifications'}</button>}
    <div className="reminder-actions single"><button type="button" className="secondary-btn" onClick={test} disabled={Boolean(busy)}><BellRing size={16}/>{busy==='test'?'Sending…':busy==='save'?'Saving settings…':'Test notification'}</button></div>
    {message&&<p className="reminder-feedback" role="status">{message}</p>}
    <p className="reminder-note">{status.native?'Scheduled on this device for the next 30 days and refreshed whenever the app opens.':'Browser notifications require the app/browser to be available; install the Android app for background reminders.'}</p>
  </Modal>
};

const BudgetModal=({month,value,currency,close,save})=>{const [draft,setDraft]=useState(String(value||''));return <Modal close={close} className="small-modal"><Heading icon={Wallet} title="Monthly budget" text={`Set the budget for ${monthName(month)}.`}/><label>Budget ({currency.symbol})<input autoFocus type="number" min="0" step="0.01" value={draft} onChange={e=>setDraft(e.target.value)}/></label><div className="modal-actions"><button className="secondary-btn" onClick={close}>Cancel</button><button className="primary-btn" onClick={()=>save(Math.max(0,Number(draft)||0))}>Save</button></div></Modal>};
const SettingsModal=({name,setName,currency,setCurrency,close})=>{const [n,setN]=useState(name),[code,setCode]=useState(currency.code);return <Modal close={close} className="small-modal"><Heading icon={Settings} title="Settings" text="Update your profile and currency."/><label>Name<input value={n} onChange={e=>setN(e.target.value)}/></label><label>Currency<select value={code} onChange={e=>setCode(e.target.value)}>{CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.symbol} — {c.name}</option>)}</select></label><button className="primary-btn full-btn" onClick={()=>{setName(n.trim()||name);setCurrency(CURRENCIES.find(c=>c.code===code));close()}}>Save settings</button></Modal>};
const OnboardingModal=({complete})=>{const [name,setName]=useState(''),[code,setCode]=useState('BDT');return <Modal className="onboarding-card"><Heading icon={Wallet} title="Set up your tracker" text="Choose your name and preferred currency."/><form onSubmit={e=>{e.preventDefault();if(name.trim())complete(name.trim(),CURRENCIES.find(c=>c.code===code))}}><label>Your name<input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name" required/></label><label>Currency<select value={code} onChange={e=>setCode(e.target.value)}>{CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.symbol} — {c.name} ({c.code})</option>)}</select></label><button className="primary-btn full-btn">Start tracking</button></form></Modal>};

export default App;
