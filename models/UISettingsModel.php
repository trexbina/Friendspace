<?php
declare(strict_types=1);

class UISettingsModel
{
    private mysqli $conn;

    public function __construct(mysqli $conn)
    {
        $this->conn = $conn;
    }

    /**
     * Returns the decoded UI settings for a user or null if none are stored.
     *
     * @return array<string, mixed>|null
     */
    public function getSettingsByUserId(int $userId): ?array
    {
        $sql = 'SELECT settings, background_image, image_mode, add_music FROM user_ui_settings WHERE user_id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Unable to prepare settings query: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result ? $result->fetch_assoc() : null;
        $stmt->close();

        if (!$row || !isset($row['settings'])) {
            return null;
        }

        $decoded = json_decode((string) $row['settings'], true);
        if (!is_array($decoded)) {
            return null;
        }

        // Always include background_image, whether it exists or not
        $decoded['backgroundImage'] = !empty($row['background_image']) ? $row['background_image'] : null;

        // Determine background image mode from column first, fall back to legacy JSON, default to fit
        $modeFromColumn = !empty($row['image_mode']) ? strtolower((string) $row['image_mode']) : null;
        $legacyMode = isset($decoded['backgroundImageMode']) && is_string($decoded['backgroundImageMode'])
            ? strtolower(trim($decoded['backgroundImageMode']))
            : null;
        $resolvedMode = in_array($modeFromColumn, ['fit', 'tile'], true) ? $modeFromColumn
            : (in_array($legacyMode, ['fit', 'tile'], true) ? $legacyMode : 'fit');

        $decoded['backgroundImageMode'] = $resolvedMode;

        // Always include add_music as profileMusic, whether it exists or not
        $decoded['profileMusic'] = !empty($row['add_music']) ? $row['add_music'] : null;

        return $decoded;
    }

    /**
     * Inserts or updates a user's UI settings payload and optional background image and music.
     */
    public function saveSettings(int $userId, array $settings, ?string $backgroundImage = null, ?string $profileMusic = null): bool
    {
        // Extract backgroundImage from settings if present
        if (isset($settings['backgroundImage'])) {
            $backgroundImage = $settings['backgroundImage'];
            unset($settings['backgroundImage']);
        }

        // Extract backgroundImageMode from settings if present
        $imageMode = null;
        if (isset($settings['backgroundImageMode'])) {
            $imageMode = $settings['backgroundImageMode'];
            unset($settings['backgroundImageMode']);
        }

        if ($imageMode !== 'fit' && $imageMode !== 'tile') {
            $imageMode = 'fit';
        }

        // Extract profileMusic from settings if present
        if (isset($settings['profileMusic'])) {
            $profileMusic = $settings['profileMusic'];
            unset($settings['profileMusic']);
        }

        $json = json_encode($settings, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($json === false) {
            throw new RuntimeException('Unable to encode UI settings payload.');
        }

        $updateSql = 'UPDATE user_ui_settings SET settings = ?, background_image = ?, image_mode = ?, add_music = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?';
        $updateStmt = $this->conn->prepare($updateSql);
        if (!$updateStmt) {
            throw new RuntimeException('Unable to prepare settings update: ' . $this->conn->error);
        }

        $updateStmt->bind_param('ssssi', $json, $backgroundImage, $imageMode, $profileMusic, $userId);
        $updateStmt->execute();
        $affected = $updateStmt->affected_rows;
        $updateStmt->close();

        if ($affected > 0) {
            return true;
        }

        if ($this->settingsExist($userId)) {
            // Row exists but payload identical; treat as success.
            return true;
        }

        $insertSql = 'INSERT INTO user_ui_settings (user_id, settings, background_image, image_mode, add_music) VALUES (?, ?, ?, ?, ?)';
        $insertStmt = $this->conn->prepare($insertSql);
        if (!$insertStmt) {
            throw new RuntimeException('Unable to prepare settings insert: ' . $this->conn->error);
        }

        $insertStmt->bind_param('issss', $userId, $json, $backgroundImage, $imageMode, $profileMusic);
        $success = $insertStmt->execute();
        $insertStmt->close();

        return $success;
    }

    private function settingsExist(int $userId): bool
    {
        $sql = 'SELECT 1 FROM user_ui_settings WHERE user_id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Unable to prepare settings lookup: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $stmt->store_result();
        $exists = $stmt->num_rows > 0;
        $stmt->close();

        return $exists;
    }
}
