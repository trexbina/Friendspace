<?php
class UserBio {
    public $user_id;
    public $user_name;
    public $user_email;
    public $user_gender;
    public $user_birthdate;
    public $user_country;
    public $user_photo; // profile picture
    public $user_cover_photo; // cover photo
    public $custom_bios = []; // array of ['label' => ..., 'value' => ...]

    public function __construct($session, $conn = null) {
        $this->user_id = $session['user_id'] ?? null;
        $this->user_name = $session['user_name'] ?? 'Unknown';
        $this->user_email = $session['user_email'] ?? '';
        $this->user_gender = $session['user_gender'] ?? 'Not set';
        $this->user_birthdate = $session['user_birthdate'] ?? 'Not set';
        $this->user_country = $session['user_country'] ?? 'Not set';

    // ✅ Default photos
        $this->user_photo = 'uploads/profile_photos/default-profile-pic.png';
    $this->user_cover_photo = 'uploads/cover_photos/default-cover.jpg';

        // ✅ If database connection exists, try to fetch real profile photo and bio
        if ($conn && $this->user_id) {
            $stmt = $conn->prepare("SELECT profile_pic, cover_photo, bio FROM users WHERE user_id = ?");
            $stmt->bind_param("i", $this->user_id);
            $stmt->execute();
            $result = $stmt->get_result();
            if ($row = $result->fetch_assoc()) {
                if (!empty($row['profile_pic'])) {
                    $this->user_photo = 'uploads/profile_photos/' . $row['profile_pic'];
                }
                if (!empty($row['cover_photo'])) {
                    $this->user_cover_photo = 'uploads/cover_photos/' . $row['cover_photo'];
                }
                // Load custom bios from JSON if available
                if (!empty($row['bio'])) {
                    $decoded = json_decode($row['bio'], true);
                    if (is_array($decoded)) {
                        // sanitize minimal
                        $this->custom_bios = array_map(function($item) {
                            return [
                                'label' => isset($item['label']) ? (string)$item['label'] : 'Custom Bio:',
                                'value' => isset($item['value']) ? (string)$item['value'] : ''
                            ];
                        }, $decoded);
                    }
                }
            }
            $stmt->close();
        }

        // ✅ Default custom bios if none present
        if (empty($this->custom_bios)) {
            $this->custom_bios = [
                ['label' => 'Custom Bio:', 'value' => 'What are your hobbies?'],
                ['label' => 'Custom Bio:', 'value' => "What's your fave food?"],
                ['label' => 'Custom Bio:', 'value' => "Who's your fave artist?"],
                ['label' => 'Custom Bio:', 'value' => 'Where do you go to relax?']
            ];
        }
    }

    public static function fromSession($conn = null) {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        if (!isset($_SESSION['user_id'])) {
            header('Location: ../index.php');
            exit();
        }

        return new self($_SESSION, $conn);
    }
}
?>
