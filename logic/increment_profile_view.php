<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$viewerId = (int)$_SESSION['user_id'];
$profileUserId = isset($_POST['profile_user_id']) ? (int)$_POST['profile_user_id'] : 0;

if ($profileUserId <= 0) {
    $raw = file_get_contents('php://input');
    if ($raw) {
        $decoded = json_decode($raw, true);
        if (isset($decoded['profile_user_id'])) {
            $profileUserId = (int)$decoded['profile_user_id'];
        }
    }
}

if ($profileUserId <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing profile_user_id']);
    exit;
}

if ($profileUserId === $viewerId) {
    echo json_encode(['success' => true, 'skipped' => true]);
    exit;
}

$stmt = $conn->prepare('UPDATE users SET profile_views = profile_views + 1 WHERE user_id = ?');
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to prepare statement']);
    exit;
}

$stmt->bind_param('i', $profileUserId);
$stmt->execute();

if ($stmt->affected_rows === 0) {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Profile not found']);
    $stmt->close();
    exit;
}

$stmt->close();

echo json_encode(['success' => true]);
