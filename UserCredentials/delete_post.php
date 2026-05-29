<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$post_id = isset($_POST['post_id']) ? (int)$_POST['post_id'] : 0;
$user_id = (int)$_SESSION['user_id'];

if ($post_id <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid post id']);
    exit;
}

// Only allow the owner to delete
$stmt = $conn->prepare("DELETE FROM posts WHERE post_id = ? AND user_id = ?");
$stmt->bind_param('ii', $post_id, $user_id);

if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'DB error', 'error' => $stmt->error]);
    $stmt->close();
    $conn->close();
    exit;
}

if ($stmt->affected_rows > 0) {
    echo json_encode(['success' => true]);
} else {
    // Either not found or not owned by this user
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Not allowed or post not found']);
}

$stmt->close();
$conn->close();
?>
