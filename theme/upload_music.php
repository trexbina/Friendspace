<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'message' => 'Authentication required.',
    ]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.',
    ]);
    exit;
}

if (!isset($_FILES['profileMusic'])) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'No music file provided.',
    ]);
    exit;
}

$file = $_FILES['profileMusic'];
$userId = (int) $_SESSION['user_id'];

// Validate upload
if ($file['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'Upload error: ' . getUploadErrorMessage($file['error']),
    ]);
    exit;
}

// Validate file type
$allowedMimes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/aac', 'audio/flac'];
$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mimeType = finfo_file($finfo, $file['tmp_name']);
finfo_close($finfo);

if (!in_array($mimeType, $allowedMimes, true)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'Invalid file type. Only MP3, WAV, OGG, WebM, AAC, and FLAC are allowed.',
    ]);
    exit;
}

// Validate file size (max 50MB for music files)
if ($file['size'] > 50 * 1024 * 1024) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => 'File too large. Maximum size is 50MB.',
    ]);
    exit;
}

// Create upload directory if it doesn't exist
$uploadDir = __DIR__ . '/../uploads/profile_music/';
if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

// Generate unique filename
$extension = getExtensionFromMime($mimeType);
$filename = 'music_' . $userId . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
$filepath = $uploadDir . $filename;
$relativePath = 'uploads/profile_music/' . $filename;

// Move uploaded file
if (!move_uploaded_file($file['tmp_name'], $filepath)) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Failed to save music file.',
    ]);
    exit;
}

// Return relative path for storage
echo json_encode([
    'success' => true,
    'musicPath' => $relativePath,
], JSON_UNESCAPED_SLASHES);
exit;

function getUploadErrorMessage(int $code): string
{
    $messages = [
        UPLOAD_ERR_INI_SIZE => 'The uploaded file exceeds the upload_max_filesize directive.',
        UPLOAD_ERR_FORM_SIZE => 'The uploaded file exceeds the MAX_FILE_SIZE directive.',
        UPLOAD_ERR_PARTIAL => 'The uploaded file was only partially uploaded.',
        UPLOAD_ERR_NO_FILE => 'No file was uploaded.',
        UPLOAD_ERR_NO_TMP_DIR => 'Missing a temporary folder.',
        UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk.',
        UPLOAD_ERR_EXTENSION => 'A PHP extension stopped the file upload.',
    ];
    return $messages[$code] ?? 'Unknown upload error.';
}

function getExtensionFromMime(string $mimeType): string
{
    $extensions = [
        'audio/mpeg' => 'mp3',
        'audio/mp3' => 'mp3',
        'audio/wav' => 'wav',
        'audio/ogg' => 'ogg',
        'audio/webm' => 'webm',
        'audio/aac' => 'aac',
        'audio/flac' => 'flac',
    ];
    return $extensions[$mimeType] ?? 'mp3';
}

