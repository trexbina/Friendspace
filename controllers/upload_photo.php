<?php
declare(strict_types=1);

session_start();

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../models/PhotoModel.php';

$redirectBase = '../Photos/photos.php';

$wantsJson = function (): bool {
    $isAjax = isset($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest';
    $acceptsJson = isset($_SERVER['HTTP_ACCEPT']) && stripos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false;
    return $isAjax || $acceptsJson;
};

$redirectTo = $redirectBase;
if (!empty($_POST['album_id'])) {
    $redirectTo .= '?album_id=' . urlencode((string)$_POST['album_id']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    $_SESSION['flash'] = ['type' => 'error', 'message' => 'Invalid request method.'];
    header('Location: ' . $redirectTo);
    exit;
}


$albumId = isset($_POST['album_id']) ? (int)$_POST['album_id'] : 0;
if ($albumId <= 0) {
    if ($wantsJson()) {
        http_response_code(422);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Album ID is required.']);
        exit;
    }

    $_SESSION['flash'] = ['type' => 'error', 'message' => 'Album ID is required.'];
    header('Location: ' . $redirectTo);
    exit;
}

$userId = isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : 0;
if ($userId <= 0) {
    if ($wantsJson()) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'You must be logged in to upload photos.']);
        exit;
    }

    $_SESSION['flash'] = ['type' => 'error', 'message' => 'You must be logged in to upload photos.'];
    header('Location: ' . $redirectTo);
    exit;
}

if (!isset($_FILES['photos'])) {
    if ($wantsJson()) {
        http_response_code(400);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'No files were uploaded.']);
        exit;
    }

    $_SESSION['flash'] = ['type' => 'error', 'message' => 'No files were uploaded.'];
    header('Location: ' . $redirectTo);
    exit;
}

$caption = trim($_POST['caption'] ?? '');
$caption = $caption !== '' ? mb_substr($caption, 0, 255) : null;

$allowedExtensions = ['jpg', 'jpeg', 'png'];
$photoModel = new PhotoModel($conn);
$albumBelongsToUser = false;
try {
    $albumBelongsToUser = $photoModel->albumBelongsToUser($albumId, $userId);
} catch (Throwable $th) {
    if ($wantsJson()) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Server error: ' . $th->getMessage()]);
        exit;
    }

    $_SESSION['flash'] = ['type' => 'error', 'message' => 'Unable to validate album ownership.'];
    header('Location: ' . $redirectTo);
    exit;
}

if (!$albumBelongsToUser) {
    if ($wantsJson()) {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'You cannot upload photos to this album.']);
        exit;
    }

    $_SESSION['flash'] = ['type' => 'error', 'message' => 'You cannot upload photos to this album.'];
    header('Location: ' . $redirectTo);
    exit;
}
$successCount = 0;
$errors = [];

$fileCount = count($_FILES['photos']['name']);
$finfo = finfo_open(FILEINFO_MIME_TYPE);

for ($i = 0; $i < $fileCount; $i++) {
    if ($_FILES['photos']['error'][$i] === UPLOAD_ERR_NO_FILE) {
        continue;
    }

    if ($_FILES['photos']['error'][$i] !== UPLOAD_ERR_OK) {
        $errors[] = 'Failed to upload file #' . ($i + 1) . ': error code ' . $_FILES['photos']['error'][$i];
        continue;
    }

    $originalName = $_FILES['photos']['name'][$i];
    $tmpPath = $_FILES['photos']['tmp_name'][$i];
    $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

    if (!in_array($extension, $allowedExtensions, true)) {
        $errors[] = $originalName . ' has an invalid file type.';
        continue;
    }

    $mimeType = $finfo ? finfo_file($finfo, $tmpPath) : null;
    if ($mimeType && strpos($mimeType, 'image/') !== 0) {
        $errors[] = $originalName . ' is not a valid image file.';
        continue;
    }

    $safeBaseName = preg_replace('/[^A-Za-z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
    try {
        $uniqueToken = bin2hex(random_bytes(4));
    } catch (Throwable $th) {
        $errors[] = 'Failed to generate a secure file name for ' . $originalName . '.';
        continue;
    }
    $fileName = $safeBaseName . '_' . time() . '_' . $uniqueToken . '.' . $extension;

    $targetDir = __DIR__ . '/../uploads/album/' . $userId . '/' . $albumId . '/';
    if (!is_dir($targetDir) && !mkdir($targetDir, 0775, true) && !is_dir($targetDir)) {
        $errors[] = 'Failed to create directory for uploads.';
        break;
    }

    $targetPath = $targetDir . $fileName;
    if (!move_uploaded_file($tmpPath, $targetPath)) {
        $errors[] = 'Unable to move uploaded file ' . $originalName . '.';
        continue;
    }

    $relativePath = 'uploads/album/' . $userId . '/' . $albumId . '/' . $fileName;

    try {
        $photoModel->insertPhoto($albumId, $relativePath, $caption);
        $successCount++;
    } catch (Throwable $th) {
        $errors[] = 'Database error for ' . $originalName . ': ' . $th->getMessage();
        @unlink($targetPath);
    }
}

if ($finfo) {
    finfo_close($finfo);
}

if ($successCount > 0) {
    $message = $successCount . ' photo' . ($successCount > 1 ? 's' : '') . ' uploaded successfully.';
    if ($errors) {
        $message .= ' Some files were skipped: ' . implode(' ', $errors);
        if ($wantsJson()) {
            header('Content-Type: application/json');
            echo json_encode([
                'success' => true,
                'uploaded' => $successCount,
                'message' => $message,
                'errors' => $errors,
            ]);
            exit;
        }
        $_SESSION['flash'] = ['type' => 'warning', 'message' => $message];
    } else {
        if ($wantsJson()) {
            header('Content-Type: application/json');
            echo json_encode([
                'success' => true,
                'uploaded' => $successCount,
                'message' => $message,
            ]);
            exit;
        }
        $_SESSION['flash'] = ['type' => 'success', 'message' => $message];
    }
} else {
    $message = $errors ? implode(' ', $errors) : 'No files were uploaded.';
    if ($wantsJson()) {
        http_response_code(422);
        header('Content-Type: application/json');
        echo json_encode([
            'success' => false,
            'uploaded' => 0,
            'message' => $message,
            'errors' => $errors,
        ]);
        exit;
    }
    $_SESSION['flash'] = ['type' => 'error', 'message' => $message];
}

header('Location: ' . $redirectTo);
exit;
