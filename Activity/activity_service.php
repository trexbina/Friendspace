<?php
// Shared helpers for creating activity notifications.

define('ACTIVITY_SUPPORTED_TYPES', ['like', 'comment', 'friend_request', 'friend_accept', 'tag', 'posted']);

if (!function_exists('activity_get_user_display_name')) {
    function activity_get_user_display_name(mysqli $conn, int $userId): ?string
    {
        $stmt = $conn->prepare('SELECT CONCAT(firstname, " ", lastname) AS full_name FROM users WHERE user_id = ? LIMIT 1');
        if (!$stmt) {
            return null;
        }
        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $stmt->bind_result($fullName);
        $hasRow = $stmt->fetch();
        $stmt->close();

        if (!$hasRow || $fullName === null) {
            return null;
        }

        return trim($fullName);
    }
}

if (!function_exists('activity_prepare_snippet')) {
    function activity_prepare_snippet(?string $text, int $limit = 80): string
    {
        if ($text === null) {
            return '';
        }

        $clean = strip_tags($text);
        $clean = preg_replace('/\s+/', ' ', $clean ?? '');
        $clean = trim($clean);

        if ($clean === '') {
            return '';
        }

        $length = function_exists('mb_strlen') ? mb_strlen($clean) : strlen($clean);
        if ($length > $limit) {
            $offset = $limit - 3;
            if ($offset < 1) {
                $offset = 1;
            }
            $clean = function_exists('mb_substr')
                ? mb_substr($clean, 0, $offset) . '...'
                : substr($clean, 0, $offset) . '...';
        }

        return $clean;
    }
}

if (!function_exists('activity_format_message')) {
    function activity_format_message(string $actorName, string $type, array $context): string
    {
        $actorName = trim($actorName);
        switch ($type) {
            case 'like':
                $postSnippet = activity_prepare_snippet($context['post_snippet'] ?? '', 80);
                return $postSnippet === ''
                    ? $actorName . ' liked your post.'
                    : $actorName . ' liked your post: "' . $postSnippet . '"';

            case 'comment':
                $commentSnippet = activity_prepare_snippet($context['comment_text'] ?? '', 120);
                $isReply = !empty($context['is_reply']);
                $isReplyToCommenter = !empty($context['is_reply_to_commenter']);
                if ($isReply) {
                    return $commentSnippet === ''
                        ? $actorName . ' replied to your comment.'
                        : $actorName . ' replied to your comment: "' . $commentSnippet . '"';
                }
                if ($isReplyToCommenter) {
                    return $commentSnippet === ''
                        ? $actorName . ' commented on a post you commented on.'
                        : $actorName . ' commented on a post you commented on: "' . $commentSnippet . '"';
                }
                return $commentSnippet === ''
                    ? $actorName . ' commented on your post.'
                    : $actorName . ' commented on your post: "' . $commentSnippet . '"';

            case 'friend_request':
                return $actorName . ' sent you a friend request.';

            case 'friend_accept':
                return $actorName . ' accepted your friend request.';

            case 'tag':
                $tagSnippet = activity_prepare_snippet($context['tag_snippet'] ?? '', 100);
                return $tagSnippet === ''
                    ? $actorName . ' tagged you in a post.'
                    : $actorName . ' tagged you in a post: "' . $tagSnippet . '"';

            case 'posted':
                $wallSnippet = activity_prepare_snippet($context['post_snippet'] ?? '', 100);
                return $wallSnippet === ''
                    ? $actorName . ' posted on your wall.'
                    : $actorName . ' posted on your wall: "' . $wallSnippet . '"';

            default:
                return $actorName . ' has new activity for you.';
        }
    }
}

if (!function_exists('activity_create_notification')) {
    function activity_create_notification(
        mysqli $conn,
        int $recipientId,
        int $actorId,
        string $type,
        ?int $referenceId = null,
        array $context = []
    ): bool {
        if ($recipientId <= 0 || $actorId <= 0 || $recipientId === $actorId) {
            return false;
        }

        if (!in_array($type, ACTIVITY_SUPPORTED_TYPES, true)) {
            return false;
        }

        $actorName = activity_get_user_display_name($conn, $actorId);
        if ($actorName === null || $actorName === '') {
            return false;
        }

        $message = activity_format_message($actorName, $type, $context);
        if ($message === '') {
            return false;
        }

        $referenceParam = $referenceId ?? 0;

        $stmt = $conn->prepare(
            'INSERT INTO notifications (user_id, actor_id, type, reference_id, message) VALUES (?, ?, ?, NULLIF(?, 0), ?)'
        );
        if (!$stmt) {
            return false;
        }

        $stmt->bind_param('iisis', $recipientId, $actorId, $type, $referenceParam, $message);
        $ok = $stmt->execute();
        $stmt->close();

        return $ok;
    }
}

