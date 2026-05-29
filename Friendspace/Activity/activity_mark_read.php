<?php
// -----------------------------
// Session & Dependencies
// -----------------------------
session_start();
require_once '../db.php'; // Database connection

// -----------------------------
// Set Response Type
// -----------------------------
header('Content-Type: application/json');

// -----------------------------
// Authentication Check
// -----------------------------
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not authenticated']);
    exit;
}

// -----------------------------
// Input Parsing
// -----------------------------
$userId = (int)$_SESSION['user_id'];
$inputIds = [];

// Detect content type for input
$contentType = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';
$contentType = strtolower($contentType);

if (strpos($contentType, 'application/json') !== false) {
    // Parse JSON body
    $rawBody = file_get_contents('php://input');
    if ($rawBody !== false && $rawBody !== '') {
        $decoded = json_decode($rawBody, true);
        if (json_last_error() === JSON_ERROR_NONE && isset($decoded['notification_ids'])) {
            if (is_array($decoded['notification_ids'])) {
                $inputIds = $decoded['notification_ids'];
            } elseif (is_numeric($decoded['notification_ids'])) {
                $inputIds = [$decoded['notification_ids']];
            }
        }
    }
} else {
    // Parse form data
    if (isset($_POST['notification_ids'])) {
        if (is_array($_POST['notification_ids'])) {
            $inputIds = $_POST['notification_ids'];
        } elseif (is_string($_POST['notification_ids'])) {
            $inputIds = explode(',', $_POST['notification_ids']);
        }
    } elseif (isset($_POST['notification_id'])) {
        $inputIds = [$_POST['notification_id']];
    }
}

// -----------------------------
// Validate & Sanitize IDs
// -----------------------------
$ids = [];
foreach ($inputIds as $value) {
    $intVal = (int)$value;
    if ($intVal > 0) {
        $ids[] = $intVal;
    }
}
$ids = array_values(array_unique($ids));

if (!$ids) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'No valid notification IDs provided']);
    exit;
}

// -----------------------------
// Prepare & Execute Update Query
// -----------------------------
$placeholders = implode(',', array_fill(0, count($ids), '?'));
$sql = "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND notification_id IN ($placeholders)";
$stmt = $conn->prepare($sql);

if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to prepare statement']);
    exit;
}

$types = 'i' . str_repeat('i', count($ids));
$params = array_merge([$userId], $ids);
$stmt->bind_param($types, ...$params);
$stmt->execute();
$affected = $stmt->affected_rows;
$stmt->close();
$conn->close();

// -----------------------------
// Output JSON Response
// -----------------------------
echo json_encode(['success' => true, 'updated' => $affected]);
