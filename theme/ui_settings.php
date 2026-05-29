<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json');

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../models/UISettingsModel.php';

$model = new UISettingsModel($conn);
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

try {
    if ($method === 'GET') {
        handleGet($model);
        exit;
    }

    if ($method === 'POST') {
        handlePost($model);
        exit;
    }

    http_response_code(405);
    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.',
    ]);
} catch (Throwable $th) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Theme settings error: ' . $th->getMessage(),
    ]);
}

function handleGet(UISettingsModel $model): void
{
    $requestedId = isset($_GET['user_id']) ? (int) $_GET['user_id'] : (int) ($_SESSION['user_id'] ?? 0);
    if ($requestedId <= 0) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'message' => 'Missing user context.',
        ]);
        return;
    }

    $settings = $model->getSettingsByUserId($requestedId) ?? null;

    echo json_encode([
        'success' => true,
        'settings' => $settings,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

function handlePost(UISettingsModel $model): void
{
    if (!isset($_SESSION['user_id'])) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'message' => 'Authentication required.',
        ]);
        return;
    }

    $userId = (int) $_SESSION['user_id'];
    $raw = file_get_contents('php://input');
    $payload = $raw ? json_decode($raw, true) : null;
    if (!is_array($payload) || !isset($payload['settings']) || !is_array($payload['settings'])) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'message' => 'Invalid payload.',
        ]);
        return;
    }

    $sanitized = sanitizeSettings($payload['settings']);
    if (empty($sanitized)) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'message' => 'No valid settings supplied.',
        ]);
        return;
    }

    $model->saveSettings($userId, $sanitized);

    echo json_encode([
        'success' => true,
        'settings' => $sanitized,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

function sanitizeSettings(array $settings): array
{
    $allowedKeys = ['themeColor', 'backgroundColor', 'bioLabelColor', 'bioValueColor', 'backgroundImage', 'backgroundImageMode', 'profileMusic'];
    $clean = [];

    foreach ($allowedKeys as $key) {
        if (!array_key_exists($key, $settings)) {
            continue;
        }

        $value = $settings[$key];
        if (!is_string($value)) {
            continue;
        }

        $trimmed = trim($value);
        if ($key === 'backgroundImageMode') {
            $normalized = strtolower($trimmed);
            if (!in_array($normalized, ['fit', 'tile'], true)) {
                continue;
            }
            $clean[$key] = $normalized;
            continue;
        }

        if ($trimmed === '' || strlen($trimmed) > 500) {
            continue;
        }

        $clean[$key] = $trimmed;
    }

    return $clean;
}
