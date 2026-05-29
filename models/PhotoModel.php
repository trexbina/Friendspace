<?php
declare(strict_types=1);

/**
 * PhotoModel provides helper methods for persisting and retrieving photos.
 */
class PhotoModel
{
    private mysqli $conn;

    public function __construct(mysqli $conn)
    {
        $this->conn = $conn;
    }

    /**
     * Inserts a new photo record for the given album.
     */
    public function insertPhoto(int $albumId, string $filePath, ?string $caption = null): bool
    {
        $sql = 'INSERT INTO album_photos (album_id, file_path, caption) VALUES (?, ?, ?)';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to prepare insert statement: ' . $this->conn->error);
        }

        $stmt->bind_param('iss', $albumId, $filePath, $caption);
        $success = $stmt->execute();
        $stmt->close();

        return $success;
    }

    /**
     * Returns all photos for a specific album ordered by recency.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getPhotosByAlbum(int $albumId): array
    {
        $sql = 'SELECT id, album_id, file_path, caption, created_at FROM album_photos WHERE album_id = ? ORDER BY created_at DESC';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to prepare select statement: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $albumId);
        $stmt->execute();
        $result = $stmt->get_result();
        $photos = $result ? $result->fetch_all(MYSQLI_ASSOC) : [];
        $stmt->close();

        return $photos;
    }

    /**
     * Retrieves album metadata (title/description) for contextual rendering.
     */
    public function getAlbumById(int $albumId): ?array
    {
        $sql = 'SELECT id, user_id, title, description, created_at FROM albums WHERE id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to prepare album lookup: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $albumId);
        $stmt->execute();
        $result = $stmt->get_result();
        $album = $result ? $result->fetch_assoc() : null;
        $stmt->close();

        return $album ?: null;
    }

    /**
     * Returns all albums owned by the given user ordered by creation date (newest first).
     *
     * @return array<int, array<string, mixed>>
     */
    public function getAlbumsByUser(int $userId): array
    {
        $sql = 'SELECT id, user_id, title, description, created_at FROM albums WHERE user_id = ? ORDER BY created_at DESC';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to load albums: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        $albums = $result ? $result->fetch_all(MYSQLI_ASSOC) : [];
        $stmt->close();

        return $albums;
    }

    /**
     * Creates an album for the user.
     */
    public function createAlbum(int $userId, string $title, ?string $description = null): array
    {
        $sql = 'INSERT INTO albums (user_id, title, description) VALUES (?, ?, ?)';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Unable to create album: ' . $this->conn->error);
        }

        $stmt->bind_param('iss', $userId, $title, $description);
        if (!$stmt->execute()) {
            $stmt->close();
            throw new RuntimeException('Failed to insert album: ' . $stmt->error);
        }
        $albumId = (int) $stmt->insert_id;
        $stmt->close();

        $album = $this->getAlbumById($albumId);
        if (!$album) {
            throw new RuntimeException('Unable to load album after creation.');
        }

        return $album;
    }

    /**
     * Ensures the user has an album; creates a default one if none exist.
     */
    public function getOrCreateDefaultAlbum(int $userId, string $title = 'Timeline Photos'): array
    {
        $albums = $this->getAlbumsByUser($userId);
        if ($albums) {
            return $albums[0];
        }

        return $this->createAlbum($userId, $title, 'Default album for uploads');
    }

    /**
     * Checks if the provided album belongs to the specified user.
     */
    public function albumBelongsToUser(int $albumId, int $userId): bool
    {
        $sql = 'SELECT 1 FROM albums WHERE id = ? AND user_id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to validate album ownership: ' . $this->conn->error);
        }

        $stmt->bind_param('ii', $albumId, $userId);
        $stmt->execute();
        $stmt->store_result();
        $isOwner = $stmt->num_rows > 0;
        $stmt->close();

        return $isOwner;
    }

    public function getPhotoById(int $photoId): ?array
    {
        $sql = 'SELECT id, album_id, file_path, caption, created_at FROM album_photos WHERE id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to load photo: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $photoId);
        $stmt->execute();
        $result = $stmt->get_result();
        $photo = $result ? $result->fetch_assoc() : null;
        $stmt->close();

        return $photo ?: null;
    }

    public function deletePhoto(int $photoId): bool
    {
        $sql = 'DELETE FROM album_photos WHERE id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to delete photo: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $photoId);
        $result = $stmt->execute();
        $stmt->close();

        return $result;
    }

    public function deleteAlbum(int $albumId): bool
    {
        $sql = 'DELETE FROM albums WHERE id = ? LIMIT 1';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to delete album: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $albumId);
        $result = $stmt->execute();
        $stmt->close();

        return $result;
    }

    public function countAlbumsByUser(int $userId): int
    {
        $sql = 'SELECT COUNT(*) AS total FROM albums WHERE user_id = ?';
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) {
            throw new RuntimeException('Failed to count albums: ' . $this->conn->error);
        }

        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result ? $result->fetch_assoc() : ['total' => 0];
        $stmt->close();

        return (int) ($row['total'] ?? 0);
    }
}
