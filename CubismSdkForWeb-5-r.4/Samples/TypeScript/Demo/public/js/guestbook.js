(function () {
  const API_BASE = '';

  function apiUrl(path) {
    return `${API_BASE}${path}`;
  }

  // API 调用
  async function fetchCommentsFromDB(keyword) {
    const q = keyword ? `?keyword=${encodeURIComponent(keyword)}` : '';
    const response = await fetch(apiUrl(`/api/comments${q}`), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const detail = data.detail ? `（${data.detail}）` : '';
      throw new Error((data.message || '查询留言失败') + detail);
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
      const detail = data.detail ? `（${data.detail}）` : '';
      throw new Error((data.message || '发布失败') + detail);
    }
    return response.json();
  }

  async function deleteCommentFromDB(id, userId, userRole) {
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, userRole })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '删除失败');
    }
    return true;
  }

  async function updateLikeToDB(id, userId) {
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}/like`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '点赞失败');
    }
    return (await response.json()).likes;
  }

  // 渲染留言卡片
  function renderCommentCard(item, currentUserId, userRole) {
    const card = document.createElement('div');
    card.className = 'comment-card';

    // 头部：作者和时间
    const header = document.createElement('div');
    header.className = 'comment-header';

    const author = document.createElement('div');
    author.style.display = 'flex';
    author.style.alignItems = 'center';
    const authorSpan = document.createElement('span');
    authorSpan.className = 'comment-author';
    authorSpan.textContent = item.name || item.username;
    author.appendChild(authorSpan);

    const username = document.createElement('span');
    username.className = 'comment-username';
    username.textContent = `@${item.username}`;
    author.appendChild(username);

    const time = document.createElement('span');
    time.className = 'comment-time';
    time.textContent = new Date(item.createdAt).toLocaleString();

    header.appendChild(author);
    header.appendChild(time);

    // 内容
    const text = document.createElement('div');
    text.className = 'comment-text';
    text.textContent = item.text;

    // 底部：点赞和删除按钮
    const footer = document.createElement('div');
    footer.className = 'comment-footer';

    const likeBtn = document.createElement('button');
    likeBtn.className = 'like-button';
    likeBtn.textContent = `👍 ${item.likes}`;
    likeBtn.onclick = async () => {
      try {
        likeBtn.disabled = true;
        const likes = await updateLikeToDB(item.id, currentUserId);
        item.likes = likes;
        likeBtn.textContent = `👍 ${item.likes}`;
      } catch (error) {
        alert(error.message || '点赞失败');
      } finally {
        likeBtn.disabled = false;
      }
    };

    footer.appendChild(likeBtn);

    // 删除按钮：自己的留言或管理员可以删除
    if (item.userId === currentUserId || userRole === 'admin') {
      const delBtn = document.createElement('button');
      delBtn.className = 'delete-button';
      delBtn.textContent = item.userId === currentUserId ? '删除' : '删除(管理)';
      delBtn.onclick = async () => {
        if (!confirm('确定删除此留言吗？')) return;
        try {
          delBtn.disabled = true;
          await deleteCommentFromDB(item.id, currentUserId, userRole);
          // 分发事件，让调用者刷新列表
          window.dispatchEvent(new CustomEvent('comment-deleted', { detail: { commentId: item.id } }));
        } catch (error) {
          alert(error.message || '删除失败');
        } finally {
          delBtn.disabled = false;
        }
      };
      footer.appendChild(delBtn);
    }

    card.appendChild(header);
    card.appendChild(text);
    card.appendChild(footer);

    return card;
  }

  // 渲染留言列表
  function renderCommentList(list, container, currentUserId, userRole) {
    if (!container) return;
    container.innerHTML = '';

    if (!list || list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '暂无留言，快来发布第一条吧～';
      container.appendChild(empty);
      return;
    }

    list.forEach((item) => {
      const card = renderCommentCard(item, currentUserId, userRole);
      container.appendChild(card);
    });
  }

  // 初始化
  let commentsData = [];

  async function loadAllComments() {
    try {
      const comments = await fetchCommentsFromDB('');
      commentsData = comments;
      const session = window.GuestbookSession?.getCurrentSession();
      const currentUserId = session?.userId;
      const userRole = session?.role || 'guest';
      renderCommentList(comments, document.getElementById('search-results'), currentUserId, userRole);
    } catch (error) {
      const container = document.getElementById('search-results');
      if (container) {
        container.innerHTML = `<div class="empty-state" style="color: #d63384;">${error.message || '留言服务暂不可用，请稍后重试。'}</div>`;
      }
      console.error(error);
    }
  }

  async function loadMyComments() {
    try {
      const session = window.GuestbookSession?.getCurrentSession();
      if (!session || session.role === 'guest') {
        document.getElementById('my-comments-container').innerHTML = '<div class="empty-state">请登录才能查看您的留言</div>';
        return;
      }

      const allComments = await fetchCommentsFromDB('');
      const myComments = allComments.filter(c => c.userId === session.userId);

      renderCommentList(myComments, document.getElementById('my-comments-container'), session.userId, session.role);
    } catch (error) {
      const container = document.getElementById('my-comments-container');
      if (container) {
        container.innerHTML = `<div class="empty-state" style="color: #d63384;">${error.message}</div>`;
      }
      console.error(error);
    }
  }

  // 事件监听
  document.addEventListener('DOMContentLoaded', () => {
    // 加载所有留言
    loadAllComments();
    loadMyComments();

    // 搜索按钮
    document.getElementById('btn-search').addEventListener('click', async () => {
      const keyword = document.getElementById('search-keyword').value.trim();
      try {
        const comments = await fetchCommentsFromDB(keyword);
        const session = window.GuestbookSession?.getCurrentSession();
        const currentUserId = session?.userId;
        const userRole = session?.role || 'guest';
        renderCommentList(comments, document.getElementById('search-results'), currentUserId, userRole);
      } catch (error) {
        alert(error.message || '查询失败');
      }
    });

    // 重置按钮
    document.getElementById('btn-reset').addEventListener('click', async () => {
      document.getElementById('search-keyword').value = '';
      loadAllComments();
    });

    // 发表留言按钮
    document.getElementById('btn-submit-comment').addEventListener('click', async () => {
      const session = window.GuestbookSession?.getCurrentSession();
      if (!session || session.role === 'guest') {
        alert('请先登录才能发表留言');
        return;
      }

      const name = document.getElementById('comment-name').value.trim();
      const text = document.getElementById('comment-text').value.trim();

      if (!text) {
        alert('留言内容不能为空');
        return;
      }

      try {
        const btn = document.getElementById('btn-submit-comment');
        btn.disabled = true;

        const comment = await postCommentToDB({
          userId: session.userId,
          username: session.username,
          name: name || session.username,
          text
        });

        alert('留言发布成功！');
        document.getElementById('comment-name').value = '';
        document.getElementById('comment-text').value = '';
        document.getElementById('comment-char-count').textContent = '0 / 2000';

        // 刷新列表
        loadAllComments();
        loadMyComments();
      } catch (error) {
        alert(error.message || '发布失败');
      } finally {
        btn.disabled = false;
      }
    });

    // 监听字数统计
    document.getElementById('comment-text').addEventListener('input', (e) => {
      const count = e.target.value.length;
      document.getElementById('comment-char-count').textContent = `${count} / 2000`;
    });

    // 监听登录/登出事件
    window.addEventListener('guestbook-login', () => {
      loadMyComments();
    });

    window.addEventListener('guestbook-logout', () => {
      loadMyComments();
    });

    // 监听留言删除事件
    window.addEventListener('comment-deleted', () => {
      loadAllComments();
      loadMyComments();
    });
  });
})();
