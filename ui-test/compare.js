/* 新舊版比對：同一份虛構資料、同一組操作，比對寫入內容、提示次數、按鈕與權限、薪資。
   用法：node compare.js 舊版離線.html 新版離線.html [xlsx.full.min.js] */
const {chromium}=require('playwright'),fs=require('fs');const [,,O,NW,XL,ONLY]=process.argv;
const norm=s=>s.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g,'<iso>').replace(/\b\d\d:\d\d:\d\d\b/g,'<t>').replace(/1[78]\d{11}/g,'<ms>').replace(/"(id|ts|_w|wid|sid|nonce)":"[^"]*"/g,'"$1":"<id>"').replace(/<ms>[a-z0-9_]*/g,'<ms>');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,a,c)=>{const same=JSON.stringify(a)===JSON.stringify(c);if(!same)fail++;console.log((same?'相同 ':'不同 ')+n);if(!same){const x=JSON.stringify(a),y=JSON.stringify(c);let i=0;while(x[i]===y[i])i++;console.log('  舊…',x.slice(Math.max(0,i-160),i+200),'\n  新…',y.slice(Math.max(0,i-160),i+200))}};
async function open(f,user){const x=await b.newContext({viewport:{width:1280,height:900}}),p=await x.newPage();p.setDefaultTimeout(6000);p.log=[];p.errs=[];p.ext=[];
  p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>{p.log.push(d.type());d.type()==='prompt'?d.accept('測試備註'):d.accept()});
  await p.route('**/*',r=>{const u=r.request().url();if(u==='http://hr.test/')return r.fulfill({contentType:'text/html;charset=utf-8',body:fs.readFileSync(f)});if(/^https?:/.test(u))p.ext.push(u);if(XL&&/xlsx/.test(u))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(XL)});return r.abort()});
  await p.addInitScript(()=>{window.print=()=>{}});await p.goto('http://hr.test/');await p.waitForTimeout(700);await p.fill('#login-user',user);await p.fill('#login-pass','test1234');await p.click('[onclick="doLogin()"]');await p.waitForTimeout(4000);
  await p.evaluate(()=>{document.querySelectorAll('.ov.show').forEach(e=>e.classList.remove('show'))});
  if(user!=='test-emp')await p.evaluate(()=>{schedStore='交大店';document.getElementById('sched-store').value='交大店';switchTab('sched');renderAll()});return p}
