# 蹇€熷紑濮嬫寚鍗?

## 鏈湴娴嬭瘯锛圵indows 寮€鍙戠幆澧冿級

### 1锔忊儯 鍚姩鍚庣鏈嶅姟
```powershell
cd "[your-local-path]/CubismSdkForWeb-5-r.4/Samples/TypeScript/Demo"
npm run start:ecs
```
鉁?鏈嶅姟灏嗗湪 http://localhost:5000 鍚姩

### 2锔忊儯 鎵撳紑娴忚鍣?
璁块棶 http://localhost:5000/notes.html

### 3锔忊儯 寮€濮嬫祴璇?

#### 鍦烘櫙A锛氫綔涓烘柊鐢ㄦ埛
1. 鐐瑰嚮"娉ㄥ唽璐︽埛"鏍囩
2. 杈撳叆鐢ㄦ埛鍚嶏紙濡?`testuser`锛夊拰瀵嗙爜锛堝 `1111`锛?
3. 鐐瑰嚮"娉ㄥ唽鏂拌处鎴?
4. 鉁?鎻愮ず"娉ㄥ唽鎴愬姛"锛岃緭鍏ユ淇濇寔鍘熷€?
5. 鑷姩鍒囨崲鍒?璐︽埛鐧诲綍"
6. 杈撳叆鐢ㄦ埛鍚嶅拰瀵嗙爜锛岀偣鍑?鐢ㄦ埛鐧诲綍"
7. 鉁?鏄剧ず鐢ㄦ埛鐘舵€佸崱鐗?

#### 鍦烘櫙B锛氫綔涓鸿瀹?
1. 鐐瑰嚮"璁垮鐧诲綍"鏍囩
2. 鐐瑰嚮"璁垮鐧诲綍"鎸夐挳
3. 鉁?杩涘叆璁垮妯″紡锛屽彲鏌ョ湅鍜岀偣璧炵暀瑷€
4. 鉁?鏃犳硶鐪嬪埌鍙戣〃琛ㄥ崟

#### 鍦烘櫙C锛氫綔涓虹鐞嗗憳
1. 鐐瑰嚮"璐︽埛鐧诲綍"鏍囩
2. 杈撳叆 `[username]` 鍜?`[password]`
3. 鐐瑰嚮"绠＄悊鍛樼櫥褰?
4. 鉁?浠ョ鐞嗗憳韬唤鐧诲綍锛屽彲鍒犻櫎浠栦汉鐣欒█

#### 鍦烘櫙D锛氬彂琛ㄧ暀瑷€
1. 浠ユ櫘閫氱敤鎴风櫥褰?
2. 鍦ㄤ腑闂存爮"鍙戣〃鐣欒█"閮ㄥ垎锛?
   - 杈撳叆鏄剧ず鍚嶏紙鍙€夛級
   - 杈撳叆鐣欒█鍐呭
3. 鐐瑰嚮"鍙戝竷鐣欒█"
4. 鉁?鐣欒█鍑虹幇鍦?鎴戠殑鐣欒█"鍜屽彸渚?鏌ユ壘鐣欒█"涓?

#### 鍦烘櫙E锛氬垹闄ょ暀瑷€
1. 鍦?鎴戠殑鐣欒█"涓壘鍒拌嚜宸辩殑鐣欒█
2. 鐐瑰嚮"鍒犻櫎"鎸夐挳
3. 纭鍒犻櫎
4. 鉁?鐣欒█琚垹闄わ紝鍙彂琛ㄦ柊鐣欒█

---

## ECS 閮ㄧ讲锛堢敓浜х幆澧冿級

### 1锔忊儯 SSH 杩炴帴鍒?ECS
```bash
ssh root@[your-server-ip]
```

### 2锔忊儯 杩涘叆椤圭洰鐩綍
```bash
cd /root/[your-repo]/CubismSdkForWeb-5-r.4/Samples/TypeScript/Demo
```

### 3锔忊儯 鎷夊彇鏈€鏂颁唬鐮?
```bash
git pull origin main
```

### 4锔忊儯 瀹夎渚濊禆锛堥娆★級
```bash
npm install
```

### 5锔忊儯 鏋勫缓鐢熶骇鐗堟湰
```bash
npm run build:prod
```

### 6锔忊儯 鍚姩鏈嶅姟
```bash
# 鏂瑰紡A锛氱洿鎺ュ惎鍔紙鍓嶅彴杩愯锛?
npm run start:ecs

# 鏂瑰紡B锛氫娇鐢?PM2 鍚姩锛堟帹鑽愶級
npm run pm2:start
```

### 7锔忊儯 楠岃瘉鏈嶅姟
```bash
curl http://127.0.0.1:5000/api/health
```
鉁?杩斿洖 `{"ok":true,"dbReady":true,"time":...}` 琛ㄧず鎴愬姛

