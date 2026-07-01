const KEY='assetGrowthUniversal.v1';
const todayISO=()=>new Date().toISOString().slice(0,10);
const fmt=n=>Number(n||0).toLocaleString('en-US');
const money=n=>`$${fmt(Math.round(Number(n||0)))}`;
const uid=()=>Math.random().toString(36).slice(2,9);
const defaultState={setup:false,profile:{name:'',income:0,payday:5,lifeBudget:0,emergencyTarget:30000,emergency:0,freeFund:0},modules:{debt:false,invest:false,savings:true},fixed:[],debts:[],assets:[],goals:[],records:[],view:'today'};
let state=load();let activeType='expense';
function load(){try{return {...defaultState,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return structuredClone(defaultState)}}
function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function calc(){
 const lifeSpent=state.records.filter(r=>r.type==='expense'&&r.date===todayISO()).reduce((a,r)=>a+r.amount,0);
 const monthSpent=state.records.filter(r=>r.type==='expense'&&r.date.slice(0,7)===todayISO().slice(0,7)).reduce((a,r)=>a+r.amount,0);
 const fixedMonthly=state.fixed.reduce((a,x)=>a+Number(x.amount||0),0);
 const debtMonthly=state.debts.reduce((a,x)=>a+Number(x.monthly||0),0);
 const debtTotal=state.debts.reduce((a,x)=>a+Number(x.balance||0),0);
 const assetsTotal=state.assets.reduce((a,x)=>a+Number(x.amount||0),0)+Number(state.profile.emergency||0);
 const freeBase=Number(state.profile.income||0)-fixedMonthly-debtMonthly-Number(state.profile.lifeBudget||0)-Number(state.profile.emergencyPlan||0);
 const freeUsed=state.records.filter(r=>['payment','saving','invest'].includes(r.type)&&r.date.slice(0,7)===todayISO().slice(0,7)).reduce((a,r)=>a+r.amount,0);
 const freeFund=Math.max(0,freeBase-freeUsed);
 return {lifeSpent,monthSpent,lifeLeft:Math.max(0,Number(state.profile.lifeBudget||0)-monthSpent),fixedMonthly,debtMonthly,debtTotal,assetsTotal,freeBase,freeFund,freeUsed};
}
function nextTask(){
 const d=new Date(); const day=d.getDate();
 const tasks=[...state.fixed.map(x=>({...x,kind:'固定支出'})),...state.debts.map(x=>({name:x.name,amount:x.monthly,day:x.day,kind:'任務'}))].filter(x=>x.day);
 if(!tasks.length) return '今天沒有任務，先安心生活。';
 tasks.sort((a,b)=>((a.day-day+31)%31)-((b.day-day+31)%31));
 const t=tasks[0]; const diff=(t.day-day+31)%31;
 if(diff===0) return `今天要處理：${t.name}（${money(t.amount)}）`;
 return `${diff} 天後：${t.name}（${money(t.amount)}）`;
}
function render(){
 if(!state.setup){renderSetup();return}
 const v=state.view||'today';
 const root=document.getElementById('app');
 root.innerHTML=`<main class="shell fade">${v==='today'?todayView():v==='tasks'?tasksView():v==='records'?recordsView():v==='assets'?assetsView():settingsView()}</main>${tabs()}<button class="fab" onclick="openModal()">+</button>${modal()}`;
}
function todayView(){const c=calc(); const pct=Math.min(100,Math.round((c.lifeLeft/Math.max(1,state.profile.lifeBudget))*100));
 const todayRecs=state.records.filter(r=>r.date===todayISO()).slice(-4).reverse();
 return `<div class="brand">Asset Growth</div><section class="hero"><div class="hello">Good Morning,<br>${state.profile.name||'朋友'}</div><div class="sub">${todayISO()} ・ 每月 ${state.profile.payday} 號發薪</div><div class="hint">⚔️ ${nextTask()}</div></section>
 <section class="card main-card"><div class="label">🍜 還可以花</div><div class="big money">${fmt(c.lifeLeft)}</div><div class="row"><span class="small">本月生活費剩餘</span><span class="small">剩餘 ${pct}%</span></div><div class="progress"><div class="bar" style="width:${pct}%"></div></div><div class="row"><span>今天已花</span><b>${money(c.lifeSpent)}</b></div></section>
 <section class="grid"><div class="card mini"><div class="label">🚀 可自由運用</div><div class="big money">${fmt(c.freeFund)}</div><div class="small">還款、儲蓄、投資</div></div><div class="card mini"><div class="label">🛡 儲蓄資金</div><div class="big money">${fmt(state.profile.emergency)}</div><div class="small">目標 ${money(state.profile.emergencyTarget)}</div></div></section>
 ${state.modules.debt?`<section class="card"><div class="row"><div><div class="label">📉 還欠多少</div><div class="big money">${fmt(c.debtTotal)}</div></div><span class="pill">本月應繳 ${money(c.debtMonthly)}</span></div></section>`:''}
 ${state.modules.invest?`<section class="card"><div class="label">📈 資產總覽</div><div class="big money">${fmt(c.assetsTotal)}</div><div class="small">含儲蓄、投資與其他資產</div></section>`:''}
 <section class="card"><div class="row"><div class="label">📖 今日花費</div><span class="pill">${todayRecs.length} 筆</span></div><div class="list">${todayRecs.length?todayRecs.map(r=>recordItem(r)).join(''):'<div class="empty">今天尚未記帳</div>'}</div></section>`}
function tasksView(){
 const tasks=[...state.fixed.map(x=>({...x,kind:'固定'})),...state.debts.map(x=>({...x,amount:x.monthly,kind:x.group||'Boss'}))].sort((a,b)=>(a.day||99)-(b.day||99));
 return `<div class="brand">Tasks</div><section class="hero"><div class="hello">任務</div><div class="sub">依日期管理每月承諾。</div></section><section class="card"><div class="list">${tasks.length?tasks.map(t=>`<div class="item"><div><b>${t.day||'?'}號 ・ ${t.name}</b><div class="small">${t.kind}${t.balance?` ・ HP ${money(t.balance)}`:''}</div></div><b>${money(t.amount)}</b></div>`).join(''):'<div class="empty">尚未建立任務</div>'}</div></section>`}
function recordsView(){const recs=[...state.records].reverse(); return `<div class="brand">Records</div><section class="hero"><div class="hello">紀錄</div><div class="sub">今天、本月與所有歷史都會保留。</div></section><section class="card"><div class="list">${recs.length?recs.map(r=>recordItem(r,true)).join(''):'<div class="empty">尚無紀錄</div>'}</div></section>`}
function assetsView(){return `<div class="brand">Assets</div><section class="hero"><div class="hello">資產</div><div class="sub">現金、ETF、股票、基金、目標都可以加入。</div></section><section class="card"><div class="label">資產清單</div><div class="list">${state.assets.length?state.assets.map(a=>`<div class="item"><div><b>${a.name}</b><div class="small">${a.type}</div></div><b>${money(a.amount)}</b></div>`).join(''):'<div class="empty">尚未新增資產</div>'}</div></section>`}
function settingsView(){return `<div class="brand">Settings</div><section class="hero"><div class="hello">設定</div><div class="sub">可以重新設定，也可以清除資料。</div></section><section class="card"><button class="primary" onclick="state.setup=false;save();render()">重新設定財務世界</button><button class="ghost" style="width:100%;margin-top:12px" onclick="if(confirm('確定清除所有資料？')){localStorage.removeItem(KEY);state=structuredClone(defaultState);render()}">清除所有資料</button></section>`}
function recordItem(r,del=false){const sign=r.type==='income'?'+':'-';return `<div class="item"><div><b>${r.title}</b><div class="small">${r.date} ・ ${typeName(r.type)}</div></div><b class="${r.type==='income'?'':'danger'}">${sign}${money(r.amount)}</b>${del?`<button class="ghost" onclick="delRecord('${r.id}')">刪</button>`:''}</div>`}
function typeName(t){return {expense:'生活支出',payment:'還款',saving:'儲蓄',invest:'投資',income:'收入'}[t]||t}
function tabs(){return `<nav class="tabs">${[['today','Today'],['tasks','任務'],['records','紀錄'],['assets','資產'],['settings','設定']].map(([k,n])=>`<button class="tab ${state.view===k?'active':''}" onclick="state.view='${k}';save();render()">${n}</button>`).join('')}</nav>`}
function modal(){return `<div class="modal" id="modal" onclick="if(event.target.id==='modal')closeModal()"><div class="sheet"><div class="row"><b>新增紀錄</b><button class="ghost" onclick="closeModal()">×</button></div><div class="type-grid">${['expense','payment','saving','invest','income'].map(t=>`<button class="type ${activeType===t?'active':''}" onclick="activeType='${t}';render();setTimeout(openModal,0)">${typeName(t)}</button>`).join('')}</div><div class="field"><label>名稱</label><input id="recTitle" placeholder="例如 午餐 / AFTEE / ETF" /></div><div class="field"><label>金額</label><input id="recAmount" type="number" placeholder="0" /></div><button class="primary" onclick="addRecord()">儲存</button></div></div>`}
function renderSetup(){document.getElementById('app').innerHTML=`<div class="setup"><section class="card setup-card"><div class="brand">Asset Growth</div><h1>建立你的財務世界</h1><p class="sub">不一定要有負債；你可以選擇收入、支出、儲蓄、投資與資產模組。</p><div class="field"><label>你的名字</label><input id="name" placeholder="Kevin" /></div><div class="field"><label>每月收入</label><input id="income" type="number" placeholder="35000" /></div><div class="field"><label>發薪日</label><input id="payday" type="number" value="5" /></div><div class="field"><label>生活費預算</label><input id="life" type="number" placeholder="8000" /></div><div class="field"><label>目前儲蓄 / 預備金</label><input id="emergency" type="number" placeholder="0" /></div><div class="mode-card"><label><input id="hasDebt" type="checkbox" /> 我有貸款、信用卡或分期</label></div><div class="mode-card"><label><input id="hasInvest" type="checkbox" /> 我有 ETF、股票、基金或其他投資</label></div><button class="primary" onclick="finishSetup()">建立 Dashboard</button></section></div>`}
function finishSetup(){state.profile={...state.profile,name:val('name'),income:num('income'),payday:num('payday')||5,lifeBudget:num('life'),emergency:num('emergency'),emergencyTarget:30000,emergencyPlan:0};state.modules.debt=document.getElementById('hasDebt').checked;state.modules.invest=document.getElementById('hasInvest').checked;state.setup=true;state.view='today';state.fixed=[];state.debts=[];state.assets=[];save();render()}
function val(id){return document.getElementById(id)?.value||''} function num(id){return Number(val(id)||0)}
function openModal(){document.getElementById('modal')?.classList.add('show')} function closeModal(){document.getElementById('modal')?.classList.remove('show')}
function addRecord(){const title=val('recTitle')||typeName(activeType);const amount=num('recAmount');if(!amount)return alert('請輸入金額');state.records.push({id:uid(),type:activeType,title,amount,date:todayISO()});if(activeType==='saving')state.profile.emergency=Number(state.profile.emergency||0)+amount;if(activeType==='payment'&&state.debts[0])state.debts[0].balance=Math.max(0,Number(state.debts[0].balance||0)-amount);save();closeModal();render()}
function delRecord(id){state.records=state.records.filter(r=>r.id!==id);save();render()}
render();
