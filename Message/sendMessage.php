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
$data = json_decode($raw ?? '', true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid request payload.',
    ]);
    exit;
}

$senderId = (int)$_SESSION['user_id'];
$receiverId = isset($data['receiver_id']) ? (int)$data['receiver_id'] : 0;
$messageText = isset($data['message_text']) ? trim((string)$data['message_text']) : '';
$imagePath = isset($data['image_path']) ? trim((string)$data['image_path']) : '';

if ($receiverId <= 0) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'A receiver is required.',
    ]);
    exit;
}

if ($receiverId === $senderId) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Cannot send messages to yourself.',
    ]);
    exit;
}

if ($messageText === '' && $imagePath === '') {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Message must include text or an image.',
    ]);
    exit;
}

$imageValue = null;
if ($imagePath !== '') {
    if (strncmp($imagePath, 'uploads/chat/', 13) !== 0) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error' => 'Invalid image reference.',
        ]);
        exit;
    }
    $imageValue = $imagePath;
}

require_once __DIR__ . '/../db.php';

$insert = $conn->prepare('INSERT INTO messages (sender_id, receiver_id, message_text, image_path, is_read, created_at) VALUES (?, ?, ?, ?, 0, NOW())');
if (!$insert) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Database error while sending message.',
    ]);
    exit;
}

$insert->bind_param('iiss', $senderId, $receiverId, $messageText, $imageValue);
if (!$insert->execute()) {
    $insert->close();
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to send message.',
    ]);
    exit;
}

$messageId = $insert->insert_id;
$insert->close();

$messageStmt = $conn->prepare('SELECT message_id, sender_id, receiver_id, message_text, image_path, is_read, created_at FROM messages WHERE message_id = ?');
if (!$messageStmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Unable to load message.',
    ]);
    exit;
}

$messageStmt->bind_param('i', $messageId);
$messageStmt->execute();
$messageResult = $messageStmt->get_result();
$messageRow = $messageResult->fetch_assoc();
$messageStmt->close();

if (!$messageRow) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Message not found after sending.',
    ]);
    exit;
}

$senderProfile = fetchUserProfile($conn, $senderId);
$receiverProfile = fetchUserProfile($conn, $receiverId);

$responseMessage = [
    'message_id' => (int)$messageRow['message_id'],
    'sender_id' => (int)$messageRow['sender_id'],
    'receiver_id' => (int)$messageRow['receiver_id'],
    'message_text' => $messageRow['message_text'] ?? '',
    'image_path' => !empty($messageRow['image_path']) ? '../' . ltrim($messageRow['image_path'], '/') : null,
    'is_read' => (int)$messageRow['is_read'],
    'created_at' => formatIso($messageRow['created_at']),
    'sender_name' => $senderProfile['full_name'] ?? 'Friendster User',
    'sender_avatar' => $senderProfile['profile_pic'] ?? null,
    'recipient_name' => $receiverProfile['full_name'] ?? 'Friendster User',
    'recipient_avatar' => $receiverProfile['profile_pic'] ?? null,
];

echo json_encode([
    'success' => true,
    'message' => $responseMessage,
]);

function fetchUserProfile(mysqli $conn, int $userId): array
{
    $stmt = $conn->prepare('SELECT firstname, lastname, profile_pic FROM users WHERE user_id = ?');
    if (!$stmt) {
        return [];
    }

    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    $row = $result->fetch_assoc();
    $stmt->close();

    if (!$row) {
        return [];
    }

    $fullName = trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? ''));
    if ($fullName === '') {
        $fullName = 'Friendster User';
    }

    $profile = $row['profile_pic'] ?? '';
    if ($profile) {
        $profile = '../uploads/profile_photos/' . ltrim($profile, '/');
    } else {
        $profile = '../uploads/profile_photos/default-profile-pic.png';
    }

    return [
        'full_name' => $fullName,
        'profile_pic' => $profile,
    ];
}

function formatIso(?string $value): ?string
{
    if ($value === null || $value === '') {
        return null;
    }

    try {
        $date = new DateTimeImmutable($value);
        return $date->format(DateTimeInterface::ATOM);
    } catch (Exception $e) {
        return $value;
    }
}
