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
    echo json_encode(['success' => false, 'message' => 'You must be logged in to create albums.']);
    exit;
}

$title = trim($_POST['title'] ?? '');
$description = trim($_POST['description'] ?? '');
if ($title === '') {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Album title is required.']);
    exit;
}

if (mb_strlen($title) > 255) {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Album title must be 255 characters or less.']);
    exit;
}

if (mb_strlen($description) > 500) {
    http_response_code(422);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Description must be 500 characters or less.']);
    exit;
}

$photoModel = new PhotoModel($conn);

try {
    $album = $photoModel->createAlbum($userId, $title, $description !== '' ? $description : null);
} catch (Throwable $th) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Unable to save album: ' . $th->getMessage()]);
    exit;
}

header('Content-Type: application/json');

echo json_encode([
    'success' => true,
    'album' => $album,
]);
exit;