### 8锔忊儯 锛堝彲閫夛級閰嶇疆寮€鏈鸿嚜鍚?
```bash
npm run pm2:save
pm2 startup systemd -u root --hp /root
# 澶嶅埗涓婁竴姝ヨ緭鍑虹殑 sudo 鍛戒护骞舵墽琛?
```

---

## 鍏抽敭鍛戒护閫熸煡

### 鏈湴寮€鍙?
```bash
# 鍚姩鍚庣
npm run start:ecs

# 鍚姩鍓嶇 Vite dev server锛堝彟寮€涓€涓粓绔級
npm run dev

# 鐢熶骇鏋勫缓
npm run build:prod
```

### PM2 绠＄悊锛圗CS锛?
```bash
npm run pm2:start      # 鍚姩鏈嶅姟
npm run pm2:restart    # 閲嶅惎鏈嶅姟
npm run pm2:stop       # 鍋滄鏈嶅姟
npm run pm2:save       # 淇濆瓨閰嶇疆
pm2 logs               # 鏌ョ湅鏃ュ織
pm2 list               # 鏌ョ湅杩涚▼鍒楄〃
```

### Git 鍚屾
```bash
git pull origin main      # 鎷夊彇鏈€鏂颁唬鐮?
git add -A && git commit -m "msg"  # 鎻愪氦
git push origin main      # 鎺ㄩ€?
```

---

## 娴嬭瘯璐﹀彿

### 绠＄悊鍛?
- 鐢ㄦ埛鍚嶏細`[username]`
- 瀵嗙爜锛歚[password]`

### 娴嬭瘯鐢ㄦ埛锛堣嚜鍒涘缓锛?
- 鐢ㄦ埛鍚嶏細`testuser`
- 瀵嗙爜锛歚1111`

---

## 甯歌闂鎺掓煡

### 闂1锛氳繛鎺ユ暟鎹簱澶辫触
```
閿欒锛氭暟鎹簱杩炴帴澶辫触锛屽皢鍦?10000ms 鍚庨噸璇?
```
**鎺掓煡**锛?
- 妫€鏌?`.env` 鏂囦欢涓殑鏁版嵁搴撻厤缃?
- Confirm that the RDS host is not hardcoded to a specific IP address; use a hostname or placeholder such as `your-db-host`
- 鍦?ECS 涓婅繍琛岋細`mysql -h<RDS_HOST> -u<USER> -p<PASS> <DB>`

### 闂2锛氳闂?notes.html 鍑虹幇 404
**鎺掓煡**锛?
- 纭繚鍓嶇宸叉瀯寤猴細`npm run build:prod`
- 妫€鏌?`dist/` 鐩綍鏄惁瀛樺湪
- 鏌ョ湅鍚庣鏃ュ織涓殑闈欐€佹枃浠惰矾鐢?

### 闂3锛氱櫥褰曞悗鐪嬩笉鍒扮暀瑷€琛ㄥ崟
**鎺掓煡**锛?
- 妫€鏌ユ祻瑙堝櫒鎺у埗鍙版槸鍚︽湁 JS 閿欒
- 纭 `js/login.js` 宸插姞杞?
- 楠岃瘉 `localStorage` 涓槸鍚︿繚瀛樹簡浼氳瘽

### 闂4锛氱偣璧炴寜閽笉鍝嶅簲
**鎺掓煡**锛?
- 纭鍚庣 `/api/comments/:id/like` 鎺ュ彛鍙闂?
- 妫€鏌ユ祻瑙堝櫒缃戠粶鏍囩涓殑璇锋眰鐘舵€?
- 鏌ョ湅 API 杩斿洖鐨勯敊璇俊鎭?

### 闂5锛氭棤娉曞垹闄や粬浜虹暀瑷€锛堢鐞嗗憳锛?
**鎺掓煡**锛?
- 纭浠ョ鐞嗗憳韬唤鐧诲綍锛坮ole 搴斾负 `admin`锛?
- 妫€鏌ユ祻瑙堝櫒 localStorage 涓殑 role 瀛楁
- 鏌ョ湅鍚庣鏃ュ織涓殑鏉冮檺妫€鏌?

---

## 鏂囦欢娓呭崟

### 鏍稿績鏂囦欢
| 鏂囦欢 | 璇存槑 |
|------|------|
| `server/server.js` | 鍚庣 API 鍜屾暟鎹簱閫昏緫 |
| `notes.html` | 涓婚〉闈紙涓夋爮甯冨眬锛?|
| `js/login.js` | 璁よ瘉鍜屼細璇濈鐞?|
| `js/guestbook.js` | 鐣欒█ CRUD 鍜屼氦浜?|

