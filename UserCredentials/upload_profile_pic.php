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

if (isset($_FILES['profile_photo']) && $_FILES['profile_photo']['error'] === UPLOAD_ERR_OK) {
    $uploadDir = '../uploads/profile_photos/';
    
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

    $fileTmp = $_FILES['profile_photo']['tmp_name'];
    $fileName = uniqid() . '_' . basename($_FILES['profile_photo']['name']);
    $filePath = $uploadDir . $fileName;

    if (move_uploaded_file($fileTmp, $filePath)) {
        // Fetch old profile picture filename before updating
        $oldFileName = null;
        if ($stmtOld = $conn->prepare("SELECT profile_pic FROM users WHERE user_id = ?")) {
            $stmtOld->bind_param("i", $user_id);
            if ($stmtOld->execute()) {
                $res = $stmtOld->get_result();
                if ($row = $res->fetch_assoc()) {
                    $oldFileName = $row['profile_pic'] ?? null;
                }
            }
            $stmtOld->close();
        }

        // Update DB with new filename
        $stmt = $conn->prepare("UPDATE users SET profile_pic = ? WHERE user_id = ?");
        $stmt->bind_param("si", $fileName, $user_id);
        
        if ($stmt->execute()) {
            // Delete old file if it exists and isn't a default placeholder
            if (!empty($oldFileName) && $oldFileName !== $fileName) {
                $oldPath = $uploadDir . $oldFileName;
                // protect default assets by name
                $isDefault = in_array($oldFileName, ['default-profile-pic.png', 'default.jpg', 'default.png'], true);
                if (!$isDefault && file_exists($oldPath) && is_file($oldPath)) {
                    if (!@unlink($oldPath)) {
                        error_log('Failed to delete old profile photo: ' . $oldPath);
                    }
                }
            }

            echo json_encode(['success' => true, 'message' => 'Profile photo updated successfully', 'file' => $fileName]);
        } else {
            // DB update failed; remove the newly uploaded file to avoid orphaning
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
            error_log('Database update failed: ' . $stmt->error);
            echo json_encode(['success' => false, 'message' => 'Database update failed']);
        }
        $stmt->close();
    } else {
        error_log('Error moving uploaded file from ' . $fileTmp . ' to ' . $filePath);
        echo json_encode(['success' => false, 'message' => 'Error uploading file']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'No file uploaded']);
}

// Ensure clean exit
exit;
?>