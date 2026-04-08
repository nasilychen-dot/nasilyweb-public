(function () {
  const API_BASE = '';
  const SESSION_KEY = 'guestbook-session';

  function clearAllInputs() {
    const ids = [
      'login-username',
      'login-password',
      'register-username',
      'register-password',
      'comment-name',
      'comment-text',
      'search-keyword'
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el && typeof el.value === 'string') {
        el.value = '';
      }
    });
  }

  async function fetchAdminUsers(session) {
    const params = new URLSearchParams({
      userId: String(session.userId),
      userRole: String(session.role)
    });
    const response = await fetch(`${API_BASE}/api/admin/users?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'X-User-Id': String(session.userId),
        'X-User-Role': String(session.role)
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || data.message || '获取用户列表失败');
    }
    return Array.isArray(data) ? data : [];
  }

  async function deleteUserByAdmin(session, targetUserId) {
    const params = new URLSearchParams({
      userId: String(session.userId),
      userRole: String(session.role)
    });
    const response = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(targetUserId)}?${params.toString()}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': String(session.userId),
        'X-User-Role': String(session.role)
      },
      body: JSON.stringify({ userId: session.userId, userRole: session.role })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || data.message || '删除用户失败');
    }
    return data;
  }

  async function refreshAdminUserOptions() {
    const panel = document.getElementById('admin-user-panel');
    const select = document.getElementById('admin-user-select');
    const empty = document.getElementById('admin-user-empty');
    const session = getCurrentSession();

    if (!panel || !select || !empty) return;
    if (!session || session.role !== 'admin') {
      panel.style.display = 'none';
      return;
    }

    panel.style.display = 'block';
    empty.style.display = 'none';
    select.innerHTML = '<option value="">加载中...</option>';

    try {
      const users = await fetchAdminUsers(session);
      if (!users.length) {
        select.innerHTML = '<option value="">暂无可删除用户</option>';
        empty.style.display = 'block';
        return;
      }

      select.innerHTML = '<option value="">请选择用户</option>';
      users.forEach((u) => {
        const opt = document.createElement('option');
        opt.value = String(u.id);
        opt.textContent = `${u.username}${u.hasComment ? '（有留言）' : ''}`;
        select.appendChild(opt);
      });
    } catch (error) {
      select.innerHTML = '<option value="">加载失败</option>';
      empty.style.display = 'block';
      empty.textContent = error.message || '用户列表加载失败';
    }
  }

  // 会话管理
  function getCurrentSession() {
    const storedInSession = sessionStorage.getItem(SESSION_KEY);
    if (storedInSession) {
      try {
        return JSON.parse(storedInSession);
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
      }
    }

    // 兼容历史 localStorage，会自动迁移到 sessionStorage
    const legacy = localStorage.getItem(SESSION_KEY);
    if (legacy) {
      try {
        const parsed = JSON.parse(legacy);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
        localStorage.removeItem(SESSION_KEY);
        return parsed;
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
    return null;
  }

  function setCurrentSession(session) {
    if (session) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      localStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function clearSession() {
    setCurrentSession(null);
  }

  function redirectAfterLogin() {
    window.location.href = './index.html';
  }

  // 显示消息
  function showMessage(element, message, type = 'info', duration = 0) {
    if (!element) return;
    element.innerHTML = '';
    const alert = document.createElement('div');
    alert.className = `message-alert ${type}`;
    alert.textContent = message;
    element.appendChild(alert);

    if (duration > 0) {
      setTimeout(() => {
        if (element.contains(alert)) {
          element.removeChild(alert);
        }
      }, duration);
    }
  }

  // 标签页切换
  document.querySelectorAll('.login-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabName = btn.getAttribute('data-tab');
      
      document.querySelectorAll('.login-tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      document.querySelectorAll('.login-tab-content').forEach((content) => {
        content.classList.remove('active');
      });
      document.getElementById(tabName).classList.add('active');
    });
  });

  // 注册
  document.getElementById('btn-register-submit').addEventListener('click', async () => {
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value.trim();
    const btn = document.getElementById('btn-register-submit');

    if (!username) {
      alert('请输入用户名');
      return;
    }
    if (username.length > 10) {
      alert('用户名不能超过10个字符');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      alert('用户名只能包含英文字母、数字、下划线或连字符');
      return;
    }
    if (!password) {
      alert('请输入密码');
      return;
    }
    if (!/^\d{4}$/.test(password)) {
      alert('密码必须为4位数字');
      return;
    }

    try {
      btn.disabled = true;
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.detail || data.message || '注册失败');
        // 注册失败则清空输入框
        document.getElementById('register-username').value = '';
        document.getElementById('register-password').value = '';
        return;
      }

      alert('注册成功！请登录');
      // 注册成功不清空输入框，用户可以看到刚才注册的账户
      // 可选：自动切换到登录标签
      document.querySelector('[data-tab="login-user"]').click();
    } catch (error) {
      console.error(error);
      alert('注册失败：' + (error.message || '网络错误'));
      document.getElementById('register-username').value = '';
      document.getElementById('register-password').value = '';
    } finally {
      btn.disabled = false;
    }
  });

  // 用户登录（普通用户）
  document.getElementById('btn-user-login').addEventListener('click', async () => {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const btn = document.getElementById('btn-user-login');

    if (!username || !password) {
      alert('请输入用户名和密码');
      return;
    }

    try {
      btn.disabled = true;
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, isGuest: false, loginType: 'user' })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || '登录失败');
        // 登录失败清空输入框
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        return;
      }

      if (data.role !== 'user') {
        alert('管理员账号请使用“管理员登录”按钮');
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        return;
      }

      setCurrentSession({
        userId: data.userId,
        username: data.username,
        role: 'user'
      });

      updateUIAfterLogin();
      // 登录成功清空输入框
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
      redirectAfterLogin();
    } catch (error) {
      console.error(error);
      alert('登录失败：' + (error.message || '网络错误'));
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
    } finally {
      btn.disabled = false;
    }
  });

  // 管理员登录（用nasily/2580）
  document.getElementById('btn-login-submit').addEventListener('click', async () => {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const btn = document.getElementById('btn-login-submit');

    if (!username || !password) {
      alert('请输入用户名和密码');
      return;
    }

    try {
      btn.disabled = true;
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, isGuest: false, loginType: 'admin' })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || '登录失败');
        // 登录失败清空输入框
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        return;
      }

      if (data.role !== 'admin') {
        alert('该账号不是管理员，请使用“用户登录”按钮');
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        return;
      }

      setCurrentSession({
        userId: data.userId,
        username: data.username,
        role: data.role
      });

      updateUIAfterLogin();
      // 登录成功清空输入框
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
      redirectAfterLogin();
    } catch (error) {
      console.error(error);
      alert('登录失败：' + (error.message || '网络错误'));
      document.getElementById('login-username').value = '';
      document.getElementById('login-password').value = '';
    } finally {
      btn.disabled = false;
    }
  });

  // 访客登录
  document.getElementById('btn-guest-login').addEventListener('click', () => {
    const guestId = 'guest_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    setCurrentSession({
      userId: guestId,
      username: '访客',
      role: 'guest'
    });
    updateUIAfterLogin();
    // 清空输入框
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    redirectAfterLogin();
  });

  // 退出登录
  document.getElementById('btn-logout').addEventListener('click', () => {
    if (confirm('确定要退出登录吗？')) {
      clearSession();
      updateUIAfterLogout();
      // 清空所有输入框
      clearAllInputs();
    }
  });

  // 更新登录后的 UI
  function updateUIAfterLogin() {
    const session = getCurrentSession();
    if (!session) return;

    // 隐藏登录表单，显示用户状态
    document.querySelector('.login-module').style.display = 'none';
    document.getElementById('user-status-container').style.display = 'block';

    document.getElementById('current-username').textContent = session.username;
    const roleText = session.role === 'admin' ? '管理员' : (session.role === 'guest' ? '访客' : '用户');
    document.getElementById('current-role').textContent = roleText;

    const adminPanel = document.getElementById('admin-user-panel');
    if (adminPanel) {
      adminPanel.style.display = session.role === 'admin' ? 'block' : 'none';
    }
    if (session.role === 'admin') {
      refreshAdminUserOptions();
    }

    // 根据角色显示/隐藏留言表单
    if (session.role === 'guest') {
      document.getElementById('comment-form-container').style.display = 'none';
      document.getElementById('not-logged-in-hint').style.display = 'block';
      document.getElementById('not-logged-in-hint').innerHTML = '<p>访客无法发表留言</p><p style="font-size: 0.85em; opacity: 0.8;">请注册并登录才能发表留言</p>';
    } else {
      document.getElementById('comment-form-container').style.display = 'block';
      document.getElementById('not-logged-in-hint').style.display = 'none';
    }

    // 分发自定义事件，让 guestbook.js 知道用户已登录
    window.dispatchEvent(new CustomEvent('guestbook-login', { detail: session }));
  }

  // 更新登出后的 UI
  function updateUIAfterLogout() {
    document.querySelector('.login-module').style.display = 'block';
    document.getElementById('user-status-container').style.display = 'none';

    document.getElementById('comment-form-container').style.display = 'none';
    document.getElementById('not-logged-in-hint').style.display = 'block';
    document.getElementById('not-logged-in-hint').innerHTML = '<p>请先登录才能发表留言</p><p style="font-size: 0.85em; opacity: 0.8;">访客无法发表留言，请注册后登录</p>';
    const adminPanel = document.getElementById('admin-user-panel');
    const adminSelect = document.getElementById('admin-user-select');
    if (adminPanel) adminPanel.style.display = 'none';
    if (adminSelect) adminSelect.innerHTML = '<option value="">请选择用户</option>';
    clearAllInputs();

    // 分发自定义事件
    window.dispatchEvent(new CustomEvent('guestbook-logout'));
  }

  // 页面加载时检查是否已登录
  document.addEventListener('DOMContentLoaded', () => {
    const refreshBtn = document.getElementById('btn-admin-refresh-users');
    const deleteBtn = document.getElementById('btn-admin-delete-user');

    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        await refreshAdminUserOptions();
      });
    }

    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        const session = getCurrentSession();
        if (!session || session.role !== 'admin') {
          alert('仅管理员可删除注册用户');
          return;
        }

        const select = document.getElementById('admin-user-select');
        const targetUserId = select ? String(select.value || '').trim() : '';
        if (!targetUserId) {
          alert('请先选择要删除的用户');
          return;
        }

        if (!confirm('确认删除该注册用户及其留言吗？此操作不可恢复。')) {
          return;
        }

        try {
          deleteBtn.disabled = true;
          const result = await deleteUserByAdmin(session, targetUserId);
          alert(result.message || '用户删除成功');
          await refreshAdminUserOptions();
          window.dispatchEvent(new CustomEvent('comment-deleted'));
        } catch (error) {
          alert(error.message || '删除用户失败');
        } finally {
          deleteBtn.disabled = false;
        }
      });
    }

    const session = getCurrentSession();
    if (session) {
      updateUIAfterLogin();
    } else {
      updateUIAfterLogout();
    }
  });

  // 导出会话管理函数供 guestbook.js 使用
  window.GuestbookSession = {
    getCurrentSession,
    setCurrentSession,
    clearSession,
    showMessage
  };
})();
