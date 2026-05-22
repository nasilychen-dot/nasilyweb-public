# 璁垮鐣欒█鏉跨郴缁?- 瀹屾暣鍔熻兘璇存槑

## 绯荤粺姒傝堪

瀹屾暣鐨勪笁鏍忓竷灞€鐣欒█鏉跨郴缁燂紝鍖呭惈鐢ㄦ埛璁よ瘉銆佹潈闄愮鐞嗗拰鏁版嵁搴撻泦鎴愩€?

### 鏋舵瀯
- **宸︿晶鏍?*锛氱櫥褰?娉ㄥ唽妯″潡锛?涓€夐」鍗★細璐︽埛鐧诲綍銆佽瀹㈢櫥褰曘€佹敞鍐岃处鎴凤級
- **涓棿鏍?*锛氬彂琛ㄧ暀瑷€琛ㄥ崟 + 鎴戠殑鐣欒█灞曠ず
- **鍙充晶鏍?*锛氭悳绱㈠拰娴忚鎵€鏈夌暀瑷€

---

## 鐢ㄦ埛璁よ瘉绯荤粺

### 璐︽埛绫诲瀷

#### 1. 鏅€氱敤鎴?
- **娉ㄥ唽瑕佹眰**
  - 鐢ㄦ埛鍚嶏細10瀛椾互鍐呰嫳鏂囧瓧姣嶃€佹暟瀛椼€佷笅鍒掔嚎鎴栬繛瀛楃
  - 瀵嗙爜锛?浣嶇函鏁板瓧
- **鍙墽琛屾搷浣?*
  - 鍙戣〃鐣欒█锛堥檺1鏉★紝闇€鍒犻櫎鍚庢墠鑳藉彂琛ㄦ柊鐣欒█锛?
  - 鍒犻櫎鑷繁鐨勭暀瑷€
  - 缁欑暀瑷€鐐硅禐锛堟瘡鏉＄暀瑷€鏈€澶?0娆★級
  - 鏌ヨ鍜屾祻瑙堟墍鏈夌暀瑷€

#### 2. 璁垮鐢ㄦ埛
- **鐧诲綍鏂瑰紡**锛氱偣鍑?璁垮鐧诲綍"鎸夐挳锛屾棤闇€杈撳叆浠讳綍淇℃伅
- **鍙墽琛屾搷浣?*
  - 鏌ヨ鍜屾祻瑙堟墍鏈夌暀瑷€
  - 缁欑暀瑷€鐐硅禐锛堟瘡鏉＄暀瑷€鏈€澶?0娆★級
- **绂佹鎿嶄綔**
  - 鏃犳硶鍙戣〃鐣欒█
  - 鏃犳硶鍒犻櫎浠讳綍鐣欒█

#### 3. 绠＄悊鍛?
- **棰勭疆璐﹀彿**
  - 鐢ㄦ埛鍚嶏細`[username]`
  - 瀵嗙爜锛歚[password]`
- **鍙墽琛屾搷浣?*
  - 鏅€氱敤鎴风殑鎵€鏈夋搷浣?
  - **棰濆鏉冮檺**锛氬彲鍒犻櫎浠栦汉鐨勭暀瑷€锛堢敤浜庡鏍镐笉褰撹█璁猴級

---

## 鏁版嵁搴撹〃缁撴瀯

### users 琛?
```sql
CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(10) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_username (username)
);
```

### guestbook_comments 琛?
```sql
CREATE TABLE guestbook_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  username VARCHAR(10) NOT NULL,
  name VARCHAR(100) NOT NULL,
  text TEXT NOT NULL,
  likes INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_user_comment (user_id),  -- 姣忎釜鐢ㄦ埛鍙兘鏈?鏉＄暀瑷€
  INDEX idx_created_at (created_at),
  INDEX idx_user_id (user_id),
  FULLTEXT INDEX idx_name_text (name, text),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### comment_likes 琛紙璺熻釜鐐硅禐璁板綍锛?
