
'use strict';const $=s=>document.querySelector(s), app=$('#app'), key='manabi.quest.v2',legacyKey='manabi.quest.v1';
if(typeof materials==='undefined'||typeof generated!=='function'||typeof unreviewed==='undefined'){
  throw Error('教材を読み込めません');
}
let db;
try{
  const raw=localStorage.getItem(key);
  db=JSON.parse(raw??localStorage.getItem(legacyKey)??'{"profiles":[]}');
  if(!Array.isArray(db.profiles)||(raw!==null&&db.version!==2))throw Error();
}catch{
  app.textContent='保存データを読み込めません。端末の設定を確認してください。';
  throw Error('保存データを保護するため停止');
}
let active=null,quiz=null;const grades=['小1','小2','小3','小4','小5','小6','中1','中2','中3'],avatars=['🐱','🐶','🐼','🦊','🐰','🐧','🐲','🦉'];const difficulty=['','基礎','標準','応用'];
const majorSubjects={2:['国語','算数','理科','社会'],7:['国語','数学','理科','社会','英語']};
const knowledgeOnly=subject=>['音楽','美術','図画工作','体育','保健体育','技術・家庭','道徳','外国語活動'].includes(subject);
const curriculum=Object.fromEntries(Object.entries(materials).map(([grade,subjects])=>{
  const list=[];
  for(const [subject,units] of Object.entries(subjects)){
    for(const [unit,info] of Object.entries(units)){
      list.push([subject,unit,info.month,1,info.source,info.prior]);
    }
  }
  list.sort((a,b)=>subjects[a[0]][a[1]].order-subjects[b[0]][b[1]].order);
  return [grade,list];
}));
const bank=Object.fromEntries(Object.entries(curriculum).map(([grade,list])=>[
  grade,Object.fromEntries(list.map(u=>[u[0],true]))
]));
const catalog=new Map();
function validCalculation(unit,text,answer){
  const value=Number(norm(answer));
  if(!Number.isSafeInteger(value))return false;
  const parts=norm(text).match(/-?\d+/g)?.map(Number)||[];
  const [a,b,c,d]=parts;
  if(unit==='かけ算・わり算')return parts.length===2 && (text.includes('÷')?value*b===a:value===a*b);
  if(unit==='大きな数')return text.includes('万')?parts.length===2&&value===a*10000+b*1000:parts.length===4&&value===a+b+c+d;
  if(unit==='連立方程式')return parts.length===2 && (text.includes('x は')?value*2===a+b:value*2===a-b);
  if(unit==='一次関数')return parts.length===2 && value===a;
  if(unit==='三角形')return a===1&&value===b*3;
  if(unit==='時刻と時間')return value===a*60+(b||0);
  return false;
}
function questions(u){
  const id=unitId(u);
  if(catalog.has(id))return catalog.get(id);
  const [subject,unit]=u;
  const pack=materials[active.grade][subject][unit];
  const unique=new Map();
  for(const [text,answer,explanation,level,group] of [...pack.rows,...generated(unit)]){
    const key=norm(text);
    if(!answer||!explanation||!group||!difficulty[level]||unique.has(key))continue;
    if(subject==='算数'||subject==='数学'){
      if(/^-?\d+$/.test(answer)&&!validCalculation(unit,text,answer))continue;
    }
    unique.set(key,{id:id+'/'+key,grade:active.grade,subject,unit,level,group,answer,explanation,
      row:[text,[answer],0,explanation]});
  }
  const result=[...unique.values()];
  catalog.set(id,result);
  return result;
}
function chooseQuestion(all,stats,recent,followup){
  const wrong=followup||stats.rows.slice().reverse().find(a=>!a.ok)?.id;
  const original=all.find(q=>q.id===wrong);
  let choices=all;
  if((followup||stats.weak)&&original){
    const related=all.filter(q=>q.group===original.group&&q.id!==wrong);
    if(related.length)choices=related;
  }
  // 直近の出題を除外し、同じ類題群が少ない場合も直前の問題は繰り返さない。
  const ids=new Set(choices.map(q=>q.id));
  const limit=Math.min(5,choices.length-1);
  const last=limit>0?[...new Set(recent.filter(id=>ids.has(id)).reverse())].slice(0,limit):[];
  if(last.length)choices=choices.filter(q=>!last.includes(q.id));
  const level=followup&&original?Math.max(1,original.level-1):stats.weak?1:stats.rows.length===0?1:stats.rows.length===1?2:3;
  const solved=new Set(stats.rows.filter(r=>r.ok).map(r=>r.id));
  const fresh=choices.filter(q=>!solved.has(q.id));
  if(fresh.length&&!followup)choices=fresh;
  const closest=Math.min(...choices.map(q=>Math.abs(q.level-level)));
  choices=choices.filter(q=>Math.abs(q.level-level)===closest);
  return choices[Math.floor(Math.random()*choices.length)];
}

