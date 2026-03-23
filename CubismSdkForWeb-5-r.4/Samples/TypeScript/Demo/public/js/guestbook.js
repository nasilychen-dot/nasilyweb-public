(function () {
  const USER_KEY = 'guestbook-user-id';
  const configuredApiBaseRaw =
    (typeof window !== 'undefined' && window.GUESTBOOK_API_BASE) ||
    document.querySelector('meta[name="guestbook-api-base"]')?.getAttribute('content') ||
    '';
  const configuredApiBase = configuredApiBaseRaw.replace(/\/$/, '');
  const autoApiBase =
    !configuredApiBase &&
    typeof window !== 'undefined' &&
    window.location &&
    window.location.port === '5000'
      ? `${window.location.protocol}//${window.location.hostname}:3000`
      : '';
  const API_BASE = configuredApiBase || autoApiBase;

  function apiUrl(path) {
    return `${API_BASE}${path}`;
  }

  function getVisitorId() {
    let id = localStorage.getItem(USER_KEY);
    if (!id) {
      id = 'user_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(USER_KEY, id);
    }
    return id;
  }

  const currentUserId = getVisitorId();

  async function fetchCommentsFromDB(keyword) {
    const q = keyword ? `?keyword=${encodeURIComponent(keyword)}` : '';
    const response = await fetch(apiUrl(`/api/comments${q}`), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) {
      throw new Error('查询留言失败');
    }
    return response.json();
  }

  async function postCommentToDB(comment) {
    const response = await fetch(apiUrl('/api/comments'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(comment)
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || '发布失败');
    }
    return response.json();
  }

  async function deleteCommentFromDB(id) {
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUserId })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || '删除失败');
    }
    return true;
  }

  async function updateLikeToDB(id) {
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}/like`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || '点赞失败');
    }
    const data = await response.json();
    return Number(data.likes || 0);
  }

  function renderCommentList(list, container) {
    if (!container) return;
    container.innerHTML = '';

    if (!list.length) {
      const empty = document.createElement('div');
      empty.textContent = '暂无留言，快来发布第一条吧～';
      empty.style.opacity = '0.8';
      empty.style.padding = '12px';
      container.appendChild(empty);
      return;
    }

    list.forEach(item => {
      const card = document.createElement('div');
      card.style.border = '1px solid rgba(215,150,230,0.5)';
      card.style.borderRadius = '12px';
      card.style.padding = '12px';
      card.style.background = 'rgba(255,255,255,0.92)';
      card.style.boxShadow = '0 4px 10px rgba(170,120,210,0.12)';

      const title = document.createElement('div');
      title.style.display = 'flex';
      title.style.justifyContent = 'space-between';
      title.style.alignItems = 'center';
      title.style.marginBottom = '8px';

      const nick = document.createElement('strong');
      nick.textContent = item.name;
      title.appendChild(nick);

      const time = document.createElement('span');
      time.style.fontSize = '12px';
      time.style.opacity = '0.8';
      time.textContent = new Date(item.createdAt).toLocaleString();
      title.appendChild(time);

      const body = document.createElement('div');
      body.style.marginBottom = '8px';
      body.textContent = item.text;

      const footer = document.createElement('div');
      footer.style.display = 'flex';
      footer.style.justifyContent = 'space-between';
      footer.style.alignItems = 'center';

      const likeBox = document.createElement('span');
      likeBox.style.display = 'flex';
      likeBox.style.alignItems = 'center';
      likeBox.style.gap = '6px';

      const likeBtn = document.createElement('button');
      likeBtn.textContent = `👍 ${item.likes}`;
      likeBtn.style.cursor = 'pointer';
      likeBtn.style.border = '1px solid #f3a5dd';
      likeBtn.style.borderRadius = '16px';
      likeBtn.style.padding = '4px 10px';
      likeBtn.style.background = 'white';
      likeBtn.style.color = '#b42f92';
      likeBtn.onclick = async () => {
        try {
          likeBtn.disabled = true;
          const likes = await updateLikeToDB(item.id);
          item.likes = likes;
          likeBtn.textContent = `👍 ${item.likes}`;
        } catch (error) {
          alert(error.message || '点赞失败');
        } finally {
          likeBtn.disabled = false;
        }
      };
      likeBox.appendChild(likeBtn);
      footer.appendChild(likeBox);

      if (item.userId === currentUserId) {
        const delBtn = document.createElement('button');
        delBtn.textContent = '删除';
        delBtn.className = 'fun-btn';
        delBtn.style.background = 'linear-gradient(135deg, #ffa9b7, #ff6bc9)';
        delBtn.style.padding = '4px 10px';
        delBtn.style.fontSize = '0.8em';
        delBtn.onclick = async () => {
          if (!confirm('确定删除本条留言？')) return;
          try {
            await deleteCommentFromDB(item.id);
            commentsData = commentsData.filter(c => c.id !== item.id);
            filteredData = filteredData.filter(c => c.id !== item.id);
            renderCommentList(filteredData, document.getElementById('search-results'));
          } catch (error) {
            alert(error.message || '删除失败');
          }
        };
        footer.appendChild(delBtn);
      }

      card.appendChild(title);
      card.appendChild(body);
      card.appendChild(footer);
      container.appendChild(card);
    });
  }

  let commentsData = [];
  let filteredData = [];

  async function init(keyword) {
    commentsData = await fetchCommentsFromDB(keyword);
    filteredData = commentsData;
    renderCommentList(filteredData, document.getElementById('search-results'));
  }

  async function safeInit(keyword) {
    try {
      await init(keyword);
    } catch (error) {
      const container = document.getElementById('search-results');
      if (container) {
        container.innerHTML = '<div style="padding:12px;color:#d63384;">留言服务暂不可用，请稍后重试。</div>';
      }
      console.error(error);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const submitBtn = document.getElementById('submit-comment');
    const searchBtn = document.getElementById('search-button');
    const resetBtn = document.getElementById('reset-button');

    if (submitBtn) {
      submitBtn.addEventListener('click', async () => {
        const nameInput = document.getElementById('visitor-name');
        const textInput = document.getElementById('visitor-text');
        const name = ((nameInput && nameInput.value) || '匿名访客').trim();
        const text = ((textInput && textInput.value) || '').trim();

        if (!text) {
          alert('留言内容不能为空');
          return;
        }

        try {
          submitBtn.disabled = true;
          const created = await postCommentToDB({
            userId: currentUserId,
            name,
            text
          });

          commentsData.unshift(created);
          filteredData = commentsData;
          renderCommentList(filteredData, document.getElementById('search-results'));

          if (textInput) textInput.value = '';
          if (nameInput) nameInput.value = '';
        } catch (error) {
          alert(error.message || '发布失败');
        } finally {
          submitBtn.disabled = false;
        }
      });
    }

    if (searchBtn) {
      searchBtn.addEventListener('click', async () => {
        const keywordInput = document.getElementById('search-keyword');
        const keyword = ((keywordInput && keywordInput.value) || '').trim();
        await safeInit(keyword);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const keywordInput = document.getElementById('search-keyword');
        if (keywordInput) keywordInput.value = '';
        await safeInit('');
      });
    }

    safeInit('');
  });
})();