```sql
CREATE TABLE comment_likes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  comment_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_like (comment_id, user_id),  -- 鍚屼竴鐢ㄦ埛瀵瑰悓涓€鐣欒█鏈€澶氱偣璧?娆★紙瀹炵幇鎬濊矾锛?
  FOREIGN KEY (comment_id) REFERENCES guestbook_comments(id) ON DELETE CASCADE
);
```

**娉?*锛氬綋鍓嶅疄鐜板湪鍐呭瓨涓窡韪偣璧炴鏁帮紙闄愬埗10娆★級锛屽彲閫夋嫨浣跨敤 `comment_likes` 琛ㄦ潵鎸佷箙鍖栧瓨鍌ㄣ€?

---

## API 绔偣

### 璁よ瘉鐩稿叧

#### 娉ㄥ唽
- **POST** `/api/auth/register`
- **璇锋眰浣?*
  ```json
  {
    "username": "newuser",
    "password": "1234"
  }
  ```
- **鍝嶅簲** (201 Created)
  ```json
  {
    "ok": true,
    "message": "娉ㄥ唽鎴愬姛",
    "userId": 1,
    "username": "newuser",
    "role": "user"
  }
  ```
- **閿欒鐮?*
  - 400: 鐢ㄦ埛鍚嶆垨瀵嗙爜涓嶇鍚堣姹?
  - 409: 鐢ㄦ埛鍚嶅凡瀛樺湪

#### 鐧诲綍
- **POST** `/api/auth/login`
- **璇锋眰浣?*
  ```json
  {
    "username": "newuser",
    "password": "1234",
    "isGuest": false
  }
  ```
- **鍝嶅簲** (200 OK)
  ```json
  {
    "ok": true,
    "message": "鐧诲綍鎴愬姛",
    "userId": 1,
    "username": "newuser",
    "role": "user"
  }
  ```
- **璁垮鐧诲綍** (璁剧疆 `isGuest: true` 鎴栦粎鍙戦€佹瀛楁)
  ```json
  {
    "userId": "guest_xxxxx",
    "username": "璁垮",
    "role": "guest"
  }
  ```

### 鐣欒█鐩稿叧

#### 鑾峰彇鎵€鏈夌暀瑷€
- **GET** `/api/comments?keyword=鎼滅储璇?limit=100`
- **鍝嶅簲**
  ```json
  [
    {
      "id": "1",
      "userId": 1,
      "username": "[author]",
      "name": "灏廚asily",
      "text": "娆㈣繋鏉ヨ锛?,
      "likes": 5,
      "createdAt": 1234567890000
    }
  ]
  ```

#### 鍙戣〃鐣欒█
- **POST** `/api/comments`
- **瑕佹眰**锛氱敤鎴峰繀椤诲凡鐧诲綍锛堥潪璁垮锛?
- **璇锋眰浣?*
  ```json
  {
    "userId": 1,
    "username": "[author]",
    "name": "灏廚asily",
    "text": "浠婂ぉ澶╂皵鐪熷ソ锛?,
    "role": "user"
  }
  ```
- **鍝嶅簲** (201 Created)
  ```json
  {
    "id": "123",
    "userId": 1,
    "username": "[author]",
    "name": "灏廚asily",
    "text": "浠婂ぉ澶╂皵鐪熷ソ锛?,
    "likes": 0,
    "createdAt": 1234567890000
  }
  ```
- **閿欒**
  - 401: 鏈巿鏉冿紙璁垮鎴栨湭鐧诲綍锛?
  - 409: 鐢ㄦ埛宸叉湁鐣欒█鏈垹闄?

#### 鍒犻櫎鐣欒█
- **DELETE** `/api/comments/{id}`
- **璇锋眰浣?*
  ```json
  {
    "userId": 1,
    "userRole": "user"
  }
  ```
- **鍝嶅簲** (200 OK)
  ```json
  {
    "ok": true,
    "message": "鍒犻櫎鎴愬姛"
  }
  ```
