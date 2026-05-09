// Common interactions, decorations and helpers copied from index.html
async function uploadFileToOSS(file) {
    try {
        // 1. 从后端获取上传签名
        const resp = await fetch('/api/oss/signature');
        if (!resp.ok) throw new Error('获取签名失败');
        const sig = await resp.json();

        // 2. 构造 OSS 要求的 FormData
        const form = new FormData();
        form.append('OSSAccessKeyId', sig.OSSAccessKeyId);
        form.append('policy', sig.policy);
        form.append('Signature', sig.Signature);
        form.append('key', 'uploads/' + Date.now() + '_' + file.name);
        form.append('success_action_status', '200');
        form.append('file', file);

        // 3. 直传到 OSS
        const uploadResp = await fetch(sig.host, {
            method: 'POST',
            body: form
        });
        if (uploadResp.ok) {
            const fileUrl = `https://${sig.bucket}.${sig.region}.aliyuncs.com/${form.get('key')}`;
            console.log('上传成功:', fileUrl);
            return fileUrl;
        } else {
            throw new Error('上传失败，OSS 返回 ' + uploadResp.status);
        }
    } catch (err) {
        console.error('OSS 上传出错:', err);
        throw err;
    }
}

(function(){
  document.addEventListener('DOMContentLoaded', function() {
    try {
      // dynamic mood (keeps simple periodic mood flip if element exists)
      const moods = ['超开心！ 🌈','有点小困 😴','想唱歌了 🎤','调皮模式 😈','温柔时刻 💝','游戏时间 🎮'];
      const moodElement = document.getElementById('mood-value');
      if (moodElement) setInterval(() => {
        const randomMood = moods[Math.floor(Math.random()*moods.length)];
        moodElement.textContent = randomMood;
        moodElement.style.transform = 'scale(1.05)';
        setTimeout(()=>{ moodElement.style.transform='scale(1)'; },200);
      }, 8000);

      // prevent default drag on canvas to avoid interfering with pointer events
      const canvas = document.getElementById('canvas');
      if (canvas) {
        canvas.addEventListener('mousedown', e=>{ e.preventDefault(); e.stopPropagation(); });
        canvas.addEventListener('dragstart', e=>{ e.preventDefault(); e.stopPropagation(); });
      }

      // fade interaction hint if present
      const hint = document.querySelector('.interaction-hint');
      if (hint) {
        setTimeout(()=>{ hint.style.opacity='0.5'; setTimeout(()=>{ hint.style.display='none'; },3000); }, 8000);
      }

      // image fallback helper
      function tryImage(path, onOk, onFail){ const i=new Image(); i.onload=()=>onOk(); i.onerror=()=>onFail(); i.src=path; }
      tryImage('./public/photo/3.jpg', ()=>{ document.body.style.backgroundImage = "url('./public/photo/3.jpg')"; }, ()=>{ tryImage('./public/4.jpg', ()=>{ document.body.style.backgroundImage = "url('./public/4.jpg')"; }, ()=>{}); });

      // hide avatar/decor if missing
      tryImage('./public/photo/2.jpg', ()=>{}, ()=>{ const a=document.getElementById('avatar-img'); if(a) a.style.display='none'; });
      tryImage('./public/photo/1.jpg', ()=>{}, ()=>{ const d=document.getElementById('vt-decor'); if(d) d.style.display='none'; });
    } catch(e){ console.warn('common init failed', e); }
  });

  // second block: floating decos, cursor follower, mood system and games
  document.addEventListener('DOMContentLoaded', function() {
    // floating decos
    try {
      const container = document.getElementById('floating-container');
      if (container && container.childElementCount === 0) {
        const decos = ['♡', '♪', '✦', '🎀', '🎮', '🎤', '🌟', '🦆', '🐸'];
        for (let i = 0; i < 12; i++) {
          const deco = document.createElement('div');
          deco.className = 'floating-deco';
          deco.textContent = decos[Math.floor(Math.random() * decos.length)];
          deco.style.left = Math.random() * 100 + '%';
          deco.style.fontSize = (Math.random() * 20 + 12) + 'px';
          deco.style.animationDelay = Math.random() * 10 + 's';
          deco.style.animationDuration = (Math.random() * 10 + 12) + 's';
          deco.style.opacity = (Math.random() * 0.4 + 0.2).toString();
          container.appendChild(deco);
        }
      }
    } catch (e) { console.warn('floating decorations init failed', e); }

    // cursor follower
    try {
      const follower = document.querySelector('.cursor-follower');
      if (follower) {
        let mouseX = 0, mouseY = 0, followerX = 0, followerY = 0;
        document.addEventListener('mousemove', function(e) { mouseX = e.clientX; mouseY = e.clientY; });
        (function animate() { followerX += (mouseX - followerX) * 0.12; followerY += (mouseY - followerY) * 0.12; follower.style.left = (followerX - 10) + 'px'; follower.style.top = (followerY - 10) + 'px'; requestAnimationFrame(animate); })();
      }
    } catch (e) { console.warn('cursor follower init failed', e); }

    // helper safeBind
    function safeBind(el, event, handler){ try{ if(!el) return; var bound = (el.dataset && el.dataset._bound) ? el.dataset._bound.split(',') : []; if(bound.indexOf(event) !== -1) return; el.addEventListener(event, handler); bound.push(event); if(el.dataset) el.dataset._bound = bound.join(','); }catch(e){ console.warn('safeBind failed', e); } }

    // robust copy helper for apps page
    async function copyText(text) {
      if (!text) return false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (e) {
        console.warn('clipboard api failed', e);
      }

      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) {
        console.warn('execCommand copy failed', e);
        return false;
      }
    }

    (function initCopyButtons() {
      const copyBtns = document.querySelectorAll('.copy-btn');
      const copyMsg = document.getElementById('copy-msg');
      if (!copyBtns.length) return;

      copyBtns.forEach(function(btn) {
        safeBind(btn, 'click', async function() {
          const url = this.getAttribute('data-url') || '';
          const ok = await copyText(url);
          if (copyMsg) {
            copyMsg.textContent = ok ? '已复制到剪贴板！' : '复制失败，请手动复制链接。';
            copyMsg.style.display = 'block';
            copyMsg.style.color = ok ? '#00a37a' : '#c54848';
            setTimeout(function() { copyMsg.style.display = 'none'; }, 1600);
          }
        });
      });
    })();

    // Smooth navigation: intercept top-nav clicks, fade out then navigate
    try {
      const navLinks = document.querySelectorAll('.nav-list a');
      const prefetchedNav = new Set();

      function normalizeInternalHref(rawHref) {
        const href = String(rawHref || '').trim();
        if (!href) return '';
        if (href.startsWith('#')) return '';
        if (/^(https?:|mailto:|tel:|javascript:)/i.test(href)) return '';
        return href;
      }

      function prefetchPage(href) {
        const nextHref = normalizeInternalHref(href);
        if (!nextHref || prefetchedNav.has(nextHref)) return;
        prefetchedNav.add(nextHref);
        try {
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = nextHref;
          document.head.appendChild(link);
        } catch (_e) {
          // Ignore prefetch capability issues.
        }
      }

      // Warm up API connection once so destination pages get faster first paint.
      try {
        fetch('/api/health', { method: 'GET', cache: 'no-store' }).catch(function() {});
      } catch (_e) {
        // Ignore connectivity warm-up failures.
      }

      navLinks.forEach(function(a){
        safeBind(a, 'mouseenter', function() { prefetchPage(this.getAttribute('href')); });
        safeBind(a, 'mousedown', function() { prefetchPage(this.getAttribute('href')); });
        safeBind(a, 'touchstart', function() { prefetchPage(this.getAttribute('href')); });
        safeBind(a, 'click', function(ev){
          try{
            const href = normalizeInternalHref(this.getAttribute('href'));
            if (!href) return;
            if (this.target === '_blank' || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
            ev.preventDefault();
            prefetchPage(href);
            document.body.classList.add('fade-out');
            setTimeout(function(){ window.location.href = href; }, 120);
          }catch(e){ console.warn('nav click handler failed', e); }
        });
      });
    } catch(e){ console.warn('nav init failed', e); }

    try {
      // initMoodSystem
      (function initMoodSystem() {
        const moodsObj = [
          { text: '超开心！ (95%)', value: 95, sing: 90, chat: 92, dessert: 65 },
          { text: '有点小困 😴 (70%)', value: 70, sing: 30, chat: 60, dessert: 40 },
          { text: '想唱歌了 🎤 (90%)', value: 90, sing: 100, chat: 88, dessert: 55 },
          { text: '调皮模式 😈 (85%)', value: 85, sing: 70, chat: 95, dessert: 50 },
          { text: '温柔时刻 💝 (80%)', value: 80, sing: 60, chat: 78, dessert: 75 },
          { text: '游戏时间 🎮 (75%)', value: 75, sing: 40, chat: 85, dessert: 45 },
          { text: '放松休息中 🛌 (50%)', value: 50, sing: 20, chat: 40, dessert: 80 }
        ];
        const moodEl = document.getElementById('mood-value');
        const refreshBtn = document.getElementById('refresh-mood');
        const boostBtn = document.getElementById('boost-energy');
        function updateMood() {
          const rand = moodsObj[Math.floor(Math.random()*moodsObj.length)];
          if (moodEl) {
            moodEl.textContent = rand.text;
            const targetPercent = Math.min(100, rand.value + Math.random()*20);
            const targetFill = document.getElementById('target-fill');
            const targetPercentText = document.getElementById('target-percent');
            if (targetFill) targetFill.style.width = targetPercent + '%';
            if (targetPercentText) targetPercentText.textContent = Math.round(targetPercent) + '%';
            const energyEl = document.getElementById('energy-value');
            const mischiefEl = document.getElementById('mischief-value');
            const singEl = document.getElementById('sing-value');
            const chatEl = document.getElementById('chat-value');
            const dessertEl = document.getElementById('dessert-value');
            if (energyEl) energyEl.textContent = Math.min(100, rand.value + Math.floor(Math.random()*10)).toString() + '% ⚡';
            if (mischiefEl) mischiefEl.textContent = Math.min(100, rand.value - Math.floor(Math.random()*10)).toString() + '%';
            if (singEl) singEl.textContent = (rand.sing || 50) + '%';
        
        
            if (chatEl) chatEl.textContent = (rand.chat || 50) + '%';
            if (dessertEl) dessertEl.textContent = (rand.dessert || 50) + '%';
            moodEl.style.transform = 'scale(1.05)';
            setTimeout(()=>{ if(moodEl) moodEl.style.transform='scale(1)'; },200);
          }
        }
        function boostEnergy() { const energyElement = document.getElementById('energy-value'); if (energyElement) { const current = parseInt((energyElement.textContent||'0').toString()); const boosted = Math.min(100, current + 15); energyElement.textContent = boosted + '% ⚡'; energyElement.style.color = '#00cc66'; energyElement.style.boxShadow = '0 0 8px #00cc66'; setTimeout(()=>{ if(energyElement){ energyElement.style.color=''; energyElement.style.boxShadow=''; } },500); } }
        if (refreshBtn) safeBind(refreshBtn, 'click', updateMood);
        if (boostBtn) safeBind(boostBtn, 'click', boostEnergy);
        updateMood();
        setInterval(updateMood, 15000);
      })();

      // initInteractiveGames
      (function initInteractiveGames(){
        const duckBtn = document.getElementById('choose-duck');
        const frogBtn = document.getElementById('choose-frog');
        const bothBtn = document.getElementById('choose-both');
        const resultText = document.getElementById('duck-frog-result');
        const responses = { duck: ["🦆 嘎嘎！果然是鸭子派！","🦆 明智的选择！鸭子最棒了！","🦆 鸭子获得+1分！"], frog: ["🐸 呱呱！青蛙派胜利！","🐸 青蛙也很可爱呢！","🐸 跳跳蛙获得+1分！"], both: ["🦆🐸 啊啊啊太贪心啦！","🦆🐸 两个都要？真是的～","🦆🐸 好吧，都给你！"] };
        function showResponse(type){ if(resultText){ const list = responses[type]; resultText.textContent = list[Math.floor(Math.random()*list.length)]; } }
        if (duckBtn) safeBind(duckBtn, 'click', ()=>showResponse('duck'));
        if (frogBtn) safeBind(frogBtn, 'click', ()=>showResponse('frog'));
        if (bothBtn) safeBind(bothBtn, 'click', ()=>showResponse('both'));

        const songResponse = document.getElementById('song-response');
        const songPlayer = document.getElementById('song-player');
        const randomSongBtn = document.getElementById('btn-random-song');
        const specificSongBtns = document.querySelectorAll('.song-specific-btn');
        const DEFAULT_SONG_VOLUME = 0.45;

        function normalizeVolume(v) {
          if (!Number.isFinite(v)) return DEFAULT_SONG_VOLUME;
          return Math.max(0.05, Math.min(1, v));
        }

        function applySongVolume(v) {
          const normalized = normalizeVolume(v);
          if (songPlayer) songPlayer.volume = normalized;
          return normalized;
        }

        function resetSongButtonState() {
          if (randomSongBtn) randomSongBtn.classList.remove('is-playing');
          if (specificSongBtns && specificSongBtns.length) {
            specificSongBtns.forEach(function(btn) { btn.classList.remove('is-playing'); });
          }
        }

        function showSongMessage(text, type) {
          if (!songResponse) return;
          songResponse.textContent = text;
          songResponse.style.display = 'block';
          songResponse.style.borderColor = type === 'error' ? 'rgba(206, 72, 72, 0.45)' : 'rgba(124, 170, 230, 0.42)';
        }

        applySongVolume(DEFAULT_SONG_VOLUME);

        const randomTracks = ['bhs','cjmhy','cl','cs','dtp','jw','mzl','qsx','trlq','wb','yyx','zcs'];

        async function resolveTrackUrl(folder, fileStem) {
          const encodedStem = encodeURIComponent(fileStem);
          const candidates = [
            './music/' + folder + '/' + encodedStem + '.mp4',
            './public/music/' + folder + '/' + encodedStem + '.mp4',
            '/music/' + folder + '/' + encodedStem + '.mp4',
            '/public/music/' + folder + '/' + encodedStem + '.mp4'
          ];

          for (const url of candidates) {
            try {
              const headRes = await fetch(url, { method: 'HEAD', cache: 'no-store' });
              if (headRes.ok) return url;
            } catch (_e) {
              // ignore and continue fallback probing
            }
          }

          return candidates[0];
        }

        function playSong(url, title) {
          if (!songPlayer) {
            showSongMessage('播放控件未找到，请刷新页面重试。', 'error');
            return;
          }

          songPlayer.pause();
          songPlayer.src = url;
          songPlayer.style.display = 'block';
          applySongVolume(DEFAULT_SONG_VOLUME);
          songPlayer.load();
          const playPromise = songPlayer.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function() {
              showSongMessage('已加载：' + title + '。请点击播放器按钮开始播放，或检查浏览器媒体权限。', 'error');
            });
          }

          showSongMessage('正在播放：' + title, 'ok');
        }

        if (songPlayer) {
          safeBind(songPlayer, 'ended', function() {
            resetSongButtonState();
            showSongMessage('播放结束，欢迎继续点歌。', 'ok');
          });
          safeBind(songPlayer, 'error', function() {
            resetSongButtonState();
            showSongMessage('播放失败：资源不存在或浏览器不支持该媒体格式。', 'error');
          });
        }

        if (randomSongBtn) {
          safeBind(randomSongBtn, 'click', async function() {
            resetSongButtonState();
            randomSongBtn.classList.add('is-playing');
            showSongMessage('正在匹配随机曲目，请稍候...', 'ok');
            const picked = randomTracks[Math.floor(Math.random() * randomTracks.length)];
            const url = await resolveTrackUrl('random', picked);
            playSong(url, '随机曲目：' + picked);
          });
        }

        if (specificSongBtns.length) {
          specificSongBtns.forEach(function(btn) {
            safeBind(btn, 'click', async function() {
              const fileName = this.getAttribute('data-file');
              const title = this.textContent || fileName || '未命名曲目';
              if (!fileName) {
                showSongMessage('歌曲文件配置缺失。', 'error');
                return;
              }
              resetSongButtonState();
              this.classList.add('is-playing');
              showSongMessage('正在加载：' + title + ' ...', 'ok');
              const url = await resolveTrackUrl('specific', fileName);
              playSong(url, title);
            });
          });
        }

        const luckyBtn = document.getElementById('lucky-number');
        const luckyResult = document.getElementById('lucky-result');
        if (luckyBtn && luckyResult) { safeBind(luckyBtn, 'click', function(){ try{ luckyBtn.disabled = true; var num = Math.floor(Math.random()*100)+1; var messages = ['你的幸运数字是：' + num + '！今天会有好事发生哦～','🎲 数字 ' + num + ' 选中了你！','🍀 ' + num + ' 是你的幸运数字，要记住哦！']; luckyResult.textContent = messages[Math.floor(Math.random()*messages.length)]; luckyResult.style.display = 'block'; luckyBtn.textContent = '再试一次 🎲'; }catch(e){ console.warn('lucky handler failed', e); } setTimeout(function(){ luckyBtn.disabled = false; }, 700); } ); }

        const fanQuotes = [ '"即使走调也很可爱！"', '"Neuro的笑容最有感染力了！"', '"每天看Neuro直播是最开心的事！"', '"鸭子还是青蛙？我选Neuro！"', '"AI也能这么可爱，太神奇了！"', '"你的配音太治愈了，心情好起来了！"', '"神仙颜值，程序员太厉害了！"', '"每次听Neuro唱歌都睡不着，但很幸福～"', '"和Neuro聊天的时光是一天中最好的放松时间！"', '"请多开直播，我会一直守护的！"', '"Neuro的表情包太萌了，拿走不谢！"', '"在忙碌的一天里，Neuro治愈了我❤"', '"鸭子和青蛙都喜欢Neuro，无法抉择～"' ];
        const quoteBtn = document.getElementById('change-quote');
        const quoteText = document.getElementById('fan-quote');
        if (quoteBtn && quoteText) { safeBind(quoteBtn, 'click', function(){ try{ const ri = Math.floor(Math.random()*fanQuotes.length); quoteText.textContent = fanQuotes[ri]; quoteText.style.opacity='0.6'; setTimeout(()=>{ quoteText.style.opacity='1'; },300); }catch(e){ console.warn('quote handler failed', e); } }); }

        // guess-number game (moved here so handlers bind once)
        (function(){
          try{
            const guessBtn = document.getElementById('guess-btn');
            const guessInput = document.getElementById('guess-input');
            const guessResult = document.getElementById('guess-result');
            let target = Math.floor(Math.random() * 100) + 1;

            function resetGuess() {
              target = Math.floor(Math.random() * 100) + 1;
              try { if (guessResult) guessResult.textContent = ''; } catch(e){}
              try { if (guessInput) { guessInput.value = ''; guessInput.focus(); } } catch(e){}
            }

            if (guessBtn && guessInput && guessResult) {
              // add reset button if missing
              try { if (!document.getElementById('guess-reset')) { const rb=document.createElement('button'); rb.id='guess-reset'; rb.className='fun-btn'; rb.textContent='重置'; rb.style.marginLeft='8px'; guessBtn.parentNode.insertBefore(rb, guessBtn.nextSibling); } } catch(e){}
              const guessReset = document.getElementById('guess-reset');

              safeBind(guessBtn, 'click', function(){
                try{
                  const val = Number(guessInput.value);
                  if (!val || val < 1 || val > 100) { guessResult.textContent = '请输入1到100之间的数字'; setTimeout(()=>{ try{ guessResult.textContent=''; }catch(e){} },3000); return; }
                  if (val === target) { guessResult.textContent = '恭喜你，猜对了！'; setTimeout(resetGuess, 1200); }
                  else if (val < target) { guessResult.textContent = '太小了~'; }
                  else { guessResult.textContent = '太大了~'; }
                } catch(e){ console.warn('guess click failed', e); }
              });
              safeBind(guessInput, 'keydown', function(e){ try{ if (e.key === 'Enter') guessBtn.click(); }catch(e){} });
              if (guessReset) safeBind(guessReset, 'click', function(){ try{ resetGuess(); guessResult.textContent='已重置'; setTimeout(()=>{ try{ guessResult.textContent=''; }catch(e){} },1200); }catch(e){} });
            }
          }catch(e){ console.warn('init guess game failed', e); }
        })();

        // show fun facts (column1)
        try {
          const funFacts = [
            'Neuro 每天都会学习新的笑点，让观众更开心。',
            '初次见面时，Neuro 会默认鞠一躬（表情包已内置）。',
            'Neuro 的声音模型曾用于数百个短片配音项目。',
            'Live2D 模型通常由多张贴图与骨骼组合而成。',
            '保持良好作息能让你更容易享受直播互动。'
          ];
          const funBtn = document.getElementById('show-funfact');
          const funEl = document.getElementById('funfact');
          if (funBtn && funEl) {
            safeBind(funBtn, 'click', function(){
              try {
                const idx = Math.floor(Math.random() * funFacts.length);
                funEl.textContent = funFacts[idx];
                funEl.style.display = 'block';
                funEl.style.opacity = '0';
                setTimeout(()=>{ try{ funEl.style.opacity='1'; }catch(e){} }, 10);
                setTimeout(()=>{ try{ funEl.style.opacity='0'; setTimeout(()=>{ funEl.style.display='none'; },300); }catch(e){} }, 7000);
              } catch(e) { console.warn('funfact handler failed', e); }
            });
          }
        } catch(e) { console.warn('init funfacts failed', e); }

        try {
          let visitCount = parseInt(localStorage.getItem('neuroVisitCount') || '0', 10);
          visitCount += 1;
          localStorage.setItem('neuroVisitCount', visitCount.toString());
          const vc = document.getElementById('visit-count');
          if (vc) vc.textContent = visitCount.toString();
        } catch (_e) {
          // ignore visit counter fallback errors
        }
      })();

      // ensure footer text present and consistent across pages
      (function ensureFooter(){
        try {
          const footerMarkup = '<div class="compliance-reserve"><p class="compliance-title">备案与认证信息（预留）</p><p class="compliance-items">沪ICP备2026011206号 | 公安网警备案：待补充</p></div>';

          // Keep a single canonical footer to avoid duplicated covered text under the frame.
          let footer = document.querySelector('.site-footer') || document.querySelector('.footer') || document.querySelector('footer');
          if (!footer) {
            footer = document.createElement('footer');
            document.body.appendChild(footer);
          }
          footer.classList.add('site-footer');
          footer.innerHTML = footerMarkup;

          // Remove any redundant footer nodes so only one text block remains visible.
          try {
            const others = document.querySelectorAll('.site-footer, .footer, footer');
            others.forEach(function(f){
              try {
                if (f !== footer) {
                  f.remove();
                }
              } catch(e){}
            });
          } catch(e) {}
        } catch(e) { console.warn('ensureFooter failed', e); }
      })();

    } catch(e){ console.warn('init mood/games failed', e); }
  });
})();
