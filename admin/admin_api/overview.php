<?php
require_once __DIR__ . '/bootstrap.php';

global $conn;

$totals = [
    'total_users' => fetch_count($conn, 'SELECT COUNT(*) FROM users'),
    'total_posts' => fetch_count($conn, 'SELECT COUNT(*) FROM posts'),
    'total_reports' => fetch_count($conn, 'SELECT COUNT(*) FROM reports'),
    'active_today' => fetch_count(
        $conn,
        'SELECT COUNT(DISTINCT user_id) FROM login_logs WHERE login_time >= (NOW() - INTERVAL 1 DAY)'
    ),
    'new_users_this_week' => fetch_count(
        $conn,
        'SELECT COUNT(*) FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)'
    )
];

respond_success($totals);
?>
