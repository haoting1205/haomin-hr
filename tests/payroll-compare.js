/* 薪資新舊版比對：改版前後，同一份備份資料算出來的薪資必須一致。
   用法：git show origin/main:index.html > /tmp/old.html
         node tests/payroll-compare.js /tmp/old.html index.html 備份檔.json 2026-07 2026-10
   · 需要 Playwright；全程封鎖外網，不會連到正式資料庫。
   · 備份檔含個資，不可放進儲存庫；輸出只有員工編號與欄位名，不印姓名。 */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');
const [,,oldF,newF,bkF,from,to]=process.argv;
if(!to){console.error('用法：node tests/payroll-compare.js 舊版.html 新版.html 備份.json 起月 迄月');process.exit(2)}
const bk=JSON.parse(fs.readFileSync(bkF)),pages={'/old':oldF,'/new':newF},months=[];
for(let [y,m]=from.split('-').map(Number);`${y}-${String(m).padStart(2,'0')}`<=to;m===12?(y++,m=1):m++)months.push([y,m]);
const srv=http.createServer((q,r)=>{const f=pages[q.url];if(!f){r.statusCode=404;return r.end()}r.setHeader('content-type','text/html;charset=utf-8');r.end(fs.readFileSync(f))});
(async()=>{
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+srv.address().port,b=await chromium.launch(),errs=[];
  async function run(u){
    const p=await (await b.newContext()).newPage();
    p.on('pageerror',e=>errs.push(u+' '+e.message));p.on('dialog',d=>d.accept());
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+u);await p.waitForTimeout(1500);
    return p.evaluate(({bk,months})=>{
      db=null;staff=bk.staff;sched=bk.sched||bk.s;punchRecords=bk.punchRecords||[];otRecords=bk.otRecords||[];leaveRecords=bk.leaveRecords||[];
      if(bk.attendRule)Object.assign(attendRule,bk.attendRule);if(bk.roleGrades)roleGrades=bk.roleGrades;if(bk.salItems)salItems=bk.salItems;if(bk.customPay)customPay=bk.customPay;if(bk.posChanges)posChanges=bk.posChanges;
      curUser={user:'test',role:'老闆',empId:''};
      const R={},put=(k,f)=>{try{R[k]=JSON.parse(JSON.stringify(f()))}catch(x){R[k]={錯誤:x.message}}};
      for(const [y,m] of months)for(const mode of ['sched','punch']){
        curY=y-1911;curM=m;attendRule.unpaidMode=mode;const k=y+'-'+m+'|'+mode+'|';
        staff.forEach(e=>put(k+e.id,()=>calcPayRow(e)));put(k+'拋轉財會',()=>buildHrCost());
      }
      return R},{bk,months});
  }
  const o=await run('/old'),n=await run('/new');let same=0,bad=0,err=0;
  for(const k in o){
    if(o[k].錯誤||n[k].錯誤){err++;console.log('計算錯誤',k,o[k].錯誤||'',n[k].錯誤||'');continue}
    /* 新版多出來的欄位不算差異；舊版有的欄位必須一樣 */
    const f=Object.keys(o[k]).filter(q=>JSON.stringify(o[k][q])!==JSON.stringify(n[k][q]));
    if(f.length){bad++;console.log('不同',k,f.map(q=>q+(typeof o[k][q]==='object'?'':`:${o[k][q]}→${n[k][q]}`)).join(' '))}else same++;
  }
  console.log(`相同 ${same} 筆，不同 ${bad} 筆，計算錯誤 ${err} 筆，網頁錯誤 ${errs.length} 個`);errs.slice(0,5).forEach(e=>console.log(e));
  await b.close();srv.close();process.exit(bad||err||errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
