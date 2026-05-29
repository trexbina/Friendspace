<?php
require_once __DIR__ . '/bootstrap.php';

global $conn;

$method = $_SERVER['REQUEST_METHOD'];
$payload = $method === 'POST' ? read_json_input() : [];
$action = $_GET['action'] ?? $payload['action'] ?? 'getUsers';

switch ($action) {
    case 'getUsers':
        sendUsers($conn);
        break;

    case 'updateUserStatus':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        updateUserStatus($conn, $payload);
        break;

    case 'deleteUser':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        deleteUser($conn, $payload);
        break;

    default:
        respond_error('Unsupported action.', 400);
}

function sendUsers(mysqli $conn): void
{
    $sql = 'SELECT user_id, firstname, lastname, email, status, created_at, last_seen AS last_active FROM users ORDER BY created_at DESC';
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        respond_error('Failed to prepare user query.');
    }

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to fetch users.');
    }

    $result = $stmt->get_result();
    $users = [];
    while ($row = $result->fetch_assoc()) {
        $users[] = [
            'user_id' => (int) $row['user_id'],
            'name' => trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? '')),
            'email' => $row['email'],
            'status' => $row['status'] ?? 'active',
            'created_at' => $row['created_at'],
            'last_active' => $row['last_active']
        ];
    }

    $stmt->close();

    respond_success(['users' => $users]);
}

function updateUserStatus(mysqli $conn, array $payload): void
{
    $userId = sanitize_int($payload['user_id'] ?? null);
    $status = sanitize_string($payload['status'] ?? null);
    $allowed = ['active', 'inactive', 'banned', 'suspended'];

    if ($userId === null || $status === null) {
        respond_error('User ID and status are required.');
    }

    if (!in_array($status, $allowed, true)) {
        respond_error('Invalid status provided.');
    }

    if ($userId === (int) $_SESSION['user_id']) {
        respond_error('You cannot change your own status.', 400);
    }

    $stmt = $conn->prepare('UPDATE users SET status = ? WHERE user_id = ?');
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    $stmt->bind_param('si', $status, $userId);

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to update user status.');
    }

    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 0) {
        respond_error('User not found or status unchanged.', 404);
    }

    respond_success(['user_id' => $userId, 'status' => $status], 'User status updated.');
}

function deleteUser(mysqli $conn, array $payload): void
{
    $userId = sanitize_int($payload['user_id'] ?? null);

    if ($userId === null) {
        respond_error('User ID is required.');
    }

    if ($userId === (int) $_SESSION['user_id']) {
        respond_error('You cannot delete your own account.', 400);
    }

    $stmt = $conn->prepare('DELETE FROM users WHERE user_id = ? LIMIT 1');
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    $stmt->bind_param('i', $userId);

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to delete user.');
    }

    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 0) {
        respond_error('User not found.', 404);
    }

    respond_success(['user_id' => $userId], 'User removed successfully.');
}
?>
