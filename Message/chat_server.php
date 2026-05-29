<?php
// Run with: php chat_server.php
set_time_limit(0);
error_reporting(E_ALL);

require_once __DIR__ . '/../db.php';

class ChatServer
{
    private $address;
    private $port;
    private $serverSocket;
    private $clients = [];
    private $userIndex = [];
    private $db;

    public function __construct(string $address, int $port, mysqli $connection)
    {
        $this->address = $address;
        $this->port = $port;
        $this->db = $connection;
    }

    public function run(): void
    {
        $context = stream_context_create([
            'socket' => [
                'so_reuseaddr' => true,
            ],
        ]);

        $this->serverSocket = @stream_socket_server(
            sprintf('tcp://%s:%d', $this->address, $this->port),
            $errno,
            $errstr,
            STREAM_SERVER_BIND | STREAM_SERVER_LISTEN,
            $context
        );

        if (!$this->serverSocket) {
            throw new RuntimeException("Unable to start WebSocket server: {$errstr} ({$errno})");
        }

        stream_set_blocking($this->serverSocket, false);
        $this->log(sprintf('Listening on %s:%d', $this->address, $this->port));

        while (true) {
            $readSockets = [$this->serverSocket];
            foreach ($this->clients as $client) {
                $readSockets[] = $client['socket'];
            }

            $write = null;
            $except = null;

            if (@stream_select($readSockets, $write, $except, 1) === false) {
                continue;
            }

            foreach ($readSockets as $socket) {
                if ($socket === $this->serverSocket) {
                    $this->acceptConnection();
                } else {
                    $clientId = (int)$socket;
                    $this->readFromClient($clientId);
                }
            }
        }
    }

    private function acceptConnection(): void
    {
        $socket = @stream_socket_accept($this->serverSocket, 0);
        if (!$socket) {
            return;
        }

        stream_set_blocking($socket, false);
        $clientId = (int)$socket;
        $this->clients[$clientId] = [
            'socket' => $socket,
            'handshaked' => false,
            'buffer' => '',
            'user_id' => null,
            'user' => null,
            'token' => null,
        ];
    }

    private function readFromClient(int $clientId): void
    {
        if (!isset($this->clients[$clientId])) {
            return;
        }

        $socket = $this->clients[$clientId]['socket'];
        $chunk = @fread($socket, 8192);

        if ($chunk === '' || $chunk === false) {
            $this->disconnect($clientId);
            return;
        }

        if (!$this->clients[$clientId]['handshaked']) {
            $this->handleHandshake($clientId, $chunk);
            return;
        }

        $this->clients[$clientId]['buffer'] .= $chunk;
        while (true) {
            $frame = $this->extractFrame($this->clients[$clientId]['buffer']);
            if ($frame === null) {
                break;
            }
            if ($frame === false) {
                $this->disconnect($clientId);
                return;
            }

            switch ($frame['opcode']) {
                case 0x1: // text
                    $this->processPayload($clientId, $frame['payload']);
                    break;
                case 0x8: // close
                    $this->disconnect($clientId);
                    return;
                case 0x9: // ping
                    $this->sendControlFrame($clientId, 0xA, $frame['payload']);
                    break;
                case 0xA: // pong
                    break;
                default:
                    break;
            }
        }
    }

    private function handleHandshake(int $clientId, string $data): void
    {
        $socket = $this->clients[$clientId]['socket'];

        if (!preg_match('#Sec-WebSocket-Key:\s*(.+)$#mUi', $data, $matches)) {
            $this->disconnect($clientId);
            return;
        }
        $key = trim($matches[1]);

        if (!preg_match('#GET\s+([^\s]+)#', $data, $pathMatch)) {
            $this->disconnect($clientId);
            return;
        }

        $path = $pathMatch[1];
        $query = parse_url($path, PHP_URL_QUERY) ?? '';
        parse_str($query, $params);
        $token = $params['token'] ?? null;
        if (!$token) {
            $this->disconnect($clientId);
            return;
        }

        $userId = $this->authenticateToken($token);
        if (!$userId) {
            $this->disconnect($clientId);
            return;
        }

        $accept = base64_encode(pack('H*', sha1($key . '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')));
        $response = "HTTP/1.1 101 Switching Protocols\r\n" .
            "Upgrade: websocket\r\n" .
            "Connection: Upgrade\r\n" .
            "Sec-WebSocket-Accept: {$accept}\r\n\r\n";
        fwrite($socket, $response);

        $this->clients[$clientId]['handshaked'] = true;
        $this->clients[$clientId]['token'] = $token;
        $this->clients[$clientId]['user_id'] = $userId;
        $this->clients[$clientId]['user'] = $this->fetchUserProfile($userId);

        $this->userIndex[$userId][$clientId] = $clientId;

        $this->sendMessage($clientId, [
            'type' => 'ready',
            'userId' => $userId,
        ]);
        $this->log(sprintf('User %d connected (client %d)', $userId, $clientId));
    }

