/* 新舊版比對：同一份虛構資料、同一組操作，比對寫入內容、提示次數、按鈕與權限、薪資。
   用法：node compare.js 舊版離線.html 新版離線.html [xlsx.full.min.js] */
const {chromium}=require('playwright'),fs=require('fs');const [,,O,NW,XL,ONLY]=process.argv;
/* 環境變數 PART=1 只做操作步驟與薪資、PART=2 只做逐一點按，可同時執行以縮短時間 */
const PART=process.env.PART;let DOCS=0,FILES=0;const body=f=>{const B=fs.readFileSync(f);if(B[0]===80&&B[1]===75)try{return require('child_process').execFileSync('unzip',['-p',f,'xl/*.xml'],{maxBuffer:1e8}).toString()}catch(e){return'xlsx '+B.length}return B.toString()};
const norm=s=>s.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g,'<iso>').replace(/\b\d\d:\d\d:\d\d\b/g,'<t>').replace(/1[78]\d{11}/g,'<ms>').replace(/"(id|ts|_w|wid|sid|nonce)":"[^"]*"/g,'"$1":"<id>"').replace(/<ms>[a-z0-9_]*/g,'<ms>');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,a,c)=>{const same=JSON.stringify(a)===JSON.stringify(c);if(!same)fail++;console.log((same?'相同 ':'不同 ')+n);if(!same){const x=JSON.stringify(a),y=JSON.stringify(c);let i=0;while(x[i]===y[i])i++;console.log('  舊…',x.slice(Math.max(0,i-160),i+200),'\n  新…',y.slice(Math.max(0,i-160),i+200))}};
async function open(f,user){const x=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true}),p=await x.newPage();p.dl=[];p.on('download',d=>p.dl.push(d));p.setDefaultTimeout(6000);p.log=[];p.errs=[];p.ext=[];
  p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>{p.log.push(d.type());d.type()==='prompt'?d.accept('測試備註'):d.accept()});
  await p.route('**/*',r=>{const u=r.request().url();if(u==='http://hr.test/')return r.fulfill({contentType:'text/html;charset=utf-8',body:fs.readFileSync(f)});if(/^https?:/.test(u))p.ext.push(u);if(XL&&/xlsx/.test(u))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(XL)});return r.abort()});
  await p.addInitScript(()=>{window.print=()=>{};window.__docs=[];window.open=()=>{const i=window.__docs.push('')-1;return{document:{write:h=>{window.__docs[i]+=h},close(){},open(){}},print(){},focus(){},close(){}}}});await p.goto('http://hr.test/');await p.waitForTimeout(700);await p.fill('#login-user',user);await p.fill('#login-pass','test1234');await p.click('[onclick="doLogin()"]');await p.waitForTimeout(4000);
  await p.evaluate(()=>{document.querySelectorAll('.ov.show').forEach(e=>e.classList.remove('show'))});
  if(user!=='test-emp')await p.evaluate(()=>{schedStore='交大店';document.getElementById('sched-store').value='交大店';switchTab('sched');renderAll()});return p}
