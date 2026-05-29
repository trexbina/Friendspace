<?php
require_once 'db.php';
require_once 'UserCredentials/UserBio.php';
require_once 'activity/activity_service.php';

session_start();
$user = UserBio::fromSession($conn);
$user_id = $user->user_id;

// Handle AJAX requests
if (isset($_GET['action'])) {
    header('Content-Type: application/json');

    switch ($_GET['action']) {
  case 'friends':

      // Fetch confirmed friends for the target user (defaults to session user)
      // Compute online presence using last_seen within last 5 minutes
      $target_id = isset($_GET['user_id']) ? intval($_GET['user_id']) : $user_id;
      $sql = "SELECT u.user_id,
                     u.firstname,
                     u.lastname,
                     u.email,
                     u.profile_pic,
                     CASE
                       WHEN u.last_seen IS NOT NULL AND TIMESTAMPDIFF(MINUTE, u.last_seen, NOW()) <= 5 THEN 1
                       ELSE 0
                     END AS is_online
              FROM friends f
              JOIN users u ON (u.user_id = IF(f.user1_id = ?, f.user2_id, f.user1_id))
              WHERE f.user1_id = ? OR f.user2_id = ?";
      $stmt = $conn->prepare($sql);
      $stmt->bind_param("iii", $target_id, $target_id, $target_id);
            $stmt->execute();
            $result = $stmt->get_result();
            echo json_encode($result->fetch_all(MYSQLI_ASSOC));
            exit;



        case 'requests':
            // Fetch pending requests
            $sql = "SELECT fr.sender_id, u.firstname, u.lastname, u.email, u.profile_pic
                    FROM friend_requests fr
                    JOIN users u ON fr.sender_id = u.user_id
                    WHERE fr.receiver_id = ? AND fr.status = 'pending'";
            $stmt = $conn->prepare($sql);
            $stmt->bind_param("i", $user_id);
            $stmt->execute();
            $result = $stmt->get_result();
            echo json_encode($result->fetch_all(MYSQLI_ASSOC));
            exit;
            

        case 'search':
        // Search users including friends and non-friends
        $term = "%" . ($_GET['q'] ?? '') . "%";
        $sql = "SELECT user_id, firstname, lastname, email, profile_pic
          FROM users
          WHERE (firstname LIKE ? OR lastname LIKE ?)
          AND user_id != ?";
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("ssi", $term, $term, $user_id);
        $stmt->execute();
        $result = $stmt->get_result();
        echo json_encode($result->fetch_all(MYSQLI_ASSOC));
        exit;
    }
}