function el(tag,text,cls){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}function btn(t,fn,cls){let e=el('button',t,cls);e.onclick=fn;return e}function sec(title,cls){let s=el('section',undefined,cls);if(title)s.append(el('h2',title));app.append(s);return s}function clear(){app.replaceChildren()}function save(){try{localStorage.setItem(key,JSON.stringify(db));return true}catch{alert('端末に保存できません。ブラウザの設定を確認してください。');return false}}function profiles(){if(session)return;quiz=null;clear();let s=sec('今日も、ひとつ賢くなろう。','hero');s.append(el('p','自分のペースで学ぶ冒険へ。'));s=sec('学習する人を選ぶ');let g=el('div',undefined,'grid');db.profiles.forEach(p=>g.append(btn(p.avatar+' '+p.name+' ｜ '+grades[p.grade],()=>{active=p;dashboard()},'tile')));g.append(btn('＋ 新しい冒険者',register,'tile'));g.append(btn('学習データを取り込む',importScreen087,'tile'));s.append(g,el('p','この端末だけに保存します。Version 0.8.9','muted'))}function register(){clear();let s=sec('冒険者登録'),n=el('input'),g=el('select'),a=el('select');n.placeholder='ニックネーム';n.maxLength=24;grades.forEach((v,i)=>{let o=el('option',v);o.value=i;g.append(o)});avatars.forEach(v=>a.append(el('option',v)));s.append(el('label','ニックネーム'),n,el('label','学年'),g,el('label','アバター'),a,btn('冒険を始める',()=>{if(!n.value.trim()){n.focus();return}active={id:Date.now()+Math.random(),name:n.value.trim(),grade:+g.value,avatar:a.value,history:[],learning:{}};db.profiles.push(active);save();dashboard()},'primary'))}function xp(p){return p.history.reduce((a,r)=>a+10+r.correct*10,0)}function dashboard(){clear();let p=active,h=p.history,s=sec(p.avatar+' '+p.name+' の冒険','hero');$('#home').hidden=false;let x=xp(p)+(p.pending?.correct||0)*10;s.append(el('p',grades[p.grade]+' ｜ Lv.'+(1+Math.floor(x/100))+' ｜ '+x+' XP'),el('p','今日の学習：'+Math.floor(today()/60)+' / '+config().goal+'分'));if(p.pending)s.append(btn('続きから再開',()=>begin(p.pending.mode,p.pending.subject),'primary'),el('p','途中の学習：'+(p.pending.answered||0)+'問回答','muted'));progress();if(p.pending)return;if(today()>=config().goal*60)s.append(el('h2','本日の目標達成！ 🎉'));s=sec('今日のクエスト');s.append(btn('通常クエスト — 教科をバランスよく学習',()=>begin('通常'),'primary'),el('p','小3は国語・算数・理科・社会。中2は国語・数学・理科・社会・英語。','muted'),btn('集中クエスト — 教科を指定',choose,'primary'),el('p','実技教科・道徳・外国語活動は知識確認のみ。実技や価値観は評価しません。','muted'));s=sec('保護者・学習記録');s.append(btn('保護者設定',()=>gate(settings)),btn('プロフィール変更',()=>gate(edit)));h.slice(-8).reverse().forEach(r=>s.append(el('p',r.date+' ｜ '+r.subject+' '+r.correct+'/'+r.total)));if(!bank[p.grade])s.append(el('p','この学年の教材は準備中です。','muted'))}function choose(){clear();let s=sec('集中する教科を選ぶ');Object.keys(bank[active.grade]||{}).forEach(v=>s.append(btn(v+(knowledgeOnly(v)?' ｜ 知識確認':''),()=>begin('集中',v),'tile')));s.append(btn('戻る',dashboard))}
function edit(){clear();let s=sec('プロフィール変更'),n=el('input'),g=el('select');n.value=active.name;n.maxLength=24;grades.forEach((v,i)=>{let o=el('option',v);o.value=i;g.append(o)});g.value=active.grade;s.append(n,g,btn('保存',()=>{if(!n.value.trim())return;active.name=n.value.trim();active.grade=+g.value;save();dashboard()},'primary'),btn('プロフィール削除',()=>{if(confirm('学習履歴も削除しますか？')){db.profiles=db.profiles.filter(p=>p!==active);save();active=null;home()}}))}let session=null, lastTick=performance.now(), breakTimer=null;
const presets=[[20,10,3],[30,15,3],[40,20,5],[50,25,5],[60,30,5],[60,30,5],[60,30,5],[80,30,5],[90,30,5]];const day=()=>new Date().toLocaleDateString('ja-JP');const today=()=>active.studyDays?.[day()]||0;function config(){const [goal,,rest]=presets[active.grade];
  const saved=active.customTime||{};
  return {goal:saved.goal??goal,study:30,rest:Math.max(3,Math.min(5,saved.rest??rest))}}function gate(fn){if(!db.pin){let v=prompt('保護者の方：初回の4桁暗証番号を設定してください');if(!/^\d{4}$/.test(v||''))return;db.pin=v;save();fn();return}if(prompt('保護者の暗証番号（4桁）')===db.pin)fn();else alert('暗証番号が一致しません。')}function settings(){clear();let s=sec('保護者設定'),c=config(),fields={};for(let [k,t,max] of [['goal','1日の目標（分）',180],['rest','休憩（分）',5]]){let n=el('input');n.type='number';n.min=k==="rest"?3:1;n.max=max;n.value=c[k];fields[k]=n;s.append(el('label',t),n)}s.append(el('p','連続学習は30分。休憩は3〜5分です。','muted'));
  const school=schoolSettings(s);
  s.append(btn('保存',()=>{
    for(const [subject,field] of Object.entries(school))yearData().school[subject]=field.value;
    active.customTime={...active.customTime};for(let k in fields)active.customTime[k]=Math.max(+fields[k].min,Math.min(+fields[k].max,Math.round(+fields[k].value)||c[k]));save();dashboard()},'primary'),btn('学年別の初期設定に戻す',()=>{delete active.customTime;save();dashboard()}),btn('戻る',dashboard))}
