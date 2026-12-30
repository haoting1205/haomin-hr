/* 特休結算與示範登入測試：node tests/vac-settle.js index.html
   封鎖外網，不會連到正式資料庫；使用假員工，不需要備份檔。 */
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
  const html=fs.readFileSync(process.argv[2]||'index.html'),b=await chromium.launch(),p=await b.newPage(),errs=[];
  let answers=[],alerts=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('dialog',d=>{if(d.type()==='prompt'){const a=answers.shift();return a==null?d.dismiss():d.accept(a)}alerts.push(d.message());return d.accept()});
  await p.route('**/*',r=>r.request().url()==='http://hr.test/'?r.fulfill({contentType:'text/html;charset=utf-8',body:html}):r.abort());
  await p.goto('http://hr.test/');await p.waitForTimeout(3000);
  let bad=0;const ok=(n,got,want)=>{const y=JSON.stringify(got)===JSON.stringify(want);if(!y)bad++;console.log((y?'✓ ':'✗ ')+n+(y?'':`：得到 ${JSON.stringify(got)}，應為 ${JSON.stringify(want)}`))};
  const guest=await p.evaluate(()=>{_acctReady=true;document.getElementById('login-user').value='guest';document.getElementById('login-pass').value=['guest','2026'].join('');doLogin();return{user:curUser,shown:document.getElementById('login-screen').style.display!=='none',demo:isDemo}});
  ok('示範帳號不能登入',guest,{user:null,shown:true,demo:false});
  await p.evaluate(()=>{db=null;curUser={user:'t',role:'老闆',empId:''};curY=115;curM=10;/* 月份以畫面上的選單為準 */document.getElementById('sy').value=115;document.getElementById('sm').value=10;customPay={};
    staff=[{id:'pt',name:'兼職甲',role:'兼職',store:'交大店',salary:196,hire_date:'2023-05-04'},{id:'ft',name:'正職乙',role:'內場正職人員',store:'交大店',salary:35000,hire_date:'2023-05-04'}]});
  const settle=async(id,a)=>{answers=a.slice();alerts=[];await p.evaluate(i=>showVacSettle(i,0),id);return p.evaluate(i=>{const r=calcPayRow(staff.find(e=>e.id===i));return[r.vacPay,r.vacNeedHrs]},id)};
  ok('兼職 10 天×8 小時',await settle('pt',['10','8']),[15680,false]);
  ok('完成訊息寫出金額',/15,680/.test(alerts.join()),true);
  ok('每日工時按取消，不改原設定',await settle('pt',['5',null]),[15680,false]);
  ok('每日工時填 0，不儲存',await settle('pt',['5','0']),[15680,false]);
  ok('每日工時填 24，不儲存',await settle('pt',['5','24']),[15680,false]);
  ok('每日工時填文字，不儲存',await settle('pt',['5','abc']),[15680,false]);
  ok('兼職 2.5 天×4.5 小時',await settle('pt',['2.5','4.5']),[2205,false]);
  ok('天數填 0 取消折現',await settle('pt',['0']),[0,false]);
  const f=await p.evaluate(()=>calcPayRow(staff[1]).dayWage);
  ok('月薪同仁仍為全薪/30',(await settle('ft',['3']))[1]===false&&Math.abs((await p.evaluate(()=>calcPayRow(staff[1]).vacPay))-f*3)<=2,true);
  ok('舊紀錄只有天數：金額不變並提醒',await p.evaluate(()=>{customPay={};customPay[cpKey()]={pt:{_vacd:10}};const r=calcPayRow(staff[0]);renderPay();return[r.vacPay,r.vacNeedHrs,document.getElementById('panel-pay').textContent.includes('兼職折現未填工時')]}),[65,true,true]);
  ok('請假頁不再顯示錯誤金額',await p.evaluate(()=>{renderLeave();const t=document.getElementById('leave-quota-cards').textContent;return[t.includes('時薪制，請用「特休結算」'),/折算 NT\$98/.test(t)]}),[true,false]);
  ok('特休總覽可開啟',await p.evaluate(()=>{showVacOverview();return document.getElementById('vac-ov').textContent.includes('196×工時×')}),true);
  ok('網頁沒有錯誤',errs,[]);
  await b.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