- **鏉冮檺**
  - 鏅€氱敤鎴凤細鍙兘鍒犻櫎鑷繁鐨勭暀瑷€
  - 绠＄悊鍛橈細鍙垹闄や换浣曠暀瑷€

#### 鐐硅禐
- **POST** `/api/comments/{id}/like`
- **璇锋眰浣?*
  ```json
  {
    "userId": 1
  }
  ```
- **鍝嶅簲** (200 OK)
  ```json
  {
    "likes": 10
  }
  ```
- **闄愬埗**
  - 姣忔潯鐣欒█姣忎釜鐢ㄦ埛鏈€澶氱偣璧?0娆?
  - 瓒呰繃10娆¤繑鍥?400 閿欒

---

## 鍓嶇閫昏緫

### 鏂囦欢缁撴瀯
- `notes.html` - 涓婚〉闈紙涓夋爮甯冨眬锛?
- `js/login.js` - 璁よ瘉閫昏緫鍜屼細璇濈鐞?
- `js/guestbook.js` - 鐣欒█CRUD鍜屼氦浜掗€昏緫
- `js/common.js` - 鍏敤宸ュ叿锛堢幇鏈夛級

### 浼氳瘽绠＄悊
- 浼氳瘽瀛樺偍鍦?`localStorage` 涓紝閿负 `guestbook-session`
- 鍖呭惈锛歚userId`銆乣username`銆乣role`

### 鐢ㄦ埛浜や簰娴佺▼

#### 娉ㄥ唽娴佺▼
1. 鐢ㄦ埛杈撳叆鐢ㄦ埛鍚嶅拰瀵嗙爜
2. 鐐瑰嚮"娉ㄥ唽鏂拌处鎴?鎸夐挳
3. **鎴愬姛**锛氭彁绀?娉ㄥ唽鎴愬姛"锛?*涓嶆竻绌?*杈撳叆妗嗭紝鐢ㄦ埛鍙湅鍒板垰鎵嶆敞鍐岀殑璐︽埛
4. **澶辫触**锛氭彁绀洪敊璇俊鎭紝**娓呯┖**杈撳叆妗?

#### 鐧诲綍娴佺▼
1. 鐢ㄦ埛杈撳叆鐢ㄦ埛鍚嶅拰瀵嗙爜
2. 鐐瑰嚮瀵瑰簲鐧诲綍鎸夐挳锛堢鐞嗗憳鐧诲綍/鐢ㄦ埛鐧诲綍锛?
3. **鎴愬姛**锛氱櫥褰曡〃鍗曢殣钘忥紝鏄剧ず鐢ㄦ埛鐘舵€佸崱鐗囷紝**娓呯┖**杈撳叆妗?
4. **澶辫触**锛氭彁绀洪敊璇紝**娓呯┖**杈撳叆妗?

#### 璁垮鐧诲綍娴佺▼
1. 鐐瑰嚮"璁垮鐧诲綍"鎸夐挳
2. 绔嬪嵆鍒涘缓涓存椂璁垮ID
3. 鏄剧ず鐢ㄦ埛鐘舵€侊紝**娓呯┖**杈撳叆妗?

#### 鍙戣〃鐣欒█娴佺▼
1. 鍙湁鐧诲綍鐢ㄦ埛锛堥潪璁垮锛夊彲鐪嬪埌鍙戣〃琛ㄥ崟
2. 杈撳叆鍙€夌殑鏄剧ず鍚嶅拰鐣欒█鍐呭
3. 鐐瑰嚮"鍙戝竷鐣欒█"
4. **鎴愬姛**锛氬埛鏂板垪琛紝鎻愮ず鎴愬姛锛屾竻绌鸿〃鍗?
5. **澶辫触**锛氭樉绀洪敊璇師鍥狅紙濡傚凡鏈夋湭鍒犻櫎鐨勭暀瑷€锛?

#### 鍒犻櫎鐣欒█娴佺▼
1. 鎵惧埌鑷繁鐨勭暀瑷€鎴栵紙绠＄悊鍛橈級鍏朵粬鐣欒█
2. 鐐瑰嚮"鍒犻櫎"鎸夐挳
3. 纭鍒犻櫎
4. 鍒犻櫎鎴愬姛鍚庣珛鍗冲埛鏂板垪琛?

#### 鐐硅禐娴佺▼
1. 浠讳綍浜猴紙鍖呮嫭璁垮锛夊彲浠ョ偣璧?
2. 鐐瑰嚮鐣欒█涓嬫柟鐨?馃憤"鎸夐挳
3. 瀹炴椂鏇存柊鐐硅禐鏁?
4. 瓒呰繃10娆℃椂鎻愮ず"鐐硅禐娆℃暟宸茶揪涓婇檺"

---

## 鏍峰紡璇存槑

### 鑹茬郴
- 涓昏鑹诧細绮夌孩鑹?(`var(--pink)` / `#ffb6e6`)
- 杈呭姪鑹诧細绱壊 (`var(--purple)` / `#d9b8ff`)銆佽摑鑹?(`var(--blue)` / `#a6e3ff`)
- 鏂囨湰锛氭繁绱?(`#8a4baf`)銆佷寒绮?(`#ff6bc9`)

