<?php
session_start();
require_once '../db.php';
require_once __DIR__ . '/activity_service.php';

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    header('Content-Type: text/plain; charset=UTF-8');
    echo "Unauthorized";
    exit;
}

$userId = (int)$_SESSION['user_id'];
$sessionActive = session_status() === PHP_SESSION_ACTIVE;
if ($sessionActive) {
    session_write_close();
}
$lastId = isset($_GET['last_id']) ? max(0, (int)$_GET['last_id']) : 0;

set_time_limit(0);
ignore_user_abort(false);

header('Content-Type: text/event-stream');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
header('Connection: keep-alive');

if (function_exists('apache_setenv')) {
    @apache_setenv('no-gzip', '1');
}
if (function_exists('ini_set')) {
    @ini_set('zlib.output_compression', '0');
    @ini_set('implicit_flush', '1');
}

while (ob_get_level() > 0) {
    ob_end_flush();
}
ob_implicit_flush(1);

$startTime = time();
$maxRuntime = 300; // seconds
$pollInterval = 3; // seconds
$pingInterval = 20; // seconds
$lastPing = time() - $pingInterval;

function sendEvent(string $event, $data, ?int $id = null): void
{
    if ($id !== null) {
        echo 'id: ' . $id . "\n";
    }
    echo 'event: ' . $event . "\n";
    if ($data !== null) {
        if (!is_string($data)) {
            $encoded = json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        } else {
            $encoded = $data;
        }
        echo 'data: ' . $encoded . "\n";
    } else {
        echo 'data: {}\n';
    }
    echo "\n";
    flush();
}

while (!connection_aborted()) {
    if ((time() - $startTime) >= $maxRuntime) {
        break;
    }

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
         WHERE n.user_id = ? AND n.notification_id > ?
         ORDER BY n.notification_id ASC'
    );

    if (!$stmt) {
        sendEvent('error', ['message' => 'Failed to prepare statement']);
        break;
    }

    $stmt->bind_param('ii', $userId, $lastId);
    $stmt->execute();
    $result = $stmt->get_result();

    $newRecords = false;

    while ($row = $result->fetch_assoc()) {
        $newRecords = true;
        $lastId = (int)$row['notification_id'];

        $referenceId = $row['reference_id'] !== null ? (int)$row['reference_id'] : null;
        $target = activity_build_target_metadata($conn, $userId, $row['type'], $referenceId, (int)$row['actor_id']);

        $profilePic = activity_resolve_profile_pic_path($row['actor_profile_pic'] ?? null);

        $payload = [
            'id' => $lastId,
            'type' => $row['type'],
            'message' => $row['message'],
            'created_at' => $row['created_at'],
            'timestamp_iso' => $row['created_at'] ? activity_format_datetime($row['created_at']) : null,
            'is_read' => (int)$row['is_read'] === 1,
            'reference_id' => $referenceId,
            'actor' => [
                'id' => (int)$row['actor_id'],
                'name' => trim($row['actor_name'] ?? ''),
                'profile_pic' => $profilePic
            ],
            'target' => $target
        ];

        sendEvent('notification', $payload, $lastId);
    }

    $stmt->close();

    if ($newRecords) {
        sendEvent('checkpoint', ['last_id' => $lastId]);
    }

    if ((time() - $lastPing) >= $pingInterval) {
        $lastPing = time();
        sendEvent('ping', ['ts' => $lastPing]);
    }

    if (connection_aborted()) {
        break;
    }

    usleep($pollInterval * 1000000);
}

sendEvent('complete', ['last_id' => $lastId]);
$conn->close();