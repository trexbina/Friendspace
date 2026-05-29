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

$albumId = isset($_POST['album_id']) ? (int) $_POST['album_id'] : 0;
if ($albumId <= 0) {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Album ID is required.']);
    exit;
}

$photoModel = new PhotoModel($conn);

try {
    $album = $photoModel->getAlbumById($albumId);
    if (!$album) {
        http_response_code(404);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Album not found.']);
        exit;
    }

    if (!$photoModel->albumBelongsToUser($albumId, $userId)) {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'You cannot delete this album.']);
        exit;
    }

    if ($photoModel->countAlbumsByUser($userId) <= 1) {
        http_response_code(422);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'You must keep at least one album.']);
        exit;
    }

    $photos = $photoModel->getPhotosByAlbum($albumId);
    $uploadsRoot = realpath(__DIR__ . '/../uploads');

    foreach ($photos as $photo) {
        $relativePath = $photo['file_path'] ?? '';
        $absolutePath = $relativePath ? realpath(__DIR__ . '/../' . $relativePath) : null;
        if ($absolutePath && $uploadsRoot && strpos($absolutePath, $uploadsRoot) === 0 && is_file($absolutePath)) {
            @unlink($absolutePath);
        }
    }

    $albumDir = __DIR__ . '/../uploads/album/' . $userId . '/' . $albumId;
    deleteDirectory($albumDir);

    $photoModel->deleteAlbum($albumId);
    $remainingAlbums = $photoModel->getAlbumsByUser($userId);

    $selectedAlbumId = $remainingAlbums ? (int) $remainingAlbums[0]['id'] : 0;
} catch (Throwable $th) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Unable to delete album: ' . $th->getMessage()]);
    exit;
}

header('Content-Type: application/json');
echo json_encode([
    'success' => true,
    'message' => 'Album deleted.',
    'albums' => $remainingAlbums,
    'selectedAlbumId' => $selectedAlbumId,
]);
exit;

function deleteDirectory(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }

    $items = scandir($dir);
    if ($items === false) {
        return;
    }

    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $path = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($path)) {
            deleteDirectory($path);
        } else {
            @unlink($path);
        }
    }

    @rmdir($dir);
}
