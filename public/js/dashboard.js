// ============================================
// OTP Auth - Dashboard JavaScript
// ============================================
// Handles: Auth check, profile, sessions, history, stats, logout

(function () {
  'use strict';

  // ---- DOM Elements ----
  const dashboardLayout = document.getElementById('dashboard-layout');
  const loadingScreen = document.getElementById('loading-screen');
  const toastContainer = document.getElementById('toast-container');

  // Topbar
  const userAvatar = document.getElementById('user-avatar');
  const userEmailDisplay = document.getElementById('user-email-display');
  const logoutBtn = document.getElementById('logout-btn');

  // Welcome
  const welcomeName = document.getElementById('welcome-name');

  // Stats
  const statLogins = document.getElementById('stat-logins');
  const statSessions = document.getElementById('stat-sessions');
  const statAge = document.getElementById('stat-age');
  const statFailed = document.getElementById('stat-failed');

  // Profile
  const profileForm = document.getElementById('profile-form');
  const profileName = document.getElementById('profile-name');
  const profileEmail = document.getElementById('profile-email');

  // Sessions & History
  const sessionsList = document.getElementById('sessions-list');
  const historyList = document.getElementById('history-list');
  const logoutAllBtn = document.getElementById('logout-all-btn');

  // ---- State ----
  let currentUser = null;

  // ============================================
  // Initialize Dashboard
  // ============================================
  init();

  async function init() {
    const authenticated = await checkAuth();
    if (!authenticated) {
      window.location.href = '/';
      return;
    }

    // Show dashboard, hide loading
    loadingScreen.style.display = 'none';
    dashboardLayout.style.display = 'block';

    // Load all data in parallel
    await Promise.all([loadStats(), loadSessions(), loadHistory()]);
  }

  // ============================================
  // Auth Check
  // ============================================
  async function checkAuth() {
    try {
      const res = await fetch('/api/auth/check', { credentials: 'include' });
      const data = await res.json();

      if (data.success && data.user) {
        currentUser = data.user;
        updateUserUI(data.user);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function updateUserUI(user) {
    const name = user.displayName || user.email.split('@')[0];
    const initial = name.charAt(0).toUpperCase();

    userAvatar.textContent = initial;
    userEmailDisplay.textContent = user.email;
    welcomeName.textContent = `Welcome back, ${name}! 👋`;
    profileName.value = user.displayName || '';
    profileEmail.value = user.email;
  }

  // ============================================
  // Load Dashboard Stats
  // ============================================
  async function loadStats() {
    try {
      const res = await fetch('/api/user/stats', { credentials: 'include' });
      const data = await res.json();

      if (data.success) {
        const stats = data.stats;
        statLogins.textContent = stats.totalLogins;
        statSessions.textContent = stats.activeSessions;
        statAge.textContent = formatAccountAge(stats.accountCreated);
        statFailed.textContent = stats.failedAttemptsLast24h;
      }
    } catch (e) {
      console.error('Failed to load stats:', e);
    }
  }

  // ============================================
  // Load Active Sessions
  // ============================================
  async function loadSessions() {
    try {
      const res = await fetch('/api/user/sessions', { credentials: 'include' });
      const data = await res.json();

      if (data.success) {
        renderSessions(data.sessions);
      }
    } catch (e) {
      console.error('Failed to load sessions:', e);
      sessionsList.innerHTML = '<div class="empty-state"><p class="empty-state-text">Failed to load sessions</p></div>';
    }
  }

  function renderSessions(sessions) {
    if (!sessions.length) {
      sessionsList.innerHTML =
        '<div class="empty-state"><div class="empty-state-icon">📱</div><p class="empty-state-text">No active sessions</p></div>';
      return;
    }

    sessionsList.innerHTML = sessions
      .map(
        (s) => `
      <div class="session-item">
        <div class="session-info">
          <div class="session-icon">${getDeviceIcon(s.deviceInfo.os)}</div>
          <div class="session-details">
            <span class="session-device">${escapeHtml(s.deviceInfo.summary)}</span>
            <span class="session-meta">
              IP: ${s.ipAddress || 'Unknown'} &bull; 
              Last active: ${formatTimeAgo(s.lastActive)}
              ${s.isRemembered ? ' &bull; 📌 Remembered' : ''}
            </span>
          </div>
        </div>
        <div>
          ${
            s.isCurrent
              ? '<span class="session-badge current">● Current</span>'
              : `<button class="btn btn-secondary btn-sm" onclick="revokeSession(${s.id})">Revoke</button>`
          }
        </div>
      </div>
    `
      )
      .join('');
  }

  // Make revokeSession globally accessible
  window.revokeSession = async function (sessionId) {
    if (!confirm('Are you sure you want to revoke this session?')) return;

    try {
      const res = await fetch(`/api/user/sessions/${sessionId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();

      if (data.success) {
        showToast('Session revoked successfully.', 'success');
        await loadSessions();
        await loadStats();
      } else {
        showToast(data.message, 'error');
      }
    } catch (e) {
      showToast('Failed to revoke session.', 'error');
    }
  };

  // ============================================
  // Load Login History
  // ============================================
  async function loadHistory() {
    try {
      const res = await fetch('/api/user/login-history', { credentials: 'include' });
      const data = await res.json();

      if (data.success) {
        renderHistory(data.history);
      }
    } catch (e) {
      console.error('Failed to load history:', e);
      historyList.innerHTML = '<div class="empty-state"><p class="empty-state-text">Failed to load history</p></div>';
    }
  }

  function renderHistory(history) {
    if (!history.length) {
      historyList.innerHTML =
        '<div class="empty-state"><div class="empty-state-icon">📋</div><p class="empty-state-text">No login history yet</p></div>';
      return;
    }

    historyList.innerHTML = history
      .map(
        (h) => `
      <div class="history-item">
        <div class="history-icon ${getStatusClass(h.status)}">${getStatusIcon(h.status)}</div>
        <div class="history-details">
          <span class="history-action">${formatAction(h.action, h.status)}</span>
          <span class="history-time">${formatTimeAgo(h.timestamp)} &bull; ${escapeHtml(h.device.summary)} &bull; ${h.ipAddress || 'Unknown IP'}</span>
        </div>
      </div>
    `
      )
      .join('');
  }

  // ============================================
  // Profile Update
  // ============================================
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const displayName = profileName.value.trim();

    if (!displayName || displayName.length < 2) {
      showToast('Display name must be at least 2 characters.', 'error');
      return;
    }

    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ displayName }),
      });

      const data = await res.json();

      if (data.success) {
        showToast('Profile updated successfully!', 'success');
        currentUser.displayName = data.displayName;
        updateUserUI(currentUser);
      } else {
        showToast(data.message, 'error');
      }
    } catch (e) {
      showToast('Failed to update profile.', 'error');
    }
  });

  // ============================================
  // Logout
  // ============================================
  logoutBtn.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });

      const data = await res.json();
      if (data.success) {
        showToast('Logged out successfully.', 'success');
        setTimeout(() => (window.location.href = '/'), 500);
      }
    } catch (e) {
      showToast('Logout failed.', 'error');
    }
  });

  // Logout all devices
  logoutAllBtn.addEventListener('click', async () => {
    if (!confirm('This will log you out from ALL devices including this one. Continue?')) {
      return;
    }

    try {
      const res = await fetch('/api/auth/logout-all', {
        method: 'POST',
        credentials: 'include',
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'success');
        setTimeout(() => (window.location.href = '/'), 800);
      }
    } catch (e) {
      showToast('Failed to logout from all devices.', 'error');
    }
  });

  // ============================================
  // Formatting Helpers
  // ============================================

  function formatTimeAgo(dateString) {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
    return date.toLocaleDateString();
  }

  function formatAccountAge(dateString) {
    if (!dateString) return '—';
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);

    if (diff < 60) return 'New';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d`;
    return `${Math.floor(diff / 2592000)}mo`;
  }

  function formatAction(action, status) {
    const actionMap = {
      SEND_OTP: 'OTP code requested',
      VERIFY_OTP: 'Sign-in attempt',
      LOGOUT: 'Signed out',
      LOGOUT_ALL: 'Signed out from all devices',
    };

    const statusSuffix = {
      SUCCESS: '',
      RATE_LIMITED: ' — rate limited',
      EXPIRED: ' — code expired',
      MAX_ATTEMPTS: ' — max attempts reached',
      INVALID_OTP: ' — incorrect code',
      NO_OTP_FOUND: ' — no code found',
    };

    return (actionMap[action] || action) + (statusSuffix[status] || '');
  }

  function getStatusClass(status) {
    if (status === 'SUCCESS') return 'success';
    if (['INVALID_OTP', 'EXPIRED', 'MAX_ATTEMPTS', 'RATE_LIMITED'].includes(status))
      return 'fail';
    return 'info';
  }

  function getStatusIcon(status) {
    if (status === 'SUCCESS') return '✅';
    if (['INVALID_OTP', 'EXPIRED', 'MAX_ATTEMPTS'].includes(status)) return '❌';
    if (status === 'RATE_LIMITED') return '🚫';
    return 'ℹ️';
  }

  function getDeviceIcon(os) {
    if (!os) return '💻';
    if (os.includes('Windows')) return '🖥️';
    if (os.includes('macOS')) return '💻';
    if (os.includes('Linux')) return '🐧';
    if (os.includes('Android')) return '📱';
    if (os.includes('iOS')) return '📱';
    return '💻';
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Toast Notifications ----
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    const iconMap = { success: '✅', error: '❌', info: 'ℹ️' };

    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${iconMap[type]}</span><span>${message}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4000);
  }
})();
