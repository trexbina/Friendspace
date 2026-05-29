<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_GET['post_id'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'post_id required']);
    exit;
}

$postId = (int)$_GET['post_id'];
if ($postId <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid post_id']);
    exit;
}

$sql = 'SELECT c.comment_id, c.post_id, c.user_id, c.comment_text, c.created_at, 
               CONCAT(u.firstname, " ", u.lastname) AS user_name, u.profile_pic
        FROM comment c
        JOIN users u ON u.user_id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.created_at DESC';

$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$stmt->bind_param('i', $postId);
$stmt->execute();
$res = $stmt->get_result();
$rows = [];
while ($row = $res->fetch_assoc()) {
    $pic = $row['profile_pic'] ? ('uploads/profile_photos/' . $row['profile_pic']) : 'uploads/profile_photos/default-profile-pic.png';
    $rows[] = [
        'comment_id' => (int)$row['comment_id'],
        'post_id' => (int)$row['post_id'],
        'user_id' => (int)$row['user_id'],
        'user_name' => $row['user_name'],
        'profile_pic' => $pic,
        'comment_text' => $row['comment_text'],
        'created_at' => $row['created_at']
    ];
}
$stmt->close();

echo json_encode(['success' => true, 'comments' => $rows]);
$conn->close();
