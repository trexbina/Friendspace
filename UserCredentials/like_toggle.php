<?php
session_start();
require_once '../db.php';
require_once '../activity/activity_service.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$userId = (int)$_SESSION['user_id'];
$postId = isset($_POST['post_id']) ? (int)$_POST['post_id'] : 0;

if ($postId <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid post id']);
    exit;
}

// Ensure post exists and capture owner/content for notifications
$postOwnerId = null;
$postAuthorId = null;
$postContent = '';
$chk = $conn->prepare('SELECT user_id, author_id, content FROM posts WHERE post_id = ?');
if (!$chk) { http_response_code(500); echo json_encode(['success'=>false,'message'=>'Server error']); exit; }
$chk->bind_param('i', $postId);
$chk->execute();
$chk->bind_result($postOwnerId, $postAuthorId, $postContent);
if (!$chk->fetch()) { $chk->close(); http_response_code(404); echo json_encode(['success'=>false,'message'=>'Post not found']); exit; }
$chk->close();

// Does like already exist?
$exists = $conn->prepare('SELECT like_id FROM likes WHERE post_id = ? AND user_id = ?');
if (!$exists) { http_response_code(500); echo json_encode(['success'=>false,'message'=>'Server error']); exit; }
$exists->bind_param('ii', $postId, $userId);
$exists->execute();
$res = $exists->get_result();
$row = $res ? $res->fetch_assoc() : null;
$exists->close();

$liked = false;
if ($row && isset($row['like_id'])) {
    // Unlike -> delete
    $del = $conn->prepare('DELETE FROM likes WHERE like_id = ?');
    if ($del) { $del->bind_param('i', $row['like_id']); $del->execute(); $del->close(); }
    $liked = false;
} else {
    // Like -> insert
    $ins = $conn->prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)');
    if ($ins) { $ins->bind_param('ii', $postId, $userId); $ins->execute(); $ins->close(); }
    $liked = true;

    $recipientId = $postAuthorId ? (int)$postAuthorId : (int)$postOwnerId;
    if ($recipientId > 0 && $recipientId !== $userId) {
        activity_create_notification(
            $conn,
            $recipientId,
            $userId,
            'like',
            $postId,
            ['post_snippet' => $postContent]
        );
    }
}

// Get updated count
$count = 0;
if ($c = $conn->prepare('SELECT COUNT(*) FROM likes WHERE post_id = ?')) {
    $c->bind_param('i', $postId);
    $c->execute();
    $c->bind_result($count);
    $c->fetch();
    $c->close();
}

echo json_encode(['success'=>true, 'liked'=>$liked, 'likes_count'=>(int)$count]);
$conn->close();