    private function authenticateToken(string $token): ?int
    {
        $sanitized = preg_replace('/[^a-zA-Z0-9,-]/', '', $token);
        if (!$sanitized) {
            return null;
        }

        $savePath = session_save_path();
        if (!$savePath) {
            $savePath = sys_get_temp_dir();
        }

        $sessionFile = rtrim($savePath, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'sess_' . $sanitized;
        if (!is_readable($sessionFile)) {
            return null;
        }

        $contents = file_get_contents($sessionFile);
        if ($contents === false || $contents === '') {
            return null;
        }

        $sessionData = $this->decodeSessionData($contents);
        $userId = $sessionData['user_id'] ?? null;

        return $userId ? (int)$userId : null;
    }

    private function decodeSessionData(string $data): array
    {
        $handler = ini_get('session.serialize_handler');
        switch ($handler) {
            case 'php':
                return $this->decodePhpSession($data);
            case 'php_binary':
                return $this->decodePhpBinarySession($data);
            default:
                return [];
        }
    }

    private function decodePhpSession(string $data): array
    {
        $result = [];
        $offset = 0;
        $length = strlen($data);

        while ($offset < $length) {
            $pos = strpos($data, '|', $offset);
            if ($pos === false) {
                break;
            }

            $varName = substr($data, $offset, $pos - $offset);
            $offset = $pos + 1;
            $serialized = substr($data, $offset);
            if ($serialized === '') {
                break;
            }

            $value = @unserialize($serialized, ['allowed_classes' => false]);
            if ($value === false && $serialized[0] !== 'b') {
                break;
            }

            $result[$varName] = $value;
            $offset += strlen(serialize($value));
        }

        return $result;
    }

    private function decodePhpBinarySession(string $data): array
    {
        $result = [];
        $offset = 0;
        $length = strlen($data);

        while ($offset < $length) {
            $nameLength = ord($data[$offset]);
            $offset++;
            $varName = substr($data, $offset, $nameLength);
            $offset += $nameLength;

            $serialized = substr($data, $offset);
            if ($serialized === '') {
                break;
            }

            $value = @unserialize($serialized, ['allowed_classes' => false]);
            if ($value === false && $serialized[0] !== 'b') {
                break;
            }

            $result[$varName] = $value;
            $offset += strlen(serialize($value));
        }

        return $result;
    }

    private function extractFrame(string &$buffer): array|false|null
    {
        $length = strlen($buffer);
        if ($length < 2) {
            return null;
        }

        $byte1 = ord($buffer[0]);
        $byte2 = ord($buffer[1]);

        $opcode = $byte1 & 0x0F;
        $masked = ($byte2 & 0x80) === 0x80;
        $payloadLen = $byte2 & 0x7F;

        $offset = 2;
        if ($payloadLen === 126) {
            if ($length < 4) {
                return null;
            }
            $payloadLen = unpack('n', substr($buffer, 2, 2))[1];
            $offset = 4;
        } elseif ($payloadLen === 127) {
            if ($length < 10) {
                return null;
            }
            $data = unpack('N2', substr($buffer, 2, 8));
            $payloadLen = ($data[1] << 32) | $data[2];
            $offset = 10;
        }

        if (!$masked) {
            return false;
        }

        if ($length < $offset + 4 + $payloadLen) {
            return null;
        }

        $mask = substr($buffer, $offset, 4);
        $payloadData = substr($buffer, $offset + 4, $payloadLen);
        $buffer = substr($buffer, $offset + 4 + $payloadLen);

        $unmasked = '';
        for ($i = 0; $i < $payloadLen; $i++) {
            $unmasked .= $payloadData[$i] ^ $mask[$i % 4];
        }

        return [
            'opcode' => $opcode,
            'payload' => $unmasked,
        ];
    }

    private function sendControlFrame(int $clientId, int $opcode, string $payload = ''): void
    {
        $frame = $this->encodeFrame($payload, $opcode);
        $this->writeToClient($clientId, $frame);
    }

    private function processPayload(int $clientId, string $payload): void
    {
        $data = json_decode($payload, true);
        if (!is_array($data)) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Invalid payload.',
            ]);
            return;
        }

        $userId = $this->clients[$clientId]['user_id'];
        if (!$userId) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Unauthenticated.',
            ]);
            return;
        }

        $type = $data['type'] ?? '';
        switch ($type) {
            case 'sendMessage':
                $this->handleSendMessage($clientId, $userId, $data);
                break;
            case 'markAsRead':
                $this->handleMarkAsRead($clientId, $userId, $data);
                break;
            case 'ping':
                $this->sendMessage($clientId, ['type' => 'pong']);
                break;
            default:
                $this->sendMessage($clientId, [
                    'type' => 'error',
                    'error' => 'Unknown message type.',
                ]);
                break;
        }
    }

    private function handleSendMessage(int $clientId, int $senderId, array $payload): void
    {
        $receiverId = isset($payload['receiver_id']) ? (int)$payload['receiver_id'] : null;
        $text = isset($payload['message_text']) ? trim((string)$payload['message_text']) : '';
        $imagePath = isset($payload['image_path']) ? trim((string)$payload['image_path']) : null;
        $tempId = $payload['temp_id'] ?? null;

        if (!$receiverId || ($text === '' && !$imagePath)) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Message must include text or an image.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        if ($senderId === $receiverId) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Cannot send messages to yourself.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        if ($imagePath !== null && $imagePath !== '' && !str_starts_with($imagePath, 'uploads/chat/')) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Invalid image reference.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        $messageText = $text !== '' ? $text : '';
        $imageValue = $imagePath !== null && $imagePath !== '' ? $imagePath : null;

        $insert = $this->db->prepare('INSERT INTO messages (sender_id, receiver_id, message_text, image_path, is_read, created_at) VALUES (?, ?, ?, ?, 0, NOW())');
        if (!$insert) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Database error while sending message.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        $insert->bind_param('iiss', $senderId, $receiverId, $messageText, $imageValue);
        if (!$insert->execute()) {
            $insert->close();
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Failed to send message.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        $messageId = $insert->insert_id;
        $insert->close();

        $messageRow = $this->fetchMessage($messageId);
        if (!$messageRow) {
            $this->sendMessage($clientId, [
                'type' => 'error',
                'error' => 'Unable to retrieve sent message.',
                'temp_id' => $tempId,
            ]);
            return;
        }

        $senderProfile = $this->clients[$clientId]['user'];
        $receiverProfile = $this->fetchUserProfile($receiverId);

        $messagePayload = [
            'type' => 'message',
            'temp_id' => $tempId,
            'message' => [
                'message_id' => (int)$messageRow['message_id'],
                'sender_id' => (int)$messageRow['sender_id'],
                'receiver_id' => (int)$messageRow['receiver_id'],
                'message_text' => $messageRow['message_text'] ?? '',
                'image_path' => $messageRow['image_path_public'] ?? null,
                'is_read' => (int)$messageRow['is_read'],
                'created_at' => $messageRow['created_at_iso'],
                'sender_name' => $senderProfile['full_name'] ?? 'Friendster User',
                'sender_avatar' => $senderProfile['profile_pic'] ?? null,
                'recipient_name' => $receiverProfile['full_name'] ?? 'Friendster User',
                'recipient_avatar' => $receiverProfile['profile_pic'] ?? null,
            ],
        ];

        $this->broadcastToUser($senderId, $messagePayload);

        $messagePayload['temp_id'] = null;
        $messagePayload['message']['sender_name'] = $senderProfile['full_name'] ?? 'Friendster User';
        $messagePayload['message']['sender_avatar'] = $senderProfile['profile_pic'] ?? null;
        $messagePayload['message']['recipient_name'] = $receiverProfile['full_name'] ?? 'Friendster User';
        $messagePayload['message']['recipient_avatar'] = $receiverProfile['profile_pic'] ?? null;
        $this->broadcastToUser($receiverId, $messagePayload);
    }

    private function handleMarkAsRead(int $clientId, int $viewerId, array $payload): void
    {
        $withUser = isset($payload['withUser']) ? (int)$payload['withUser'] : null;
        if (!$withUser) {
            return;
        }

        $ids = [];
        $select = $this->db->prepare('SELECT message_id FROM messages WHERE sender_id = ? AND receiver_id = ? AND is_read = 0');
        if ($select) {
            $select->bind_param('ii', $withUser, $viewerId);
            $select->execute();
            $result = $select->get_result();
            while ($row = $result->fetch_assoc()) {
                $ids[] = (int)$row['message_id'];
            }
            $select->close();
        }

        if (!empty($ids)) {
            $update = $this->db->prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0');
            if ($update) {
                $update->bind_param('ii', $withUser, $viewerId);
                $update->execute();
                $update->close();
            }
        }

        $payload = [
            'type' => 'readReceipt',
            'withUser' => $viewerId,
            'message_ids' => $ids,
        ];

        $this->broadcastToUser($withUser, $payload);
        $this->broadcastToUser($viewerId, $payload);
    }

    private function fetchMessage(int $messageId): ?array
    {
        $stmt = $this->db->prepare('SELECT message_id, sender_id, receiver_id, message_text, image_path, is_read, created_at FROM messages WHERE message_id = ?');
        if (!$stmt) {
            return null;
        }
        $stmt->bind_param('i', $messageId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();
        $stmt->close();
        if (!$row) {
            return null;
        }
        $row['created_at_iso'] = $this->formatIso($row['created_at']);
        $row['image_path_public'] = $row['image_path'] ? '../' . ltrim($row['image_path'], '/') : null;
        return $row;
    }

    private function fetchUserProfile(int $userId): array
    {
        $stmt = $this->db->prepare('SELECT firstname, lastname, profile_pic FROM users WHERE user_id = ?');
        if (!$stmt) {
            return [];
        }
        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();
        $stmt->close();

        if (!$row) {
            return [];
        }

        $fullName = trim(($row['firstname'] ?? '') . ' ' . ($row['lastname'] ?? ''));
        if ($fullName === '') {
            $fullName = 'Friendster User';
        }

        $profile = $row['profile_pic'] ?? '';
        if ($profile) {
            $profile = '../uploads/profile_photos/' . ltrim($profile, '/');
        } else {
            $profile = '../uploads/profile_photos/default-profile-pic.png';
        }

        return [
            'full_name' => $fullName,
            'profile_pic' => $profile,
        ];
    }

    private function broadcastToUser(int $userId, array $payload): void
    {
        if (!isset($this->userIndex[$userId])) {
            return;
        }
        foreach ($this->userIndex[$userId] as $clientId) {
            $this->sendMessage($clientId, $payload);
        }
    }

    private function sendMessage(int $clientId, array $payload): void
    {
        if (!isset($this->clients[$clientId])) {
            return;
        }
        $encoded = $this->encodeFrame(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $this->writeToClient($clientId, $encoded);
    }

    private function encodeFrame(string $payload, int $opcode = 0x1): string
    {
        $payloadLen = strlen($payload);
        $frame = chr(0x80 | ($opcode & 0x0F));

        if ($payloadLen <= 125) {
            $frame .= chr($payloadLen);
        } elseif ($payloadLen <= 65535) {
            $frame .= chr(126) . pack('n', $payloadLen);
        } else {
            $frame .= chr(127) . pack('N2', ($payloadLen & 0xFFFFFFFF00000000) >> 32, $payloadLen & 0xFFFFFFFF);
        }

        return $frame . $payload;
    }

    private function writeToClient(int $clientId, string $data): void
    {
        if (!isset($this->clients[$clientId])) {
            return;
        }
        $socket = $this->clients[$clientId]['socket'];
        @fwrite($socket, $data);
    }

    private function disconnect(int $clientId): void
    {
        if (!isset($this->clients[$clientId])) {
            return;
        }

        $userId = $this->clients[$clientId]['user_id'];
        if ($userId !== null) {
            $userKey = (int)$userId;
            if ($userKey !== 0 && isset($this->userIndex[$userKey][$clientId])) {
                unset($this->userIndex[$userKey][$clientId]);
                if (empty($this->userIndex[$userKey])) {
                    unset($this->userIndex[$userKey]);
                }
            }
        }

        $socket = $this->clients[$clientId]['socket'];
        @fclose($socket);
        unset($this->clients[$clientId]);
        $this->log(sprintf('Client %d disconnected', $clientId));
    }

    private function formatIso(?string $value): ?string
    {
        if (!$value) {
            return null;
        }
        try {
            $date = new DateTimeImmutable($value);
            return $date->format(DateTimeInterface::ATOM);
        } catch (Exception $e) {
            return $value;
        }
    }

    private function log(string $message): void
    {
        $timestamp = date('Y-m-d H:i:s');
        echo "[{$timestamp}] {$message}" . PHP_EOL;
    }
}

$address = '0.0.0.0';
$port = 8080;

$server = new ChatServer($address, $port, $conn);
$server->run();
