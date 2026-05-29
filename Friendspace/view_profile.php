<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/UserCredentials/UserBio.php';

session_start();

// Ensure caller is authenticated
$currentUser = UserBio::fromSession($conn);
if (!$currentUser || empty($currentUser->user_id)) {
    echo '<p>You must be logged in to view profiles.</p>';
    exit;
}

$friend_id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($friend_id <= 0) {
    echo '<p>Invalid profile ID.</p>';
    exit;
}

$stmt = $conn->prepare('SELECT user_id FROM users WHERE user_id = ?');
if (!$stmt) {
    echo '<p>Server error.</p>';
    exit;
}
$stmt->bind_param('i', $friend_id);
$stmt->execute();
$result = $stmt->get_result();
$friend = $result ? $result->fetch_assoc() : null;
$stmt->close();

if (!$friend) {
    echo '<p>User not found.</p>';
    exit;
}

header('Location: friend_profile.php?id=' . $friend_id);
exit;