const quiet=p=>p.evaluate(()=>new Promise(r=>{let n=-1,c=0;const t=setInterval(()=>{const k=window.__writes.length;c=k===n?c+1:0;n=k;if(c>=9){clearInterval(t);r()}},150)}));
/* 延遲寫入的先後可能不同，等寫入停止後以「去除重複、排序」比對 */
const W=async p=>{await quiet(p);return p.evaluate(()=>{const w=window.__writes;window.__writes=[];return w.map(x=>JSON.stringify(x))})};/* 員工統計摘要（empStats）與版本戳記為定時寫入，落在哪一步不固定，改於最後比對。每份文件比最後一次寫入；打卡類逐筆累加的寫入全部比 */
const U=a=>{const m={};a.filter(x=>!/hrdata\/empStats|settings\/sysver/.test(x)).map(norm).forEach((x,i)=>{const k=x.match(/"path":"([^"]*)/)[1];m[/"union"/.test(x)?k+x:k]=x});return Object.keys(m).sort().map(k=>m[k])};
/* 新版按鈕收於分類選單，先展開再點選 */
const tap=async(p,sel)=>{if(!await p.locator(sel).isVisible())await p.evaluate(s=>{const g=document.querySelector(s).closest('.hm-group');[...g.parentNode.previousElementSibling.querySelectorAll('.hm-pick')][[...g.parentNode.children].indexOf(g)].click()},sel);await p.click(sel)};
const steps={
 '編輯班次：改時間':async p=>{await p.locator('#tbl .day-cell').nth(3).click({position:{x:10,y:10}});await p.fill('#es-h','8');await p.fill('#ee-h','17');await p.click('#ov-edit .btn-apply')},
 '編輯班次：改特休':async p=>{await p.locator('#tbl .day-cell').nth(8).click({position:{x:10,y:10}});await p.click('#t-特休');await p.click('#ov-edit .btn-apply')},
 '編輯班次：支援班':async p=>{await p.locator('#tbl .day-cell').nth(9).click({position:{x:10,y:10}});await p.click('#t-支援時薪');await p.fill('#e-supprate','230');await p.click('#ov-edit .btn-apply')},
 '編輯班次：清除':async p=>{await p.locator('#tbl .day-cell').nth(4).click({position:{x:10,y:10}});await p.locator('#ov-edit button').filter({hasText:'清除'}).click();await p.evaluate(()=>closeEdit())},
 '個人備註':async p=>{await p.locator('#tbl [onclick*="editDayNote"]').nth(2).click()},
 '上一步':async p=>{await p.click('#btn-undo')},'下一步':async p=>{await p.click('#btn-redo')},
 '營業額輸入':async p=>{const r=p.locator('#tbl .rev-inp').nth(2);await r.fill('32100');await r.blur()},
 '班表核對':async p=>{await p.click('#btn-sched-confirm')},
 '複製上月':async p=>{await tap(p,'[onclick="copyLastMonth()"]')},
 '覆核鎖定':async p=>{if(await p.locator('#btn-sched-lock').isVisible())await p.click('#btn-sched-lock')},
 '鎖定後編輯':async p=>{await p.locator('#tbl .day-cell').nth(3).click({position:{x:10,y:10}});await p.evaluate(()=>closeEdit())},
 '解除鎖定':async p=>{if(await p.locator('#btn-sched-lock').isVisible())await p.click('#btn-sched-lock')},
 '新增假單':async p=>{await p.click('#tab-leave');await p.click('#panel-leave [onclick^="openLeaveApply"]');await p.selectOption('#lv-emp',{index:2});await p.selectOption('#lv-type','病假');const d=new Date().toISOString().slice(0,8);await p.fill('#lv-start',d+'20');await p.fill('#lv-end',d+'21');await p.fill('#lv-reason','測試');await p.click('#ov-leave-apply .btn-apply')},
 '假單核准':async p=>{await p.locator('#leave-tbl select').nth(0).selectOption('已核准')},
 '假單駁回':async p=>{await p.locator('#leave-tbl select').nth(1).selectOption('已駁回')},
 '刪除假單':async p=>{await p.locator('#leave-tbl [onclick^="deleteLeave"]').last().click()},
 '代打卡':async p=>{await p.click('.bar-right>[onclick="openPunch()"]');await p.selectOption('#punch-emp',{index:3});await p.click('[onclick="doPunch(\'上班\')"]');await p.waitForTimeout(800)},
 '補打卡':async p=>{if(!await p.locator('#ov-punch').isVisible())await p.click('.bar-right>[onclick="openPunch()"]');await p.fill('#proxy-time-h','9');await p.fill('#proxy-time-m','5');await p.fill('#proxy-reason','測試');await p.click('[onclick="doProxyPunch()"]');await p.waitForTimeout(600);await p.evaluate(()=>closePunch())},
 /* 第二批：薪資、員工 */
 '薪資：改金額':async p=>{await p.click('#tab-pay');const i=p.locator('#pay-tbl input[data-eid="e2"]').nth(1);await i.fill('2600');await i.press('Tab')},
 '薪資：核對':async p=>{await p.locator('#pay-tbl [onchange="togglePayChk(\'e2\')"]').click()},
 '薪資：拋轉':async p=>{await p.locator('#pay-tbl [onchange="togglePayPush(\'e3\')"]').click()},
 '薪資：備註':async p=>{const i=p.locator('#pay-tbl [onchange^="setPN(\'e2\'"]');await i.fill('測試備註');await i.press('Tab')},
 '薪資：切換門市':async p=>{await p.selectOption('#pay-store','交大店');await p.selectOption('#pay-store',{index:0})},
 '薪資：雲端存檔':async p=>{await tap(p,'[onclick="commitPayroll()"]')},
 '員工：編輯儲存':async p=>{await p.click('#tab-emp');await p.evaluate(()=>closeEmpDetail());await p.locator('#panel-emp [onclick="openEmpDetail(\'e3\')"]').last().click();await p.fill('#ed-phone','0900111222');await p.selectOption('#ed-gender',{index:1});await p.click('#ov-emp-detail .btn-apply')},
 '員工：必填檢查':async p=>{await p.click('[onclick="openAddEmpDetail()"]');await p.fill('#ed-name','');await p.click('#ov-emp-detail .btn-apply')},
 '員工：新增':async p=>{await p.fill('#ed-name','新增測試');await p.fill('#ed-hire','2026-12-01');await p.click('#ov-emp-detail .btn-apply');await p.evaluate(()=>closeEmpDetail())},
 '員工：搜尋':async p=>{await p.fill('#emp-search','陳');await p.fill('#emp-search','')},
 '員工：刪除':async p=>{await p.locator('#panel-emp [onclick^="delEmp("]').last().click()}};
