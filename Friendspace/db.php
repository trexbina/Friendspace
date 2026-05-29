<?php
// Localhost MySQL configuration for XAMPP
$host = "localhost";       // MySQL Hostname (default for XAMPP)
$user = "root";            // MySQL Username (default in XAMPP)
$pass = "";                // MySQL Password (empty by default)
$db   = "friendster";      // Your local database name

// Create connection
$conn = new mysqli($host, $user, $pass, $db);

// Check connection
if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

// Set charset to UTF-8 for special characters
$conn->set_charset('utf8mb4');
?>
