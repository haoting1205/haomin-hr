#!/usr/bin/env python3
"""由線上版 index.html 產生測試版：python3 -I build.py 線上版.html 規則資料夾 輸出.html [--plain]
--plain 只加離線測試層、不加外觀，供新舊比對。原程式碼除下列 EDITS 外逐字保留。"""
import re,sys,pathlib
src,rules,out=sys.argv[1:4];plain='--plain' in sys.argv
here=pathlib.Path(__file__).resolve().parent;R=lambda p:pathlib.Path(p).read_text(encoding='utf8')
s=R(src)
def rep(a,b,first=False):
    global s
    assert s.count(a)==1 or (first and a in s),(s.count(a),a[:80]);s=s.replace(a,b,1)
def H(pw,salt):
    M=0xffffffff;a,b,c=0x811c9dc5,0x01000193,0x9e3779b9;t=[ord(x) for x in salt+'\x01'+pw]
    for r in range(12000):
        for ch in t:
            # 與程式相同：JavaScript 以倍精度相乘後取 32 位元
            a=int(float(a^ch)*16777619)&M;b=(((b+ch)&M)^(((b<<7)&M)|(b>>25)))&M;c=int(float(c^((a+b)&M))*2654435761)&M
        a=(a^r)&M;b=(b+r)&M
    return '%08x%08x%08x'%(a,b,c)
off=R(here/'offline.js')
for k in('boss','mgr','emp'):off=off.replace('@@%s@@'%k,H('test1234','test-'+k))
# 測試版：移除所有連線元件
for m in re.findall(r'<script src="https://(?:cdnjs|accounts\.google)[^>]*></script>\n?',s):rep(m,'')
csp="default-src 'self' 'unsafe-inline' data: blob:;script-src 'unsafe-inline' https://cdn.jsdelivr.net;style-src 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com data:;connect-src 'none';form-action 'none'"
rep('<head>','<head><meta http-equiv="Content-Security-Policy" content="%s"><script>%s</script>'%(csp,off),True)
s=re.sub(r'<title>.*?</title>','<title>【測試版】好洺餐飲人資系統</title>',s,count=1)
s=re.sub(r'AIza[A-Za-z0-9_-]{30,}','offline-test',s)  # 測試版不帶正式連線設定
if not plain:
    css='\n'.join(re.findall(r'<style>(.*?)</style>',s[:s.index('<body>')],flags=re.S))
    # 原樣式中小於 15px 的字級一律改用共用最小字級
    flat=re.sub(r'/\*.*?\*/','',css,flags=re.S);sel=[]
    for a,b in re.findall(r'([^{}]+)\{([^{}]*)\}',flat):
        m=re.search(r'font-size:([\d.]+)px',b)
        if m and float(m[1])<15 and '@' not in a and a.strip()!='body':sel.append(a.strip())
    q=['8','8.5','9','9.5','10','10.5','11','11.5','12','12.5','13','13.5','14']
    inl=[f'[style*="font-size:{n}px"]' for n in q]+[f'[style*="font-size: {n}px"]' for n in q]
    cmap={'#a63a12':['#dc2626','#ef4444','#ea580c','#f59e0b','#c2410c','#d97706','#b45309'],'#2b5a34':['#16a34a','#22c55e','#059669','#4ade80'],'#24505f':['#2563eb','#0284c7','#0d9488','#0369a1','#0891b2','#3b82f6'],'#4c483e':['#8892b0','#94a3b8','#64748b','#a78bfa','#6b7280','#999','#888']}
    rgb=lambda x:'rgb(%d, %d, %d)'%tuple(int(x[i:i+2],16) for i in(1,3,5)) if len(x)==7 else x
    # 程式改過 style 的元素，瀏覽器會把色碼改寫成 rgb()，兩種寫法都要涵蓋
    cmap={k:v+['#991b1b','#92400e'] if k=='#a63a12' else v for k,v in cmap.items()}
    light=['#fff','#fef','#f0f','#eff','#dbe','#dcf','#fee','#e0f','#fde','#ede','#f8f','#f5f','#f1f','#eef','#ecf','#faf','#fce','#fdf','#fed']
    paper=','.join(f'.panel [style*="background:{x}"]:not(button),.modal [style*="background:{x}"]:not(button)' for x in light)+',.panel [style*="background:var(--white)"],.panel [style*="background: rgb(2"]:not(button),.modal [style*="background: rgb(2"]:not(button)'
    col=paper+'{background:var(--white)!important;color:#24252a}\n'+''.join(','.join(f'.panel [style{p}color:{x}"]:not(button),.modal [style{p}color:{x}"]:not(button)' for x in v for p in('^="','*=";'))+','+','.join(f'.panel [style{p}color: {rgb(x)}"]:not(button),.modal [style{p}color: {rgb(x)}"]:not(button)' for x in v for p in('^="','*="; '))+'{color:%s!important}\n'%k for k,v in cmap.items())
    auto='@media screen{%s{font-size:var(--fs)!important}\n%s{font-size:var(--fs)!important}\n%s}'%(','.join(sel),','.join(inl),col)
    s=s.replace('</head>','<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400..700&display=swap">\n<style>/* 自動產生：最小字級與對比 */\n'+auto+'\n'+R(here/'skin.css')+'</style>\n</head>',1)
    # EDITS：登入頁與名稱
    rep('<div style="font-size:22px;font-weight:700;color:#0f1b35;margin-bottom:4px">好洺餐飲事業有限公司</div>\n<div style="font-size:14px;color:#8892b0;margin-bottom:24px;letter-spacing:2px">人資管理系統 <span id="login-ver" style="font-size:11px;color:#b0b8d0">─</span></div>',
        '<div class="hm-lt">好洺餐飲</div><section class="hm-lcd" id="hm-login-lcd"></section><div class="hm-paper">')
    rep('<div style="margin-bottom:14px"><input id="login-user" placeholder="帳號"','<div style="margin-bottom:14px"><label class="hm-l" for="login-user">帳號</label><input id="login-user" autocomplete="username"')
    rep('<div style="margin-bottom:20px;position:relative"><input id="login-pass" type="password" placeholder="密碼"','<label class="hm-l" for="login-pass">密碼</label><div style="margin-bottom:20px;position:relative"><input id="login-pass" type="password" autocomplete="current-password"')
    a=s.index('<div style="margin-top:12px;padding:10px 14px;background:rgba(37,99,235,.1)');b=s.index('<div id="login-err"',a)
    s=s[:a]+'<div style="margin-top:14px">首次登入請洽店長。</div>'+s[b:]
    rep('返回登入</button>\n</div>\n</div></div>','返回登入</button>\n</div>\n</div><div id="hm-test">測試版：虛構資料，不連線。<br>帳號 test-boss（老闆）、test-mgr（店長）、test-emp（員工），密碼均為 test1234。<br><button type="button" onclick="hmResetTest()">還原測試資料</button></div><div style="margin-top:16px;text-align:center;color:#c3c2bd">版本 <span id="login-ver">─</span></div></div></div>')
    rep('⬡ <span class="b-short">好洺人資</span><b class="b-full">好洺餐飲事業有限公司人資管理系統</b>','<span class="b-short">好洺餐飲</span><b class="b-full">好洺餐飲<span class="hm-sys">　人資系統</span></b><span class="hm-tag">測試版</span>')
    i=s.rindex('</body>')
    s=s[:i]+'<script>'+R(rules+'/haoming-digits.js')+'\n'+R(here/'skin.js')+'</script>\n'+s[i:]
pathlib.Path(out).write_text(s,encoding='utf8');print(out,len(s))
