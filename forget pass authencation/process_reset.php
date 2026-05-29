<?php
include 'db.php';
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require 'phpmailer/Exception.php';
require 'phpmailer/PHPMailer.php';
require 'phpmailer/SMTP.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = $_POST['email'];

    // Debug: Check DB connection
    if (!$conn) {
        echo "❌ Database connection failed.";
        exit;
    }

    // Check if user exists
    $stmt = $conn->prepare("SELECT * FROM users WHERE email=?");
    if (!$stmt) {
        echo "❌ Prepare failed: " . $conn->error;
        exit;
    }
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();
    if ($result->num_rows === 0) {
        echo "Email not found.";
        exit;
    }

    $code = rand(100000, 999999);

    // Save code in database
    $stmt = $conn->prepare("UPDATE users SET reset_code=? WHERE email=?");
    if (!$stmt) {
        echo "❌ Prepare failed (update): " . $conn->error;
        exit;
    }
    $stmt->bind_param("ss", $code, $email);
    if (!$stmt->execute()) {
        echo "❌ Failed to update reset code: " . $stmt->error;
        exit;
    }

    $mail = new PHPMailer(true);
    try {
        $mail->isSMTP();
        $mail->Host       = 'smtp.elasticemail.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = 'trexbina3@gmail.com';
        $mail->Password   = '763C4494144D8EC182AD86A4C71C0BC9993B';
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = 587;

        $mail->setFrom('trexbina3@gmail.com', 'Friendster Support');
        $mail->addAddress($email);

        $mail->isHTML(true);
        $mail->Subject = 'Your Password Reset Code';
        $mail->Body    = "Your password reset code is: <b>$code</b>";

        $mail->SMTPDebug = 2;
        $mail->Debugoutput = 'html';

        $mail->send();
        echo "✅ Reset code sent to your email!";
    } catch (Exception $e) {
        echo "❌ Message could not be sent. Error: {$mail->ErrorInfo}";
    }
}
?>
