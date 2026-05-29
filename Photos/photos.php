<?php
declare(strict_types=1);

session_start();

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../models/PhotoModel.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: ../index.php');
    exit;
}

$currentUserId = (int) $_SESSION['user_id'];
$viewUserId = isset($_GET['user_id']) ? (int) $_GET['user_id'] : $currentUserId;
$photoModel = new PhotoModel($conn);

$userStmt = $conn->prepare('SELECT user_id, firstname, lastname FROM users WHERE user_id = ? LIMIT 1');
if (!$userStmt) {
    die('Unable to load user.');
}
$userStmt->bind_param('i', $viewUserId);
$userStmt->execute();
$userResult = $userStmt->get_result();
$viewUser = $userResult ? $userResult->fetch_assoc() : null;
$userStmt->close();

if (!$viewUser) {
    die('User not found.');
}

$isOwner = $currentUserId === (int) $viewUser['user_id'];

try {
    $albums = $photoModel->getAlbumsByUser((int) $viewUser['user_id']);
    if ($isOwner && !$albums) {
        $defaultAlbum = $photoModel->getOrCreateDefaultAlbum($currentUserId);
        $albums = [$defaultAlbum];
    }
} catch (Throwable $th) {
    die('Unable to load albums: ' . htmlspecialchars($th->getMessage()));
}

$selectedAlbumId = isset($_GET['album_id']) ? (int) $_GET['album_id'] : 0;
if ($selectedAlbumId <= 0 && $albums) {
    $selectedAlbumId = (int) $albums[0]['id'];
}

$selectedAlbum = null;
foreach ($albums as $album) {
    if ((int) $album['id'] === $selectedAlbumId) {
        $selectedAlbum = $album;
        break;
    }
}

if (!$selectedAlbum && $selectedAlbumId > 0) {
    if ($isOwner) {
        $selectedAlbum = $photoModel->getAlbumById($selectedAlbumId);
        if (!$selectedAlbum) {
            $selectedAlbumId = $albums ? (int) $albums[0]['id'] : 0;
        }
    } else {
        die('Album not available.');
    }
}

$photos = [];
if ($selectedAlbumId > 0) {
    try {
        $photos = $photoModel->getPhotosByAlbum($selectedAlbumId);
    } catch (Throwable $th) {
        $photos = [];
    }
}

$pageData = [
    'currentUserId' => $currentUserId,
    'viewUserId' => (int) $viewUser['user_id'],
    'isOwner' => $isOwner,
    'albums' => $albums,
    'selectedAlbumId' => $selectedAlbumId,
    'photos' => $photos,
];

$viewerName = htmlspecialchars(trim(($viewUser['firstname'] ?? '') . ' ' . ($viewUser['lastname'] ?? '')));
$titleText = $isOwner ? 'Your Photos' : $viewerName . "'s Photos";
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initia
    l-scale=1.0" />
    <link rel="stylesheet" href="../css/photos.css" />
      <link rel="stylesheet" href="../css/theme.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title><?= htmlspecialchars($titleText) ?></title>
  </head>
  <body>
    <nav>
      <ul>
        <li><a href="../logout.php">Logout</a></li>
        <li><a href="../activity/activity.php">Activity</a></li>
        <li><a href="../Message/messages.php">Messages</a></li>
        <li><a href="../friendlist.php">Find Friends</a></li>
        <form action="../index.php" method="get">
          <input type="search" name="q" placeholder="Search..." />
        </form>
      </ul>

      <a href="../dashboard.php"
        ><img src="../images/smiley-blue.png" width="25" class="smiley-logo" alt="Dashboard"
      /></a>
    </nav>

    <div class="photos-container">
      <div class="album-header">
        <div>
          <p class="album-label">Album</p>
          <h1><?= htmlspecialchars($titleText) ?></h1>
        </div>
        <div class="album-selector">
          <?php if ($albums): ?>
            <div class="album-selector-controls">
              <label>
                <span>Choose Album</span>
                <select id="albumSelect">
                  <?php foreach ($albums as $album): ?>
                    <option value="<?= (int) $album['id'] ?>" <?= (int) $album['id'] === $selectedAlbumId ? 'selected' : '' ?>
                      >
                      <?= htmlspecialchars($album['title']) ?>
                    </option>
                  <?php endforeach; ?>
                </select>
              </label>
              <?php if ($isOwner): ?>
                <button type="button" id="deleteAlbumButton" class="album-delete-button" <?= $selectedAlbumId ? '' : 'disabled' ?>>Delete Album</button>
              <?php endif; ?>
            </div>
          <?php else: ?>
            <p class="empty-state">No albums yet.</p>
          <?php endif; ?>
        </div>
      </div>

      <?php if ($isOwner): ?>
        <section class="upload-section">
          <div class="two-column">
            <form id="albumCreateForm" class="album-form">
              <h2>Create Album</h2>
              <label>
                <span>Album Name</span>
                <input type="text" name="title" maxlength="255" required />
              </label>
              <label>
                <span>Description</span>
                <textarea name="description" rows="2" maxlength="500" placeholder="Optional"></textarea>
              </label>
              <button type="submit">Create Album</button>
            </form>

            <form id="photoUploadForm" class="upload-form" enctype="multipart/form-data">
              <h2>Upload Photos</h2>
              <input type="hidden" name="album_id" value="<?= (int) $selectedAlbumId ?>" />
              <label>
                <span>Select images (JPG/PNG)</span>
                <input type="file" name="photos[]" accept=".jpg,.jpeg,.png" multiple required />
              </label>
              <label>
                <span>Caption (optional)</span>
                <textarea name="caption" rows="2" maxlength="255" placeholder="Share something about these photos"></textarea>
              </label>
              <button type="submit">Upload</button>
            </form>
          </div>
        </section>
      <?php endif; ?>

      <section class="gallery-section">
        <div class="gallery-header">
          <h2>Gallery</h2>
          <div id="galleryStatus" class="gallery-status" hidden></div>
        </div>
        <div class="photos" id="photoGallery"></div>
      </section>
    </div>

    <script>
      window.PHOTO_PAGE_DATA = <?= json_encode($pageData, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); ?>;
    </script>
    <script src="../JS/photos.js" defer></script>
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
