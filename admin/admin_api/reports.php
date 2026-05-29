<?php
require_once __DIR__ . '/bootstrap.php';

global $conn;

$method = $_SERVER['REQUEST_METHOD'];
$payload = $method === 'POST' ? read_json_input() : [];
$action = $_GET['action'] ?? $payload['action'] ?? 'getReports';

switch ($action) {
    case 'getReports':
        sendReports($conn);
        break;

    case 'reviewReport':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        updateReportStatus($conn, $payload, 'resolved', 'Report marked as resolved.');
        break;

    case 'rejectReport':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        updateReportStatus($conn, $payload, 'rejected', 'Report rejected.');
        break;

    default:
        respond_error('Unsupported action.', 400);
}

function sendReports(mysqli $conn): void
{
    $sql = 'SELECT r.report_id, r.reporter_id, r.reported_user_id, r.reported_post_id,
                   r.reason, r.status, r.created_at,
                   CONCAT_WS(" ", reporter.firstname, reporter.lastname) AS reporter_name,
                   CONCAT_WS(" ", reported.firstname, reported.lastname) AS reported_name
            FROM reports r
            INNER JOIN users reporter ON reporter.user_id = r.reporter_id
            LEFT JOIN users reported ON reported.user_id = r.reported_user_id
            ORDER BY r.created_at DESC
            LIMIT 200';

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        respond_error('Failed to prepare report query.');
    }

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to fetch reports.');
    }

    $result = $stmt->get_result();
    $reports = [];
    while ($row = $result->fetch_assoc()) {
        $reports[] = [
            'report_id' => (int) $row['report_id'],
            'reason' => $row['reason'] ?? 'General',
            'status' => $row['status'] ?? 'pending',
            'reported_by' => $row['reporter_name'] ?: 'Unknown',
            'reported_user' => $row['reported_name'],
            'reported_post_id' => $row['reported_post_id'] ? (int) $row['reported_post_id'] : null,
            'created_at' => $row['created_at']
        ];
    }

    $stmt->close();

    respond_success(['reports' => $reports]);
}

function updateReportStatus(mysqli $conn, array $payload, string $status, string $successMessage): void
{
    $reportId = sanitize_int($payload['report_id'] ?? null);
    if ($reportId === null) {
        respond_error('Report ID is required.');
    }

    $stmt = $conn->prepare('UPDATE reports SET status = ? WHERE report_id = ?');
    if (!$stmt) {
        respond_error('Failed to prepare statement.');
    }

    $stmt->bind_param('si', $status, $reportId);

    if (!$stmt->execute()) {
        $stmt->close();
        respond_error('Failed to update report.');
    }

    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 0) {
        respond_error('Report not found or already updated.', 404);
    }

    respond_success(['report_id' => $reportId, 'status' => $status], $successMessage);
}
?>
