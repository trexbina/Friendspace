<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data) || !isset($data['items']) || !is_array($data['items'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid payload']);
    exit;
}

// Normalize to an array of {label, value}
$items = array_map(function ($item) {
    return [
        'label' => isset($item['label']) ? trim((string)$item['label']) : 'Custom Bio:',
        'value' => isset($item['value']) ? trim((string)$item['value']) : ''
    ];
}, $data['items']);

$json = json_encode($items, JSON_UNESCAPED_UNICODE);

$stmt = $conn->prepare('UPDATE users SET bio = ? WHERE user_id = ?');
$userId = (int)$_SESSION['user_id'];
$stmt->bind_param('si', $json, $userId);

if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'DB error', 'error' => $stmt->error]);
    $stmt->close();
    $conn->close();
    exit;
}

$stmt->close();
$conn->close();

echo json_encode(['success' => true]);