const inv=async p=>{const out={};for(const t of await p.evaluate(()=>[...document.querySelectorAll('.tabs>.tab')].filter(e=>e.style.display!=='none').map(e=>e.id.slice(4)))){if(t!=='dl')await p.evaluate(t=>switchTab(t),t);
  out[t]=await p.evaluate(()=>{const get=()=>{document.getElementById('bar-more').classList.add('show');const r=[...document.querySelectorAll('button,[onclick],select,input,label.bar-btn')].filter(e=>!e.closest('.ov,#login-screen,#hm-bottom,.hm-seg,.hm-fn')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getAttribute('onclick')||e.getAttribute('onchange')||(e.querySelector('input')||e).getAttribute('onchange')||e.id||e.className);document.getElementById('bar-more').classList.remove('show');return r};let all=get();for(const b of document.querySelectorAll('.panel.active .hm-pick')){b.click();all=all.concat(get());b.click()}return[...new Set(all.filter(x=>!/toggleBarMenu/.test(x)))].sort()})}return out};
await Promise.all((ONLY?ONLY.split(','):['test-boss','test-mgr','test-emp']).map(async u=>{const [o,n]=await Promise.all([open(O,u),open(NW,u)]);
  const [io,in_]=await Promise.all([inv(o),inv(n)]);ok(u+' 可見分頁',Object.keys(io),Object.keys(in_));for(const t in io){const A=io[t],B=in_[t]||[];ok(`${u} ${t} 可用操作 ${A.length} 項（舊有新無／新有舊無）`,[[],[]],[A.filter(x=>!B.includes(x)),B.filter(x=>!A.includes(x))])}
  if(u!=='test-emp'){
    for(const p of[o,n])await p.evaluate(()=>{switchTab('sched')}),await quiet(p),await p.evaluate(()=>{window.__writes=[]});
    if(PART!=='2')for(const k in steps){if(u==='test-mgr'&&/^薪資/.test(k))continue;/* 店長無薪資分頁，已於可見分頁比對 */const r=await Promise.all([o,n].map(async p=>{p.log=[];let e='';try{await steps[k](p)}catch(x){e='操作失敗 '+x.message.split('\n')[0]}return[e,p.log.join(),U(await W(p))]}));
      ok(`${u} ${k}（寫入 ${r[0][2].length} 筆、提示 ${r[0][1]||'無'}${r[0][0]?'、'+r[0][0]:''}）`,...r)}
    // 逐一按下第一批畫面的按鈕，比對開啟的視窗、內部可操作項目與寫入
    if(PART!=='1'){const list=await o.evaluate(()=>[...document.querySelectorAll('#panel-sched .sched-bar [onclick],#panel-leave .emp-toolbar [onclick],.bar-right>[onclick],#bar-more [onclick],#panel-report [onclick],#panel-pay .payroll-header [onclick],#panel-emp .emp-toolbar [onclick],#pay-tbl [onclick*="(\'e2\')"],#emp-list [onclick*="(\'e2\')"]')].filter(e=>!/logout|toggleBarMenu|delEmp|commitPayroll|Confirm|Lock|copyLast|undo|redo/i.test(e.getAttribute('onclick'))).map(e=>e.getAttribute('onclick')));
    let same=0,bad=[];/* 門市篩選會隱藏員工列，排到最後 */const order=[...new Set(list)].sort((a,b)=>/setStoreFilter/.test(a)-/setStoreFilter/.test(b));for(const c of order){if(process.env.V)console.log(u,c.slice(0,80),Date.now()%1e6);const r=await Promise.all([o,n].map(async p=>{p.log=[];p.dl=[];await p.evaluate(c=>{document.querySelectorAll('.ov.show').forEach(e=>e.classList.remove('show'));const e=[...document.querySelectorAll('[onclick]')].find(e=>e.getAttribute('onclick')===c);if(!e)throw Error('按鈕已不在畫面：'+c);e.click()},c).catch(e=>p.miss=(p.miss||[]).concat(e.message.split('\n')[0]));await p.waitForTimeout(250);const dl=[];for(const d of p.dl)dl.push(d.suggestedFilename(),body(await d.path()));const docs=await p.evaluate(()=>window.__docs.splice(0));dl.push(...docs);DOCS+=docs.length;FILES+=p.dl.length;
      const v=await p.evaluate(()=>[...document.querySelectorAll('.ov.show,#ov-mp')].map(e=>[e.id,[...e.querySelectorAll('[onclick],[onchange],input,select')].map(x=>x.getAttribute('onclick')||x.getAttribute('onchange')||x.id)]));return[v,p.log.join(),dl,(await p.evaluate(()=>{const w=window.__writes;window.__writes=[];return w.map(x=>JSON.stringify(x))})).filter(x=>!/hrdata\/empStats|settings\/sysver/.test(x)).map(norm)]}));
      const f=s=>norm(JSON.stringify(s));if(f(r[0])===f(r[1]))same++;else bad.push([c,f(r[0]).slice(0,300),f(r[1]).slice(0,300)])}
    ok(`${u} 逐一點按 ${same+bad.length} 個按鈕`,[],bad);ok(`${u} 點按時按鈕均存在`,[[],[]],[o.miss||[],n.miss||[]])}}
  if(u==='test-boss'&&PART!=='2'){const pay=p=>p.evaluate(()=>{const R={};for(const [y,m] of[[curY,curM],curM===1?[curY-1,12]:[curY,curM-1]])for(const mode of['sched','punch']){const a=curY,b=curM;curY=y;curM=m;attendRule.unpaidMode=mode;staff.forEach(e=>R[y+m+mode+e.id]=JSON.stringify(calcPayRow(e)));R[y+m+mode+'hr']=JSON.stringify(buildHrCost());curY=a;curM=b}return R}).then(r=>{for(const k in r)r[k]=norm(r[k]);return r});const[a,c]=[await pay(o),await pay(n)];ok(`薪資計算 ${Object.keys(a).length} 筆`,a,c);
    const fin=p=>p.evaluate(async()=>{syncEmpStats();await new Promise(r=>setTimeout(r,300));const d=window.__fakeDB();return JSON.stringify(d)}).then(norm);ok('操作後完整資料內容',await fin(o),await fin(n))}
  ok(u+' 網頁錯誤',o.errs,n.errs);console.log(u,'新版對外網域',[...new Set(n.ext.map(x=>new URL(x).host))].join('、'))}));
console.log(`比對下載檔案 ${FILES/2} 份、彈出文件 ${DOCS/2} 份`);await b.close();console.log(fail?`共 ${fail} 項不同`:'全部相同')})().catch(e=>{console.error(e);process.exit(1)});