const monthIndex = month => (month+8)%12;
const fiscal = date => date.getFullYear() - (date.getMonth()<3 ? 1 : 0);
const schoolMonths = [4,5,6,7,8,9,10,11,12,1,2,3];
const scope = () => active.grade+':'+fiscal(new Date());
const units = () => curriculum[active.grade] || [];
const unitId = u => [active.grade,u[0],u[1]].join('/');
const yearData = () => active.learning[scope()] ??= {school:{},answers:[],recent:[]};
function migrate(){
  if(db.version===2)return;
  for(const p of db.profiles){
    p.learning ??= {};
    if(p.pending){
      p.pending.grade=p.grade;
      p.pending.scope=p.grade+':'+fiscal(new Date());
      p.pending.counts={};
      p.pending.block=Math.max(0,p.pending.block||0);
    }
  }
  db.version=2;
  if(!save())throw Error('移行を保存できません');
}
function summary(u){
  const ids=new Set(questions(u).map(q=>q.id));
  const rows=yearData().answers.filter(r=>r.unit===unitId(u)&&ids.has(r.id));
  let correct=0,errors=0,review=0;
  const distinct=new Set();
  for(const r of rows){
    if(r.ok){correct++;distinct.add(r.id);if(r.review)review++}
    else errors++;
  }
  const recent=rows.slice(-3);
  const weak=errors>0 && (recent.some(r=>!r.ok)||review<2);
  const mastered=distinct.size>=3 && recent.every(r=>r.ok) && (!errors||review>=2);
  return {rows,correct,weak,mastered,review};
}
function selectUnit(subject){
  const list=units().filter(u=>u[0]===subject && questions(u).length);
  const school=yearData().school[subject];
  const current=monthIndex(new Date().getMonth()+1);
  const plan=list.filter(u=>monthIndex(u[2])<=current || u[1]===school);
  const weak=list.find(u=>summary(u).weak);
  if(weak)return weak;
  // ことばの単元は、同じ教科の別の問題を5問以上解いたら再確認する。
  if(subject==='国語'||subject==='英語'||subject==='外国語活動'){
    const history=yearData().answers.filter(r=>r.unit.startsWith(active.grade+'/'+subject+'/'));
    const revisit=plan.find(u=>{
      if(!summary(u).mastered)return false;
      const last=lastIndex(history,r=>r.unit===unitId(u));
      return last>=0&&history.length-last>5;
    });
    if(revisit)return revisit;
  }
  return plan.find(u=>u[1]===school&&!summary(u).mastered)
    ||plan.find(u=>!summary(u).mastered)||list.find(u=>!summary(u).mastered)
    ||list.slice().sort((a,b)=>lastSeen(a)-lastSeen(b))[0];
}
function lastIndex(rows,match){for(let i=rows.length-1;i>=0;i--)if(match(rows[i]))return i;return -1;}
function lastSeen(unit){
  return lastIndex(yearData().answers,r=>r.unit===unitId(unit));
}
function nextTimed(){
  const p=session,data=yearData();
  const task=data.followup;
  const target=task&&units().find(u=>unitId(u)===task.unit&&p.subjects.includes(u[0]));
  const subject=p.subjects.slice().sort((a,b)=>Math.floor((p.counts[a]||0)/5)-Math.floor((p.counts[b]||0)/5))[0];
  const u=target||selectUnit(subject);
  const stats=summary(u);
  const choice=chooseQuestion(questions(u),stats,data.recent,target?task.id:null);
  p.confirming=!!target;
  if(target)delete data.followup;
  p.current=choice.id;
  p.review=p.confirming||stats.weak;
  p.draft='';
  delete p.result;
  save();
  showQuestion(choice);
}
function showQuestion(choice){
  quiz={subject:choice.subject,unit:choice.unit,level:choice.level,questions:[choice.row],i:0,correct:0};
  question();
}
function recordAnswer(ok){
  const p=session, data=yearData();
  const u=units().find(u=>u[0]===quiz.subject&&u[1]===quiz.unit);
  if(!p.confirming)p.counts[quiz.subject]=(p.counts[quiz.subject]||0)+1;
  if(!ok&&!p.confirming&&p.subjects.includes(quiz.subject)){
    data.followup={id:p.current,unit:unitId(u)};
  }
  p.result=ok;
  data.answers.push({date:day(),unit:unitId(u),id:p.current,ok,review:p.review});
  data.recent.push(p.current);
  data.recent=data.recent.slice(-96);
}
function begin(mode,subject){
  const subjects=[...new Set(units().filter(u=>questions(u).length).map(u=>u[0]))];
  if(!subjects.length || (mode==='集中'&&!subjects.includes(subject))){alert('教材準備中です。');return}
  let p=active.pending;
  if(p && p.grade!==active.grade){alert('学年を戻して続きの学習を完了してください。');return}
  if(!p && today()>=config().goal*60){alert('今日の目標は達成済みです。');return}
  if(!p){
    p={day:day(),mode,subject,grade:active.grade,scope:scope(),counts:{},block:0,answered:0,correct:0,phase:'study'};
    active.pending=p;
  }
  p.subjects=p.mode==='集中'?[p.subject]:(majorSubjects[active.grade]||subjects).filter(s=>subjects.includes(s));
  if(p.day!==day()){p.day=day();p.due=false;p.counts={};}
  if(p.scope!==scope()){p.scope=scope();p.counts={};delete p.current;delete p.result;delete p.draft;}
  session=p;
  $('#home').hidden=false;
  lastTick=performance.now();
  lastActivity=Date.now();
  fraction=0;
  save();
  if(p.phase==='rest'){restScreen();return}
  const previous=units().flatMap(questions).find(q=>q.id===p.current);
  if(p.current&&!previous){
    // 旧版で出題した保留教材は再出題せず、入力と採点結果を残す。
    p.archivedQuestion={id:p.current,draft:p.draft,result:p.result};
    delete p.current;
    delete p.draft;
    delete p.result;
    save();
    alert('前の問題は教材見直しのため出題を保留しました。記録を残して次の問題に進みます。');
  }
  if(previous){
    if(p.result===false&&!p.confirming&&p.subjects.includes(previous.subject)){
      const u=units().find(u=>u[0]===previous.subject&&u[1]===previous.unit);
      yearData().followup={id:p.current,unit:unitId(u)};
      save();
    }
    showQuestion(previous);
  }
  else advance();
}
function progress(){
  const s=sec('学習の進み具合');
  const now=new Date(), year=fiscal(now), month=now.getMonth();
  const week=new Date(now.getFullYear(),month,now.getDate()-(now.getDay()+6)%7);
  const start=new Date(year,3,1);
  const dates=Object.entries(active.studyDays||{}).map(([key,value])=>{
    const [y,m,d]=key.split('/').map(Number);
    return [new Date(y,m-1,d),value];
  });
  const list=units().filter(u=>questions(u).length);
  const due=list.filter(u=>monthIndex(u[2])<=monthIndex(month+1));
  const achieved=list.filter(u=>summary(u).mastered);
  const grid=el('div',undefined,'grid');
  for(const [name,from] of [['年間',start],['今月',new Date(now.getFullYear(),month,1)],['今週',week],['今日',new Date(now.getFullYear(),month,now.getDate())]]){
    const seconds=dates.filter(([date])=>date>=from&&date<=now).reduce((sum,[,v])=>sum+v,0);
    const period=yearData().answers.filter(a=>{
      const [y,m,d]=a.date.split('/').map(Number);
      const date=new Date(y,m-1,d);
      return date>=from&&date<=now;
    });
    const covered=new Set(period.map(a=>a.unit)).size;
    const box=el('div',undefined,'period');
    box.append(el('strong',name),el('p',Math.floor(seconds/60)+'分 '+seconds%60+'秒'),el('small',period.length+'問回答 ・ '+covered+'単元'));
    grid.append(box);
  }
  s.append(grid,el('p',year+'年度（4月〜翌3月）｜登録済み単元の達成率'));
  s.append(el('h3',list.length?Math.round(100*achieved.length/list.length)+'% ｜ '+achieved.length+' / '+list.length+'単元':'教材準備中'));
  if(!list.length)return;
  const bar=el('div',undefined,'bar'), fill=el('i');
  fill.style.width=100*achieved.length/list.length+'%';
  bar.append(fill);
  s.append(bar,el('p','今月までの目標 '+due.filter(u=>summary(u).mastered).length+' / '+due.length+'単元','muted'));
  const detail=el('details');
  detail.append(el('summary','単元別の理解度と学校の進度'));
  for(const u of list){
    const stats=summary(u), total=stats.rows.length;
    const state=stats.mastered?'習得':stats.weak?'復習中':total?'学習中':'未学習';
    const school=yearData().school[u[0]]||'未設定';
    detail.append(el('p',u[2]+'月目安 ｜ '+u[0]+'・'+u[1]+' ｜ '+(knowledgeOnly(u[0])?'知識のみ・':'')+state+'\n前提 '+u[5]+' ｜ 教材 '+questions(u).length+'問・開発者照合済み'+'\n'+
      (total?Math.round(stats.correct/total*100)+'%（'+stats.correct+'/'+total+'問）・復習正解 '+stats.review+'回':'回答なし')+' ｜ 学校 '+school,'unit'));
  }
  detail.append(el('p','習得の目安は異なる3問以上の正解と直近3問の正解。誤答があった単元は復習でも2回以上正解が必要です。','muted'));
  s.append(detail);
  const calendar=el('details');
  calendar.append(el('summary','年間計画（試作）'));
  for(const m of schoolMonths){
    const planned=list.filter(u=>u[2]===m);
    const names=planned.map(u=>u[0]+'・'+u[1]).join('、');
    calendar.append(el('p',m+'月 ｜ '+(names||'教材未登録'),planned.length?'':'muted'));
  }
  s.append(calendar);
  const held=el('details');
  held.append(el('summary','未監修・出題保留'));
  for(const [grade,subject,unit,reason] of unreviewed){
    if(grade===grades[active.grade])held.append(el('p',subject+'・'+unit+' ｜ '+reason,'muted'));
  }
  s.append(held);
}
function schoolSettings(s){
  const fields={};
  for(const subject of new Set(units().map(u=>u[0]))){
    const input=el('select');
    input.append(new Option('未設定',''));
    for(const u of units().filter(u=>u[0]===subject))input.append(new Option(u[1],u[1]));
    input.value=yearData().school[subject]||'';
    fields[subject]=input;
    s.append(el('label','学校の進度 ／ '+subject),input);
  }
  return fields;
}

