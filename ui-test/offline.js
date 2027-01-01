/* 測試版專用：以瀏覽器內的虛構資料取代 Firebase。不連線、不寄信、不開正式系統。
   正式版不可包含本檔。 */
(function(){
  var P='hmui__',S=Storage.prototype,g=S.getItem,st=S.setItem,rm=S.removeItem;
  S.getItem=function(k){return g.call(this,this===window.localStorage?P+k:k)};
  S.setItem=function(k,v){return st.call(this,this===window.localStorage?P+k:k,v)};
  S.removeItem=function(k){return rm.call(this,this===window.localStorage?P+k:k)};
  var KEY='fakedb_v1',ym=function(o){var d=new Date();d=new Date(d.getFullYear(),d.getMonth()+o,1);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)};
  window.hmResetTest=function(){for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(k&&k.indexOf(P)===0)rm.call(localStorage,k)}window._hmNoSave=1;location.reload()};
  var clone=function(x){return x===undefined?undefined:JSON.parse(JSON.stringify(x))};
  function seed(){
    var D={},N=[['林測試','店長','交大店',52000],['陳測試','內場正職人員','交大店',35000],['黃測試','外場正職人員','交大店',35000],['張測試','兼職','交大店',205],['李測試','兼職','交大店',205],
      ['王測試','店長','台積電店',50000],['吳測試','內場正職人員','台積電店',36000],['劉測試','外場正職人員','台積電店',35000],['蔡測試','兼職','台積電店',210],['楊測試','內場正職人員','總公司',38000],['許測試','兼職','總公司',205]];
    N.forEach(function(x,i){var id='e'+(i+1);D['prod_employees/'+id]={id:id,name:x[0],emp_no:'1130'+(10+i)+'01'+(i%9+1),role:x[1],store:x[2],dept:'營運',salary:x[3],allowance:x[1]==='兼職'?0:2400,hire_date:(2022+i%4)+'-0'+(i%9+1)+'-01',phone:'0900-000-0'+(10+i),email:'test'+i+'@example.com',gender:i%2?'女':'男',sh:x[2]==='台積電店'?2:7,sm:0,eh:x[2]==='台積電店'?10:15,em:0,supportRate:i===1?230:0,ins_date:'2024-01-01'}});
    [-1,0].forEach(function(o){var m=ym(o),n=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),s={},pr=[];
      N.forEach(function(x,i){var id='e'+(i+1),sh=x[2]==='台積電店'?2:7;s[id]={};for(var d=1;d<=n;d++){var ds=m+'-'+('0'+d).slice(-2),q=(d+i)%7;
        if(i===4&&d>20)continue;
        s[id][ds]=q===0?{type:'例假'}:q===6?{type:'休假'}:x[1]==='兼職'?{type:'work',sh:sh+3,sm:30,eh:sh+8,em:0}:{type:'work',sh:sh,sm:0,eh:sh+8+(d%9===0?1:0),em:0};
        if(i===2&&d===12)s[id][ds]={type:'特休'};if(i===3&&d===10)s[id][ds]={type:'事假'};if(i===1&&d===15)s[id][ds].sup={store:'台積電店',sh:16,sm:0,eh:19,em:0,rate:230,mode:'hourly'};
        if(o<0&&s[id][ds].type==='work'){var c=s[id][ds],p2=function(v){return('0'+v).slice(-2)};pr.push({id:'p'+id+d+'a',eid:id,name:x[0],store:x[2],date:ds,time:p2(c.sh)+':'+p2(c.sm+(d%11===0?8:0))+':00',type:'上班'},{id:'p'+id+d+'b',eid:id,name:x[0],store:x[2],date:ds,time:p2(c.eh)+':0'+(d%6)+':00',type:'下班'})}}});
      D['prod_schedules/'+m]={data:s,year:+m.slice(0,4),month:+m.slice(5)};if(pr.length)D['prod_punch/'+m]={data:pr,ym:m};
      var rows=[{sec:'收入',daily:{}}];for(var d=1;d<=n;d++)rows[0].daily[d]=18000+(d*977%9000);
      ['交大店','台積電','總公司'].forEach(function(f){D['finance/'+m+'/stores/'+f]={rows:rows}})});
    var m0=ym(0),H='hm2$';
    D['prod_hrdata/leave']={leaveRecords:[{id:'l1',eid:'e3',type:'特休',start:m0+'-12',end:m0+'-12',days:1,reason:'家庭旅遊',status:'已核准',month:m0,created:m0+'-01T01:00:00Z'},{id:'l2',eid:'e4',type:'事假',start:m0+'-10',end:m0+'-10',days:1,reason:'個人事務',status:'店長核准',month:m0,created:m0+'-02T01:00:00Z'},{id:'l3',eid:'e7',type:'病假',start:m0+'-18',end:m0+'-19',days:2,reason:'就醫',status:'待簽核',month:m0,created:m0+'-03T01:00:00Z'}],leaveCarryover:{}};
    D['prod_hrdata/accounts']={userAccounts:[{user:'test-boss',pass:H+'@@boss@@',role:'老闆',empId:''},{user:'test-mgr',pass:H+'@@mgr@@',role:'店長',empId:'e1'},{user:'test-emp',pass:H+'@@emp@@',role:'員工',empId:'e2'}]};
    D['prod_hrdata/storeHours']={data:{'交大店':{oh:7,om:0,ch:15,cm:0},'台積電店':{oh:2,om:0,ch:10,cm:0},'總公司':{oh:7,om:0,ch:15,cm:0}}};
    return D;
  }
  var DB;try{DB=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}if(!DB)DB=seed();
  var L=[],persist=function(){if(!window._hmNoSave)try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){}};
  window.__writes=[];window.__fakeDB=function(){return clone(DB)};
  var DEL={__op:'del'},isO=function(x){return x&&typeof x==='object'&&!Array.isArray(x)};
  function put(o,k,v,merge){if(isO(v)&&v.__op==='del'){delete o[k];return}if(isO(v)&&v.__op==='union'){var a=Array.isArray(o[k])?o[k]:[];v.v.forEach(function(x){var s=JSON.stringify(x);if(!a.some(function(y){return JSON.stringify(y)===s}))a.push(clone(x))});o[k]=a;return}
    if(isO(v)){var t=merge&&isO(o[k])?o[k]:{};Object.keys(v).forEach(function(q){put(t,q,v[q],merge)});o[k]=t;return}if(v!==undefined)o[k]=clone(v)}
  function snap(p,pend){var v=DB[p];return{id:p.split('/').pop(),exists:v!==undefined,data:function(){return clone(v)},metadata:{fromCache:false,hasPendingWrites:!!pend},ref:doc(p)}}
  function qs(c,pend){var ds=Object.keys(DB).filter(function(k){return k.indexOf(c+'/')===0&&k.slice(c.length+1).indexOf('/')<0}).map(function(k){return snap(k,pend)});return{empty:!ds.length,size:ds.length,docs:ds,forEach:function(f){ds.forEach(f)},metadata:{fromCache:false,hasPendingWrites:!!pend}}}
  function fire(p){var c=p.slice(0,p.lastIndexOf('/'));[true,false].forEach(function(pend){L.slice().forEach(function(l){if(l.p===p||l.p===c)setTimeout(function(){if(L.indexOf(l)>=0)l.f(l.p===p?snap(p,pend):qs(c,pend))},pend?0:30)})})}
  function write(op,p,d,o){window.__writes.push({op:op,path:p,merge:!!(o&&o.merge),data:clone(d)});if(op==='delete')delete DB[p];else if(op==='set'){var b=o&&o.merge&&DB[p]?DB[p]:{};Object.keys(d).forEach(function(k){put(b,k,d[k],o&&o.merge)});DB[p]=b}
    else{var u=DB[p];d.forEach(function(x){var t=u;x[0].slice(0,-1).forEach(function(k){t=t[k]=isO(t[k])?t[k]:{}});put(t,x[0][x[0].length-1],x[1],false)})}persist();fire(p);return Promise.resolve()}
  function upd(a){if(a.length===1&&isO(a[0])&&!a[0]._fp)return Object.keys(a[0]).map(function(k){return[k.split('.'),a[0][k]]});var r=[];for(var i=0;i<a.length;i+=2)r.push([a[i]._fp||String(a[i]).split('.'),a[i+1]]);return r}
  function listen(p,a,f0){var f=typeof a[0]==='function'?a[0]:a[1],l={p:p,f:f};L.push(l);setTimeout(function(){if(L.indexOf(l)>=0)f(f0())},20);return function(){var i=L.indexOf(l);if(i>=0)L.splice(i,1)}}
  function doc(p){return{id:p.split('/').pop(),path:p,collection:function(c){return col(p+'/'+c)},get:function(){return new Promise(function(r){setTimeout(function(){r(snap(p))},10)})},set:function(d,o){return write('set',p,d,o)},update:function(){return write('update',p,upd(arguments))},delete:function(){return write('delete',p)},onSnapshot:function(){return listen(p,arguments,function(){return snap(p)})}}}
  function col(c){return{doc:function(i){return doc(c+'/'+i)},get:function(){return Promise.resolve(qs(c))},onSnapshot:function(){return listen(c,arguments,function(){return qs(c)})}}}
  var tx={get:function(r){return Promise.resolve(snap(r.path))},set:function(r,d,o){write('set',r.path,d,o);return tx},update:function(r){write('update',r.path,upd([].slice.call(arguments,1)));return tx},delete:function(r){write('delete',r.path);return tx}};
  var F={settings:function(){},collection:col,runTransaction:function(f){return Promise.resolve().then(function(){return f(tx)})},batch:function(){return{set:tx.set,update:tx.update,delete:tx.delete,commit:function(){return Promise.resolve()}}}};
  var cu={uid:'test',isAnonymous:true},au={get currentUser(){return cu},signInAnonymously:function(){return Promise.resolve({user:cu})},signInWithCustomToken:function(){return Promise.reject(new Error('測試版不連線'))},onAuthStateChanged:function(f){setTimeout(function(){f(cu)},0);return function(){}},signOut:function(){return Promise.resolve()}};
  var app=null;window.firebase={app:function(){if(!app)throw new Error('no-app');return app},initializeApp:function(c){return app={options:c,delete:function(){app=null}}},firestore:function(){return F},auth:function(){return au}};
  window.firebase.firestore.FieldValue={delete:function(){return DEL},arrayUnion:function(){return{__op:'union',v:[].slice.call(arguments)}}};
  window.firebase.firestore.FieldPath=function(){this._fp=[].slice.call(arguments)};
  window.__blocked=[];
  /* 與正式版同網域：隔離正式版的備份資料夾設定與分頁廣播，避免虛構資料寫入正式備份資料夾 */
  Object.defineProperty(window,'indexedDB',{configurable:true,value:{open:function(){throw new Error('測試版已停用資料夾備份')}}});
  ['showDirectoryPicker','showSaveFilePicker','showOpenFilePicker','BroadcastChannel'].forEach(function(k){try{delete window[k]}catch(e){}if(k in window)Object.defineProperty(window,k,{configurable:true,value:undefined})});
  var wo=window.open;window.open=function(u){if(u&&/^(https?:|mailto:)/.test(u)){window.__blocked.push(String(u).slice(0,80));alert('測試版已停用此功能，正式版將開啟外部系統或電子郵件。');return{document:{write:function(){},close:function(){}},close:function(){},focus:function(){}}}return wo.apply(window,arguments)};
  window.fetch=function(u){window.__blocked.push(String(u).slice(0,80));return Promise.reject(new Error('測試版不連線'))};
})();
