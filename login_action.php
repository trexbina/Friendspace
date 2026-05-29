<?php
session_start();
include 'db.php'; // make sure db.php contains the $conn connection

header('Content-Type: application/json; charset=utf-8');

$response = ['success' => false, 'error' => 'Invalid request'];

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    echo json_encode($response);
    exit;
}

$email = trim($_POST["email"] ?? '');
$password = $_POST["password"] ?? '';

if (empty($email) || empty($password)) {
    $response['error'] = 'Email and password are required';
    echo json_encode($response);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $response['error'] = 'Invalid email address';
    echo json_encode($response);
    exit;
}

// Prepare the SQL statement
$stmt = $conn->prepare("SELECT user_id, email, password_hash, firstname, lastname, gender, birthdate, country, role 
                        FROM users WHERE email = ?");
if (!$stmt) {
    $response['error'] = 'Database error: ' . $conn->error;
    echo json_encode($response);
    exit;
}

$stmt->bind_param("s", $email);
$stmt->execute();
$result = $stmt->get_result();

if ($user = $result->fetch_assoc()) {
    if (password_verify($password, $user['password_hash'])) {
        $_SESSION['user_id'] = $user['user_id'];
        $_SESSION['user_email'] = $user['email'];
        $_SESSION['user_name'] = trim($user['firstname'] . ' ' . $user['lastname']);
    $_SESSION['user_gender'] = $user['gender'] ?? '';
    $_SESSION['user_birthdate'] = $user['birthdate'] ?? '';
    $_SESSION['user_country'] = $user['country'] ?? '';
    $_SESSION['role'] = $user['role'] ?? 'user';
    $response = ['success' => true, 'redirect' => 'dashboard.php', 'role' => $_SESSION['role']];
    } else {
        $response['error'] = 'Invalid email or password';
    }
} else {
    $response['error'] = 'No account found with that email';
}

echo json_encode($response);

$stmt->close();
$conn->close();
