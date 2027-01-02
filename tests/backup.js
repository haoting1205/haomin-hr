// OneDrive 資料夾備份測試：node tests/backup.js [截圖資料夾]
// 資料全為虛構；所有對外連線一律擋下；資料夾用瀏覽器內建的暫存空間代替。
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const file=process.env.HR_HTML||path.join(__dirname,'..','index.html'),html=fs.readFileSync(file),out=process.argv[2];
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+m)};
(async()=>{
  const b=await chromium.launch();
  const open=async(w=1366,h=768)=>{
    const ctx=await b.newContext({viewport:{width:w,height:h}}),p=await ctx.newPage();p.errs=[];p.msgs=[];p.ext=[];
    p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>{p.msgs.push(d.message());d.accept()});
    await p.route('**/*',r=>{if(r.request().url()==='https://hr.test/')return r.fulfill({contentType:'text/html;charset=utf-8',body:html});p.ext.push(r.request().url());return r.abort()});
    await p.goto('https://hr.test/');await p.waitForTimeout(1500);
    await p.evaluate(()=>{
      window.save=function(){};window.__perm='granted';window.__asked=0;
      FileSystemHandle.prototype.queryPermission=async()=>window.__perm;
      FileSystemHandle.prototype.requestPermission=async()=>{window.__asked++;return window.__perm=window.__answer||'granted'};
      window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('系統備份',{create:true});
      window.__files=async()=>{const r=await navigator.storage.getDirectory();const d=await r.getDirectoryHandle('系統備份',{create:true});const o={};for await(const[n,f]of d.entries())o[n]=JSON.parse(await(await f.getFile()).text());return o};
      const Q={get:()=>new Promise(()=>{}),set:()=>Promise.resolve(),update:()=>Promise.resolve(),onSnapshot:()=>()=>{}};['doc','where','limit','orderBy','collection'].forEach(k=>Q[k]=()=>Q);
      window.__login=role=>{db=Q;_acctReady=true;_obT0=Date.now()-60000;fbFullBackup=function(){};logAudit=function(){};
        staff=[{id:'e1',name:'測試一',role:'兼職',store:'交大店',salary:200},{id:'e2',name:'測試二',role:'兼職',store:'交大店',salary:200}];
        punchRecords=[{id:'p1',empId:'e1'}];curUser={user:'t',role};document.getElementById('login-screen').style.display='none';applyRole(role,'');renderAll=function(){}};
      window.__warn=()=>{const d=document.getElementById('ob-warn');return d.style.display==='none'?'':d.textContent};
    });return p};
  const today=()=>{const n=new Date();return'人資系統_備份_'+n.getFullYear()+String(n.getMonth()+1).padStart(2,'0')+String(n.getDate()).padStart(2,'0')+'.json'};
  const p=await open(),auto=()=>p.evaluate(()=>obAuto()),warn=()=>p.evaluate(()=>__warn()),files=()=>p.evaluate(()=>__files());
  ok(!p.ext.some(u=>/accounts\.google|googleapis\.com\/upload/.test(u)),'不再載入 Google 登入或上傳 Google Drive');
  await auto();ok(await warn()==='','未登入不提醒');
  await p.evaluate(()=>__login('店長'));await auto();ok(await warn()==='','店長不提醒');
  await p.evaluate(()=>obPickDir());ok(/權限不足/.test(p.msgs.pop()||'')&&!Object.keys(await files()).length,'店長不能設定備份資料夾');
  await p.evaluate(()=>__login('老闆'));await auto();ok(/尚未設定/.test(await warn()),'老闆未設定資料夾會提醒');
  if(out)await p.screenshot({path:out+'/hr_warn_1366.png'});
  const lo=await p.locator('.topbar .bar-btn',{hasText:'登出'}).count();ok(lo&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'提醒列不會撐寬畫面');
  await p.locator('#ob-warn button',{hasText:'設定資料夾'}).click();await p.waitForTimeout(600);
  let f=await files();ok(f[today()]&&f[today()].staff.length===2&&f[today()].punchRecords.length===1&&/已讀回核對/.test(p.msgs.join()),'設定後立刻寫入今天的備份並核對');
  ok(await warn()==='','備份成功後提醒消失');
  const ts=f[today()].ts;await auto();ok((await files())[today()].ts===ts,'8 小時內不重複寫入');
  const ago=h=>p.evaluate(h=>localStorage.setItem('hm_hrob_last',new Date(Date.now()-h*3600000).toISOString()),h);
  await ago(9);await auto();f=await files();ok(f[today()].ts!==ts,'超過 8 小時自動寫入');
  await ago(30);await p.evaluate(()=>{__perm='prompt'});await auto();ok(/需要您同意/.test(await warn())&&await p.evaluate(()=>__asked)===0,'需要同意時只提醒，不自行跳視窗');
  await p.locator('#ob-warn button',{hasText:'立即備份'}).click();await p.waitForTimeout(500);ok(await p.evaluate(()=>__asked)===1&&await warn()==='','按立即備份即完成');
  await ago(30);const t2=(await files())[today()].ts;
  await p.evaluate(()=>{_acctReady=false});await auto();ok((await files())[today()].ts===t2,'雲端資料未到齊不寫入');
  await p.evaluate(()=>{_obT0-=400000});await auto();ok(/尚未連上雲端/.test(await warn()),'長時間連不上雲端會提醒');
  await p.evaluate(()=>{_acctReady=true;window.__s=staff;staff=[]});await auto();ok((await files())[today()].ts===t2&&/尚未載入/.test(await warn()),'員工資料為空不覆蓋舊備份');
  await p.evaluate(()=>{staff=__s;_obNext=0;window.__cw=FileSystemFileHandle.prototype.createWritable;FileSystemFileHandle.prototype.createWritable=async()=>{throw new Error('磁碟已滿')}});
  const l1=await p.evaluate(()=>localStorage.getItem('hm_hrob_last'));await auto();ok(/磁碟已滿/.test(await warn())&&await p.evaluate(()=>localStorage.getItem('hm_hrob_last'))===l1,'寫入失敗會說明，且不記成功');
  await p.evaluate(()=>{_obNext=0;FileSystemFileHandle.prototype.createWritable=async function(){return{async write(){},async close(){}}}});
  await auto();ok(/不一致/.test(await warn()),'檔案沒真的寫進去會被發現');
  await p.evaluate(()=>{FileSystemFileHandle.prototype.createWritable=__cw;_obNext=0});await auto();ok(await warn()==='','恢復後自動補寫');
  await p.evaluate(()=>{openBackupManager()});const mgr=await p.evaluate(()=>document.body.innerText);ok(!/Google Drive/.test(mgr)&&/系統備份/.test(mgr),'備份管理中心不再提到 Google Drive');
  if(out)await p.screenshot({path:out+'/hr_mgr_1366.png'});
  const bk=(await files())[today()];ok(['s','SAL','sal','staff','auditLog','userAccounts','payHistory','leaveRecords','otRecords','posChanges'].filter(k=>k in bk).length>=9,'備份內容涵蓋原 Google Drive 版的項目');
  ok(!p.errs.length,'沒有網頁錯誤 '+p.errs.slice(0,2));
  const m=await open(390,844);await m.evaluate(()=>{delete window.showDirectoryPicker;Object.defineProperty(window,'showDirectoryPicker',{value:undefined});__login('老闆')});await m.evaluate(()=>obAuto());ok(await m.evaluate(()=>__warn())==='','手機不提醒');
  const s=await open();await s.evaluate(()=>{__login('老闆')});await s.evaluate(()=>obAuto());await s.locator('#ob-warn button',{hasText:'不負責'}).click();await s.evaluate(()=>obAuto());ok(await s.evaluate(()=>__warn())==='','選擇「這台電腦不負責備份」後不再提醒');
  console.log(bad?`共 ${bad} 個問題`:'✓ 全部通過');await b.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
