<?php
session_start();
if (!isset($_SESSION['user_id'])) {
    header('Location: ../index.php');
    exit;
}

require_once __DIR__ . '/../db.php';

$userId = (int)$_SESSION['user_id'];
$userRole = isset($_SESSION['role']) ? (string)$_SESSION['role'] : 'user';
$userName = $_SESSION['user_name'] ?? '';
$firstName = '';
$lastName = '';
$profileFile = '';

$stmt = $conn->prepare('SELECT firstname, lastname, profile_pic FROM users WHERE user_id = ?');
if ($stmt) {
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) {
        $firstName = (string)$row['firstname'];
        $lastName = (string)$row['lastname'];
        $profileFile = (string)$row['profile_pic'];
    }
    $stmt->close();
}

$displayName = trim($firstName . ' ' . $lastName);
if ($displayName === '') {
    $displayName = $userName !== '' ? $userName : 'Friendster User';
}

$profilePath = '../uploads/profile_photos/default-profile-pic.png';
if (!empty($profileFile)) {
    $profilePath = '../uploads/profile_photos/' . ltrim($profileFile, '/');
}

$wsToken = session_id();
session_write_close();

$chatConfig = [
    'userId' => $userId,
    'userName' => $displayName,
    'profile' => $profilePath,
    'assetBase' => '../',
    'wsPort' => 9090,
    'wsToken' => $wsToken,
    'endpoints' => [
        'conversations' => 'getConversations.php',
        'messages' => 'getMessages.php',
        'upload' => 'upload_chat_image.php',
      'sendMessage' => 'sendMessage.php',
      'friends' => 'getFriends.php',
      'deleteConversation' => 'deleteConversation.php',
      'heartbeat' => '../heartbeat.php'
    ]
];
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="messages.css" />
    <link rel="stylesheet" href="../css/theme.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title>Messages</title>
  </head>
  <body>
    <nav>
      <ul>
        <li><a class="main-navbar-link" href="../index.php">Logout</a></li>
        <?php if ($userRole === 'admin'): ?>
            <li><a class="main-navbar-link" href="../admin/admin.php">Admin</a></li>
        <?php endif; ?>
        <li>
          <a class="main-navbar-link" href="../activity/activity.php">
            Activity
            <span class="nav-badge" id="activity-unread-badge" hidden>0</span>
          </a>
        </li>
        <li>
          <a class="main-navbar-link nav-msg-link" href="messages.php" aria-current="page">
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
        ><img class="smiley-logo" src="../images/smiley-blue.png" width="25" class="smil  ey-logo" alt="Friendster" />
      </a>
    </nav>

    <div class="messages-header">
      <h1><span id="page-title">Messages</span></h1>
      <button class="new-chat-button" id="new-chat-button" type="button">Start New Chat</button>
    </div>

    <div
      class="messages-container"
      id="messages-container"
      data-chat-config='<?php echo htmlspecialchars(json_encode($chatConfig, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); ?>'
    >
      <div class="inbox-view" id="inbox-view">
        <ul class="messages-list" id="conversation-list"></ul>
        <div class="inbox-empty" id="inbox-empty" hidden>
          <p>No conversations yet. Start chatting with your friends!</p>
        </div>
      </div>

      <div class="chat-view hidden" id="chat-view">
        <div class="chat-header">
          
        <button class="back-to-inbox" type="button">&larr;</button><small id="chat-user-last-seen" class="chat-last-seen"></small>
        </div>
        <div class="chat-area" id="chat-area"></div>
        <form class="chat-input-area" id="chat-form">
          <button type="button" class="attach-image-btn" id="attach-image-btn" title="Attach image">📎</button>
          <input type="file" accept="image/*" class="attach-image-input" id="attach-image-input" hidden />
          <div class="attachment-preview hidden" id="attachment-preview">
            <img src="" alt="Selected attachment preview" id="attachment-preview-img" />
            <button type="button" class="attachment-remove-btn" id="attachment-preview-remove" aria-label="Remove attachment">&times;</button>
          </div>
          <textarea class="chat-input" id="chat-input" placeholder="Type a message..." rows="1"></textarea>
          <button class="send-button" type="submit">Send</button>
        </form>
      </div>
    </div>

    <template id="message-template">
      <div class="chat-message">
        <img src="" alt="user" class="chat-user-icon" />
        <div class="chat-message-body">
          <div class="chat-meta">
            <span class="chat-name"></span>
            <span class="chat-time"></span>
          </div>
          <div class="chat-text"></div>
        </div>
      </div>
    </template>

    <div class="new-chat-modal hidden" id="new-chat-modal" role="dialog" aria-modal="true" aria-labelledby="new-chat-title">
      <div class="new-chat-dialog">
        <div class="new-chat-header">
          <h2 id="new-chat-title">Start a Chat</h2>
          <button type="button" class="modal-close-btn" id="new-chat-close" aria-label="Close">&times;</button>
        </div>
        <div class="new-chat-search">
          <input type="search" id="new-chat-search" placeholder="Search friends..." autocomplete="off" />
        </div>
        <div class="new-chat-list" id="new-chat-list" role="listbox" aria-live="polite"></div>
      </div>
    </div>

    <script>
      window.ChatConfig = <?php echo json_encode($chatConfig, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT); ?>;
    </script>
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
    <script src="chat.js" type="module"></script>
    <script>
      window.THEME_CONTEXT = {
        currentUserId: <?php echo (int) $userId; ?>,
        viewUserId: <?php echo (int) $userId; ?>,
        apiUrl: '../theme/ui_settings.php'
      };
    </script>
    <script src="../theme/theme-loader.js"></script>
  </body>
</html>
