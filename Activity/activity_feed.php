<?php

// =====================================================
// 1. Session Initialization & Dependencies
// =====================================================
session_start();
require_once '../db.php'; // Database connection
require_once __DIR__ . '/activity_service.php'; // Activity helper functions

// =====================================================
// 2. Set Response Type (JSON)
// =====================================================
header('Content-Type: application/json');

// =====================================================
// 3. Authentication Check
// =====================================================
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not authenticated']);
    exit;
}

// =====================================================
// 4. Input Parameters (userId, limit)
// =====================================================
$userId = (int)$_SESSION['user_id'];
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 25;
// Ensure limit is within bounds
if ($limit < 1) {
    $limit = 1;
}
if ($limit > 100) {
    $limit = 100;
}

// =====================================================
// 5. Prepare & Execute Notification Query
// =====================================================
$stmt = $conn->prepare(
    'SELECT n.notification_id,
        n.type,
        n.message,
        n.created_at,
        n.is_read,
        n.reference_id,
        n.actor_id,
        CONCAT(u.firstname, " ", u.lastname) AS actor_name,
        u.profile_pic AS actor_profile_pic
     FROM notifications n
     JOIN users u ON u.user_id = n.actor_id
     WHERE n.user_id = ?
     ORDER BY n.created_at DESC
     LIMIT ?'
);

// Handle query preparation error
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to prepare query']);
    exit;
}

$stmt->bind_param('ii', $userId, $limit);
$stmt->execute();
$result = $stmt->get_result();

// =====================================================
// 6. Build Notification Array from Query Results
// =====================================================
$notifications = [];
while ($row = $result->fetch_assoc()) {
    // Extract and process notification data
    $referenceId = $row['reference_id'] !== null ? (int)$row['reference_id'] : null;
    $actorId = (int)$row['actor_id'];
    // Build target metadata for notification
    $target = activity_build_target_metadata($conn, $userId, $row['type'], $referenceId, $actorId);

    // Resolve profile picture path for actor
    $profilePicPath = activity_resolve_profile_pic_path($row['actor_profile_pic'] ?? null);

    // Add notification to array
    $notifications[] = [
        'id' => (int)$row['notification_id'],
        'type' => $row['type'],
        'message' => $row['message'],
        'created_at' => $row['created_at'],
        'is_read' => (int)$row['is_read'] === 1,
        'reference_id' => $referenceId,
        'actor' => [
            'id' => $actorId,
            'name' => trim($row['actor_name'] ?? ''),
            'profile_pic' => $profilePicPath
        ],
        'timestamp_iso' => $row['created_at'] ? activity_format_datetime($row['created_at']) : null,
        'target' => $target
    ];
}
$stmt->close();

// =====================================================
// 7. Output JSON Response
// =====================================================
echo json_encode([
    'success' => true,
    'data' => $notifications
]);
