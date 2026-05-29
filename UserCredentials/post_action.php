<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$userId = (int)$_SESSION['user_id'];
$content = isset($_POST['content']) ? trim($_POST['content']) : '';
$imagePath = null;
$videoPath = null;

// Helper to remove a stored file path (relative to project root)
function deleteUploadedFile($relativePath) {
    if (!$relativePath) {
        return;
    }
    $fullPath = dirname(__DIR__) . '/' . ltrim($relativePath, '/');
    if (file_exists($fullPath)) {
        @unlink($fullPath);
    }
}

// Guard against uploading both an image and a video simultaneously
$hasImageUpload = isset($_FILES['image']) && $_FILES['image']['error'] !== UPLOAD_ERR_NO_FILE;
$hasVideoUpload = isset($_FILES['video']) && $_FILES['video']['error'] !== UPLOAD_ERR_NO_FILE;
if ($hasImageUpload && $hasVideoUpload) {
    echo json_encode(['success' => false, 'message' => 'Please upload either an image or a video, not both.']);
    exit;
}

// Accept image uploads under uploads/post-image/
if ($hasImageUpload) {
    if ($_FILES['image']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(['success' => false, 'message' => 'Image upload failed.']);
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

if ($content === '' && !$imagePath && !$videoPath) {
    echo json_encode(['success' => false, 'message' => 'Post content, image, or video required.']);
    exit;
}

$stmt = $conn->prepare('INSERT INTO posts (user_id, author_id, content, image, video_path) VALUES (?, ?, ?, ?, ?)');
if (!$stmt) {
    deleteUploadedFile($imagePath);
    deleteUploadedFile($videoPath);
    echo json_encode(['success' => false, 'message' => 'Database error.']);
    exit;
}

$authorId = $userId;
$stmt->bind_param('iisss', $userId, $authorId, $content, $imagePath, $videoPath);

if ($stmt->execute()) {
    $postId = $stmt->insert_id;
    $createdAt = null;

    if ($fetchStmt = $conn->prepare('SELECT created_at FROM posts WHERE post_id = ?')) {
        $fetchStmt->bind_param('i', $postId);
        if ($fetchStmt->execute()) {
            $fetchStmt->bind_result($createdValue);
            if ($fetchStmt->fetch()) {
                $createdAt = $createdValue;
            }
        }
        $fetchStmt->close();
    }

    echo json_encode([
        'success' => true,
        'post_id' => $postId,
        'user_id' => $userId,
        'author_id' => $authorId,
        'content' => $content,
        'image' => $imagePath,
        'video_path' => $videoPath,
        'video' => $videoPath,
        'created_at' => $createdAt,
    ]);
} else {
    deleteUploadedFile($imagePath);
    deleteUploadedFile($videoPath);
    echo json_encode(['success' => false, 'message' => 'Database error.']);
}

$stmt->close();
$conn->close();
?>
