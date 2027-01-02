# 人資系統：共用畫面規則測試版（第一批、第二批）

依 ai-skills-hub `standards/ui/UI_RULES.md` 1.0 製作。**僅供測試，正式版 `index.html` 未修改。**

- `index.html`：測試版成品（虛構資料、不連線）。帳號 test-boss／test-mgr／test-emp，密碼 test1234。
- `skin.css`、`skin.js`：外觀與用語層。`haoming-desktop.css`：電腦版表格與側邊選單樣式，供其他系統沿用（待確認後併入共用規則）。
- `offline.js`：測試版專用的虛構資料與離線層，**正式版不可包含**。
- `build.py`：由線上版產生測試版；原計算程式逐字保留。
- `compare.js`：新舊版比對。`check.js`：字級、按鍵、對比與捲動檢查。

```
python3 -I build.py ../index.html <ai-skills-hub>/standards/ui index.html
python3 -I build.py ../index.html <ai-skills-hub>/standards/ui /tmp/old.html --plain
node compare.js /tmp/old.html index.html <xlsx.full.min.js>   # PART=1／PART=2 可分段同時執行
node check.js index.html
```