### 甯冨眬鐗圭偣
- 涓夋爮鍝嶅簲寮忓竷灞€锛堝灞忔樉绀轰笁鏍忥紝灏忓睆鍒囨崲涓虹旱鍚戯級
- 鍦嗚鍗＄墖椋庢牸
- 娓愬彉鎸夐挳
- 闃村奖鍜屾ā绯婃晥鏋?

---

## 鍚庣鍏抽敭浠ｇ爜鐐?

### 瀵嗙爜鍔犲瘑
浣跨敤 SHA256 鍝堝笇绠楁硶锛?
```javascript
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}
```

### 楠岃瘉鍑芥暟
```javascript
function validateUsername(username) {
  if (!username || typeof username !== 'string') return false;
  if (username.length > 10) return false;
  return /^[a-zA-Z0-9_-]+$/.test(username);
}

function validatePassword(password) {
  if (!password || typeof password !== 'string') return false;
  return /^\d{4}$/.test(password);
}
```

### 鍗曟潯鐣欒█闄愬埗
鍦?POST `/api/comments` 涓鏌ワ細
```javascript
const [existingComments] = await db.query(
  'SELECT id FROM guestbook_comments WHERE user_id = ? LIMIT 1',
  [userId]
);

if (existingComments.length > 0) {
  return res.status(409).json({
    message: "宸叉湁鐣欒█鏈垹闄?,
    detail: "鎮ㄥ凡缁忓彂琛ㄨ繃鐣欒█锛屽闇€鍙戣〃鏂扮暀瑷€璇峰厛鍒犻櫎涔嬪墠鐨勭暀瑷€"
  });
}
```

---

## 鐜鍙橀噺

鍦?`.env` 鏂囦欢涓厤缃細
```
RDS_HOST=your-db-host
RDS_PORT=3306
RDS_USER=your-db-user
RDS_PASSWORD=your-db-password
RDS_DATABASE=neuro_site
PORT=5000
HOST=0.0.0.0
ALLOWED_ORIGIN=http://localhost:5000,http://example.com:5000
```

---

## 閮ㄧ讲鍒?ECS

### 绗竴娆￠儴缃?
```bash
cd /root/[your-repo]/CubismSdkForWeb-5-r.4/Samples/TypeScript/Demo
npm install
npm run build:prod
npm run start:ecs
```

### 浣跨敤 PM2 绠＄悊
```bash
npm run pm2:start        # 鍚姩鏈嶅姟
npm run pm2:save         # 淇濆瓨杩涚▼鍒楄〃
pm2 startup systemd -u root --hp /root  # 璁剧疆寮€鏈鸿嚜鍚?
```

