<?php
require_once 'db.php';
require_once 'UserCredentials/UserBio.php';

session_start();

// Ensure the user is logged in
$currentUser = UserBio::fromSession($conn);

// Get the friend/user ID from URL
$friend_id = intval($_GET['id'] ?? 0);
if ($friend_id <= 0) {
    echo "<p>Invalid profile ID.</p>";
    exit;
}

// Fetch the user's profile info
$stmt = $conn->prepare("SELECT * FROM users WHERE user_id = ?");
$stmt->bind_param("i", $friend_id);
$stmt->execute();
$result = $stmt->get_result();
$friend = $result->fetch_assoc();

if (!$friend) {
    echo "<p>User not found.</p>";
    exit;
}

// Use default profile pic if none
$profile_pic = !empty($friend['profile_pic']) 
    ? 'uploads/profile_photos/' . htmlspecialchars($friend['profile_pic'])
    : 'uploads/profile_photos/default-profile-pic.png';

// Use friend's cover photo if set
$cover_photo = !empty($friend['cover_photo'])
  ? 'uploads/cover_photos/' . htmlspecialchars($friend['cover_photo'])
  : 'uploads/cover_photos/default-cover.jpg';

// Decode friend's custom bio (stored as JSON in users.bio)
$friend_bios = [];
if (!empty($friend['bio'])) {
  $decoded = json_decode($friend['bio'], true);
  if (is_array($decoded)) {
    foreach ($decoded as $row) {
      $friend_bios[] = [
        'label' => isset($row['label']) ? (string)$row['label'] : 'Custom Bio:',
        'value' => isset($row['value']) ? (string)$row['value'] : ''
      ];
    }
  }
}
// Fallback defaults if none saved
if (empty($friend_bios)) {
  $friend_bios = [
    ['label' => 'Custom Bio:', 'value' => 'What are your hobbies?'],
    ['label' => 'Custom Bio:', 'value' => "What's your fave food?"],
    ['label' => 'Custom Bio:', 'value' => "Who's your fave artist?"],
    ['label' => 'Custom Bio:', 'value' => 'Where do you go to relax?']
  ];
}
?>







<!DOCTYPE html>
<html lang="en">
<head>

  <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
   
   <link rel="stylesheet" href="css/dashboard.css" />
   <link rel="stylesheet" href="css/posts-section.css" />
   <link rel="stylesheet" href="css/theme.css" />
   <link rel="preconnect" href="https://fonts.googleapis.com" />
   <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
   <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />

    
      <title><?= htmlspecialchars($friend['firstname'] . ' ' . $friend['lastname']) ?> | Profile</title>
   


<body>
    <!--NAVBAR-->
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


     <!--END NAVBAR-->


      <!-- Cover Photo -->
        <div class="cover-photo">
            <img src="<?= $cover_photo ?>" 
            alt="Cover Photo">
        </div>

        <!-- Profile Picture -->
        <div class="profile-photo">
            <img id="profilePhoto" src="<?= $profile_pic ?>" 
            alt="Profile Photo">
        </div>


        <!--END COVER PHOTO & PROFILE PHOTO-->

        <!--EDITED YOSRA BIO--> 
 <div class="main-bio-container">
    <div class="bio-container flex-method">
        <div class="bio-label">Name</div>
        <span class="bio-value">
        <?= htmlspecialchars($friend['firstname'] . ' ' . $friend['lastname']) ?>
        </span>
    </div>
    <div class="bio-container flex-method">
        <div class="bio-label">Gender</div>
        <span class="bio-value">
        <?= htmlspecialchars($friend['gender']) ?>
        </span>
    </div>
    <div class="bio-container flex-method">
        <div class="bio-label">Birthdate</div>
        <span class="bio-value">
        <?= htmlspecialchars($friend['birthdate']) ?>
        </span>

    </div>
    <div class="bio-container flex-method">
        <div class="bio-label">Country</div>
        <span class="bio-value">
        <?= htmlspecialchars($friend['country']) ?>
        </span>
    </div>
  </div>
  <!--END BIOGRAPHY CONTAINER-->










<!-- to do -->










