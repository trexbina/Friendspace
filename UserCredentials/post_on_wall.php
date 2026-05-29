<?php
session_start();
require_once '../db.php';
require_once '../activity/activity_service.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$authorId = (int)$_SESSION['user_id'];
$targetUserId = isset($_POST['target_user_id']) ? (int)$_POST['target_user_id'] : 0;
$content = isset($_POST['content']) ? trim($_POST['content']) : '';
$imagePath = null;
$videoPath = null;

function deleteUploadedFile($relativePath) {
    if (!$relativePath) {
        return;
    }
    $fullPath = dirname(__DIR__) . '/' . ltrim($relativePath, '/');
    if (file_exists($fullPath)) {
        @unlink($fullPath);
    }
}

$hasImageUpload = isset($_FILES['image']) && $_FILES['image']['error'] !== UPLOAD_ERR_NO_FILE;
$hasVideoUpload = isset($_FILES['video']) && $_FILES['video']['error'] !== UPLOAD_ERR_NO_FILE;

if ($hasImageUpload && $hasVideoUpload) {
    echo json_encode(['success' => false, 'message' => 'Please upload either an image or a video, not both.']);
    exit;
}

// Handle optional image upload (same behavior as post_action.php)
if ($hasImageUpload) {
    if ($_FILES['image']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(['success' => false, 'message' => 'File upload failed.']);
        exit;
    }

    $uploadDir = '../uploads/post-image/';
    if (!is_dir($uploadDir)) {
        if (!mkdir($uploadDir, 0777, true)) {
            echo json_encode(['success' => false, 'message' => 'Unable to create upload directory.']);
            exit;
        }
    }

    if (!is_writable($uploadDir)) {
        echo json_encode(['success' => false, 'message' => 'Upload directory is not writable.']);
        exit;
    }

    $originalName = $_FILES['image']['name'];
    $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    $allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

    if (!in_array($extension, $allowedExtensions, true)) {
        echo json_encode(['success' => false, 'message' => 'Unsupported file type.']);
        exit;
    }

    $newFileName = uniqid('post_', true) . '.' . $extension;
    $destination = $uploadDir . $newFileName;

    if (!move_uploaded_file($_FILES['image']['tmp_name'], $destination)) {
        echo json_encode(['success' => false, 'message' => 'Could not save uploaded file.']);
        exit;
    }

    $imagePath = 'uploads/post-image/' . $newFileName;
}

if ($hasVideoUpload) {
    if ($_FILES['video']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(['success' => false, 'message' => 'Video upload failed.']);
        exit;
    }

    $videoDir = '../uploads/post-video/';
    if (!is_dir($videoDir)) {
        if (!mkdir($videoDir, 0777, true)) {
            echo json_encode(['success' => false, 'message' => 'Unable to create video upload directory.']);
            exit;
        }
    }

    if (!is_writable($videoDir)) {
        echo json_encode(['success' => false, 'message' => 'Video upload directory is not writable.']);
        exit;
    }

    $originalVideoName = $_FILES['video']['name'];
    $videoExtension = strtolower(pathinfo($originalVideoName, PATHINFO_EXTENSION));
    $allowedVideoExtensions = ['mp4', 'webm', 'ogg', 'mov', 'mkv'];

    if (!in_array($videoExtension, $allowedVideoExtensions, true)) {
        echo json_encode(['success' => false, 'message' => 'Unsupported video type.']);
        exit;
    }

    $newVideoName = uniqid('post_vid_', true) . '.' . $videoExtension;
    $videoDestination = $videoDir . $newVideoName;

    if (!move_uploaded_file($_FILES['video']['tmp_name'], $videoDestination)) {
        echo json_encode(['success' => false, 'message' => 'Could not save uploaded video.']);
        exit;
    }

    $videoPath = 'uploads/post-video/' . $newVideoName;
}

if ($targetUserId <= 0 || ($content === '' && !$imagePath && !$videoPath)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing target or content/media']);
    exit;
}

// Allow posting to own wall, or to friends' wall
if ($authorId !== $targetUserId) {
    $sql = "SELECT 1 FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?) LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
        exit;
    }
    $stmt->bind_param('iiii', $authorId, $targetUserId, $targetUserId, $authorId);
    $stmt->execute();
    $stmt->store_result();
    $allowed = $stmt->num_rows > 0;
    $stmt->close();

    if (!$allowed) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Not allowed to post on this wall']);
        exit;
    }
}

// Insert post owned by the wall owner (targetUserId)
$stmt = $conn->prepare("INSERT INTO posts (user_id, author_id, content, image, video_path) VALUES (?, ?, ?, ?, ?)");
if (!$stmt) {
    // clean up saved file if DB prepare fails
    deleteUploadedFile($imagePath);
    deleteUploadedFile($videoPath);
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$stmt->bind_param('iisss', $targetUserId, $authorId, $content, $imagePath, $videoPath);
if ($stmt->execute()) {
    $newPostId = $stmt->insert_id;
    echo json_encode([
        'success' => true,
        'post_id' => $newPostId,
        'image' => $imagePath,
        'video_path' => $videoPath,
        'video' => $videoPath
    ]);

    if ($authorId !== $targetUserId) {
        activity_create_notification(
            $conn,
            $targetUserId,
            $authorId,
            'posted',
            $newPostId,
            ['post_snippet' => $content]
        );
    }
} else {
    // clean up saved file if DB insert fails
    deleteUploadedFile($imagePath);
    deleteUploadedFile($videoPath);
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error']);
}
$stmt->close();
$conn->close();