### 楠岃瘉鏈嶅姟
```bash
curl http://127.0.0.1:5000/api/health
```

---

## 甯歌闂

### Q: 鐢ㄦ埛姣忔鐧诲綍鍚庨渶瑕侀噸鏂扮櫥褰曞悧锛?
A: 涓嶉渶瑕侊紝鐧诲綍淇℃伅瀛樺偍鍦?localStorage 涓紝浼氬湪椤甸潰鍒锋柊鍚庝繚鎸併€?

### Q: 璁垮鍙互鐪嬪埌鐢ㄦ埛鍚嶅悧锛?
A: 鏄殑锛屾瘡鏉＄暀瑷€閮戒細鏄剧ず鍙戣〃鑰呯殑鏄电О鍜?@鐢ㄦ埛鍚嶃€?

### Q: 绠＄悊鍛樺彲浠ヤ慨鏀逛粬浜虹暀瑷€鍚楋紵
A: 褰撳墠鐗堟湰涓鐞嗗憳鍙兘鍒犻櫎浠栦汉鐣欒█锛屼笉鑳戒慨鏀广€?

### Q: 鐐硅禐璁板綍浼氳淇濆瓨鍚楋紵
A: 褰撳墠浠呭湪鍐呭瓨涓窡韪偣璧炶鏁帮紝椤甸潰鍒锋柊鍚庨噸缃€傚彲閫夋嫨浣跨敤 `comment_likes` 琛ㄦ寔涔呭寲銆?

### Q: 濡備綍绂佺敤鏌愪釜璐︽埛锛?
A: 褰撳墠鐗堟湰涓棤鍐呯疆绂佺敤鍔熻兘锛屽彲鎵嬪姩浠?MySQL 涓垹闄ょ敤鎴疯褰曘€?

---

## 瀹夊叏寤鸿

1. **鐢熶骇鐜**锛氬湪 HTTPS 涓婅繍琛?
2. **瀵嗙爜**锛氳€冭檻浣跨敤鏇村己鐨勫姞瀵嗙畻娉曪紙濡?bcrypt锛夛紝鑰岄潪 SHA256
3. **SQL 娉ㄥ叆**锛氬綋鍓嶄娇鐢ㄥ弬鏁板寲鏌ヨ锛屽凡闃叉姢
4. **閫熺巼闄愬埗**锛氬缓璁湪鍙嶅悜浠ｇ悊鎴栦腑闂翠欢涓坊鍔犻€熺巼闄愬埗
5. **绠＄悊鍛樺瘑鐮?*锛氶儴缃插悗搴旀洿鏀归缃鐞嗗憳瀵嗙爜

---

## 娴嬭瘯鐢ㄤ緥

### 娴嬭瘯娴佺▼
1. **娉ㄥ唽**锛氬垱寤鸿处鎴?username="testuser"锛宲assword="1111"
2. **鐧诲綍**锛氱敤鏂拌处鎴风櫥褰?
3. **鍙戣〃**锛氬彂琛ㄧ暀瑷€ "This is a test comment"
4. **鏌ヨ**锛氭悳绱?"test"锛岄獙璇佺暀瑷€鍑虹幇
5. **鐐硅禐**锛氱偣璧炵暀瑷€锛岄獙璇佽鏁板鍔?
6. **鍒犻櫎**锛氬垹闄よ嚜宸辩殑鐣欒█锛岄獙璇佸垪琛ㄦ洿鏂?
7. **鏉冮檺娴嬭瘯**锛氱敤绠＄悊鍛樿处鎴风櫥褰曪紝楠岃瘉鍙垹闄や粬浜虹暀瑷€
8. **璁垮娴嬭瘯**锛氳瀹㈢櫥褰曪紝楠岃瘉鏃犳硶鐪嬪埌鍙戣〃琛ㄥ崟

---

鏈€鍚庢洿鏂帮細2026-03-23
绯荤粺鐗堟湰锛?.0.0


