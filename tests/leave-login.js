// 離職日與登入測試：node tests/leave-login.js
// 資料全為虛構；所有對外連線一律擋下。HR_HTML 可指定要測的檔案。
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(process.env.HR_HTML||path.join(__dirname,'..','index.html'));
let bad=0;const ok=(c,m,x)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+m+(c||x===undefined?'':'  實際：'+JSON.stringify(x)))};
const day=n=>new Date(Date.now()+288e5+n*864e5).toISOString().slice(0,10);
(async()=>{
  const b=await chromium.launch(),ctx=await b.newContext({timezoneId:'America/Los_Angeles'}),p=await ctx.newPage();
  const errs=[];let msgs=[],accept=true;
  p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{msgs.push(d.message());accept?d.accept():d.dismiss()});
  await p.route('**/*',r=>r.request().url()==='https://hr.test/'?r.fulfill({contentType:'text/html;charset=utf-8',body:html}):r.abort());
  await p.goto('https://hr.test/');await p.waitForTimeout(1500);
  await p.evaluate(()=>{
    window.save=function(){};window.saveStaff=function(){};window.renderAll=function(){};window.applyRole=(r,e)=>{curUser.role=r};
    window.__log=[];window.logAudit=(a,d)=>__log.push(a+' '+d);window._g1ServerLogin=function(){};window._upgradeLegacyHash=function(){};window.loadNewHireApply=function(){};
    window.__cloud={accounts:[],emps:{}};const Q={set:()=>Promise.resolve(),onSnapshot:()=>()=>{}};
    db={collection:n=>/employees$/.test(n)?{get:async()=>({forEach:f=>Object.entries(__cloud.emps).forEach(([id,v])=>f({id,data:()=>v}))})}:{doc:i=>({...Q,id:i})},
      runTransaction:async f=>f({get:async()=>({exists:true,data:()=>({userAccounts:JSON.parse(JSON.stringify(__cloud.accounts))})}),update:(r,v)=>{__cloud.accounts=v.userAccounts}})};
    window.__set=(leave,role)=>{staff=[{id:'e1',name:'測試一',emp_no:'t1',leave_date:leave},{id:'e2',name:'測試二',emp_no:'t2'}];
      userAccounts=[{user:'boss',pass:hashPass('Boss1234x','boss'),role:'老闆',empId:'e1'},{user:'t1',pass:hashPass('Pass1234','t1'),role:role||'店長',empId:'e1'},{user:'t2',pass:hashPass('Pass1234','t2'),role:'員工',empId:'e2'}];
      _acctReady=true;_leftAsked=true;curUser=null;_waitSess=null;document.getElementById('login-err').textContent='';document.getElementById('login-screen').style.display='flex'};
    window.__in=(u,w)=>{document.getElementById('login-user').value=u;document.getElementById('login-pass').value=w;doLogin();return{in:!!curUser,msg:document.getElementById('login-err').textContent}};
  });
  const tryIn=(leave,u='t1',w='Pass1234')=>p.evaluate(([l,u,w])=>{__set(l);return __in(u,w)},[leave,u,w]);
  let r=await tryIn(day(-1));ok(!r.in&&/已離職/.test(r.msg),'離職日已過、帳號未停用：擋下',r);
  r=await tryIn(day(0));ok(r.in,'離職日當天可登入（電腦為美國時區，仍以台灣日期判斷）',r);
  r=await tryIn(day(1));ok(r.in,'離職日在未來可登入',r);
  r=await tryIn('');ok(r.in,'沒有離職日可登入',r);
  r=await tryIn(day(-1),'boss','Boss1234x');ok(r.in,'boss 主帳號不受影響',r);
  r=await tryIn(day(-1),'t2');ok(r.in,'其他員工不受影響',r);
  r=await p.evaluate(l=>{__set('');__in('t1','Pass1234');staff[0].leave_date=l;_verifyCurUser();return{in:!!curUser,msg:document.getElementById('login-err').textContent}},day(-1));
  ok(!r.in&&/已離職/.test(r.msg),'已登入者在員工資料更新後自動登出',r);
  r=await p.evaluate(l=>{__set(l);_waitSess={user:'t1',pass:userAccounts[1].pass};_verifyCurUser();const a=!!curUser;__set('');_waitSess={user:'t1',pass:userAccounts[1].pass};_verifyCurUser();return[a,!!curUser]},day(-1));
  ok(!r[0]&&r[1],'「記住我」：離職者不自動登入，在職者照常',r);
  // 儲存員工資料時的帳號同步
  const sync=(role,from,to,left,me='老闆')=>p.evaluate(([role,from,to,left,me])=>{__set(to,role);curUser={user:'boss',role:me};if(left)userAccounts[1].leftRole=left;_syncAcctLeave('e1','測試一',from);return[userAccounts[1].role,userAccounts[1].leftRole||'',userAccounts[0].role]},[role,from,to,left,me]);
  r=await sync('店長','',day(-1));ok(r[0]==='已停用'&&r[1]==='店長'&&r[2]==='老闆','填入已過的離職日：停用並記下原角色',r);
  msgs=[];r=await sync('店長','',day(3));ok(r[0]==='店長'&&/當天仍可登入/.test(msgs.join()),'填入未來離職日：不停用並說明',r);
  r=await sync('已停用',day(-1),'','店長');ok(r[0]==='店長'&&!r[1],'離職日清空：恢復原角色',r);
  r=await sync('已停用',day(-1),'','');ok(r[0]==='員工','舊資料沒有記原角色：恢復為員工',r);
  r=await sync('已停用',day(-1),'','老闆','店長');ok(r[0]==='員工','店長操作時不會恢復成較高的角色',r);
  r=await sync('已停用','','','');ok(r[0]==='已停用','原本沒有離職日的停用帳號不會被恢復',r);
  // 老闆登入後的提醒
  const ask=(yes,role='老闆')=>{msgs=[];accept=yes;return p.evaluate(async([l,role])=>{__set(l);__log.length=0;__cloud.emps={e1:staff[0],e2:staff[1]};__cloud.accounts=JSON.parse(JSON.stringify(userAccounts));__cloud.accounts.push({user:'other',role:'員工',empId:'e2'});
    curUser={user:'boss',role};_leftAsked=false;_askLeftAccts();await new Promise(s=>setTimeout(s,300));return{roles:__cloud.accounts.map(a=>a.user+':'+a.role),left:__cloud.accounts[1].leftRole,log:__log.join()}},[day(-1),role])};
  r=await ask(false);ok(/測試一（t1）/.test(msgs[0]||'')&&!/boss/.test(msgs[0])&&r.roles.join()==='boss:老闆,t1:店長,t2:員工,other:員工','列出名單；按取消不改帳號',[msgs,r]);
  r=await ask(true);ok(r.roles.join()==='boss:老闆,t1:已停用,t2:員工,other:員工'&&r.left==='店長'&&/t1/.test(r.log),'按確定只停用名單內的帳號，其他帳號原封不動',r);
  r=await ask(true,'店長');ok(!msgs.length&&r.roles[1]==='t1:店長','店長登入不會出現提醒',[msgs,r]);
  ok(!errs.length,'沒有程式錯誤',errs);
  await b.close();console.log(bad?'\n✗ '+bad+' 項失敗':'\n全部通過');process.exit(bad?1:0);
})();
