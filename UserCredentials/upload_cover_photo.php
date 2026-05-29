<?php
require_once '../db.php';
session_start();

// Clear any output buffers and set JSON header
ob_clean();
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'User not logged in']);
    exit;
}

$user_id = $_SESSION['user_id'];

if (isset($_FILES['cover_photo']) && $_FILES['cover_photo']['error'] === UPLOAD_ERR_OK) {
    $uploadDir = '../uploads/cover_photos/';

    if (!file_exists($uploadDir)) {
        if (!mkdir($uploadDir, 0777, true)) {
            error_log('Failed to create upload directory: ' . $uploadDir);
            echo json_encode(['success' => false, 'message' => 'Failed to create upload directory']);
            exit;
        }
    }

    if (!is_writable($uploadDir)) {
        error_log('Upload directory is not writable: ' . $uploadDir);
        echo json_encode(['success' => false, 'message' => 'Upload directory is not writable']);
        exit;
    }

    $fileTmp = $_FILES['cover_photo']['tmp_name'];
    $baseName = basename($_FILES['cover_photo']['name']);
    $fileName = uniqid('cover_') . '_' . preg_replace('/[^A-Za-z0-9._-]/', '_', $baseName);
    $filePath = $uploadDir . $fileName;

    if (move_uploaded_file($fileTmp, $filePath)) {
        // Fetch old cover photo filename before updating
        $oldFileName = null;
        if ($stmtOld = $conn->prepare("SELECT cover_photo FROM users WHERE user_id = ?")) {
            $stmtOld->bind_param("i", $user_id);
            if ($stmtOld->execute()) {
                $res = $stmtOld->get_result();
                if ($row = $res->fetch_assoc()) {
                    $oldFileName = $row['cover_photo'] ?? null;
                }
            }
            $stmtOld->close();
        }

        // Update DB
        $stmt = $conn->prepare("UPDATE users SET cover_photo = ? WHERE user_id = ?");
        $stmt->bind_param("si", $fileName, $user_id);

        if ($stmt->execute()) {
            // Delete old cover photo if exists and not same/new
            if (!empty($oldFileName) && $oldFileName !== $fileName) {
                $oldPath = $uploadDir . $oldFileName;
                $isDefault = in_array($oldFileName, ['default-cover.jpg', 'default.jpg', 'default.png'], true);
                if (!$isDefault && file_exists($oldPath) && is_file($oldPath)) {
                    if (!@unlink($oldPath)) {
                        error_log('Failed to delete old cover photo: ' . $oldPath);
                    }
                }
            }

            echo json_encode(['success' => true, 'message' => 'Cover photo updated successfully', 'file' => $fileName]);
        } else {
            // DB update failed; remove the newly uploaded file to avoid orphaning
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
            error_log('Database update failed (cover): ' . $stmt->error);
            echo json_encode(['success' => false, 'message' => 'Database update failed']);
        }
        $stmt->close();
    } else {
        error_log('Error moving uploaded cover file from ' . $fileTmp . ' to ' . $filePath);
        echo json_encode(['success' => false, 'message' => 'Error uploading file']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'No file uploaded']);
}

exit;
?>