// Handle accept or decline
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $type = $_POST['type'] ?? '';
    $sender_id = intval($_POST['sender_id'] ?? 0);
  $friend_id = intval($_POST['friend_id'] ?? 0);

  // Handle AJAX: send friend request
  if ($type === 'send_request') {
    header('Content-Type: application/json');
    $receiver_id = intval($_POST['receiver_id'] ?? 0);

    if ($receiver_id <= 0 || $receiver_id === $user_id) {
      echo json_encode(['success' => false, 'message' => 'Invalid user.']);
      exit;
    }

    // Check if already friends
    $sql = "SELECT 1 FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?) LIMIT 1";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("iiii", $user_id, $receiver_id, $receiver_id, $user_id);
    $stmt->execute();
    $stmt->store_result();
    if ($stmt->num_rows > 0) {
      echo json_encode(['success' => false, 'message' => 'You are already friends.']);
      $stmt->close();
      exit;
    }
    $stmt->close();

    // Check existing pending/accepted requests in either direction
    $sql = "SELECT status FROM friend_requests WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY status = 'pending' DESC LIMIT 1";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("iiii", $user_id, $receiver_id, $receiver_id, $user_id);
    $stmt->execute();
    $res = $stmt->get_result();
    if ($row = $res->fetch_assoc()) {
      if ($row['status'] === 'pending') {
        echo json_encode(['success' => false, 'message' => 'A pending request already exists.']);
        $stmt->close();
        exit;
      }
      if ($row['status'] === 'accepted') {
        echo json_encode(['success' => false, 'message' => 'You are already friends.']);
        $stmt->close();
        exit;
      }
      if ($row['status'] === 'declined') {
        // Allow re-sending by inserting a new pending row
      }
    }
    $stmt->close();

    // Insert new pending request
    $sql = "INSERT INTO friend_requests (sender_id, receiver_id, status) VALUES (?, ?, 'pending')";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
      echo json_encode(['success' => false, 'message' => 'Server error.']);
      exit;
    }
    $stmt->bind_param("ii", $user_id, $receiver_id);
    if ($stmt->execute()) {
      $requestId = $stmt->insert_id ?: $conn->insert_id;
      activity_create_notification(
        $conn,
        $receiver_id,
        $user_id,
        'friend_request',
        $requestId > 0 ? $requestId : null
      );
      echo json_encode(['success' => true, 'message' => 'Friend request sent.']);
    } else {
      echo json_encode(['success' => false, 'message' => 'Failed to send request.']);
    }
    $stmt->close();
    exit;
  }

  // Handle AJAX: cancel previously sent request
  if ($type === 'cancel_request') {
    header('Content-Type: application/json');
    $receiver_id = intval($_POST['receiver_id'] ?? 0);

    if ($receiver_id <= 0 || $receiver_id === $user_id) {
      echo json_encode(['success' => false, 'message' => 'Invalid user.']);
      exit;
    }

    $stmt = $conn->prepare("DELETE FROM friend_requests WHERE sender_id = ? AND receiver_id = ?");
    if (!$stmt) {
      echo json_encode(['success' => false, 'message' => 'Server error.']);
      exit;
    }
    $stmt->bind_param("ii", $user_id, $receiver_id);
    $stmt->execute();
    $deleted = $stmt->affected_rows;
    $stmt->close();

    if ($deleted > 0) {
      echo json_encode(['success' => true, 'message' => 'Friend request canceled.']);
    } else {
      echo json_encode(['success' => false, 'message' => 'No pending request to cancel.']);
    }
    exit;
  }

  // Handle AJAX: unfriend
  if ($type === 'unfriend') {
    header('Content-Type: application/json');

    if ($friend_id <= 0 || $friend_id === $user_id) {
      echo json_encode(['success' => false, 'message' => 'Invalid friend specified.']);
      exit;
    }

    // Remove friendship in either direction
    $sql = "DELETE FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
      echo json_encode(['success' => false, 'message' => 'Server error.']);
      exit;
    }
    $stmt->bind_param("iiii", $user_id, $friend_id, $friend_id, $user_id);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($ok && $affected > 0) {
      // Optional: clean any lingering friend requests either direction
      $cleanup = $conn->prepare("DELETE FROM friend_requests WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)");
      if ($cleanup) {
        $cleanup->bind_param("iiii", $user_id, $friend_id, $friend_id, $user_id);
        $cleanup->execute();
        $cleanup->close();
      }
      echo json_encode(['success' => true, 'message' => 'Unfriended successfully.']);
    } else {
      echo json_encode(['success' => false, 'message' => 'Friendship not found.']);
    }
    exit;
  }

  if ($type === 'accept') {
    if ($sender_id <= 0) {
      echo "<script>alert('Invalid friend request.'); window.location='friendlist.php';</script>";
      exit;
    }

    $transactionStarted = false;

    try {
      if (!$conn->begin_transaction()) {
        throw new Exception('Failed to start transaction.');
      }
      $transactionStarted = true;

      // Guard against double-processing and gather current status
      $stmt = $conn->prepare("SELECT status FROM friend_requests WHERE sender_id = ? AND receiver_id = ? LIMIT 1 FOR UPDATE");
      if (!$stmt) {
        throw new Exception($conn->error);
      }
      $stmt->bind_param("ii", $sender_id, $user_id);
      $stmt->execute();
      $result = $stmt->get_result();
      $requestRow = $result ? $result->fetch_assoc() : null;
      $stmt->close();

      if (!$requestRow) {
        $conn->rollback();
        echo "<script>alert('Friend request not found.'); window.location='friendlist.php';</script>";
        exit;
      }

      if ($requestRow['status'] !== 'pending') {
        $stmt = $conn->prepare("DELETE FROM friend_requests WHERE sender_id = ? AND receiver_id = ?");
        if ($stmt) {
          $stmt->bind_param("ii", $sender_id, $user_id);
          $stmt->execute();
          $stmt->close();
        }
        if (!$conn->commit()) {
          throw new Exception('Failed to commit transaction.');
        }
        $transactionStarted = false;
        echo "<script>alert('Friend request already processed.'); window.location='friendlist.php';</script>";
        exit;
      }

      $stmt = $conn->prepare("SELECT 1 FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?) LIMIT 1");
      if (!$stmt) {
        throw new Exception($conn->error);
      }
      $stmt->bind_param("iiii", $sender_id, $user_id, $user_id, $sender_id);
      $stmt->execute();
      $result = $stmt->get_result();
      $alreadyFriends = $result && $result->num_rows > 0;
      $stmt->close();

      if (!$alreadyFriends) {
        $stmt = $conn->prepare("INSERT INTO friends (user1_id, user2_id, created_at) VALUES (?, ?, NOW())");
        if (!$stmt) {
          throw new Exception($conn->error);
        }
        $stmt->bind_param("ii", $sender_id, $user_id);
        $stmt->execute();
        $stmt->close();
      }

      $stmt = $conn->prepare("DELETE FROM friend_requests WHERE sender_id = ? AND receiver_id = ?");
      if (!$stmt) {
        throw new Exception($conn->error);
      }
      $stmt->bind_param("ii", $sender_id, $user_id);
      $stmt->execute();
      $stmt->close();

      activity_create_notification(
        $conn,
        $sender_id,
        $user_id,
        'friend_accept',
        null
      );

      if (!$conn->commit()) {
        throw new Exception('Failed to commit transaction.');
      }
      $transactionStarted = false;
      echo "<script>alert('Friend request accepted!'); window.location='friendlist.php';</script>";
    } catch (Exception $e) {
      if ($transactionStarted) {
        $conn->rollback();
      }
      error_log('Friend request accept failed: ' . $e->getMessage());
      echo "<script>alert('Unable to accept friend request. Please try again.'); window.location='friendlist.php';</script>";
    }
    exit;
  }

  if ($type === 'decline') {
    if ($sender_id <= 0) {
      echo "<script>alert('Invalid friend request.'); window.location='friendlist.php';</script>";
      exit;
    }
    $stmt = $conn->prepare("DELETE FROM friend_requests WHERE sender_id = ? AND receiver_id = ?");
    if ($stmt) {
      $stmt->bind_param("ii", $sender_id, $user_id);
      $stmt->execute();
      $stmt->close();
    }
    echo "<script>alert('Friend request declined.'); window.location='friendlist.php';</script>";
  }
    exit;
}
?>


