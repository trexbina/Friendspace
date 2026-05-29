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
$commentText = isset($_POST['comment_text']) ? trim($_POST['comment_text']) : '';
$parentCommentId = 0;
if (isset($_POST['parent_comment_id'])) {
    $parentCommentId = (int)$_POST['parent_comment_id'];
} elseif (isset($_POST['reply_to_comment_id'])) {
    $parentCommentId = (int)$_POST['reply_to_comment_id'];
}
$parentCommentOwnerId = null;
$parentCommentText = '';

if ($postId <= 0 || $commentText === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing post or comment']);
    exit;
}

// ensure post exists and capture owner/content for notifications
$postOwnerId = null;
$postContent = '';
$check = $conn->prepare('SELECT user_id, content FROM posts WHERE post_id = ? LIMIT 1');
if (!$check) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$check->bind_param('i', $postId);
$check->execute();
$check->bind_result($postOwnerId, $postContent);
if (!$check->fetch()) {
    $check->close();
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Post not found']);
    exit;
}
$check->close();

if ($parentCommentId > 0) {
    $parentStmt = $conn->prepare('SELECT post_id, user_id, comment_text FROM comment WHERE comment_id = ? LIMIT 1');
    if ($parentStmt) {
        $parentStmt->bind_param('i', $parentCommentId);
        if ($parentStmt->execute()) {
            $parentStmt->bind_result($parentPostId, $parentOwnerId, $parentText);
            if ($parentStmt->fetch() && (int)$parentPostId === $postId) {
                $parentCommentOwnerId = (int)$parentOwnerId;
                $parentCommentText = $parentText ?? '';
            } else {
                $parentCommentId = 0;
            }
        }
        $parentStmt->close();
    } else {
        $parentCommentId = 0;
    }
}

// insert the comment
$stmt = $conn->prepare('INSERT INTO comment (post_id, user_id, comment_text) VALUES (?, ?, ?)');
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
    exit;
}
$stmt->bind_param('iis', $postId, $userId, $commentText);
if (!$stmt->execute()) {
    $stmt->close();
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error']);
    exit;
}
$commentId = $stmt->insert_id;
$stmt->close();

// fetch created_at and user display info
$createdAt = null; $userName = ''; $profilePic = '';
if ($info = $conn->prepare('SELECT c.created_at, CONCAT(u.firstname, " ", u.lastname) AS user_name, u.profile_pic FROM comment c JOIN users u ON u.user_id = c.user_id WHERE c.comment_id = ?')) {
    $info->bind_param('i', $commentId);
    if ($info->execute()) {
        $info->bind_result($createdAt, $userName, $profilePic);
        $info->fetch();
    }
    $info->close();
}

$picPath = $profilePic ? ('uploads/profile_photos/' . $profilePic) : 'uploads/profile_photos/default-profile-pic.png';

echo json_encode([
    'success' => true,
    'comment' => [
        'comment_id' => (int)$commentId,
        'post_id' => (int)$postId,
        'user_id' => (int)$userId,
        'user_name' => $userName ?: 'You',
        'profile_pic' => $picPath,
        'comment_text' => $commentText,
        'created_at' => $createdAt
    ]
]);

$isReply = $parentCommentId > 0 && $parentCommentOwnerId !== null;
$shouldNotifyPostOwner = $postOwnerId && $postOwnerId !== $userId;
if ($isReply && $parentCommentOwnerId !== null && $parentCommentOwnerId === $postOwnerId) {
    $shouldNotifyPostOwner = false;
}

if ($shouldNotifyPostOwner) {
    activity_create_notification(
        $conn,
        (int)$postOwnerId,
        $userId,
        'comment',
        $commentId,
        [
            'post_snippet' => $postContent,
            'comment_text' => $commentText
        ]
    );
}

if ($isReply && $parentCommentOwnerId !== null && $parentCommentOwnerId !== $userId) {
    activity_create_notification(
        $conn,
        (int)$parentCommentOwnerId,
        $userId,
        'comment',
        $commentId,
        [
            'comment_text' => $commentText,
            'is_reply' => true,
            'parent_comment_id' => $parentCommentId,
            'parent_comment_text' => $parentCommentText
        ]
    );
}

// Notify other users who have commented on this post (excluding post owner and current user)
$otherCommenters = [];
$otherStmt = $conn->prepare('SELECT DISTINCT user_id FROM comment WHERE post_id = ? AND user_id NOT IN (?, ?)');
if ($otherStmt) {
    $otherStmt->bind_param('iii', $postId, $postOwnerId, $userId);
    if ($otherStmt->execute()) {
        $otherStmt->bind_result($otherUserId);
        while ($otherStmt->fetch()) {
            $otherCommenters[] = (int)$otherUserId;
        }
    }
    $otherStmt->close();
}
foreach ($otherCommenters as $recipientId) {
    activity_create_notification(
        $conn,
        $recipientId,
        $userId,
        'comment',
        $commentId,
        [
            'comment_text' => $commentText,
            'is_reply_to_commenter' => true
        ]
    );
}
$conn->close();
