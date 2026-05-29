<?php
require_once __DIR__ . '/bootstrap.php';

global $conn; // Connection unused but available for consistency

$settingsFile = __DIR__ . '/settings.json';
$defaultSettings = [
    'push-notifications' => true,
    'email-notifications' => true,
    'auto-approve-posts' => false,
    'two-factor-auth' => true,
    'login-alerts' => true
];

$method = $_SERVER['REQUEST_METHOD'];
$payload = $method === 'POST' ? read_json_input() : [];
$action = $_GET['action'] ?? $payload['action'] ?? 'getSettings';

switch ($action) {
    case 'getSettings':
        respond_success(['settings' => loadSettings($settingsFile, $defaultSettings)]);
        break;

    case 'saveSetting':
        if ($method !== 'POST') {
            respond_error('Invalid request method.', 405);
        }
        saveSetting($settingsFile, $defaultSettings, $payload);
        break;

    default:
        respond_error('Unsupported action.', 400);
}

function loadSettings(string $path, array $defaults): array
{
    if (!file_exists($path)) {
        return $defaults;
    }

    $raw = file_get_contents($path);
    if ($raw === false) {
        return $defaults;
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return $defaults;
    }

    return array_merge($defaults, $data);
}

function saveSetting(string $path, array $defaults, array $payload): void
{
    $name = sanitize_string($payload['setting_name'] ?? null);
    if ($name === null) {
        respond_error('Setting name is required.');
    }

    if (!array_key_exists($name, $defaults)) {
        respond_error('Unknown setting key.');
    }

    $value = $payload['setting_value'] ?? null;
    if (!is_bool($value)) {
        // Accept "true"/"false" strings
        if (is_string($value)) {
            $lower = strtolower($value);
            if ($lower === 'true') {
                $value = true;
            } elseif ($lower === 'false') {
                $value = false;
            }
        }
    }

    if (!is_bool($value)) {
        respond_error('Setting value must be boolean.');
    }

    $settings = loadSettings($path, $defaults);
    $settings[$name] = $value;

    $encoded = json_encode($settings, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($encoded === false) {
        respond_error('Failed to encode settings.');
    }

    if (file_put_contents($path, $encoded, LOCK_EX) === false) {
        respond_error('Failed to persist settings.', 500);
    }

    respond_success(['settings' => $settings], 'Setting saved successfully.');
}
?>
