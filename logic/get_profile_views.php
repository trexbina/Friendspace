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
$requestedUserId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : $userId;

// Only allow users to see their own profile view count
if ($requestedUserId !== $userId) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Access denied']);
    exit;
}

// Check if profile_views column exists, if not return 0
// For now, we'll try to get it and handle if column doesn't exist
try {
    $stmt = $conn->prepare('SELECT profile_views FROM users WHERE user_id = ?');
    if (!$stmt) {
        throw new Exception('Failed to prepare query');
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($row = $result->fetch_assoc()) {
        $viewCount = isset($row['profile_views']) ? (int)$row['profile_views'] : 0;
        echo json_encode([
            'success' => true,
            'view_count' => $viewCount
        ]);
    } else {
        echo json_encode([
            'success' => true,
            'view_count' => 0
        ]);
    }
    $stmt->close();
} catch (Exception $e) {
    // If column doesn't exist, return 0
    echo json_encode([
        'success' => true,
        'view_count' => 0
    ]);
}
?>

