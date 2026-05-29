<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['success' => false, 'message' => 'Invalid request method']);
    exit;
}

$reporterId = $_SESSION['user_id'];
$postId = isset($_POST['post_id']) ? intval($_POST['post_id']) : 0;
$reason = isset($_POST['reason']) ? trim($_POST['reason']) : '';

if ($postId <= 0) {
    echo json_encode(['success' => false, 'message' => 'Invalid post ID']);
    exit;
}

if (empty($reason)) {
    echo json_encode(['success' => false, 'message' => 'Reason is required']);
    exit;
}

// Validate reason against allowed values
$allowedReasons = ['spam', 'harassment', 'inappropriate', 'misinformation', 'other'];
if (!in_array($reason, $allowedReasons)) {
    echo json_encode(['success' => false, 'message' => 'Invalid reason']);
    exit;
}

try {
    // Get the post owner
    $stmt = $conn->prepare("SELECT user_id FROM posts WHERE post_id = ?");
    $stmt->bind_param("i", $postId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($row = $result->fetch_assoc()) {
        $reportedUserId = $row['user_id'];
        $stmt->close();
        
        // Check if user already reported this post
        $checkStmt = $conn->prepare("SELECT report_id FROM reports WHERE reporter_id = ? AND reported_post_id = ?");
        $checkStmt->bind_param("ii", $reporterId, $postId);
        $checkStmt->execute();
        $checkResult = $checkStmt->get_result();
        
        if ($checkResult->num_rows > 0) {
            $checkStmt->close();
            echo json_encode(['success' => false, 'message' => 'You have already reported this post']);
            exit;
        }
        $checkStmt->close();
        
        // Insert report
        $insertStmt = $conn->prepare("INSERT INTO reports (reporter_id, reported_user_id, reported_post_id, reason, status, created_at) VALUES (?, ?, ?, ?, 'pending', NOW())");
        $insertStmt->bind_param("iiis", $reporterId, $reportedUserId, $postId, $reason);
        
        if ($insertStmt->execute()) {
            $insertStmt->close();
            echo json_encode(['success' => true, 'message' => 'Report submitted successfully']);
        } else {
            $insertStmt->close();
            echo json_encode(['success' => false, 'message' => 'Failed to submit report']);
        }
    } else {
        $stmt->close();
        echo json_encode(['success' => false, 'message' => 'Post not found']);
    }
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}

$conn->close();
?>
