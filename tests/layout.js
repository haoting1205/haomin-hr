/* 版面檢查：node tests/layout.js index.html [截圖資料夾]
   在各種螢幕寬度登入老闆／店長，確認沒有內容被推到畫面外。封鎖外網、只用假資料。 */
const {chromium}=require('playwright'),fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'index.html'),out=process.argv[3];
const sizes=[[360,740,1],[412,915,1],[768,1024,1],[1024,768,0],[1280,720,0],[1366,768,0],[1536,730,0],[1920,1000,0]];
(async()=>{
  const b=await chromium.launch();let bad=0;const fail=m=>{bad++;console.log('✗ '+m)};
  await Promise.all(sizes.map(async([w,h,mobile])=>{
    const p=await (await b.newContext({viewport:{width:w,height:h},isMobile:!!mobile,hasTouch:!!mobile})).newPage(),errs=[];
    p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.dismiss());
    await p.route('**/*',r=>r.request().url()==='http://hr.test/'?r.fulfill({contentType:'text/html;charset=utf-8',body:html}):r.abort());
    await p.goto('http://hr.test/');await p.waitForTimeout(2500);
    const out1=sel=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent||getComputedStyle(e).position==='fixed').filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1)}).map(e=>(e.title||e.textContent||e.id).trim().slice(0,14)),sel);
    const inView=await p.evaluate(()=>{const r=document.getElementById('login-user').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight});
    if(!inView)fail(w+' 登入框不在畫面內');
    if(out)await p.screenshot({path:`${out}/${w}_login.png`});
    for(const role of ['老闆','店長']){
      await p.evaluate(role=>{db=null;window.save=function(){};
        staff=[...Array(12)].map((_,i)=>({id:'e'+i,name:'測試'+i,emp_no:'11501010'+i,role:i%3?'內場正職人員':'兼職',store:i%2?'交大店':'台積電店',salary:i%3?35000:196,hire_date:'2025-0'+(i%9+1)+'-01',phone:'0900000000',email:'a@example.com'}));
        sched={};staff.forEach((e,i)=>{sched[e.id]={};for(let d=1;d<29;d++)sched[e.id][(curY+1911)+'-'+pad(curM)+'-'+pad(d)]=(d+i)%7<5?{type:'work',sh:8,sm:0,eh:16,em:0}:{type:'休假'}});
        curUser={user:'t',role,empId:role==='店長'?'e1':''};document.getElementById('login-screen').style.display='none';applyRole(role,curUser.empId)},role);
      await p.waitForTimeout(1900);
      await p.evaluate(()=>{schedStore='台積電店';document.getElementById('sched-store').value=schedStore;renderAll()});
      const pageW=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
      if(pageW[0]!==w)fail(`${w} ${role} 頁面被撐寬成 ${pageW[0]}`);
      let o=await out1('.topbar .bar-btn,.topbar select');if(o.length)fail(`${w} ${role} 頂列超出：${o}`);
      const tabs=await p.evaluate(()=>['sched','leave','report','pay','emp','perf','grade','ins','audit'].filter(t=>document.getElementById('tab-'+t).style.display!=='none'));
      for(const t of tabs){
        await p.evaluate(t=>switchTab(t),t);await p.waitForTimeout(350);
        const v=await p.evaluate(t=>{const a=document.getElementById('panel-'+t),r=document.getElementById('tab-'+t).getBoundingClientRect();
          const scr=e=>{for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement)if(/auto|scroll/.test(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth)return true;return false};
          return{tab:r.left>=-1&&r.right<=innerWidth+1,w:innerWidth,o:[...a.querySelectorAll('button,select,input,.section-title')].filter(e=>e.offsetParent&&!scr(e)).filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1)}).map(e=>(e.textContent||e.id).trim().slice(0,14))}},t);
        if(!v.tab)fail(`${w} ${role} 分頁「${t}」不在畫面內`);if(v.o.length)fail(`${w} ${role} ${t} 超出：${v.o.slice(0,6)}`);if(v.w!==w)fail(`${w} ${role} ${t} 撐寬 ${v.w}`);
        if(out&&role==='老闆')await p.screenshot({path:`${out}/${w}_${t}.png`});
      }
      if(await p.locator("#btn-menu").isVisible())await p.locator("#btn-menu").click({timeout:3000}).catch(()=>fail(w+" 選單按鈕被擋住"));
      const logout=p.locator('.topbar .bar-btn',{hasText:'登出'});
      if(!await logout.isVisible())fail(`${w} ${role} 看不到登出`);
      o=await out1('#bar-more .bar-btn');if(o.length)fail(`${w} ${role} 選單超出：${o}`);
      if(out&&role==='老闆')await p.screenshot({path:`${out}/${w}_menu.png`});
      if(await p.locator('#btn-menu').isVisible()){await p.mouse.click(5,h-5);if(await p.locator('#bar-more').evaluate(e=>e.classList.contains('show')))fail(w+' 點旁邊沒有收起選單')}
      if(role==='老闆'){
        const mod=await p.evaluate(()=>{const r=[];document.querySelectorAll('.ov').forEach(v=>{v.classList.add('show');const m=v.querySelector('.modal');if(m){const c=m.getBoundingClientRect();if(c.left<-1||c.right>innerWidth+1||(innerWidth<=768&&c.bottom>innerHeight+1))r.push(v.id)}v.classList.remove('show')});return r});
        if(mod.length)fail(`${w} 視窗超出：${mod}`);
        await p.evaluate(()=>toggleDL());o=await out1('#dl-menu');if(o.length)fail(w+' 表單選單超出');if(out)await p.screenshot({path:`${out}/${w}_dl.png`});await p.evaluate(()=>closeDL());
        await p.evaluate(()=>{switchTab('sched');document.querySelector('.day-cell').click()});await p.waitForTimeout(400);if(out)await p.screenshot({path:`${out}/${w}_edit.png`});await p.evaluate(()=>closeEdit());
      }
    }
    if(errs.length)fail(w+' 網頁錯誤：'+[...new Set(errs)].slice(0,3));
  }));
  console.log(bad?`共 ${bad} 個問題`:'✓ 全部通過：'+sizes.map(s=>s[0]).join('、'));
  await b.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
