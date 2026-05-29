<?php
session_start();
if (!isset($_SESSION['user_id'])) {
    header('Location: ../index.php');
    exit;
}
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="../css/activity.css" />
    <link rel="stylesheet" href="../css/theme.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title>Activity</title>
  </head>
  <body>
    <nav>
      <ul>
        <li><a class="main-navbar-link" href="../index.php">Logout</a></li>
        <?php if (isset($_SESSION['role']) && $_SESSION['role'] === 'admin'): ?>
          <li><a class="main-navbar-link" href="../admin/admin.php">Admin</a></li>
        <?php endif; ?>
        <li>
          <a class="main-navbar-link" href="../activity/activity.php">
            Activity
            <span class="nav-badge" id="activity-unread-badge" hidden>0</span>
          </a>
        </li>
        <li>
          <a class="main-navbar-link nav-msg-link" href="../Message/messages.php">
            Messages
            <span class="nav-msg-badge" id="messages-unread-badge" hidden>0</span>
          </a>
        </li>
        <li><a class="main-navbar-link" href="../friendlist.php">Find Friends</a></li>
        <form>
          <input type="search" placeholder="Search..." />
        </form>
      </ul>

      <a href="../dashboard.php"
        ><img src="../images/smiley-blue.png" width="25" class="smiley-logo"
      /></a>
    </nav>

    <h1>Activity</h1>

    <div class="activity-container">
      <ul class="activity-list"></ul>
    </div>

    <script src="../JS/notification-stream.js" defer></script>
    <script src="../JS/messages-badge.js" defer></script>
    <script>
      document.addEventListener('DOMContentLoaded', function () {
        var badge = document.getElementById('activity-unread-badge');
        if (!badge || !window.NotificationStream) {
          return;
        }

        function renderUnread(items) {
          var list = Array.isArray(items) ? items : [];
          var unread = list.reduce(function (count, item) {
            return item && !item.is_read ? count + 1 : count;
          }, 0);

          if (unread > 0) {
            badge.textContent = unread > 99 ? '99+' : String(unread);
            badge.hidden = false;
          } else {
            badge.hidden = true;
          }
        }

        var unsubscribe = window.NotificationStream.subscribe(renderUnread);
        window.addEventListener('beforeunload', function () {
          if (typeof unsubscribe === 'function') {
            unsubscribe();
            unsubscribe = null;
          }
        });
      });
    </script>
    <script src="activity.js" defer></script>
    <script>
      window.THEME_CONTEXT = {
        currentUserId: <?php echo (int) $_SESSION['user_id']; ?>,
        viewUserId: <?php echo (int) $_SESSION['user_id']; ?>,
        apiUrl: '../theme/ui_settings.php'
      };
    </script>
    <script src="../theme/theme-loader.js"></script>
  </body>
</html>