<!---- Start of html tags ---->

<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="css/friendlist.css" />
    <link rel="stylesheet" href="css/theme.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title>Friends</title>
    <style>

.friend-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15px;
  border-bottom: 1px solid #eee;
  padding: 10px 0;
  gap: 12px;
}

.friend-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 auto;
  min-width: 0; /* allow truncation of long names */
}


.friend-card img {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  object-fit: cover;
  flex: 0 0 56px;
}

.friend-actions {
  flex: 0 0 auto;
  margin-left: 12px;
}

.btn {
  padding: 8px 14px;
  border: none;
  background: #2563eb;
  color: white;
  border-radius: 6px;
  cursor: pointer;
}

.btn:hover { background: #1e40af; }

a { color: #2563eb; text-decoration: none; }
a:hover { text-decoration: underline; }

a:hover,
a:visited,
a:link,
a:active {
  color: #000000;
  text-decoration: none;
}



</style>
  </head>

  <body>
    <nav>
      <ul>
        <li><a class="main-navbar-link" href="index.php">Logout</a></li>
        <?php if (isset($_SESSION['role']) && $_SESSION['role'] === 'admin'): ?>
          <li><a class="main-navbar-link" href="admin/admin.php">Admin</a></li>
        <?php endif; ?>
        <li>
          <a class="main-navbar-link" href="activity/activity.php">
            Activity
            <span class="nav-badge" id="activity-unread-badge" hidden>0</span>
          </a>
        </li>
        <li>
          <a class="main-navbar-link nav-msg-link" href="Message/messages.php">
            Messages
            <span class="nav-msg-badge" id="messages-unread-badge" hidden>0</span>
          </a>
        </li>
        <li><a class="main-navbar-link" href="friendlist.php">Find Friends</a></li>
        <form>
          <input type="search" placeholder="Search..." />
        </form>
      </ul>

      <a href="dashboard.php"
        ><img src="images/smiley-blue.png" width="25" class="smiley-logo"
      /></a>
    </nav>

    <div class="container">
      <h1>Find Friends</h1>
      <input type="text" id="search" placeholder="Search for people.." />
      <div class="results" id="results"></div>

      <h2>Friend Requests</h2>
      <div class="requests" id="requests">
        <div class="friend-requests" id="friend-requests"></div>
      </div>

      <h3>My Friends</h3>
      <div class="friends" id="friends"></div>
      
    </div>






<script>
// Fetch and display confirmed friends
fetch('friendlist.php?action=friends')
  .then(res => res.json())
  .then(data => {
    const div = document.getElementById('friends');
    div.innerHTML = data.length ? '' : '<p>No friends yet.</p>';
    data.forEach(f => {
      div.innerHTML += `
        <div class="friend-card">
          <div class="friend-info">
            <img src="${f.profile_pic ? 'uploads/profile_photos/' + f.profile_pic : 'uploads/profile_photos/default-profile-pic.png'}" alt="avatar">
            <a href="friend_profile.php?id=${f.user_id}">${f.firstname} ${f.lastname}</a>
          </div>
          <div class="friend-actions">
            <button class="btn" onclick="unfriend(${f.user_id}, this)">Unfriend</button>
          </div>
        </div>`;
    });
  });


// Fetch pending requests
fetch('friendlist.php?action=requests')
  .then(res => res.json())
  .then(data => {
    const div = document.getElementById('requests');
    div.innerHTML = data.length ? '' : '<p>No pending requests.</p>';
    data.forEach(r => {
      div.innerHTML += `
        <form method="POST" class="friend-card">
          <div class="friend-info">
            <img src="${r.profile_pic ? 'uploads/profile_photos/' + r.profile_pic : 'uploads/profile_photos/default-profile-pic.png'}" alt="avatar">
            <a href="friend_profile.php?id=${r.sender_id}">${r.firstname} ${r.lastname}</a>
          </div>
          <div class="friend-actions">
            <input type="hidden" name="sender_id" value="${r.sender_id}">
            <button class="btn" name="type" value="accept">Accept</button>
            <button class="btn" name="type" value="decline" style="background:#b8404c; margin-left:8px;">Decline</button>
          </div>
        </form>`;
    });
  });

// Send or cancel friend request via AJAX (toggle behavior)
function sendFriendRequest(receiverId, btnEl) {
  if (!receiverId || !btnEl) return;
  if (btnEl.dataset.requestState === 'requested') {
    cancelFriendRequest(receiverId, btnEl);
    return;
  }

  btnEl.disabled = true;
  const originalText = btnEl.textContent;
  btnEl.textContent = 'Sending...';

  fetch('friendlist.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ type: 'send_request', receiver_id: String(receiverId) })
  })
    .then(res => res.json())
    .then(resp => {
      if (resp && resp.success) {
        btnEl.dataset.requestState = 'requested';
        btnEl.textContent = 'Cancel Request';
        btnEl.disabled = false;
      } else {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
        alert(resp && resp.message ? resp.message : 'Failed to send request.');
      }
    })
    .catch(() => {
      btnEl.disabled = false;
      btnEl.textContent = originalText;
      alert('Network error. Please try again.');
    });
}

function cancelFriendRequest(receiverId, btnEl) {
  const originalText = btnEl.textContent;
  btnEl.disabled = true;
  btnEl.textContent = 'Canceling...';

  fetch('friendlist.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ type: 'cancel_request', receiver_id: String(receiverId) })
  })
    .then(res => res.json())
    .then(resp => {
      if (resp && resp.success) {
        btnEl.textContent = 'Add Friend';
        btnEl.disabled = false;
        delete btnEl.dataset.requestState;
      } else {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
        alert(resp && resp.message ? resp.message : 'Failed to cancel request.');
      }
    })
    .catch(() => {
      btnEl.disabled = false;
      btnEl.textContent = originalText;
      alert('Network error. Please try again.');
    });
}

