<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/UserCredentials/UserBio.php';

// Update the current user's last_seen timestamp. Returns JSON.
session_start();
header('Content-Type: application/json');

try {
    $user = UserBio::fromSession($conn);
    if (!$user || empty($user->user_id)) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Not authenticated']);
        exit;
    }

    $uid = (int)$user->user_id;
    $stmt = $conn->prepare('UPDATE users SET last_seen = NOW() WHERE user_id = ?');
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'DB error']);
        exit;
    }
    $stmt->bind_param('i', $uid);
    $stmt->execute();
    $stmt->close();

    echo json_encode(['success' => true]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
}
