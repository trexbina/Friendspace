<?php
require_once __DIR__ . '/bootstrap.php';

global $conn;

$method = $_SERVER['REQUEST_METHOD'];
$payload = $method === 'POST' ? read_json_input() : [];
$action = $_GET['action'] ?? $payload['action'] ?? 'getPosts';

switch ($action) {
    case 'getPosts':
        sendPosts($conn);
        break;

    case 'updatePostContent':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        updatePostContent($conn, $payload);
        break;

    case 'deletePost':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        deletePost($conn, $payload);
        break;

    default:
        respond_error('Unsupported action.', 400);
}

function sendPosts(mysqli $conn): void
{
        $sql = 'SELECT p.post_id, p.user_id, p.content, p.likes, p.created_at, u.firstname, u.lastname,
               COUNT(c.comment_id) AS comment_count
            FROM posts p
            INNER JOIN users u ON u.user_id = p.user_id
            LEFT JOIN comment c ON c.post_id = p.post_id
            GROUP BY p.post_id, p.user_id, p.content, p.likes, p.created_at, u.firstname, u.lastname
            ORDER BY p.created_at DESC
            LIMIT 200';

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        respond_error('Failed to prepare post query.');
    }

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to fetch posts.');
    }

    $result = $stmt->get_result();
    $posts = [];
    while ($row = $result->fetch_assoc()) {
        $posts[] = [
            'post_id' => (int) $row['post_id'],
            'author_id' => (int) $row['user_id'],
            'author' => trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? '')),
            'content' => $row['content'],
            'likes' => (int) ($row['likes'] ?? 0),
            'comments' => (int) ($row['comment_count'] ?? 0),
            'created_at' => $row['created_at']
        ];
    }

    $stmt->close();

    respond_success(['posts' => $posts]);
}

function updatePostContent(mysqli $conn, array $payload): void
{
    $postId = sanitize_int($payload['post_id'] ?? null);
    $content = sanitize_string($payload['content'] ?? null);

    if ($postId === null || $content === null) {
        respond_error('Post ID and content are required.');
    }

    $stmt = $conn->prepare('UPDATE posts SET content = ? WHERE post_id = ?');
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    $stmt->bind_param('si', $content, $postId);

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to update post.');
    }

    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 0) {
        respond_error('Post not found or no changes applied.', 404);
    }

    respond_success(['post_id' => $postId, 'content' => $content], 'Post updated successfully.');
}

function deletePost(mysqli $conn, array $payload): void
{
    $postId = sanitize_int($payload['post_id'] ?? null);

    if ($postId === null) {
        respond_error('Post ID is required.');
    }

    $stmt = $conn->prepare('DELETE FROM posts WHERE post_id = ? LIMIT 1');
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    $stmt->bind_param('i', $postId);

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to delete post.');
    }

    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 0) {
        respond_error('Post not found.', 404);
    }

    respond_success(['post_id' => $postId], 'Post removed successfully.');
}
?>