let fraction=0,lastActivity=Date.now();for(let e of ['pointerdown','keydown','touchstart'])document.addEventListener(e,()=>lastActivity=Date.now(),{passive:true});function advance(){if(today()>=config().goal*60){endSession(true);return}if(session.block>=config().study*60){session.phase='rest';delete session.current;delete session.result;delete session.draft;session.restLeft=config().rest*60;save();restScreen();return}nextTimed()}
setInterval(()=>{let now=performance.now(),delta=Math.min(1,(now-lastTick)/1000);lastTick=now;if(!session||session.phase!=='study'||document.hidden||!document.hasFocus()||Date.now()-lastActivity>60000)return;if(session.day!==day()){
  session.day=day();
  session.due=false;
  if(session.scope!==scope()){endSession(true);return}
}
if(session.due)return;fraction+=delta;if(fraction<1)return;fraction-=1;active.studyDays=active.studyDays||{};active.studyDays[day()]=today()+1;session.block++;save();if(today()>=config().goal*60||session.block>=config().study*60){session.due=true;save()}},500);
function restScreen(){clearInterval(breakTimer);session.phase='rest';clear();let s=sec('冒険者の休憩時間！','hero'),pic=el('div','🙆','exercise'),msg=el('h2'),clock=el('h1');s.append(pic,msg,clock,el('p','無理せず、痛みがあれば休んでね。'));let total=config().rest*60;session.restLeft=Math.min(session.restLeft??total,total);let steps=[['🙆','ゆっくり背伸び'],['🙋','肩をゆっくり回そう'],['🚶','その場で足踏み'],['🌳','遠くを見て目を休めよう'],['🥤','水分補給・自由休憩']];function tick(){if(!session)return;let left=session.restLeft,i=Math.min(4,Math.floor((total-left)/total*5));pic.textContent=steps[Math.max(0,i)][0];msg.textContent=steps[Math.max(0,i)][1];clock.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(left<=0){clearInterval(breakTimer);session.phase='study';session.block=0;session.due=false;delete session.restLeft;save();lastActivity=Date.now();nextTimed()}}tick();if(session.phase!=='rest')return;breakTimer=setInterval(()=>{if(!document.hidden){session.restLeft=Math.max(0,session.restLeft-1);save();tick()}},1000);}
function endSession(done){clearInterval(breakTimer);if(done){active.history.push({subject:session.mode,unit:session.subject||'全教科',correct:session.correct,total:session.answered,date:day()});delete active.pending}session=null;quiz=null;save();$('#home').hidden=false;dashboard()}
function norm(v){return String(v).normalize('NFKC').trim().replace(/\s+/g,'').replace(/[−－]/g,'-').toLowerCase()}
function accepted(r,v){let correct=r[1][r[2]];
  if(/^-?\d+$/.test(correct))return /^-?\d+$/.test(norm(v))&&Number(norm(v))===Number(correct);
  if(['H₂O','H₂','O₂','CO₂','C','H','Na'].includes(correct))return v.normalize('NFKC').trim()===correct.normalize('NFKC');
  if(r[0].includes('漢字一字')||r[0].includes('漢字二字'))return norm(correct)===norm(v);
  if(correct.includes('/')){
    const parts=norm(v).match(/^(\d{1,5})\/(\d{1,5})$/);
    if(!parts||+parts[2]===0)return false;
    const [a,b]=correct.split('/').map(Number);
    return +parts[1]*b===+parts[2]*a;
  }
  const aliases={
    '低い':['ひくい'],'狭い':['せまい'],'最後尾':['さいこうび'],'八起き':['やおき'],
    '犬が':['いぬが'],'妹が':['いもうとが'],'鳥が':['とりが'],'咲く':['さく'],'寒い':['さむい'],'行った':['いった'],
    '長く続けること':['長く続ける','ながくつづけること'],'同じにする':['同じ','おなじにする'],
    'しりぞけ合う':['退け合う','しりぞけあう'],'引き合う':['ひきあう'],
    '芽':['め'],'実':['み'],'種':['たね'],'変わる':['かわる'],'消える':['きえる'],
    '止まる':['とまる'],'鉄':['てつ'],'鉄のくぎ':['鉄の釘','てつのくぎ'],
    'S極':['S','エス極'],'マイナス極':['マイナス'],'値札':['ねふだ'],
    '強い風':['つよいかぜ'],'場所':['ばしょ'],'北西':['ほくせい'],
    '東北地方':['東北'],'中部地方':['中部'],'四国地方':['四国'],
    '小腸':['しょうちょう'],'柔毛':['じゅうもう','絨毛'],'風向':['ふうこう'],
    '赤血球':['せっけっきゅう'],'白血球':['はっけっきゅう'],'血小板':['けっしょうばん'],
    '徳川家康':['とくがわいえやす'],'参勤交代':['さんきんこうたい'],'関東地方':['関東'],'近畿地方':['近畿'],'弱くなる':['弱く'],'小さく':['小さくなる'],'震えている':['ふるえている'],'根':['ね'],'睡眠':['すいみん'],'運動':['うんどう'],'食事':['しょくじ'],'消防署':['しょうぼうしょ'],'警察官':['けいさつかん'],'消防士':['しょうぼうし'],'正三角形':['せいさんかくけい'],'二等辺三角形':['にとうへんさんかくけい'],'木':['き'],'胸':['むね'],'北東':['ほくとう'],'水':['みず','水分','水を吸う','水を吸収する'],'南':['みなみ'],'北':['きた'],'東':['ひがし'],'西':['にし'],'葉':['は','葉っぱ'],'茎':['くき'],'植物':['植物の体','しょくぶつ'],'札幌市':['札幌','さっぽろし'],'形容詞':['けいようし']};return [correct,...(aliases[correct]||[])].some(a=>norm(a)===norm(v))}
