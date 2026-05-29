document.addEventListener('DOMContentLoaded', () => {
  const links = document.querySelectorAll('.sidebar-links a[data-page]');
  const heading = document.getElementById('admin-heading');
  const content = document.getElementById('admin-page-content');

  if (!links || !heading || !content) return;

  const pages = {
    dashboard: {
      title: 'Dashboard',
      render: () => `
        <h2 class="overview">Overview</h2>
        <div class="dashboard-grid">
          <div class="metric-card">
            <div class="metric-title">Total Users</div>
            <div class="metric-value">1,234</div>
            <div class="metric-description">Registered users on the platform</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Active Users</div>
            <div class="metric-value">847</div>
            <div class="metric-description">Users active in the last 24 hours</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Total Posts</div>
            <div class="metric-value">5,678</div>
            <div class="metric-description">Posts created by users</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Pending Reports</div>
            <div class="metric-value report">23</div>
            <div class="metric-description">Reports awaiting review</div>
          </div>
        </div>
      `
    },
    users: {
      title: 'Users',
      render: () => {
        // SAMPLE USER DATA ONLY
        const users = [
          { id: 1, name: 'John Doe', email: 'john.doe@example.com', online: true, registered: '2024-01-15' },
          { id: 2, name: 'Jane Smith', email: 'jane.smith@example.com', online: false, registered: '2024-02-20' },
          { id: 3, name: 'Bob Johnson', email: 'bob.johnson@example.com', online: true, registered: '2024-03-10' },
          { id: 4, name: 'Alice Williams', email: 'alice.williams@example.com', online: true, registered: '2024-01-05' },
          { id: 5, name: 'Charlie Brown', email: 'charlie.brown@example.com', online: false, registered: '2024-04-12' },
          { id: 6, name: 'Diana Prince', email: 'diana.prince@example.com', online: true, registered: '2024-02-28' }
        ];

        return `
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
                ${users.map(user => `
                  <tr data-user-id="${user.id}">
                    <td>${user.name}</td>
                    <td>${user.email}</td>
                    <td>
                      <span class="status-badge ${user.online ? 'online' : 'offline'}">
                        ${user.online ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td>${new Date(user.registered).toLocaleDateString()}</td>
                    <td>
                      <button class="action-btn view-btn" data-user-id="${user.id}" data-action="view">View</button>
                      <button class="action-btn delete-btn" data-user-id="${user.id}" data-action="delete">Delete</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    },
    posts: {
      title: 'Posts',
      render: () => {
        // SAMPLE POST DATA ONLY
        const posts = [
          { 
            id: 1, 
            content: 'Just finished reading an amazing book! Highly recommend it to everyone.', 
            author: 'John Doe', 
            datePosted: '2024-04-15T10:30:00',
            likes: 45,
            comments: 12
          },
          { 
            id: 2, 
            content: 'Beautiful sunset today at the beach. Nature never fails to amaze me!', 
            author: 'Jane Smith', 
            datePosted: '2024-04-14T18:20:00',
            likes: 89,
            comments: 23
          },
          { 
            id: 3, 
            content: 'Working on a new project. Excited to share it with you all soon!', 
            author: 'Bob Johnson', 
            datePosted: '2024-04-14T14:15:00',
            likes: 34,
            comments: 8
          },
          { 
            id: 4, 
            content: 'Coffee and coding - the perfect combination for a productive morning.', 
            author: 'Alice Williams', 
            datePosted: '2024-04-13T09:00:00',
            likes: 67,
            comments: 15
          },
          { 
            id: 5, 
            content: 'Weekend plans: hiking, reading, and spending time with friends. What are you up to?', 
            author: 'Charlie Brown', 
            datePosted: '2024-04-12T16:45:00',
            likes: 52,
            comments: 19
          },
          { 
            id: 6, 
            content: 'New recipe tried today - turned out great! Cooking is such a relaxing hobby.', 
            author: 'Diana Prince', 
            datePosted: '2024-04-11T19:30:00',
            likes: 78,
            comments: 31
          }
        ];

        return `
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
                ${posts.map(post => `
                  <tr data-post-id="${post.id}">
                    <td class="post-content-cell">
                      <div class="post-content">${post.content}</div>
                    </td>
                    <td>${post.author}</td>
                    <td>${new Date(post.datePosted).toLocaleDateString()}</td>
                    <td>
                      <div class="engagement-info">
                        <span class="engagement-item">${post.likes} likes</span>
                        <span class="engagement-item">${post.comments} comments</span>
                      </div>
                    </td>
                    <td>
                      <button class="action-btn view-btn" data-post-id="${post.id}" data-action="view">View</button>
                      <button class="action-btn edit-btn" data-post-id="${post.id}" data-action="edit">Edit</button>
                      <button class="action-btn delete-btn" data-post-id="${post.id}" data-action="delete">Delete</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    },
    report: {
      title: 'Report',
      render: () => {
        // SAMPLE REPORT DATA ONLY
        const reports = [
          { 
            id: 1, 
            type: 'Inappropriate Content', 
            reportedBy: 'John Doe', 
            status: 'pending',
            date: '2024-04-15T10:30:00'
          },
          { 
            id: 2, 
            type: 'Harassment', 
            reportedBy: 'Jane Smith', 
            status: 'pending',
            date: '2024-04-14T18:20:00'
          },
          { 
            id: 3, 
            type: 'Spam', 
            reportedBy: 'Bob Johnson', 
            status: 'resolved',
            date: '2024-04-13T14:15:00'
          },
          { 
            id: 4, 
            type: 'Inappropriate Content', 
            reportedBy: 'Alice Williams', 
            status: 'pending',
            date: '2024-04-12T09:00:00'
          },
          { 
            id: 5, 
            type: 'Fake Account', 
            reportedBy: 'Charlie Brown', 
            status: 'rejected',
            date: '2024-04-11T16:45:00'
          },
          { 
            id: 6, 
            type: 'Harassment', 
            reportedBy: 'Diana Prince', 
            status: 'pending',
            date: '2024-04-10T19:30:00'
          },
          { 
            id: 7, 
            type: 'Spam', 
            reportedBy: 'John Doe', 
            status: 'resolved',
            date: '2024-04-09T11:20:00'
          },
          { 
            id: 8, 
            type: 'Inappropriate Content', 
            reportedBy: 'Jane Smith', 
            status: 'pending',
            date: '2024-04-08T15:10:00'
          }
        ];

        return `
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
                ${reports.map(report => `
                  <tr data-report-id="${report.id}">
                    <td>#${report.id}</td>
                    <td>${report.type}</td>
                    <td>${report.reportedBy}</td>
                    <td>
                      <span class="status-badge status-${report.status}">
                        ${report.status.charAt(0).toUpperCase() + report.status.slice(1)}
                      </span>
                    </td>
                    <td>${new Date(report.date).toLocaleDateString()}</td>
                    <td>
                      ${report.status === 'pending' 
                        ? `
                          <button class="action-btn review-btn" data-report-id="${report.id}" data-action="review">Review</button>
                          <button class="action-btn dismiss-btn" data-report-id="${report.id}" data-action="dismiss">Dismiss</button>
                        `
                        : `
                          <button class="action-btn view-btn" data-report-id="${report.id}" data-action="view">View</button>
                        `
                      }
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    },
    settings: {
      title: 'Settings',
      render: () => `
        <div class="settings-container">
          <div class="setting-item">
            <div class="setting-info">
              <h3 class="setting-label">Push Notifications</h3>
              <p class="setting-description">Receive push notifications for important events</p>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="push-notifications" checked>
              <span class="toggle-slider"></span>
            </label>
          </div>
          
          <div class="setting-item">
            <div class="setting-info">
              <h3 class="setting-label">Email Notifications</h3>
              <p class="setting-description">Receive email notifications for admin activities</p>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="email-notifications" checked>
              <span class="toggle-slider"></span>
            </label>
          </div>
          
          <div class="setting-item">
            <div class="setting-info">
              <h3 class="setting-label">Auto Approve Posts</h3>
              <p class="setting-description">Automatically approve new posts without review</p>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="auto-approve-posts">
              <span class="toggle-slider"></span>
            </label>
          </div>
          
          <div class="setting-item">
            <div class="setting-info">
              <h3 class="setting-label">Two-Factor Authentication</h3>
              <p class="setting-description">Require two-factor authentication for admin login</p>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="two-factor-auth" checked>
              <span class="toggle-slider"></span>
            </label>
          </div>
          
          <div class="setting-item">
            <div class="setting-info">
              <h3 class="setting-label">Login Alerts</h3>
              <p class="setting-description">Get notified when admin account is accessed</p>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="login-alerts" checked>
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>
      `
    }
  };

  function setActive(page) {
    links.forEach(a => {
      if (a.dataset.page === page) a.classList.add('active');
      else a.classList.remove('active');
    });
  }

  function loadPage(page) {
    const p = pages[page];
    if (!p) return;
    heading.textContent = p.title;
    content.innerHTML = p.render();
    setActive(page);
    
    // Add event listeners for user actions if on users page
    if (page === 'users') {
      setupUserActions();
    }
    
    // Add event listeners for post actions if on posts page
    if (page === 'posts') {
      setupPostActions();
    }
    
    // Add event listeners for report actions if on report page
    if (page === 'report') {
      setupReportActions();
    }
    
    // Add event listeners for settings toggles if on settings page
    if (page === 'settings') {
      setupSettingsActions();
    }
  }

  function setupUserActions() {
    // View button handlers
    const viewButtons = content.querySelectorAll('.view-btn');
    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = e.target.dataset.userId;
        handleViewUser(userId);
      });
    });

    // Delete button handlers
    const deleteButtons = content.querySelectorAll('.delete-btn');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = e.target.dataset.userId;
        handleDeleteUser(userId);
      });
    });
  }

  function handleViewUser(userId) {
    // In a real app, this would navigate to the user's profile or open a modal
    alert(`Viewing user profile for user ID: ${userId}`);
  }

  function handleDeleteUser(userId) {
    if (confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      // In a real app, this would make an API call to delete the user
      const row = content.querySelector(`tr[data-user-id="${userId}"]`);
      if (row) {
        row.remove();
        alert(`User ${userId} has been deleted.`);
      }
    }
  }

  function setupPostActions() {
    // View button handlers
    const viewButtons = content.querySelectorAll('.view-btn[data-post-id]');
    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const postId = e.target.dataset.postId;
        handleViewPost(postId);
      });
    });

    // Edit button handlers
    const editButtons = content.querySelectorAll('.edit-btn');
    editButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const postId = e.target.dataset.postId;
        handleEditPost(postId);
      });
    });

    // Delete button handlers
    const deleteButtons = content.querySelectorAll('.delete-btn[data-post-id]');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const postId = e.target.dataset.postId;
        handleDeletePost(postId);
      });
    });
  }

  function handleViewPost(postId) {
    // In a real app, this would navigate to the post or open a modal
    const row = content.querySelector(`tr[data-post-id="${postId}"]`);
    if (row) {
      const contentCell = row.querySelector('.post-content');
      const author = row.cells[1].textContent;
      const date = row.cells[2].textContent;
      alert(`Viewing post ID: ${postId}\n\nAuthor: ${author}\nDate: ${date}\n\nContent: ${contentCell.textContent}`);
    }
  }

  function handleEditPost(postId) {
    // In a real app, this would open an edit modal or navigate to edit page
    const row = content.querySelector(`tr[data-post-id="${postId}"]`);
    if (row) {
      const contentCell = row.querySelector('.post-content');
      const newContent = prompt('Edit post content:', contentCell.textContent);
      if (newContent !== null && newContent.trim() !== '') {
        // In a real app, this would make an API call to update the post
        contentCell.textContent = newContent;
        alert(`Post ${postId} has been updated.`);
      }
    }
  }

  function handleDeletePost(postId) {
    if (confirm('Are you sure you want to delete this post? This action cannot be undone.')) {
      // In a real app, this would make an API call to delete the post
      const row = content.querySelector(`tr[data-post-id="${postId}"]`);
      if (row) {
        row.remove();
        alert(`Post ${postId} has been deleted.`);
      }
    }
  }

  function setupReportActions() {
    // Review button handlers
    const reviewButtons = content.querySelectorAll('.review-btn');
    reviewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const reportId = e.target.dataset.reportId;
        handleReviewReport(reportId);
      });
    });

    // Dismiss button handlers
    const dismissButtons = content.querySelectorAll('.dismiss-btn');
    dismissButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const reportId = e.target.dataset.reportId;
        handleDismissReport(reportId);
      });
    });

    // View button handlers (for resolved/rejected reports)
    const viewButtons = content.querySelectorAll('.view-btn[data-report-id]');
    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const reportId = e.target.dataset.reportId;
        handleViewReport(reportId);
      });
    });
  }

  function handleReviewReport(reportId) {
    // In a real app, this would open a review modal or navigate to review page
    const row = content.querySelector(`tr[data-report-id="${reportId}"]`);
    if (row) {
      const type = row.cells[1].textContent;
      const reportedBy = row.cells[2].textContent;
      const date = row.cells[4].textContent;
      
      // Update status to resolved
      const statusCell = row.cells[3];
      statusCell.innerHTML = '<span class="status-badge status-resolved">Resolved</span>';
      
      // Update action buttons
      const actionsCell = row.cells[5];
      actionsCell.innerHTML = '<button class="action-btn view-btn" data-report-id="' + reportId + '" data-action="view">View</button>';
      
      // Re-attach event listener for the new view button
      const viewBtn = actionsCell.querySelector('.view-btn');
      viewBtn.addEventListener('click', () => handleViewReport(reportId));
      
      alert(`Report #${reportId} has been reviewed and marked as resolved.\n\nType: ${type}\nReported by: ${reportedBy}\nDate: ${date}`);
    }
  }

  function handleDismissReport(reportId) {
    if (confirm('Are you sure you want to dismiss this report? This will mark it as rejected.')) {
      // In a real app, this would make an API call to dismiss the report
      const row = content.querySelector(`tr[data-report-id="${reportId}"]`);
      if (row) {
        const type = row.cells[1].textContent;
        const reportedBy = row.cells[2].textContent;
        const date = row.cells[4].textContent;
        
        // Update status to rejected
        const statusCell = row.cells[3];
        statusCell.innerHTML = '<span class="status-badge status-rejected">Rejected</span>';
        
        // Update action buttons
        const actionsCell = row.cells[5];
        actionsCell.innerHTML = '<button class="action-btn view-btn" data-report-id="' + reportId + '" data-action="view">View</button>';
        
        // Re-attach event listener for the new view button
        const viewBtn = actionsCell.querySelector('.view-btn');
        viewBtn.addEventListener('click', () => handleViewReport(reportId));
        
        alert(`Report #${reportId} has been dismissed and marked as rejected.`);
      }
    }
  }

  function handleViewReport(reportId) {
    // In a real app, this would navigate to the report details or open a modal
    const row = content.querySelector(`tr[data-report-id="${reportId}"]`);
    if (row) {
      const reportIdText = row.cells[0].textContent;
      const type = row.cells[1].textContent;
      const reportedBy = row.cells[2].textContent;
      const status = row.cells[3].textContent.trim();
      const date = row.cells[4].textContent;
      
      alert(`Report Details\n\n${reportIdText}\nType: ${type}\nReported by: ${reportedBy}\nStatus: ${status}\nDate: ${date}`);
    }
  }

  function setupSettingsActions() {
    // Get all toggle switches
    const toggles = content.querySelectorAll('.toggle-switch input[type="checkbox"]');
    
    toggles.forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        const settingId = e.target.id;
        const isEnabled = e.target.checked;
        handleSettingChange(settingId, isEnabled);
      });
    });
  }

  function handleSettingChange(settingId, isEnabled) {
    // In a real app, this would make an API call to save the setting
    const settingNames = {
      'push-notifications': 'Push Notifications',
      'email-notifications': 'Email Notifications',
      'auto-approve-posts': 'Auto Approve Posts',
      'two-factor-auth': 'Two-Factor Authentication',
      'login-alerts': 'Login Alerts'
    };
    
    const status = isEnabled ? 'enabled' : 'disabled';
    console.log(`${settingNames[settingId]} has been ${status}`);
    // You could show a toast notification here instead of console.log
  }

  // bind click handlers
  links.forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const page = a.dataset.page;
      loadPage(page);
    });
  });

  // load initial page
  loadPage('dashboard');
});