<a href="Photos/photos.php?user_id=<?= (int) $friend_id ?>"><button class="photos-button">Photos</button></a>

    <!-----UPPER WALL SECTION---->
    <div class="wall-section">
      <!--LEFT SECTION-->
      <div class="about-me-section">
        <div class="about-me">About Me</div>
      
        <!-- (DYNAMIC) Users can customize and type whatever they want-->
        <div class="biography">
          <?php foreach ($friend_bios as $item): ?>
            <div class="custom-bio">
              <span class="custom-bio-1"><?php echo htmlspecialchars($item['label']); ?> </span><?php echo htmlspecialchars($item['value']); ?>
            </div>
          <?php endforeach; ?>
        </div>
        <!-- END (DYNAMIC) Users can customize and type whatever they want-->
      </div>
      <!--END LEFT SECTION-->

      <!--MIDDLE SECTION-->
      <div class="post-box">
        <!--(DYNAMIC) USERS ICON-->
        <div class="profile-icon">
          <a href="friend_profile.php?id=<?php echo (int)$currentUser->user_id; ?>" title="View your profile">
            <img src="<?php echo htmlspecialchars($currentUser->user_photo); ?>" alt="Your profile photo" />
          </a>
        </div>
          
    <!--(DYNAMIC) USERS NAME-->
    <div class="post-pre-name"><?php echo htmlspecialchars($currentUser->user_name); ?></div>

        <!--UPLOAD BUTTON -->
        <div class="post-upload">
          <label class="upload-btn" for="upload-101">Upload</label>
          <input
            id="upload-101"
            class="upload-input"
            type="file"
            accept="image/*,application/pdf"
          />
        </div>
        <!-- END UPLOAD BUTTON -->

        <!-- Client-side image preview (matches dashboard structure) -->
        <div id="postImagePreview" class="post-image-preview" hidden>
          <img id="postImagePreviewImg" alt="Selected image preview" />
          <button type="button" id="postImagePreviewRemove" class="remove-post-image">Remove</button>
        </div>

        <!--TEXT AREA FOR POST-->
        <!--(DYNAMIC) "Say something to.." on users end-->
        <textarea
          class="post-input-textarea"
          placeholder="Post on friend's wall..."
        ></textarea>
        <button class="post-button">Post</button>
      </div>
      <!--END MIDDLE SECTION-->

      <!--RIGHT SECTION-->
      <div class="friends-container">
        <div class="my-connections">My Connections</div>
        <!--(DYNAMIC) "His/Hers Connection" on users end-->
        <button class="friend-see-more-button" id="friendsSeeMore">See more</button>
        <!--Friends display populated via JS with friend avatars only-->
        <div class="friends-icons-container" id="friendsConnections"></div>
      </div>
      <!-- END RIGHT SECTION-->
    </div>
    <!--END OF UPPER WALL SECTION-->

    <!-----POSTS SECTION---->
    <!-----MAIN CONTAINER FOR ALL POSTS---->
    <div class="posts-section"></div>
    <!--END MAIN CONTAINER FOR ALL POSTS-->
     


    

    <script>

// Keep current user's presence updated while on the Find Friends page
(function startHeartbeat(){
  function ping(){ fetch('heartbeat.php', { cache: 'no-store' }).catch(()=>{}); }
  ping();
  setInterval(ping, 120000);
})();





      window.FRIEND_PROFILE_ID = <?php echo (int)$friend_id; ?>;
      // Expose logged-in user id for client-side permissions (e.g., show delete for own comments)
      window.CURRENT_USER_ID = <?php echo (int)$currentUser->user_id; ?>;
    </script>
      <script src="JS/notification-stream.js" defer></script>
      <script src="JS/messages-badge.js" defer></script>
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
    <script src="JS/frienddashboard.js"></script>
      <script>
        window.THEME_CONTEXT = {
          currentUserId: <?php echo (int) $currentUser->user_id; ?>,
          viewUserId: <?php echo (int) $friend_id; ?>,
          apiUrl: 'theme/ui_settings.php'
        };
      </script>
    <script src="theme/theme-loader.js"></script>
  </body>
</html>
