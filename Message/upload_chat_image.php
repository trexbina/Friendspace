<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Unauthenticated.',
    ]);
    exit;
}

if (!isset($_FILES['image'])) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'No image uploaded.',
    ]);
    exit;
}

$file = $_FILES['image'];

if ($file['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Upload error.',
    ]);
    exit;
}

$maxBytes = 5 * 1024 * 1024;
if ($file['size'] > $maxBytes) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'File is too large. Maximum 5 MB.',
    ]);
    exit;
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($file['tmp_name']);
$allowed = [
    'image/jpeg' => '.jpg',
    'image/png' => '.png',
    'image/gif' => '.gif',
    'image/webp' => '.webp',
];

if (!isset($allowed[$mime])) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Unsupported image format.',
    ]);
    exit;
}

$destinationDir = realpath(__DIR__ . '/../uploads');
if ($destinationDir === false) {
    $destinationDir = __DIR__ . '/../uploads';
}
$chatDir = $destinationDir . '/chat';

if (!is_dir($chatDir)) {
    if (!mkdir($chatDir, 0775, true) && !is_dir($chatDir)) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error' => 'Failed to create chat uploads directory.',
        ]);
        exit;
    }
}

$filename = bin2hex(random_bytes(8)) . $allowed[$mime];
$targetPath = $chatDir . '/' . $filename;

if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Unable to store uploaded image.',
    ]);
    exit;
}

// Build web-accessible relative path
$dbPath = 'uploads/chat/' . $filename;
$publicPath = '../uploads/chat/' . $filename;

echo json_encode([
    'success' => true,
    'path' => $dbPath,
    'preview' => $publicPath,
]);
