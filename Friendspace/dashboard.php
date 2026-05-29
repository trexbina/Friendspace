<!-- ================= SESSION & USER BIO FETCH ================= -->
<?php
session_start(); // start session and check authentication
if (!isset($_SESSION['user_id'])) {
  header("Location: index.php");
  exit;
}

require_once 'db.php'; // include database and user bio logic
require_once 'UserCredentials/UserBio.php';
$bio = UserBio::fromSession($conn);
?>
<!-- ================= END SESSION & USER BIO FETCH ================= -->


<!DOCTYPE html>
<html lang="en">
  <head>
     <!-- ================= HEAD SECTION ================= -->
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
    <title>Dashboard</title>
    <!-- =============== END HEAD SECTION =============== -->
  </head>
  <body>

    <!-- ================= NAVBAR ================= -->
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
        <li><a class="main-navbar-link"href="friendlist.php">Find Friends</a></li>
        <form>
          <input type="search" placeholder="Search..." />
        </form>
      </ul>
      <a href="dashboard.php"
        ><img src="images/smiley-blue.png" width="25" class="smiley-logo"
      /></a>
    </nav>
    <!-- ================= END NAVBAR ================= -->


    <!-- ================= COVER & PROFILE PHOTO ================= -->
    <div class="cover-photo">
      <img id="coverPhoto" src="<?php echo htmlspecialchars($bio->user_cover_photo); ?>" /> <!-- shows the user's cover photo on the dashboard. -->
      <label for="coverUpload" class="change-overlay">Change Cover</label>                  <!-- it gets the file from the user's profile and puts it in the page -->
      <input type="file" id="coverUpload" accept="image/*"  />
    </div>

    <!--PROFILE PHOTO-->
    <div class="profile-photo">
      <img
        id="profilePhoto"
         src="<?php echo htmlspecialchars($bio->user_photo); ?>"
        alt="Profile Picture"/>
      <!--CHANGE PROFILE PHOTO-->
      <label for="imageUpload" class="change-overlay">Change Photo</label>
      <input
        type="file"
        id="imageUpload"
        accept="image/*"
        style="display: none"
      />
    </div>
    <!-- ================= END COVER & PROFILE PHOTO ================= -->


    <!-- ================= BIOGRAPHY CONTAINER ================= -->
    <div class="main-bio-container">
      <div class="bio-container flex-method">
          <div class="bio-label">Name</div>
          <span class="bio-value">
             <?php echo htmlspecialchars($bio->user_name); ?>
            </span>
      </div>
      <div class="bio-container flex-method">
          <div class="bio-label">Gender</div>
          <span class="bio-value">
          <?php echo htmlspecialchars($bio->user_gender); ?>
          </span>
      </div>
      <div class="bio-container flex-method">
          <div class="bio-label">Birthdate</div>
          <span class="bio-value">
          <?php echo htmlspecialchars($bio->user_birthdate); ?>
          </span>
      </div>
      <div class="bio-container flex-method">
          <div class="bio-label">Country</div>
          <span class="bio-value">
            <?php echo htmlspecialchars($bio->user_country); ?>
          </span>
      </div>
    </div>
    <!-- ================= END BIOGRAPHY CONTAINER ================= -->


    <!-- ================= PHOTOS BUTTON ================= -->
    <a href="Photos/photos.php"><button class="photos-button">Photos</button></a>
    <!-- ================= END PHOTOS BUTTON ================= -->



    <!-- ================= UPPER WALL SECTION ================= -->
    <div class="wall-section">
      <!-- LEFT: About Me Section -->
      <div class="about-me-section">
        <div class="about-me">About Me</div>
        <button class="about-me-edit">Edit</button>
        <!-- Users can customize and type whatever they want -->
        <div class="biography">
          <?php foreach ($bio->custom_bios as $item): ?> <!-- PHP foreach loop: loops through each custom bio item the user has set -->
            <div class="custom-bio">
              <span class="custom-bio-1"><?php echo htmlspecialchars($item['label']); ?> </span><?php echo htmlspecialchars($item['value']); ?>
            </div>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- MIDDLE: Post Box Section -->
      <div class="post-box">
        <!-- Dynamic profile icon -->
        <div class="profile-icon">
          <img src="<?php echo htmlspecialchars($bio->user_photo); ?>" />
        </div>
        <!-- Dynamic username -->
        <div class="post-pre-name"><?php echo htmlspecialchars($bio->user_name); ?></div>
        <!-- Upload Button -->
        <div class="post-upload">
          <label class="upload-btn" for="upload-101">Image</label>
          <input
            id="upload-101"
            class="upload-input"
            type="file"
            accept="image/*,application/pdf"
          />
        </div>
        <div class="post-image-preview" id="postImagePreview" hidden>
          <img id="postImagePreviewImg" alt="Selected preview" />
        </div>
        <!-- Textarea for post input -->
        <textarea
          class="post-input-textarea"
          placeholder="What's on your mind?"
        ></textarea>
        <button class="post-button">Post</button>
      </div>

      <!-- RIGHT: Friends/Connections Section -->
      <div class="friends-container">
        <div class="my-connections">My Connections</div>
        <button class="friend-see-more-button" id="friendsSeeMore">See more</button>
        <div class="friends-icons-container" id="friendsConnections"></div>
      </div>
    </div>
    <!-- ================= END UPPER WALL SECTION ================= -->


    <!-- ================= POSTS SECTION ================= -->
    <div class="posts-section">
      <!-- Main container for all posts (content loaded dynamically) -->
    </div>
    <!-- ================= END POSTS SECTION ================= -->

    <!-- ================= JAVASCRIPT & GLOBALS ================= -->
    <script>
      // Set global user info for JS
      window.CURRENT_USER_ID = <?php echo (int)$bio->user_id; ?>;
      window.CURRENT_USER_ROLE = "<?php echo isset($_SESSION['role']) ? htmlspecialchars($_SESSION['role']) : 'user'; ?>";
    </script>
    <script src="JS/notification-stream.js" defer></script>
    <script src="JS/messages-badge.js" defer></script>
    <script src="JS/nav-search.js" defer></script>
    <script>
      // Activity unread badge logic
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
    <script src="JS/dashboard.js"></script>
    <script>
      window.THEME_CONTEXT = {
        currentUserId: <?php echo (int) $_SESSION['user_id']; ?>,
        viewUserId: <?php echo (int) $_SESSION['user_id']; ?>,
        apiUrl: 'theme/ui_settings.php'
      };
    </script>
    <script src="theme/theme-loader.js"></script>
    <!-- ================= END JAVASCRIPT & GLOBALS ================= -->
  </body>
</html>