const quiet=p=>p.evaluate(()=>new Promise(r=>{let n=-1,c=0;const t=setInterval(()=>{const k=window.__writes.length;c=k===n?c+1:0;n=k;if(c>=9){clearInterval(t);r()}},150)}));
/* 延遲寫入的先後可能不同，等寫入停止後以「去除重複、排序」比對 */
const W=async p=>{await quiet(p);return p.evaluate(()=>{const w=window.__writes;window.__writes=[];return w.map(x=>JSON.stringify(x))})};/* 員工統計摘要（empStats）與版本戳記為定時寫入，落在哪一步不固定，改於最後比對。每份文件比最後一次寫入；打卡類逐筆累加的寫入全部比 */
const U=a=>{const m={};a.filter(x=>!/hrdata\/empStats|settings\/sysver/.test(x)).map(norm).forEach((x,i)=>{const k=x.match(/"path":"([^"]*)/)[1];m[/"union"/.test(x)?k+x:k]=x});return Object.keys(m).sort().map(k=>m[k])};
const steps={
 '編輯班次：改時間':async p=>{await p.locator('#tbl .day-cell').nth(3).click({position:{x:10,y:10}});await p.fill('#es-h','8');await p.fill('#ee-h','17');await p.click('#ov-edit .btn-apply')},
 '編輯班次：改特休':async p=>{await p.locator('#tbl .day-cell').nth(8).click({position:{x:10,y:10}});await p.click('#t-特休');await p.click('#ov-edit .btn-apply')},
 '編輯班次：支援班':async p=>{await p.locator('#tbl .day-cell').nth(9).click({position:{x:10,y:10}});await p.click('#t-支援時薪');await p.fill('#e-supprate','230');await p.click('#ov-edit .btn-apply')},
 '編輯班次：清除':async p=>{await p.locator('#tbl .day-cell').nth(4).click({position:{x:10,y:10}});await p.locator('#ov-edit button').filter({hasText:'清除'}).click();await p.evaluate(()=>closeEdit())},
 '個人備註':async p=>{await p.locator('#tbl [onclick*="editDayNote"]').nth(2).click()},
 '上一步':async p=>{await p.click('#btn-undo')},'下一步':async p=>{await p.click('#btn-redo')},
 '營業額輸入':async p=>{const r=p.locator('#tbl .rev-inp').nth(2);await r.fill('32100');await r.blur()},
 '班表核對':async p=>{await p.click('#btn-sched-confirm')},
 '複製上月':async p=>{await p.click('[onclick="copyLastMonth()"]')},
 '覆核鎖定':async p=>{if(await p.locator('#btn-sched-lock').isVisible())await p.click('#btn-sched-lock')},
 '鎖定後編輯':async p=>{await p.locator('#tbl .day-cell').nth(3).click({position:{x:10,y:10}});await p.evaluate(()=>closeEdit())},
 '解除鎖定':async p=>{if(await p.locator('#btn-sched-lock').isVisible())await p.click('#btn-sched-lock')},
 '新增假單':async p=>{await p.click('#tab-leave');await p.click('#panel-leave [onclick^="openLeaveApply"]');await p.selectOption('#lv-emp',{index:2});await p.selectOption('#lv-type','病假');const d=new Date().toISOString().slice(0,8);await p.fill('#lv-start',d+'20');await p.fill('#lv-end',d+'21');await p.fill('#lv-reason','測試');await p.click('#ov-leave-apply .btn-apply')},
 '假單核准':async p=>{await p.locator('#leave-tbl select').nth(0).selectOption('已核准')},
 '假單駁回':async p=>{await p.locator('#leave-tbl select').nth(1).selectOption('已駁回')},
 '刪除假單':async p=>{await p.locator('#leave-tbl [onclick^="deleteLeave"]').last().click()},
 '代打卡':async p=>{await p.click('.bar-right>[onclick="openPunch()"]');await p.selectOption('#punch-emp',{index:3});await p.click('[onclick="doPunch(\'上班\')"]');await p.waitForTimeout(800)},
 '補打卡':async p=>{if(!await p.locator('#ov-punch').isVisible())await p.click('.bar-right>[onclick="openPunch()"]');await p.fill('#proxy-time-h','9');await p.fill('#proxy-time-m','5');await p.fill('#proxy-reason','測試');await p.click('[onclick="doProxyPunch()"]');await p.waitForTimeout(600);await p.evaluate(()=>closePunch())}};
const inv=async p=>{const out={};for(const t of await p.evaluate(()=>[...document.querySelectorAll('.tabs>.tab')].filter(e=>e.style.display!=='none').map(e=>e.id.slice(4)))){if(t!=='dl')await p.evaluate(t=>switchTab(t),t);
  out[t]=await p.evaluate(()=>{document.getElementById('bar-more').classList.add('show');const r=[...document.querySelectorAll('button,[onclick],select,input,label.bar-btn')].filter(e=>!e.closest('.ov,#login-screen,#hm-bottom,.hm-seg')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getAttribute('onclick')||e.getAttribute('onchange')||(e.querySelector('input')||e).getAttribute('onchange')||e.id||e.className);document.getElementById('bar-more').classList.remove('show');return[...new Set(r.filter(x=>!/toggleBarMenu/.test(x)))].sort()})}return out};
