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

function toPublicPath(?string $path): ?string
{
    if (!$path) {
        return null;
    }
    return '../' . ltrim($path, '/');
}

$sql = <<<SQL
    SELECT convo.other_id,
           u.firstname,
           u.lastname,
           u.profile_pic,
           u.last_seen,
           last_msg.message_text,
           last_msg.image_path,
           last_msg.created_at,
           last_msg.sender_id,
           COALESCE(unread.unread_count, 0) AS unread_count
    FROM (
        SELECT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS other_id,
               MAX(message_id) AS last_message_id
        FROM messages
        WHERE sender_id = ? OR receiver_id = ?
        GROUP BY other_id
    ) AS convo
    INNER JOIN messages AS last_msg
        ON last_msg.message_id = convo.last_message_id
    INNER JOIN users AS u
        ON u.user_id = convo.other_id
    LEFT JOIN (
        SELECT sender_id AS other_id, COUNT(*) AS unread_count
        FROM messages
        WHERE receiver_id = ? AND is_read = 0
        GROUP BY sender_id
    ) AS unread
        ON unread.other_id = convo.other_id
    ORDER BY last_msg.created_at DESC
SQL;

$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to prepare query.',
    ]);
    exit;
}

$stmt->bind_param('iiii', $userId, $userId, $userId, $userId);
$stmt->execute();
$result = $stmt->get_result();

$conversations = [];
$defaultProfile = 'uploads/profile_photos/default-profile-pic.png';

while ($row = $result->fetch_assoc()) {
    $fullName = trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? ''));
    if ($fullName === '') {
        $fullName = 'Friendster User';
    }

    $profile = $row['profile_pic'] ?? '';
    if ($profile) {
        $profile = '../uploads/profile_photos/' . ltrim($profile, '/');
    } else {
        $profile = '../' . ltrim($defaultProfile, '/');
    }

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

    $lastSeen = $row['last_seen'];
    $lastSeenIso = null;
    if ($lastSeen) {
        try {
            $seenDate = new DateTimeImmutable($lastSeen);
            $lastSeenIso = $seenDate->format(DateTimeInterface::ATOM);
        } catch (Exception $e) {
            $lastSeenIso = $lastSeen;
        }
    }

    $conversations[] = [
        'user_id' => (int)$row['other_id'],
        'full_name' => $fullName,
    'profile_pic' => $profile,
    'last_message_text' => $row['message_text'] ?? '',
    'last_message_image' => toPublicPath($row['image_path'] ?? null),
        'last_message_time' => $createdIso,
        'last_sender_id' => (int)($row['sender_id'] ?? 0),
        'unread_count' => (int)($row['unread_count'] ?? 0),
        'last_seen' => $lastSeenIso,
    ];
}

$stmt->close();

echo json_encode([
    'success' => true,
    'conversations' => $conversations,
]);
