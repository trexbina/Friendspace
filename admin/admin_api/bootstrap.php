<?php
// Shared bootstrap for admin API endpoints

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'message' => 'Authentication required.'
    ]);
    exit;
}

if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode([
        'success' => false,
        'message' => 'Administrator privileges required.'
    ]);
    exit;
}

require_once __DIR__ . '/../../db.php';

function respond_success(array $data = [], string $message = ''): void
{
    echo json_encode([
        'success' => true,
        'message' => $message,
        'data' => $data
    ]);
    exit;
}

function respond_error(string $message, int $status = 400, array $extra = []): void
{
    http_response_code($status);
    echo json_encode(array_merge([
        'success' => false,
        'message' => $message
    ], $extra));
    exit;
}

function read_json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if ($data === null && json_last_error() !== JSON_ERROR_NONE) {
        respond_error('Invalid JSON payload.', 400);
    }

    return is_array($data) ? $data : [];
}

function sanitize_int($value): ?int
{
    if ($value === null || $value === '') {
        return null;
    }

    $filtered = filter_var($value, FILTER_VALIDATE_INT);
    return $filtered === false ? null : $filtered;
}

function sanitize_string($value): ?string
{
    if ($value === null) {
        return null;
    }

    $value = trim((string) $value);
    return $value === '' ? null : $value;
}

function fetch_count(mysqli $conn, string $sql, string $types = '', array $params = []): int
{
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    if ($types !== '' && $params) {
        $stmt->bind_param($types, ...$params);
    }

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Database error while executing statement.');
    }

    $result = $stmt->get_result();
    $count = 0;
    if ($result) {
        $row = $result->fetch_row();
        $count = (int) ($row[0] ?? 0);
        $result->free();
    } else {
        $stmt->bind_result($count);
        if ($stmt->fetch() === null) {
            $count = 0;
        }
    }

    $stmt->close();
    return $count;
}

?>