### 閰嶇疆鏂囦欢
| 鏂囦欢 | 璇存槑 |
|------|------|
| `.env` | 鐜鍙橀噺锛圧DS 閰嶇疆銆佺鍙ｇ瓑锛?|
| `package.json` | 渚濊禆鍜岃剼鏈畾涔?|
| `vite.config.mts` | Vite 閰嶇疆 |
| `ecosystem.config.cjs` | PM2 閰嶇疆 |

### 鏂囨。
| 鏂囦欢 | 璇存槑 |
|------|------|
| `NOTES_SYSTEM.md` | 瀹屾暣绯荤粺鏂囨。 |
| `NOTES_REFACTOR_SUMMARY.md` | 鏀归€犳€荤粨 |
| `README.md` | 鏈枃妗?|

---

## 璋冭瘯鎶€宸?

### 鏌ョ湅瀹炴椂鏃ュ織锛圥M2锛?
```bash
pm2 logs [app-name] --lines 50
```

### 鏌ョ湅鏁版嵁搴撲腑鐨勬暟鎹?
```bash
# SSH 鍒?ECS
ssh root@[your-server-ip]

# 杩炴帴 MySQL
mysql -h<RDS_HOST> -u<USER> -p

# 鏌ョ湅鏁版嶁璁板綍
SELECT id, username, role FROM users;

# 鏌ヨ鐣欒█
SELECT id, user_id, username, name, text, likes, created_at FROM guestbook_comments;
```

### 娴忚鍣ㄥ紑鍙戣€呭伐鍏?
鎸?`F12` 鎵撳紑锛屾鏌ワ細
- **Console** 鏍囩锛欽S 閿欒
- **Network** 鏍囩锛欰PI 璇锋眰鐘舵€?
- **Application** 鏍囩锛歭ocalStorage 涓殑浼氳瘽鏁版嵁

### 鏈湴娴嬭瘯鏃跺惎鐢?CORS 璋冭瘯
鍦ㄦ祻瑙堝櫒鎺у埗鍙拌緭鍏ワ細
```javascript
// 鏌ョ湅褰撳墠浼氳瘽
JSON.parse(localStorage.getItem('guestbook-session'))

// 鎵嬪姩娓呴櫎浼氳瘽
localStorage.removeItem('guestbook-session')

// 鎵嬪姩璁剧疆浼氳瘽
localStorage.setItem('guestbook-session', JSON.stringify({
  userId: 1,
  username: 'testuser',
  role: 'user'
}))
```

---

## 涓嬩竴姝ュ缓璁?

### 鍔熻兘鎵╁睍
- [ ] 娣诲姞澶村儚涓婁紶
- [ ] 鐣欒█缂栬緫鍔熻兘锛堢敤鎴峰彲缂栬緫鑷繁鐨勭暀瑷€锛?
- [ ] 璇勮鐨勮瘎璁猴紙鍥炲锛?
- [ ] 鑽夌淇濆瓨
- [ ] 琛ㄦ儏鏀寔

### 鎬ц兘浼樺寲
- [ ] 鍒嗛〉鍔犺浇锛堝綋鍓?100 鏉★級
- [ ] 鍥剧墖鎳掑姞杞?
- [ ] 缂撳瓨绛栫暐锛圧edis锛?
- [ ] CDN 閰嶇疆

### 瀹夊叏鍔犲浐
- [ ] HTTPS
- [ ] 閫熺巼闄愬埗
- [ ] 鏇村己鐨勫瘑鐮佸搱甯岋紙bcrypt锛?
- [ ] 2FA 璁よ瘉

### 鐩戞帶杩愮淮
- [ ] 閿欒鏃ュ織鏀堕泦锛圫entry锛?
- [ ] 鎬ц兘鐩戞帶锛圓PM锛?
- [ ] 鑷姩澶囦唤
- [ ] 鍛婅瑙勫垯

---

## 鎶€鏈爤

- **鍓嶇**锛欻TML5銆丆SS3銆乂anilla JavaScript
- **鍚庣**锛歂ode.js銆丒xpress 4.x
- **鏁版嵁搴?*锛歁ySQL 8.x锛圓liyun RDS锛?
- **杩涚▼绠＄悊**锛歅M2
- **鏋勫缓宸ュ叿**锛歏ite
- **鐗堟湰鎺у埗**锛欸it + GitHub锛圫SH锛?

---

## 鑱旂郴鏂瑰紡

濡傛湁闂鎴栭渶瑕佹敮鎸侊紝璇凤細
1. 鏌ョ湅 [NOTES_SYSTEM.md](./NOTES_SYSTEM.md) 涓殑甯歌闂
2. 妫€鏌ュ悗绔棩蹇?
3. 鎻愪氦 Issue 鍒?GitHub

---

**鏈€鍚庢洿鏂?*锛?026-03-23  
**鐗堟湰**锛?.0.0

