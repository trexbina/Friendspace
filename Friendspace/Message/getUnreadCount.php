<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Unauthenticated.',
        'unread_total' => 0,
        'by_sender' => new stdClass(),
    ]);
    exit;
}

require_once __DIR__ . '/../db.php';

$userId = (int)$_SESSION['user_id'];

$sql = 'SELECT sender_id, COUNT(*) AS unread_count FROM messages WHERE receiver_id = ? AND is_read = 0 GROUP BY sender_id';
$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to prepare unread count query.',
        'unread_total' => 0,
        'by_sender' => new stdClass(),
    ]);
    exit;
}

$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();

$bySender = [];
$total = 0;

while ($row = $result->fetch_assoc()) {
    $senderId = (int)($row['sender_id'] ?? 0);
    $count = (int)($row['unread_count'] ?? 0);
    if ($senderId > 0 && $count > 0) {
        $bySender[$senderId] = $count;
        $total += $count;
    }
}

$stmt->close();

echo json_encode([
    'success' => true,
    'unread_total' => $total,
    'by_sender' => (object)$bySender,
]);