// Unfriend via AJAX
function unfriend(friendId, btnEl) {
  if (!friendId) return;
  const originalText = btnEl.textContent;
  btnEl.disabled = true;
  btnEl.textContent = 'Removing...';

  fetch('friendlist.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ type: 'unfriend', friend_id: String(friendId) })
  })
    .then(res => res.json())
    .then(resp => {
      if (resp && resp.success) {
        // Remove the friend card from UI
        const card = btnEl.closest('.friend-card');
        if (card) card.remove();
        // If list empty, show placeholder
        const list = document.getElementById('friends');
        if (list && list.children.length === 0) {
          list.innerHTML = '<p>No friends yet.</p>';
        }
      } else {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
        alert(resp && resp.message ? resp.message : 'Failed to unfriend.');
      }
    })
    .catch(() => {
      btnEl.disabled = false;
      btnEl.textContent = originalText;
      alert('Network error. Please try again.');
    });
}
</script>
  <script src="JS/notification-stream.js" defer></script>
  <script src="JS/messages-badge.js" defer></script>
  <script src="JS/nav-search.js" defer></script>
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
  <script>
    window.THEME_CONTEXT = {
      currentUserId: <?php echo (int) $user_id; ?>,
      viewUserId: <?php echo (int) $user_id; ?>,
      apiUrl: 'theme/ui_settings.php'
    };
  </script>
  <script src="theme/theme-loader.js"></script>
</body>
</html>
