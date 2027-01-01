/* 好洺餐飲共用畫面：人資系統外觀層 v0.1（依 UI_RULES.md 1.0）
   只調整顯示：搬移既有按鈕的位置、整理畫面文字。不改變數、計算、權限與儲存內容。 */
(function(){
  var W={'🔵':'藍 ','🟢':'綠 ','🟡':'黃 ','🔴':'紅 ','🙈':'隱藏','👁':'顯示'};
  /* 用語對照：只影響顯示 */
  var T=[['目前沒有網路，無法核對帳號，請連上網路後再登入','目前離線，無法核對帳號。請於恢復連線後登入'],['帳號資料還在載入，請等幾秒後再按一次登入；若一直出現，請重新整理頁面','帳號資料載入中，請稍後再次登入。若持續出現此訊息，請重新整理頁面'],['記住我（下次自動登入）','保持登入'],['登入系統','登入'],['忘記帳號或密碼？','忘記帳號或密碼'],['請填寫完整','請完整填寫員工與日期'],
  ['若你認為這是設定錯誤，請聯絡管理者調整帳號角色','如設定有誤，請聯絡管理者調整帳號角色'],['按一下','點選'],['點一下可設定需求人力','點選以設定需求人力'],['點任一格開啟','點選任一格開啟'],['還沒設需求','尚未設定需求'],['人這天還沒排班，先以預設班計算；班表排好後數字會更準','人當日尚未排班，暫以預設班別計算；完成排班後數字將更準確'],['還沒有設定','尚未設定'],['還沒有座標','尚未設定座標'],['還沒','尚未'],
  ['這天沒有人上班','當日無人上班'],['去別店支援','支援他店'],['別店來支援的人','他店支援人員'],['別店來支援的同仁','他店支援同仁'],['別店來支援','他店支援'],['去別家店支援','至他店支援'],['去別家店幫忙、由那家店付時薪','至他店支援，由該店支付時薪'],['別店','他店'],['沒有支援名單','尚無支援名單'],['沒有其他門市的員工','無其他門市員工'],['沒有其他門市可支援','無其他門市可支援'],['沒有可代打卡的同仁','無可代為打卡的同仁'],['沒有可復原的操作','無可復原的操作'],['沒有可重做的操作','無可重做的操作'],
  ['此門市本月沒有員工，也沒有人來支援','此門市本月無員工及支援人員'],['這位夥伴的主要門市不是目前這家，在這張班表只能排','此員工的主要門市非目前門市，於此班表僅可安排'],['請到他主要門市的班表設定','請至其主要門市的班表設定'],['這裡是「代打卡」，不能替自己打','此功能為代打卡，不可為本人打卡'],['你自己的打卡請用員工APP —— 那邊會驗證你是不是真的在門市範圍內','本人打卡請使用員工APP，系統將驗證是否位於門市範圍內'],['⚠ 你目前不在「','⚠ 目前位置不在「'],['還是可以打，但這一筆會被標記為「範圍外」，老闆在打卡紀錄查詢看得到','仍可打卡，但此筆紀錄將標記為「範圍外」，老闆可於打卡紀錄查詢檢視'],['確定要打卡嗎？','是否確定打卡？'],['這家店允許的範圍是','此門市允許範圍為'],['這筆打卡不會檢查距離，任何地點都能打卡','此筆打卡不檢查距離，任何地點均可打卡'],
  ['要用這次的','是否以本次'],['覆蓋它嗎？','覆蓋？'],['確定＝舊的那筆標記作廢，只留新的（雲端仍查得到作廢紀錄）','確定：原紀錄標記作廢，保留新紀錄（作廢紀錄仍可於雲端查詢）'],['取消＝不建立，維持原狀','取消：不建立新紀錄，維持原狀'],['，確定要覆蓋？','，是否覆蓋？'],['確定要從上月複製班表到本月嗎？','是否將上月班表複製至本月？'],['按「取消」放棄','選擇「取消」則不執行'],['確定是跨日班嗎？（時間打錯請按取消）','是否確定為跨日班？（時間輸入有誤請選擇取消）'],['請填上下班時間','請輸入上下班時間'],['請填固定時薪','請輸入固定時薪'],['選了「固定時薪」就要填時薪金額','選擇「固定時薪」時，請輸入時薪金額'],['請填支援時薪','請輸入支援時薪'],['這一天另有跨店支援','當日另有跨店支援'],['月薪照領、不會被扣','月薪不受影響'],['快樂上班　安全回家','下班途中請注意安全'],['填工時計算','輸入工時計算'],
  ['無法取得定位：','無法取得定位：'],['仍可打卡，但不會記錄位置','仍可打卡，但不記錄位置'],['定位中...','定位中'],['員工忘記打卡時使用','員工未打卡時使用'],['如：員工忘記打卡、手機沒電','例：未打卡、手機電力不足'],['員工忘記打卡時提出申請','員工未打卡時提出申請'],['無換班紀錄','尚無換班紀錄'],['暫無通知','尚無通知'],['本月無假單紀錄','本月尚無假單'],['起訖日期','起迄日期'],['請到「','請至「'],
  ['Firebase同步中','資料已同步'],['初始化中...','載入中'],['連線中...','連線中'],['本機模式','未連線'],['SDK未載入','載入失敗'],['單日工時>12h','單日工時超過 12 小時'],['加班>46h/月','加班超過 46 小時'],['連續上班>7天','連續上班超過 7 天'],['遲到≥3次','遲到 3 次以上'],['(非實際薪資)','（預估）']];
  /* 改寫後的文字也列入比對並維持原樣，避免重複套用（例：無換班紀錄→尚無換班紀錄） */
  var M={};T.forEach(function(x){M[x[1]]=x[1]});T.forEach(function(x){M[x[0]]=x[1]});
  var RT=new RegExp(Object.keys(M).sort(function(a,b){return b.length-a.length}).map(function(x){return x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|'),'g');
  var RE=/[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}↩↪]/u;
  function N(t){
    if(!/[^\x00-\x7f]|NT\$|\dh|\d-\d|^-$/.test(t))return t;
    var o=t;
    if(/^\s*✓\s*$/.test(t))return t.replace('✓','正常');
    t=t.replace(RT,function(m){return M[m]});
    t=t.replace(/🤝\s*(?=支援|本月支援)/g,'').replace(/🤝/g,'支援 ').replace(/[🔵🟢🟡🔴🙈👁]/gu,function(c){return W[c]});
    if(RE.test(t))t=t.replace(/[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}↩↪]+ ?/gu,'');
    t=t.replace(/═+\n*/g,'').replace(/NT\$\s?/g,'$').replace(/^\(([日一二三四五六])\)$/,'週$1').replace(/(\d{1,2}\/\d{1,2})\s*\(([日一二三四五六])\)/g,'$1 週$2')
     .replace(/(\d\d:\d\d)\s*[-~]\s*(\d\d:\d\d)/g,'$1–$2').replace(/(^|[^\w])([+-]?\d+(?:\.\d+)?)h(?![\w])/g,'$1$2 小時');
    return t===o?o:t;
  }
  window.hmText=N;
  ['alert','confirm','prompt'].forEach(function(k){var f=window[k];window[k]=function(m,d){return k==='prompt'?f.call(window,N(String(m)),d===undefined?'':d):f.call(window,N(String(m)))}});
  function skip(p){return!p||/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)||(p.tagName==='OPTION'&&!p.hasAttribute('value'))||(p.closest&&p.closest('#print-area,[contenteditable=true]'))}
  function fix(n){
    if(n.nodeType===3){var p=n.parentNode;if(skip(p))return;var v=n.nodeValue,x=N(v);
      if(v==='-'&&p.className==='ct')x='–';
      if(/^\s*[✕✖×]\s*$/.test(v)&&p.tagName==='BUTTON')x=p.classList.contains('mc')?'關閉':'刪除';
      else if(x!==v&&!x.trim()&&v.trim()&&p.tagName==='BUTTON'&&!p.textContent.replace(v,'').trim())x=N(p.title||'').split('(')[0]||x;
      if(x!==v)n.nodeValue=x;return}
    if(n.nodeType!==1||skip(n))return;
    ['title','placeholder'].forEach(function(a){if(n.hasAttribute(a)){var v=n.getAttribute(a),x=N(v);if(x!==v)n.setAttribute(a,x)}});
    for(var c=n.firstChild,q;c;c=q){q=c.nextSibling;fix(c)}
  }
  var $=function(s,r){return(r||document).querySelector(s)},$$=function(s,r){return[].slice.call((r||document).querySelectorAll(s))};
  function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h)e.innerHTML=h;return e}

  /* 排班表工具列分組：沿用原按鈕，只移動位置 */
  function groupSched(){
    var bar=$('.sched-bar');if(!bar||$('.hm-groups'))return;
    var f=el('div','hm-filter'),G=el('div','hm-groups'),seg=el('div','hm-seg'),by=function(s){var e=$('[onclick^="'+s+'("]',bar);return e};
    var store=$('#sched-store',bar),st=$('#stype',bar);
    [[ '門市',store],['班制',st]].forEach(function(x){var l=el('label','hm-field');l.appendChild(el('span','',x[0]));l.appendChild(x[1]);f.appendChild(l)});
    f.appendChild($('#hide-left-wrap'));f.appendChild($('#sched-store-hours'));
    f.appendChild($('#btn-sched-confirm'));f.appendChild($('#btn-sched-lock'));
    var imp=$('input[onchange^="importSchedXLSX"]',bar).parentNode;
    [['排班',['openBulkModal','openShiftTemplate','copyLastMonth','openStaff','openPreLeaveManager']],['支援調度',['openManpower','openAddSupport','openSupportRate']],['檢查',['openSchedSuggest','openPunchGrid','openStoreNotes']],['匯入匯出',['exportSchedXLSX',imp,'alert','schedTidy']],['門市設定',['openStoreHours','openSchedSal','addStoreFromSched']]].forEach(function(g,i){
      var d=el('div','hm-group'+(i?'':' on')),b=el('button',i?'':'on',g[0]);b.type='button';b.setAttribute('aria-pressed',i?'false':'true');
      d.appendChild(el('span','hm-glabel',g[0]));g[1].forEach(function(k){var n=typeof k==='string'?by(k):k;if(n)d.appendChild(n)});
      b.onclick=function(){$$('.hm-group',G).forEach(function(x){x.classList.toggle('on',x===d)});$$('button',seg).forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b?'true':'false')})};
      seg.appendChild(b);G.appendChild(d)});
    $$(':scope>.bar-btn,:scope>label.bar-btn',bar).forEach(function(n){$('.hm-group',G).appendChild(n)});/* 日後新增而未分組的按鈕仍會顯示 */
    bar.textContent='';bar.appendChild(f);bar.appendChild(seg);bar.appendChild(G);
  }
  var lastSig={};
  function lcd(panel,html){var p=$('#panel-'+panel);if(!p)return;var d=$('.hm-lcd',p);if(!d){d=el('section','hm-lcd');p.insertBefore(d,p.firstChild)}if(lastSig[panel]!==html){lastSig[panel]=html;d.innerHTML=html}}
  function conn(){var t=($('#syt')||{}).textContent||'';return/錯誤|失敗|未載入/.test(t)?'資料載入失敗':/連線中|載入中|初始化/.test(t)?'資料載入中':''}
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return'&#'+c.charCodeAt(0)+';'})};
  function today(){var n=new Date();if(n.getFullYear()!==curY+1911||n.getMonth()+1!==curM)return;var k=n.getDate();
    $$('#tbl .th-d').forEach(function(t,i){if(i+1===k)t.classList.add('hm-today')});$$('#tbl .th-dow').forEach(function(t,i){if(i+1===k)t.classList.add('hm-today')});
    $$('#tbl tr').forEach(function(r){var c=r.querySelectorAll(':scope>.day-cell')[k-1];if(c)c.classList.add('hm-today')})}
  function screens(){
    try{today()}catch(e){}
    try{
      var c=conn(),h=(storeHours||{})[schedStore],p2=function(v){return('0'+(v||0)).slice(-2)},k=getSchedConfirmKey(),
       n=staff.filter(function(e){return e.store===schedStore&&_stillShow(e)}).length,
       s=c||(!n&&!$('#tbl .emp-cell')?'尚無員工資料':isSchedLocked()?'班表已覆核鎖定':schedConfirm[k]?'班表已核對':'班表尚未核對'),
       hs=h?p2(h.oh)+':'+p2(h.om)+'-'+p2(h.ch)+':'+p2(h.cm):'';
      lcd('sched','<div><div class="top">'+curM+' 月排班表　'+esc(schedStore||'')+'　'+n+' 人</div><div class="st">'+s+'</div>'+(c==='資料載入失敗'?'<div>請檢查網路連線後重新整理頁面。下方為本機暫存資料。</div>':'')+'</div>'+(hs?'<div class="hm-clock"><div class="top">營業時間</div>'+hmSegs(hs,hs.replace('-',' 到 '))+'</div>':''));
      var mk=(curY+1911)+'-'+pad(curM),r=leaveRecords.filter(function(x){return x.month===mk}),w=r.filter(function(x){return x.status==='待簽核'}).length,m=r.filter(function(x){return x.status==='店長核准'}).length;
      lcd('leave','<div><div class="top">'+curM+' 月請假管理　假單 '+r.length+' 件</div><div class="st">'+(c||(w||m?'待處理假單 '+(w+m)+' 件':r.length?'假單均已處理':'本月尚無假單'))+'</div>'+(w||m?'<div class="leds"><span><i class="led"></i>待簽核 '+w+' 件</span><span><i class="led"></i>店長已核准 '+m+' 件</span></div>':'')+'</div>');
    }catch(e){}
  }
  function loginLcd(){var d=new Date(),t=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2),b=$('#hm-login-lcd');if(b&&b._t!==t){b._t=t;b.innerHTML='<div><div class="top">'+(d.getMonth()+1)+'/'+d.getDate()+' 週'+'日一二三四五六'[d.getDay()]+'</div><div class="st">人資系統</div></div>'+hmSegs(t,'現在時間 '+t)}}

  /* 手機底部選單：對應原分頁，權限沿用原分頁的顯示狀態 */
  function bottom(){
    var nav=$('#hm-bottom');if(!nav){nav=el('nav');nav.id='hm-bottom';nav.setAttribute('aria-label','主要功能');document.body.appendChild(nav)}
    var vis=$$('.tabs>.tab').filter(function(t){return t.style.display!=='none'}),S={sched:'排班',leave:'請假',report:'出勤',emp:'員工'},h='';
    var act=($('.tabs>.tab.active')||{}).id,main=vis.filter(function(t){return S[t.id.slice(4)]});
    main.forEach(function(t){var k=t.id.slice(4);h+='<button type="button" data-k="'+k+'"'+(act===t.id?' class="on" aria-current="page"':'')+'>'+S[k]+'</button>'});
    if(vis.length>main.length)h+='<button type="button" data-k="more"'+(act&&!S[act.slice(4)]?' class="on"':'')+'>更多</button>';
    if(nav._h!==h){nav._h=h;nav.innerHTML=h}nav.style.display=h?'':'none';
  }
  function sheet(on){document.body.classList.toggle('hm-more',on)}
  function init(){
    if($('#login-screen'))loginLcd();setInterval(loginLcd,5000);
    groupSched();fix(document.body);bottom();screens();
    $$('.tabs>.tab').forEach(function(t){t.tabIndex=0;t.setAttribute('role','button');t.addEventListener('keydown',function(e){if(e.target===t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.click()}})});
    document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#hm-bottom button');if(b){if(b.dataset.k==='more'){sheet(!document.body.classList.contains('hm-more'))}else{sheet(false);switchTab(b.dataset.k);window.scrollTo(0,0)}return}if(document.body.classList.contains('hm-more'))sheet(false)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')sheet(false)});
    var q=0;new MutationObserver(function(L){L.forEach(function(m){if(m.type==='characterData')fix(m.target);else if(m.type==='attributes'){if(m.attributeName==='title'||m.attributeName==='placeholder'){var v=m.target.getAttribute(m.attributeName);if(v&&!skip(m.target)){var x=N(v);if(x!==v)m.target.setAttribute(m.attributeName,x)}}}else m.addedNodes.forEach(fix)});
      if(!q){q=1;setTimeout(function(){q=0;bottom();screens()},60)}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','placeholder','class','style']});
  }
  if(document.body&&document.readyState!=='loading')init();else document.addEventListener('DOMContentLoaded',init);
})();
