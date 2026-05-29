<?php
declare(strict_types=1);

session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Please log in to view photos.']);
    exit;
}

$albumId = isset($_GET['album_id']) ? (int) $_GET['album_id'] : 0;
if ($albumId <= 0) {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Album ID is required.']);
    exit;
}

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../models/PhotoModel.php';

$photoModel = new PhotoModel($conn);

try {
    $album = $photoModel->getAlbumById($albumId);
    if (!$album) {
        http_response_code(404);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Album not found.']);
        exit;
    }

    $photos = $photoModel->getPhotosByAlbum($albumId);
} catch (Throwable $th) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Unable to load photos: ' . $th->getMessage()]);
    exit;
}

header('Content-Type: application/json');
echo json_encode([
    'success' => true,
    'album' => $album,
    'photos' => $photos,
]);
exit;
