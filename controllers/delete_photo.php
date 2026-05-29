<?php
declare(strict_types=1);

session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../models/PhotoModel.php';

$userId = isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : 0;
if ($userId <= 0) {
    http_response_code(401);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Please log in to continue.']);
    exit;
}

$photoId = isset($_POST['photo_id']) ? (int) $_POST['photo_id'] : 0;
if ($photoId <= 0) {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Photo ID is required.']);
    exit;
}

$photoModel = new PhotoModel($conn);

try {
    $photo = $photoModel->getPhotoById($photoId);
    if (!$photo) {
        http_response_code(404);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Photo not found.']);
        exit;
    }

    $albumId = (int) $photo['album_id'];
    if (!$photoModel->albumBelongsToUser($albumId, $userId)) {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'You cannot delete this photo.']);
        exit;
    }

    $fileRelativePath = $photo['file_path'] ?? '';
    $fileAbsolutePath = $fileRelativePath ? realpath(__DIR__ . '/../' . $fileRelativePath) : null;
    $uploadsRoot = realpath(__DIR__ . '/../uploads');

    if ($fileAbsolutePath && $uploadsRoot && strpos($fileAbsolutePath, $uploadsRoot) === 0 && is_file($fileAbsolutePath)) {
        @unlink($fileAbsolutePath);
    }

    $photoModel->deletePhoto($photoId);
} catch (Throwable $th) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Unable to delete photo: ' . $th->getMessage()]);
    exit;
}

header('Content-Type: application/json');
echo json_encode(['success' => true, 'message' => 'Photo deleted.']);
exit;