if (!function_exists('activity_format_datetime')) {
    function activity_format_datetime(string $timestamp): string
    {
        try {
            $dt = new DateTime($timestamp);
            return $dt->format(DateTime::ATOM);
        } catch (Exception $e) {
            return $timestamp;
        }
    }
}

if (!function_exists('activity_build_target_metadata')) {
    function activity_build_target_metadata(
        mysqli $conn,
        int $recipientId,
        string $type,
        ?int $referenceId,
        int $actorId
    ): ?array {
        switch ($type) {
            case 'comment':
                if ($referenceId === null || $referenceId <= 0) {
                    return null;
                }

                $commentId = (int)$referenceId;
                $postId = null;
                $wallOwnerId = null;

                $stmt = $conn->prepare(
                    'SELECT c.comment_id, c.post_id, p.user_id
                     FROM comment c
                     JOIN posts p ON p.post_id = c.post_id
                     WHERE c.comment_id = ?
                     LIMIT 1'
                );
                if ($stmt) {
                    $stmt->bind_param('i', $commentId);
                    $stmt->execute();
                    $stmt->bind_result($fetchedCommentId, $commentPostId, $commentWallOwnerId);
                    if ($stmt->fetch()) {
                        $postId = (int)$commentPostId;
                        $wallOwnerId = (int)$commentWallOwnerId;
                    }
                    $stmt->close();
                }

                if ($postId === null || $wallOwnerId === null) {
                    $stmt = $conn->prepare('SELECT post_id, user_id FROM posts WHERE post_id = ? LIMIT 1');
                    if (!$stmt) {
                        return null;
                    }
                    $stmt->bind_param('i', $referenceId);
                    $stmt->execute();
                    $stmt->bind_result($postRowId, $wallRowId);
                    $hasRow = $stmt->fetch();
                    $stmt->close();
                    if (!$hasRow) {
                        return null;
                    }
                    $postId = (int)$postRowId;
                    $wallOwnerId = (int)$wallRowId;
                }

                $target = [
                    'kind' => 'post',
                    'post_id' => $postId,
                    'wall_user_id' => $wallOwnerId,
                    'is_own_wall' => $wallOwnerId === $recipientId
                ];

                if ($commentId > 0) {
                    $target['comment_id'] = $commentId;
                }

                return $target;

            case 'like':
            case 'tag':
            case 'posted':
                if ($referenceId === null || $referenceId <= 0) {
                    return null;
                }
                $stmt = $conn->prepare('SELECT post_id, user_id FROM posts WHERE post_id = ? LIMIT 1');
                if (!$stmt) {
                    return null;
                }
                $stmt->bind_param('i', $referenceId);
                $stmt->execute();
                $stmt->bind_result($postId, $wallOwnerId);
                $hasRow = $stmt->fetch();
                $stmt->close();
                if (!$hasRow) {
                    return null;
                }
                $postId = (int)$postId;
                $wallOwnerId = (int)$wallOwnerId;
                return [
                    'kind' => 'post',
                    'post_id' => $postId,
                    'wall_user_id' => $wallOwnerId,
                    'is_own_wall' => $wallOwnerId === $recipientId
                ];

            case 'friend_request':
            case 'friend_accept':
                return [
                    'kind' => 'friendlist',
                    'friend_id' => $actorId > 0 ? (int)$actorId : null
                ];

            default:
                return null;
        }
    }
}

if (!function_exists('activity_resolve_profile_pic_path')) {
    function activity_resolve_profile_pic_path(?string $rawPath): string
    {
        $defaultPath = 'uploads/profile_photos/default-profile-pic.png';
        if ($rawPath === null) {
            return $defaultPath;
        }

        $trimmed = trim($rawPath);
        if ($trimmed === '') {
            return $defaultPath;
        }

        if (preg_match('#^https?://#i', $trimmed)) {
            return $trimmed;
        }

        $normalized = ltrim($trimmed, '/');
        if (strpos($normalized, 'uploads/') === 0) {
            return $normalized;
        }

        return 'uploads/profile_photos/' . $normalized;
    }
}