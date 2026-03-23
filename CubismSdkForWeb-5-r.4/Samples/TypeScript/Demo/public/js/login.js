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
        body: JSON.stringify({ username, password, isGuest: false })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || '登录失败');
        // 登录失败清空输入框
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
        body: JSON.stringify({ username, password, isGuest: false })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || '登录失败');
        // 登录失败清空输入框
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
    clearAllInputs();

    // 分发自定义事件
    window.dispatchEvent(new CustomEvent('guestbook-logout'));
  }

  // 页面加载时检查是否已登录
  document.addEventListener('DOMContentLoaded', () => {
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
