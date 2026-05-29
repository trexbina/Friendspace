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

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: 'null', true);

if (!is_array($data)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid request payload.',
    ]);
    exit;
}

$userId = (int)$_SESSION['user_id'];
$withUser = isset($data['withUser']) ? (int)$data['withUser'] : 0;

if ($withUser <= 0 || $withUser === $userId) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'A valid conversation target is required.',
    ]);
    exit;
}

require_once __DIR__ . '/../db.php';

$stmt = $conn->prepare('DELETE FROM messages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)');
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to prepare delete statement.',
    ]);
    exit;
}

$stmt->bind_param('iiii', $userId, $withUser, $withUser, $userId);
$stmt->execute();
$affected = $stmt->affected_rows;
$stmt->close();

echo json_encode([
    'success' => true,
    'deleted' => max(0, $affected),
]);
