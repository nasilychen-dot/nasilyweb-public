# RDS 鎺ュ叆涓庝笂绾胯鏄?

鏈」鐩凡瀹屾垚锛?

- 璁垮鐣欒█琛ㄥ崟锛坓uestbook.html锛?
- Node.js API锛坰erver/server.js锛?
- 闃块噷浜?RDS MySQL 寤鸿〃锛堣嚜鍔ㄥ缓琛?+ SQL 鑴氭湰锛?

## 1. 閰嶇疆鐜鍙橀噺

澶嶅埗 `.env.example` 涓?`.env`锛屽苟濉啓鐪熷疄瀵嗙爜锛?

```bash
cp .env.example .env
```

`.env` 鍏抽敭椤癸細

- `RDS_HOST=rm-cn-8h74pczsl0001wfo.rwlb.rds.aliyuncs.com`
- `RDS_PORT=3306`
- `RDS_USER=nasily`
- `RDS_PASSWORD=浣犵殑鐪熷疄瀵嗙爜`
- `RDS_DATABASE=neuro_site`
- `PORT=3000`

## 2. 瀹夎渚濊禆

```bash
npm install
```

## 3. 鐢熸垚鍓嶇闈欐€佹枃浠?

```bash
npm run build:prod
```

## 4. 鍚姩鍚庣 + 闈欐€佺珯鐐?

```bash
npm run start:api
```

鏈嶅姟榛樿鐩戝惉 `3000`锛?

- 椤甸潰锛歚http://浣犵殑鏈嶅姟鍣↖P:3000/notes.html`
- 鍋ュ悍妫€鏌ワ細`http://浣犵殑鏈嶅姟鍣↖P:3000/api/health`

## 5. 棣栨寤鸿〃

鏈嶅姟鍚姩鏃朵細鑷姩寤鸿〃 `guestbook_comments`銆?

濡傞渶鎵嬪姩寤鸿〃锛屽彲鎵ц锛?

`server/init.sql`

## 6. Nginx 鍙嶅悜浠ｇ悊锛堟帹鑽愶級

鍩熷悕澶囨鍚庡缓璁娇鐢?Nginx 瀵瑰鏆撮湶 80/443锛岃浆鍙戝埌 3000銆?

浣犵殑鍩熷悕锛歚www.nasily.cn`锛堝凡鎻愪緵妯℃澘閰嶇疆鏂囦欢锛歚server/nginx.www.nasily.cn.conf`锛?

绀轰緥锛?

```nginx
server {
    listen 80;
    server_name www.nasily.cn;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

## 7. API 鍒楄〃

- `GET /api/health`
- `GET /api/comments?keyword=xxx`
- `POST /api/comments`
- `POST /api/comments/:id/like`
- `DELETE /api/comments/:id`锛堥渶 body: `{ userId }`锛?