function question(){
  clear();
  const q=quiz,r=q.questions[0],s=sec(q.subject+' ／ '+q.unit,'question-screen');
  s.append(el('p',(session.confirming?'類題で確認 ｜ ':session.review?'復習 ｜ ':'')+difficulty[q.level]+' ｜ 回答 '+session.answered+'問','muted'),el('h2',r[0]));
  if(knowledgeOnly(q.subject))s.append(el('p','知識確認のみ。実技や考え方は採点しません。','muted'));
  if(session.review){
    const unit=units().find(u=>u[0]===q.subject&&u[1]===q.unit);
    s.append(el('p','基礎の確認 ｜ '+unit[5],'muted'));
  }
  const n=el('input');
  n.placeholder='答えを入力';
  n.setAttribute('aria-label','答え');
  n.autocomplete='off';
  n.spellcheck=false;
  if(q.subject==='英語'||q.subject==='外国語活動'||/元素記号|化学式/.test(r[0])){
    n.autocapitalize='off';
    n.setAttribute('autocorrect','off');
  }
  n.value=session.draft||'';
  if(/^\d+$/.test(r[1][r[2]]))n.inputMode='numeric';
  n.oninput=()=>{session.draft=n.value;save()};
  function feedback(ok){
    q.answered=true;
    n.readOnly=true;
    check.disabled=true;
    n.classList.add(ok?'ok':'bad');
    s.append(el('h3',ok?'正解！':'もう一歩！','result-heading'),el('p','答え：'+r[1][r[2]],'result-answer'),el('p',r[3],'result-explanation'),
      btn(!ok&&!session.confirming?'次へ・類題で確認':'次へ',()=>{if(quiz===q){try{advance()}catch(e){console.error(e);alert('次の問題を準備できませんでした。ホームから再開してください。')}}},'primary'));
  }
  const check=btn('答え合わせ',()=>{
    if(q.answered||!n.value.trim()||quiz!==q)return;
    const ok=accepted(r,n.value);
    session.draft=n.value;
    session.answered++;
    if(ok)session.correct++;
    recordAnswer(ok);
    active.review??=[];
    const same=t=>t.grade===active.grade&&t.question[0]===r[0];
    if(ok)active.review=active.review.filter(t=>!same(t));
    else if(!active.review.some(same))active.review.push({grade:active.grade,question:r});
    const saved=save();
    feedback(ok);
    s.append(el('p',saved?'✓ 自動保存済み':'保存できませんでした','muted'));
  },'primary');
  n.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();check.click()}
  });
  s.append(n,check);
  if(typeof session.result==='boolean'){feedback(session.result);s.append(el('p','✓ 保存済みの回答','muted'));}
  window.scrollTo(0,0);

}
function home(){if(session){if(!confirm("ここまでの学習を保存してホームに戻りますか？ 次は続きから始められます。"))return;if(!save())return;clearInterval(breakTimer);session=null;quiz=null;}quiz=null;clear();let s=sec('BG365','hero');s.append(el('h1','QUEST 365'),el('p','365日、自分のペースで成長する。'));s=sec('学習メニュー');let g=el('div',undefined,'grid');g.append(btn('QUEST｜毎日の学習',profiles,'tile primary'));for(let t of ['STUDIO｜テスト・プリント','AI TEACHER｜学習サポート','FAMILY 365｜保護者・学習管理']){let b=btn(t+'（準備中）',()=>{},'tile');b.disabled=true;g.append(b)}s.append(g,el('p','小3・中2の教材を収録。年間計画は目安です。','muted'),el('p','Version 0.8.9','muted'));}migrate();$('#home').onclick=home;home();
function exportLearningData085(){const payload={format:'BG365-learning-export',version:2,exportedAt:new Date().toISOString(),data:db};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='QUEST365-learning-backup.json';a.click();URL.revokeObjectURL(a.href)}
function importScreen087(){
 clear();const s=sec('学習データを取り込む');const status=el('p','バックアップJSONを選択してください。');status.setAttribute('role','status');
 const input=el('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','バックアップJSON');
 s.append(input,status,btn('戻る',profiles));input.onchange=()=>{if(input.files&&input.files[0])importLearningData085(input.files[0],s,status);else status.textContent='ファイルが選択されていません。'};
}
function importLearningData085(file,section,status){
 if(!section){importScreen087();section=app.lastElementChild;status=section.querySelector('[role="status"]')}
 const fail=e=>{status.textContent='取り込み停止：'+(e.message||e);};
 const empty=()=>{const stored=JSON.parse(localStorage.getItem(key)||'{"profiles":[]}');if(db.profiles.length||!Array.isArray(stored.profiles)||stored.profiles.length)throw Error('既存の学習データがあるため上書きできません。');};
 try{empty()}catch(e){fail(e);return}
 status.textContent='ファイルを読み込み中…';const reader=new FileReader();
 reader.onerror=()=>fail('ファイルを読み込めません：'+(reader.error?.name||'読み込みエラー'));
 reader.onabort=()=>fail('ファイルの読み込みが中断されました。');
 reader.onload=()=>{try{
 const payload=JSON.parse(String(reader.result).replace(/^\uFEFF/,''));if(payload?.format!=='BG365-learning-export'||payload.version!==2||payload.data?.version!==2||!Array.isArray(payload.data.profiles)||!payload.data.profiles.length)throw Error('0.8.4バックアップ形式ではありません。');
 for(const p of payload.data.profiles)if(!p||p.id==null||typeof p.name!=='string'||!Number.isInteger(p.grade)||p.grade<0||p.grade>8||!Array.isArray(p.history))throw Error('学習者情報が不正です。');
 status.textContent='検証成功：'+payload.data.profiles.length+'人分。復元するには下のボタンを押してください。';
 const confirmButton=btn('このバックアップを復元',()=>{try{empty();localStorage.setItem(key,JSON.stringify(payload.data));db=payload.data;active=null;confirmButton.disabled=true;status.textContent='復元完了。戻るボタンで学習者を選択してください。'}catch(e){fail(e)}},'primary');section.append(confirmButton);
 }catch(e){fail(e)}};try{reader.readAsText(file,'UTF-8')}catch(e){fail(e)}
}
function migrationSettings085(){clear();let s=sec('学習データの移行');s.append(el('p','Originを変更する場合だけ使用します。同じ端末・同じURLでは通常不要です。','muted'));s.append(btn('学習データを書き出す',exportLearningData085,'primary'));const input=el('input');input.type='file';input.accept='application/json';input.onchange=()=>{if(input.files[0])importLearningData085(input.files[0])};s.append(el('label','バックアップJSONを選択'),input,btn('戻る',dashboard))}
function settings(){clear();let s=sec('保護者設定'),c=config(),fields={};for(let [k,t,max] of [['goal','1日の目標（分）',180],['rest','休憩（分）',5]]){let n=el('input');n.type='number';n.min=k==='rest'?3:1;n.max=max;n.value=c[k];fields[k]=n;s.append(el('label',t),n)}s.append(el('p','連続学習は30分。休憩は3〜5分です。','muted'));const school=schoolSettings(s);s.append(btn('保存',()=>{for(const [subject,field] of Object.entries(school))yearData().school[subject]=field.value;active.customTime={...active.customTime};for(let k in fields)active.customTime[k]=Math.max(+fields[k].min,Math.min(+fields[k].max,Math.round(+fields[k].value)||c[k]));save();dashboard()},'primary'),btn('学習データ移行',migrationSettings085),btn('学年別の初期設定に戻す',()=>{delete active.customTime;save();dashboard()}),btn('戻る',dashboard))}

window.questCanReload=()=>!session;
