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

require_once __DIR__ . '/../db.php';

$userId = (int)$_SESSION['user_id'];
$otherId = filter_input(INPUT_GET, 'with', FILTER_VALIDATE_INT);

if (!$otherId) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid conversation target.',
    ]);
    exit;
}

$sql = <<<SQL
    SELECT message_id,
           sender_id,
           receiver_id,
           message_text,
           image_path,
           is_read,
           created_at
    FROM messages
    WHERE (sender_id = ? AND receiver_id = ?)
       OR (sender_id = ? AND receiver_id = ?)
    ORDER BY created_at ASC, message_id ASC
    LIMIT 200
SQL;

$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to prepare messages query.',
    ]);
    exit;
}

$stmt->bind_param('iiii', $userId, $otherId, $otherId, $userId);
$stmt->execute();
$result = $stmt->get_result();

$messages = [];

while ($row = $result->fetch_assoc()) {
    $createdAt = $row['created_at'];
    $createdIso = null;
    if ($createdAt) {
        try {
            $date = new DateTimeImmutable($createdAt);
            $createdIso = $date->format(DateTimeInterface::ATOM);
        } catch (Exception $e) {
            $createdIso = $createdAt;
        }
    }

    $messages[] = [
        'message_id' => (int)$row['message_id'],
        'sender_id' => (int)$row['sender_id'],
        'receiver_id' => (int)$row['receiver_id'],
    'message_text' => $row['message_text'] ?? '',
    'image_path' => $row['image_path'] ? '../' . ltrim($row['image_path'], '/') : null,
        'is_read' => (int)$row['is_read'],
        'created_at' => $createdIso,
    ];
}

$stmt->close();

// Mark messages as read when viewer pulls history
$update = $conn->prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0');
if ($update) {
    $update->bind_param('ii', $otherId, $userId);
    $update->execute();
    $update->close();
}

echo json_encode([
    'success' => true,
    'messages' => $messages,
]);
