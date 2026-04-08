(function () {
  const API_BASE = '';

  function getSession() {
    return window.GuestbookSession?.getCurrentSession?.() || null;
  }

  function apiUrl(path) {
    return `${API_BASE}${path}`;
  }

  // API 调用
  async function fetchCommentsFromDB(keyword) {
    const session = getSession();
    const params = new URLSearchParams();
    if (keyword) {
      params.set('keyword', keyword);
      if (session) {
        params.set('userId', String(session.userId));
        params.set('userRole', String(session.role || ''));
      }
    }
    const q = params.toString() ? `?${params.toString()}` : '';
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
    const params = new URLSearchParams({
      userId: String(userId),
      userRole: String(userRole || '')
    });
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}?${params.toString()}`), {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': String(userId),
        'X-User-Role': String(userRole || '')
      },
      body: JSON.stringify({ userId, userRole })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '删除失败');
    }
    return true;
  }

  async function updateLikeToDB(id, userId, userRole) {
    const response = await fetch(apiUrl(`/api/comments/${encodeURIComponent(id)}/like`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, userRole })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '点赞失败');
    }
    return (await response.json()).likes;
  }

  async function fetchAdminUsersFromDB(session) {
    const params = new URLSearchParams({
      userId: String(session.userId),
      userRole: String(session.role || '')
    });
    const response = await fetch(apiUrl(`/api/admin/users?${params.toString()}`), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'X-User-Id': String(session.userId),
        'X-User-Role': String(session.role || '')
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || data.message || '获取管理员用户列表失败');
    }
    return Array.isArray(data) ? data : [];
  }

  async function deleteUserByAdmin(session, targetUserId) {
    const params = new URLSearchParams({
      userId: String(session.userId),
      userRole: String(session.role || '')
    });
    const response = await fetch(apiUrl(`/api/admin/users/${encodeURIComponent(targetUserId)}?${params.toString()}`), {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': String(session.userId),
        'X-User-Role': String(session.role || '')
      },
      body: JSON.stringify({ userId: session.userId, userRole: session.role || '' })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || data.message || '管理员删除用户失败');
    }
    return data;
  }

  function renderAdminUserList(users) {
    const list = document.getElementById('admin-user-list');
    if (!list) return;

    list.innerHTML = '';
    if (!users || users.length === 0) {
      list.innerHTML = '<div class="admin-user-item"><span>暂无普通用户</span><span class="admin-user-meta">可管理账号为空</span></div>';
      return;
    }

    users.forEach((u) => {
      const row = document.createElement('div');
      row.className = 'admin-user-item';

      const name = document.createElement('span');
      name.textContent = `${u.username}`;
      const meta = document.createElement('span');
      const count = Number(u.commentCount || 0);
      meta.className = 'admin-user-meta';
      meta.textContent = `留言 ${count} 条`;

      row.appendChild(name);
      row.appendChild(meta);
      list.appendChild(row);
    });
  }

  async function refreshAdminUserPanel() {
    const panel = document.getElementById('admin-user-panel');
    const select = document.getElementById('admin-user-select');
    const empty = document.getElementById('admin-user-empty');
    const session = getSession();

    if (!panel || !select || !empty) return;
    if (!session || session.role !== 'admin') {
      panel.style.display = 'none';
      return;
    }

    panel.style.display = 'block';
    empty.style.display = 'none';
    empty.textContent = '暂无可管理用户。';
    select.innerHTML = '<option value="">加载中...</option>';

    try {
      const users = await fetchAdminUsersFromDB(session);
      renderAdminUserList(users);
      if (!users.length) {
        select.innerHTML = '<option value="">暂无可删除用户</option>';
        empty.style.display = 'block';
        return;
      }

      select.innerHTML = '<option value="">请选择用户</option>';
      users.forEach((u) => {
        const opt = document.createElement('option');
        opt.value = String(u.id);
        const count = Number(u.commentCount || 0);
        opt.textContent = `${u.username}${count > 0 ? `（${count}条留言）` : ''}`;
        select.appendChild(opt);
      });
    } catch (error) {
      select.innerHTML = '<option value="">加载失败</option>';
      empty.style.display = 'block';
      empty.textContent = error.message || '用户列表加载失败';
      renderAdminUserList([]);
    }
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
    const canLike = !!getSession();
    likeBtn.disabled = !canLike;
    likeBtn.title = canLike ? '点赞' : '请先登录（至少访客）后点赞';
    likeBtn.onclick = async () => {
      const session = getSession();
      if (!session) {
        alert('请先登录（至少访客）后再点赞');
        return;
      }
      try {
        likeBtn.disabled = true;
        const likes = await updateLikeToDB(item.id, session.userId, session.role);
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
    if (String(item.userId) === String(currentUserId) || userRole === 'admin') {
      const delBtn = document.createElement('button');
      delBtn.className = 'delete-button';
      delBtn.textContent = String(item.userId) === String(currentUserId) ? '删除' : '删除(管理)';
      delBtn.onclick = async () => {
        const liveSession = getSession();
        const canDeleteNow = !!liveSession && (
          String(item.userId) === String(liveSession.userId) || liveSession.role === 'admin'
        );
        if (!canDeleteNow) {
          alert('当前账号无权删除该留言，请重新登录后重试');
          return;
        }
        if (!confirm('确定删除此留言吗？')) return;
        try {
          delBtn.disabled = true;
          await deleteCommentFromDB(item.id, liveSession.userId, liveSession.role);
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

  function updateInteractionState() {
    const session = getSession();
    const canUseSearchAndLike = !!session;
    const searchInput = document.getElementById('search-keyword');
    const searchBtn = document.getElementById('btn-search');
    const resetBtn = document.getElementById('btn-reset');

    if (searchInput) {
      searchInput.disabled = !canUseSearchAndLike;
      searchInput.placeholder = canUseSearchAndLike
        ? '搜索用户名或内容...'
        : '请先登录（至少访客）后使用查找功能';
      if (!canUseSearchAndLike) {
        searchInput.value = '';
      }
    }
    if (searchBtn) searchBtn.disabled = !canUseSearchAndLike;
    if (resetBtn) resetBtn.disabled = !canUseSearchAndLike;

    refreshAdminUserPanel();
  }

  async function loadAllComments() {
    try {
      const comments = await fetchCommentsFromDB('');
      commentsData = comments;
      const session = getSession();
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
      const session = getSession();
      if (!session || session.role === 'guest') {
        document.getElementById('my-comments-container').innerHTML = '<div class="empty-state">请登录才能查看您的留言</div>';
        return;
      }

      const allComments = await fetchCommentsFromDB('');
      const myComments = allComments.filter(c => String(c.userId) === String(session.userId));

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
    const searchInput = document.getElementById('search-keyword');
    const searchBtn = document.getElementById('btn-search');
    const resetBtn = document.getElementById('btn-reset');
    const submitBtn = document.getElementById('btn-submit-comment');
    const textInput = document.getElementById('comment-text');
    const adminRefreshBtn = document.getElementById('btn-admin-refresh-users');
    const adminDeleteBtn = document.getElementById('btn-admin-delete-user');

    const doSearch = async () => {
      const session = getSession();
      if (!session) {
        alert('请先登录（至少访客）后再使用查找功能');
        return;
      }
      const keyword = (searchInput?.value || '').trim();
      if (!keyword) {
        await loadAllComments();
        return;
      }
      try {
        const comments = await fetchCommentsFromDB(keyword);
        const session = getSession();
        const currentUserId = session?.userId;
        const userRole = session?.role || 'guest';
        renderCommentList(comments, document.getElementById('search-results'), currentUserId, userRole);
      } catch (error) {
        alert(error.message || '查询失败');
      }
    };

    if (searchBtn) {
      searchBtn.addEventListener('click', doSearch);
    }

    if (searchInput) {
      searchInput.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          await doSearch();
        }
      });
    }

    // 重置按钮
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        if (searchInput) searchInput.value = '';
        await loadAllComments();
      });
    }

    if (adminRefreshBtn) {
      adminRefreshBtn.addEventListener('click', async () => {
        await refreshAdminUserPanel();
      });
    }

    if (adminDeleteBtn) {
      adminDeleteBtn.addEventListener('click', async () => {
        const session = getSession();
        if (!session || session.role !== 'admin') {
          alert('仅管理员可执行账号管理操作');
          return;
        }

        const select = document.getElementById('admin-user-select');
        const targetUserId = select ? String(select.value || '').trim() : '';
        if (!targetUserId) {
          alert('请先选择要删除的普通用户');
          return;
        }

        if (!confirm('确认删除该普通用户及其留言吗？该操作不可恢复。')) {
          return;
        }

        try {
          adminDeleteBtn.disabled = true;
          const result = await deleteUserByAdmin(session, targetUserId);
          alert(result.message || '删除成功');
          await refreshAdminUserPanel();
          await loadAllComments();
          await loadMyComments();
        } catch (error) {
          alert(error.message || '删除用户失败');
        } finally {
          adminDeleteBtn.disabled = false;
        }
      });
    }

    // 发表留言按钮
    if (submitBtn) {
      submitBtn.addEventListener('click', async () => {
      const session = getSession();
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
        submitBtn.disabled = true;

        await postCommentToDB({
          userId: session.userId,
          username: session.username,
          role: session.role,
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
        submitBtn.disabled = false;
      }
    });
    }

    // 监听字数统计
    if (textInput) {
      textInput.addEventListener('input', (e) => {
        const count = e.target.value.length;
        document.getElementById('comment-char-count').textContent = `${count} / 2000`;
      });
    }

    // 监听登录/登出事件
    updateInteractionState();

    window.addEventListener('guestbook-login', () => {
      updateInteractionState();
      loadAllComments();
      loadMyComments();
      refreshAdminUserPanel();
    });

    window.addEventListener('guestbook-logout', () => {
      updateInteractionState();
      loadAllComments();
      loadMyComments();
      refreshAdminUserPanel();
    });

    // 监听留言删除事件
    window.addEventListener('comment-deleted', () => {
      loadAllComments();
      loadMyComments();
      refreshAdminUserPanel();
    });
  });
})();
