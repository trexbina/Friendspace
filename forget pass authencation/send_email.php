<?php
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require 'phpmailer/Exception.php';
require 'phpmailer/PHPMailer.php';
require 'phpmailer/SMTP.php';

$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host       = 'smtp.elasticemail.com';
    $mail->SMTPAuth   = true;
    $mail->Username   = 'trexbina3@gmail.com'; // Your Elastic Email verified address
    $mail->Password   = '763C4494144D8EC182AD86A4C71C0BC9993B'; // Your SMTP key
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port       = 587; // ✅ Use 587 for InfinityFree
    //elasticport 2525

    $mail->setFrom('trexbina3@gmail.com', 'Friendster Support');
    $mail->addAddress('useremail@example.com'); // Receiver

    $mail->isHTML(true);
    $mail->Subject = 'Password Reset Code';
    $mail->Body    = 'Your password reset code is <b>123456</b>';

    $mail->send();
    echo 'Message sent successfully';
} catch (Exception $e) {
    echo "Message could not be sent. Error: {$mail->ErrorInfo}";
}
?>
