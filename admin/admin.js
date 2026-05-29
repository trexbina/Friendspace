document.addEventListener('DOMContentLoaded', () => {
  const links = document.querySelectorAll('.sidebar-links a[data-page]');
  const heading = document.getElementById('admin-heading');
  const content = document.getElementById('admin-page-content');

  if (!links || !heading || !content) return;

  const API_BASE_URL = new URL('admin_api/', window.location.href);
  const USER_STATUSES = ['active', 'inactive', 'banned', 'suspended'];
  const numberFormatter = new Intl.NumberFormat();
  let currentPage = 'dashboard';

  const pages = {
    dashboard: {
      title: 'Dashboard',
      fetchData: () => apiGet('overview.php'),
      render: (stats = {}) => `
        <h2 class="overview">Overview</h2>
        <div class="dashboard-grid">
          <div class="metric-card">
            <div class="metric-title">Total Users</div>
            <div class="metric-value">${formatNumber(stats.total_users)}</div>
            <div class="metric-description">Registered users on the platform (New this week: ${formatNumber(stats.new_users_this_week)})</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Active Users</div>
            <div class="metric-value">${formatNumber(stats.active_today)}</div>
            <div class="metric-description">Users who logged in over the last 24 hours</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Total Posts</div>
            <div class="metric-value">${formatNumber(stats.total_posts)}</div>
            <div class="metric-description">Posts created by users</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Pending Reports</div>
            <div class="metric-value report">${formatNumber(stats.total_reports)}</div>
            <div class="metric-description">Reports awaiting review</div>
          </div>
        </div>
      `
    },
    users: {
      title: 'Users',
      fetchData: () => apiGet('users.php?action=getUsers').then(res => res.users || []),
      render: (users = []) => `
        <h2 class="users-title">Manage Users</h2>
        <div class="users-table-container">
          <table class="users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${users.length ? users.map(user => renderUserRow(user)).join('') : renderEmptyRow(5, 'No users found.')}
            </tbody>
          </table>
        </div>
      `,
      afterRender: () => setupUserActions()
    },
    posts: {
      title: 'Posts',
      fetchData: () => apiGet('posts.php?action=getPosts').then(res => res.posts || []),
      render: (posts = []) => `
        <h2 class="posts-title">Manage Posts</h2>
        <div class="posts-table-container">
          <table class="posts-table">
            <thead>
              <tr>
                <th>Post Content</th>
                <th>Author</th>
                <th>Date Posted</th>
                <th>Engagement</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${posts.length ? posts.map(post => renderPostRow(post)).join('') : renderEmptyRow(5, 'No posts found.')}
            </tbody>
          </table>
        </div>
      `,
      afterRender: () => setupPostActions()
    },
    report: {
      title: 'Report',
      fetchData: () => apiGet('reports.php?action=getReports').then(res => res.reports || []),
      render: (reports = []) => `
        <h2 class="reports-title">Manage Reports</h2>
        <div class="reports-table-container">
          <table class="reports-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Type of Report</th>
                <th>Who Reported It</th>
                <th>Report Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${reports.length ? reports.map(report => renderReportRow(report)).join('') : renderEmptyRow(6, 'No reports to review.')}
            </tbody>
          </table>
        </div>
      `,
      afterRender: () => setupReportActions()
    },
    settings: {
      title: 'Settings',
      fetchData: () => apiGet('settings.php?action=getSettings').then(res => res.settings || {}),
      render: (settings = {}) => `
        <div class="settings-container">
          ${renderSetting('push-notifications', 'Push Notifications', 'Receive push notifications for important events', settings['push-notifications'])}
          ${renderSetting('email-notifications', 'Email Notifications', 'Receive email notifications for admin activities', settings['email-notifications'])}
          ${renderSetting('auto-approve-posts', 'Auto Approve Posts', 'Automatically approve new posts without review', settings['auto-approve-posts'])}
          ${renderSetting('two-factor-auth', 'Two-Factor Authentication', 'Require two-factor authentication for admin login', settings['two-factor-auth'])}
          ${renderSetting('login-alerts', 'Login Alerts', 'Get notified when admin account is accessed', settings['login-alerts'])}
        </div>
      `,
      afterRender: () => setupSettingsActions()
    }
  };

  function renderUserRow(user) {
    const status = (user.status || 'active').toLowerCase();
    return `
      <tr data-user-id="${Number(user.user_id)}" data-status="${escapeAttribute(status)}">
        <td>${escapeHtml(user.name || 'Unknown')}</td>
        <td>${escapeHtml(user.email || 'N/A')}</td>
        <td>
          <span class="status-badge status-${escapeAttribute(status)}">
            ${formatStatus(status)}
          </span>
        </td>
        <td>${formatDate(user.created_at)}</td>
        <td>
          <button class="action-btn view-btn" data-user-id="${Number(user.user_id)}" data-action="view">View</button>
          <button class="action-btn delete-btn" data-user-id="${Number(user.user_id)}" data-action="delete">Delete</button>
        </td>
      </tr>
    `;
  }

  function renderPostRow(post) {
    return `
      <tr data-post-id="${Number(post.post_id)}">
        <td class="post-content-cell">
          <div class="post-content">${escapeHtml(post.content || '')}</div>
        </td>
        <td>${escapeHtml(post.author || 'Unknown')}</td>
        <td>${formatDate(post.created_at)}</td>
        <td>
          <div class="engagement-info">
            <span class="engagement-item">${formatNumber(post.likes)} likes</span>
            <span class="engagement-item">${formatNumber(post.comments)} comments</span>
          </div>
        </td>
        <td>
          <button class="action-btn view-btn" data-post-id="${Number(post.post_id)}" data-action="view">View</button>
          <button class="action-btn edit-btn" data-post-id="${Number(post.post_id)}" data-action="edit">Edit</button>
          <button class="action-btn delete-btn" data-post-id="${Number(post.post_id)}" data-action="delete">Delete</button>
        </td>
      </tr>
    `;
  }

  function renderReportRow(report) {
    const status = (report.status || 'pending').toLowerCase();
    const actionButtons = status === 'pending'
      ? `
          <button class="action-btn review-btn" data-report-id="${Number(report.report_id)}" data-action="review">Review</button>
          <button class="action-btn dismiss-btn" data-report-id="${Number(report.report_id)}" data-action="dismiss">Dismiss</button>
        `
      : `<button class="action-btn view-btn" data-report-id="${Number(report.report_id)}" data-action="view">View</button>`;

    return `
      <tr data-report-id="${Number(report.report_id)}">
        <td>#${Number(report.report_id)}</td>
        <td>${escapeHtml(report.reason || 'General')}</td>
        <td>${escapeHtml(report.reported_by || 'Unknown')}</td>
        <td>
          <span class="status-badge status-${escapeAttribute(status)}">${formatStatus(status)}</span>
        </td>
        <td>${formatDate(report.created_at)}</td>
        <td>${actionButtons}</td>
      </tr>
    `;
  }

  function renderSetting(id, label, description, enabled) {
    const checked = enabled ? 'checked' : '';
    return `
      <div class="setting-item">
        <div class="setting-info">
          <h3 class="setting-label">${escapeHtml(label)}</h3>
          <p class="setting-description">${escapeHtml(description)}</p>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="${escapeAttribute(id)}" ${checked}>
          <span class="toggle-slider"></span>
        </label>
      </div>
    `;
  }

  function renderEmptyRow(colspan, message) {
    return `<tr><td colspan="${colspan}">${escapeHtml(message)}</td></tr>`;
  }

  function renderLoading() {
    return '<div class="admin-loading">Loading data...</div>';
  }

  function renderError(message) {
    return `<div class="admin-error">${escapeHtml(message || 'Unable to load data.')}</div>`;
  }

  async function loadPage(page) {
    const config = pages[page];
    if (!config) return;

    currentPage = page;
    heading.textContent = config.title;
    setActive(page);
    content.innerHTML = renderLoading();

    try {
      const data = config.fetchData ? await config.fetchData() : null;
      if (currentPage !== page) return;
      content.innerHTML = config.render(data);
      if (typeof config.afterRender === 'function') {
        config.afterRender(data);
      }
    } catch (error) {
      if (currentPage !== page) return;
      content.innerHTML = renderError(error.message);
      console.error(error);
    }
  }

  function setActive(page) {
    links.forEach(a => {
      if (a.dataset.page === page) {
        a.classList.add('active');
      } else {
        a.classList.remove('active');
      }
    });
  }

  function setupUserActions() {
    const viewButtons = content.querySelectorAll('.view-btn[data-user-id]');
    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = e.currentTarget.dataset.userId;
        handleViewUser(userId);
      });
    });

    const deleteButtons = content.querySelectorAll('.delete-btn[data-user-id]');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = e.currentTarget.dataset.userId;
        handleDeleteUser(userId);
      });
    });
  }

  async function handleViewUser(userId) {
    const row = content.querySelector(`tr[data-user-id="${escapeSelector(userId)}"]`);
    if (!row) return;

    const name = row.cells[0].textContent;
    const email = row.cells[1].textContent;
    const statusBadge = row.querySelector('.status-badge');
    const currentStatus = (row.dataset.status || 'active').toLowerCase();
    alert(`User Details\n\nName: ${name}\nEmail: ${email}\nStatus: ${formatStatus(currentStatus)}`);

    const nextStatus = prompt('Update status (active, inactive, banned, suspended):', currentStatus);
    if (!nextStatus || nextStatus.toLowerCase() === currentStatus) {
      return;
    }

    const normalized = nextStatus.toLowerCase().trim();
    if (!USER_STATUSES.includes(normalized)) {
      alert('Invalid status provided.');
      return;
    }

    try {
      await apiPost('users.php', {
        action: 'updateUserStatus',
        user_id: Number(userId),
        status: normalized
      });
      if (statusBadge) {
        statusBadge.className = `status-badge status-${escapeAttribute(normalized)}`;
        statusBadge.textContent = formatStatus(normalized);
      }
      row.dataset.status = normalized;
      alert('Status updated successfully.');
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleDeleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return;
    }

    try {
      await apiPost('users.php', {
        action: 'deleteUser',
        user_id: Number(userId)
      });
      loadPage('users');
    } catch (error) {
      alert(error.message);
    }
  }

  function setupPostActions() {
    const viewButtons = content.querySelectorAll('.view-btn[data-post-id]');
    viewButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleViewPost(e.currentTarget.dataset.postId);
    }));

    const editButtons = content.querySelectorAll('.edit-btn[data-post-id]');
    editButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleEditPost(e.currentTarget.dataset.postId);
    }));

    const deleteButtons = content.querySelectorAll('.delete-btn[data-post-id]');
    deleteButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleDeletePost(e.currentTarget.dataset.postId);
    }));
  }

  function handleViewPost(postId) {
    const row = content.querySelector(`tr[data-post-id="${escapeSelector(postId)}"]`);
    if (!row) return;

    const text = row.querySelector('.post-content')?.textContent || '';
    const author = row.cells[1]?.textContent || 'Unknown';
    const date = row.cells[2]?.textContent || '';
    alert(`Viewing post ID: ${postId}\n\nAuthor: ${author}\nDate: ${date}\n\nContent: ${text}`);
  }

  async function handleEditPost(postId) {
    const row = content.querySelector(`tr[data-post-id="${escapeSelector(postId)}"]`);
    if (!row) return;

    const contentCell = row.querySelector('.post-content');
    const currentText = contentCell?.textContent?.trim() || '';
    const newContent = prompt('Edit post content:', currentText);
    if (newContent === null) {
      return;
    }

    const trimmed = newContent.trim();
    if (!trimmed) {
      alert('Post content cannot be empty.');
      return;
    }

    try {
      await apiPost('posts.php', {
        action: 'updatePostContent',
        post_id: Number(postId),
        content: trimmed
      });
      loadPage('posts');
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleDeletePost(postId) {
    if (!confirm('Are you sure you want to delete this post? This action cannot be undone.')) {
      return;
    }

    try {
      await apiPost('posts.php', {
        action: 'deletePost',
        post_id: Number(postId)
      });
      loadPage('posts');
    } catch (error) {
      alert(error.message);
    }
  }

  function setupReportActions() {
    const reviewButtons = content.querySelectorAll('.review-btn[data-report-id]');
    reviewButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleReviewReport(e.currentTarget.dataset.reportId);
    }));

    const dismissButtons = content.querySelectorAll('.dismiss-btn[data-report-id]');
    dismissButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleDismissReport(e.currentTarget.dataset.reportId);
    }));

    const viewButtons = content.querySelectorAll('.view-btn[data-report-id]');
    viewButtons.forEach(btn => btn.addEventListener('click', (e) => {
      handleViewReport(e.currentTarget.dataset.reportId);
    }));
  }

  async function handleReviewReport(reportId) {
    try {
      await apiPost('reports.php', {
        action: 'reviewReport',
        report_id: Number(reportId)
      });
      alert(`Report #${reportId} has been marked as resolved.`);
      loadPage('report');
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleDismissReport(reportId) {
    if (!confirm('Are you sure you want to reject this report?')) {
      return;
    }

    try {
      await apiPost('reports.php', {
        action: 'rejectReport',
        report_id: Number(reportId)
      });
      alert(`Report #${reportId} has been rejected.`);
      loadPage('report');
    } catch (error) {
      alert(error.message);
    }
  }

  function handleViewReport(reportId) {
    const row = content.querySelector(`tr[data-report-id="${escapeSelector(reportId)}"]`);
    if (!row) return;

    const reportIdText = row.cells[0]?.textContent || '';
    const type = row.cells[1]?.textContent || '';
    const reportedBy = row.cells[2]?.textContent || '';
    const status = row.cells[3]?.textContent?.trim() || '';
    const date = row.cells[4]?.textContent || '';
    alert(`Report Details\n\n${reportIdText}\nType: ${type}\nReported by: ${reportedBy}\nStatus: ${status}\nDate: ${date}`);
  }

  function setupSettingsActions() {
    const toggles = content.querySelectorAll('.toggle-switch input[type="checkbox"]');
    toggles.forEach(toggle => {
      toggle.addEventListener('change', async (e) => {
        const checkbox = e.currentTarget;
        const payload = {
          action: 'saveSetting',
          setting_name: checkbox.id,
          setting_value: checkbox.checked
        };

        checkbox.disabled = true;
        try {
          await apiPost('settings.php', payload);
        } catch (error) {
          checkbox.checked = !checkbox.checked;
          alert(error.message);
        } finally {
          checkbox.disabled = false;
        }
      });
    });
  }

  async function apiGet(endpoint) {
    return apiRequest(endpoint, { method: 'GET' });
  }

  async function apiPost(endpoint, body) {
    return apiRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async function apiRequest(endpoint, options = {}) {
    const url = new URL(endpoint, API_BASE_URL);
    const config = {
      credentials: 'same-origin',
      ...options,
      headers: { ...(options.headers || {}) }
    };

    const response = await fetch(url, config);
    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      console.error('Failed to parse JSON response', error);
    }

    if (!response.ok || !payload || payload.success === false) {
      const message = payload?.message || `Request failed (${response.status})`;
      throw new Error(message);
    }

    return payload.data || {};
  }

  function formatNumber(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return '0';
    }
    return numberFormatter.format(num);
  }

  function formatDate(value) {
    if (!value) {
      return 'N/A';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return date.toLocaleDateString();
  }

  function formatStatus(status) {
    if (!status) {
      return 'Unknown';
    }
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  function escapeHtml(text) {
    if (text === null || text === undefined) {
      return '';
    }
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttribute(text) {
    return escapeHtml(text).replace(/\s+/g, '-');
  }

  function escapeSelector(value) {
    const raw = String(value ?? '');
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(raw);
    }
    return raw.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  links.forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const page = a.dataset.page;
      loadPage(page);
    });
  });

  loadPage('dashboard');
});
