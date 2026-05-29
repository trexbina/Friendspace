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

$sql = <<<SQL
    SELECT *
    FROM (
        SELECT u.user_id,
               u.firstname,
               u.lastname,
               u.profile_pic,
               u.last_seen
        FROM friends f
        INNER JOIN users u ON u.user_id = f.user2_id
        WHERE f.user1_id = ?
        UNION
        SELECT u.user_id,
               u.firstname,
               u.lastname,
               u.profile_pic,
               u.last_seen
        FROM friends f
        INNER JOIN users u ON u.user_id = f.user1_id
        WHERE f.user2_id = ?
    ) AS friends_list
    ORDER BY firstname, lastname
SQL;

$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to prepare friends query.',
    ]);
    exit;
}

$stmt->bind_param('ii', $userId, $userId);
$stmt->execute();
$result = $stmt->get_result();

$friends = [];
$defaultProfile = '../uploads/profile_photos/default-profile-pic.png';

while ($row = $result->fetch_assoc()) {
    $fullName = trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? ''));
    if ($fullName === '') {
        $fullName = 'Friendster User';
    }

    $profilePic = $row['profile_pic'] ?? '';
    if ($profilePic) {
        $profilePic = '../uploads/profile_photos/' . ltrim($profilePic, '/');
    } else {
        $profilePic = $defaultProfile;
    }

    $lastSeenIso = null;
    if (!empty($row['last_seen'])) {
        try {
            $seenDate = new DateTimeImmutable($row['last_seen']);
            $lastSeenIso = $seenDate->format(DateTimeInterface::ATOM);
        } catch (Exception $e) {
            $lastSeenIso = $row['last_seen'];
        }
    }

    $friends[] = [
        'user_id' => (int)$row['user_id'],
        'full_name' => $fullName,
        'profile_pic' => $profilePic,
        'last_seen' => $lastSeenIso,
    ];
}

$stmt->close();

echo json_encode([
    'success' => true,
    'friends' => $friends,
]);
