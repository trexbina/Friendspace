<?php
session_start();
require_once '../db.php';

header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

// Determine scope: explicit user_id (for friend profile) takes precedence,
// otherwise 'me' (default), 'friends', or 'all'
$userId = (int)$_SESSION['user_id'];
$requestedUserId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
$scope = isset($_GET['scope']) ? strtolower(trim($_GET['scope'])) : 'me';

if ($requestedUserId > 0) {
    // Posts that live on a specific user's wall (used on friend_profile.php)
    // Show the AUTHOR's name/photo, not the wall owner's.
    $sql = "
        SELECT 
            p.post_id,
            p.user_id                                    AS wall_user_id,
            COALESCE(p.author_id, p.user_id)             AS author_user_id,
            p.content,
            p.image,
            p.video_path,
            p.created_at,
            CONCAT(a.firstname, ' ', a.lastname)         AS author_name,
            a.profile_pic                                AS author_profile_pic,
            (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS likes_count,
            (SELECT COUNT(*) FROM comment c WHERE c.post_id = p.post_id) AS comments_count,
            EXISTS(SELECT 1 FROM likes lx WHERE lx.post_id = p.post_id AND lx.user_id = $userId) AS liked_flag
        FROM posts p
        LEFT JOIN users a ON a.user_id = COALESCE(p.author_id, p.user_id)
        WHERE p.user_id = $requestedUserId
        ORDER BY p.created_at DESC";
} elseif ($scope === 'friends') {
    // Posts by my friends (two-way friendship in friends table)
    $sql = "
        SELECT 
            p.post_id,
            p.user_id                                    AS wall_user_id,
            COALESCE(p.author_id, p.user_id)             AS author_user_id,
            p.content,
            p.image,
            p.video_path,
            p.created_at,
            CONCAT(a.firstname, ' ', a.lastname)         AS author_name,
            a.profile_pic                                AS author_profile_pic,
            (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS likes_count,
            (SELECT COUNT(*) FROM comment c WHERE c.post_id = p.post_id) AS comments_count,
            EXISTS(SELECT 1 FROM likes lx WHERE lx.post_id = p.post_id AND lx.user_id = $userId) AS liked_flag
        FROM posts p
        LEFT JOIN users a ON a.user_id = COALESCE(p.author_id, p.user_id)
        WHERE COALESCE(p.author_id, p.user_id) IN (
            SELECT CASE WHEN f.user1_id = $userId THEN f.user2_id ELSE f.user1_id END AS friend_id
            FROM friends f
            WHERE f.user1_id = $userId OR f.user2_id = $userId
        )
        ORDER BY p.created_at DESC";
} elseif ($scope === 'all') {
    $sql = "
        SELECT 
            p.post_id,
            p.user_id                                    AS wall_user_id,
            COALESCE(p.author_id, p.user_id)             AS author_user_id,
            p.content,
            p.image,
            p.video_path,
            p.created_at,
            CONCAT(a.firstname, ' ', a.lastname)         AS author_name,
            a.profile_pic                                AS author_profile_pic,
            (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS likes_count,
            (SELECT COUNT(*) FROM comment c WHERE c.post_id = p.post_id) AS comments_count,
            EXISTS(SELECT 1 FROM likes lx WHERE lx.post_id = p.post_id AND lx.user_id = $userId) AS liked_flag
        FROM posts p
        LEFT JOIN users a ON a.user_id = COALESCE(p.author_id, p.user_id)
        ORDER BY p.created_at DESC";
} else { // 'me'
    // Posts that live on MY wall. Show the AUTHOR's name/photo.
    $sql = "
        SELECT 
            p.post_id,
            p.user_id                                    AS wall_user_id,
            COALESCE(p.author_id, p.user_id)             AS author_user_id,
            p.content,
            p.image,
            p.video_path,
            p.created_at,
            CONCAT(a.firstname, ' ', a.lastname)         AS author_name,
            a.profile_pic                                AS author_profile_pic,
            (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS likes_count,
            (SELECT COUNT(*) FROM comment c WHERE c.post_id = p.post_id) AS comments_count,
            EXISTS(SELECT 1 FROM likes lx WHERE lx.post_id = p.post_id AND lx.user_id = $userId) AS liked_flag
        FROM posts p
        LEFT JOIN users a ON a.user_id = COALESCE(p.author_id, p.user_id)
        WHERE p.user_id = $userId
        ORDER BY p.created_at DESC";
}

$result = $conn->query($sql);
if ($result === false) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'DB query failed', 'error' => $conn->error]);
    exit;
}

$posts = [];
while ($row = $result->fetch_assoc()) {
    $authorPicFile = isset($row['author_profile_pic']) ? $row['author_profile_pic'] : '';
    $authorPic = !empty($authorPicFile)
        ? 'uploads/profile_photos/' . $authorPicFile
        : 'uploads/profile_photos/default-profile-pic.png';

    $imageField = isset($row['image']) ? $row['image'] : null;
    $imageList = [];

    if (!empty($imageField)) {
        $decoded = json_decode($imageField, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            foreach ($decoded as $imagePath) {
                if (!is_string($imagePath)) {
                    continue;
                }
                $trimmed = trim($imagePath);
                if ($trimmed !== '') {
                    $imageList[] = $trimmed;
                }
            }
        } elseif (is_string($imageField)) {
            $trimmed = trim($imageField);
            if ($trimmed !== '') {
                $imageList[] = $trimmed;
            }
        }
    }

    $primaryImage = count($imageList) > 0 ? $imageList[0] : null;
    $videoPath = isset($row['video_path']) ? trim((string)$row['video_path']) : null;
    if ($videoPath === '') {
        $videoPath = null;
    }

    $posts[] = [
        'post_id' => (int)$row['post_id'],
        // wall owner id (where the post resides)
        'user_id' => isset($row['wall_user_id']) ? (int)$row['wall_user_id'] : (int)$row['user_id'],
        // expose author fields
        'author_id' => isset($row['author_user_id']) ? (int)$row['author_user_id'] : (isset($row['user_id']) ? (int)$row['user_id'] : null),
        // Back-compat fields expected by existing JS (show author as the poster)
        'user_name' => isset($row['author_name']) ? $row['author_name'] : (isset($row['user_name']) ? $row['user_name'] : ''),
        'profile_pic' => $authorPic,
        // Also include explicit author fields for future use
        'author_name' => isset($row['author_name']) ? $row['author_name'] : null,
        'author_profile_pic' => $authorPic,
        'content' => $row['content'],
        'image' => $primaryImage,
        'images' => $imageList,
        'video_path' => $videoPath,
        'video' => $videoPath,
        'created_at' => $row['created_at'],
        'likes_count' => isset($row['likes_count']) ? (int)$row['likes_count'] : 0,
        'comments_count' => isset($row['comments_count']) ? (int)$row['comments_count'] : 0,
        'liked' => isset($row['liked_flag']) ? (bool)$row['liked_flag'] : false
    ];
}

echo json_encode(['success' => true, 'posts' => $posts]);
$conn->close();
?>
