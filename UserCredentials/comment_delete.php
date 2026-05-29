<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$userId = (int)$_SESSION['user_id'];
$commentId = isset($_POST['comment_id']) ? (int)$_POST['comment_id'] : 0;

if ($commentId <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid comment id']);
    exit;
}

// Allow delete if requester is the comment author OR
// the owner of the wall where the post resides.
$check = $conn->prepare('SELECT c.user_id AS author_id, p.user_id AS wall_owner_id FROM comment c JOIN posts p ON p.post_id = c.post_id WHERE c.comment_id = ? LIMIT 1');
if (!$check) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$check->bind_param('i', $commentId);
$check->execute();
$res = $check->get_result();
$row = $res ? $res->fetch_assoc() : null;
$check->close();

if (!$row) {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Comment not found']);
    $conn->close();
    exit;
}

$authorId = (int)$row['author_id'];
$wallOwnerId = (int)$row['wall_owner_id'];
if ($userId !== $authorId && $userId !== $wallOwnerId) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Not allowed']);
    $conn->close();
    exit;
}

$stmt = $conn->prepare('DELETE FROM comment WHERE comment_id = ?');
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$stmt->bind_param('i', $commentId);
$stmt->execute();
echo json_encode(['success' => $stmt->affected_rows > 0]);
$stmt->close();
$conn->close();