await Promise.all((ONLY?ONLY.split(','):['test-boss','test-mgr','test-emp']).map(async u=>{const [o,n]=await Promise.all([open(O,u),open(NW,u)]);
  const [io,in_]=await Promise.all([inv(o),inv(n)]);ok(u+' 可見分頁',Object.keys(io),Object.keys(in_));for(const t in io){const A=io[t],B=in_[t]||[];ok(`${u} ${t} 可用操作 ${A.length} 項（舊有新無／新有舊無）`,[[],[]],[A.filter(x=>!B.includes(x)),B.filter(x=>!A.includes(x))])}
  if(u!=='test-emp'){
    for(const p of[o,n])await p.evaluate(()=>{switchTab('sched')}),await quiet(p),await p.evaluate(()=>{window.__writes=[]});
    for(const k in steps){const r=await Promise.all([o,n].map(async p=>{p.log=[];let e='';try{await steps[k](p)}catch(x){e='操作失敗 '+x.message.split('\n')[0]}return[e,p.log.join(),U(await W(p))]}));
      ok(`${u} ${k}（寫入 ${r[0][2].length} 筆、提示 ${r[0][1]||'無'}${r[0][0]?'、'+r[0][0]:''}）`,...r)}
    // 逐一按下第一批畫面的按鈕，比對開啟的視窗、內部可操作項目與寫入
    const list=await o.evaluate(()=>[...document.querySelectorAll('#panel-sched .sched-bar [onclick],#panel-leave .emp-toolbar [onclick],.bar-right>[onclick],#bar-more [onclick]')].filter(e=>!/logout|toggleBarMenu|Confirm|Lock|copyLast|undo|redo/i.test(e.getAttribute('onclick'))).map(e=>e.getAttribute('onclick')));
    let same=0,bad=[];for(const c of new Set(list)){if(process.env.V)console.log(u,c.slice(0,80),Date.now()%1e6);const r=await Promise.all([o,n].map(async p=>{p.log=[];const dl=[];p.on('download',d=>dl.push(d.suggestedFilename()));await p.evaluate(c=>{document.querySelectorAll('.ov.show').forEach(e=>e.classList.remove('show'));const e=[...document.querySelectorAll('[onclick]')].find(e=>e.getAttribute('onclick')===c);e&&e.click()},c);await p.waitForTimeout(250);
      const v=await p.evaluate(()=>[...document.querySelectorAll('.ov.show,#ov-mp')].map(e=>[e.id,[...e.querySelectorAll('[onclick],[onchange],input,select')].map(x=>x.getAttribute('onclick')||x.getAttribute('onchange')||x.id)]));return[v,p.log.join(),dl,(await p.evaluate(()=>{const w=window.__writes;window.__writes=[];return w.map(x=>JSON.stringify(x))})).map(norm)]}));
      const f=s=>norm(JSON.stringify(s));if(f(r[0])===f(r[1]))same++;else bad.push([c,f(r[0]).slice(0,300),f(r[1]).slice(0,300)])}
    ok(`${u} 逐一點按 ${same+bad.length} 個按鈕`,[],bad)}
  if(u==='test-boss'){const pay=p=>p.evaluate(()=>{const R={};for(const [y,m] of[[curY,curM],curM===1?[curY-1,12]:[curY,curM-1]])for(const mode of['sched','punch']){const a=curY,b=curM;curY=y;curM=m;attendRule.unpaidMode=mode;staff.forEach(e=>R[y+m+mode+e.id]=JSON.stringify(calcPayRow(e)));R[y+m+mode+'hr']=JSON.stringify(buildHrCost());curY=a;curM=b}return R}).then(r=>{for(const k in r)r[k]=norm(r[k]);return r});const[a,c]=[await pay(o),await pay(n)];ok(`薪資計算 ${Object.keys(a).length} 筆`,a,c);
    const fin=p=>p.evaluate(async()=>{syncEmpStats();await new Promise(r=>setTimeout(r,300));const d=window.__fakeDB();return JSON.stringify(d)}).then(norm);ok('操作後完整資料內容',await fin(o),await fin(n))}
  ok(u+' 網頁錯誤',o.errs,n.errs);console.log(u,'新版對外網域',[...new Set(n.ext.map(x=>new URL(x).host))].join('、'))}));
await b.close();console.log(fail?`共 ${fail} 項不同`:'全部相同')})().catch(e=>{console.error(e);process.exit(1)});
