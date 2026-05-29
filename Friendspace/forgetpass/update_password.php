<?php
include 'db.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = $_POST['email'];
    $code = $_POST['code'];
    $newpass = password_hash($_POST['newpass'], PASSWORD_DEFAULT);

    // Check code
    $stmt = $conn->prepare("SELECT reset_code FROM users WHERE email=?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result->fetch_assoc();

    if ($user && $user['reset_code'] == $code) {
        // Update password and clear code
        $stmt = $conn->prepare("UPDATE users SET password_hash=?, reset_code=NULL WHERE email=?");
        $stmt->bind_param("ss", $newpass, $email);
        $stmt->execute();
        echo "✅ Password updated successfully!";
    } else {
        echo "❌ Invalid or expired reset code.";
    }
}
?>
