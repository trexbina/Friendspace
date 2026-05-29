<!DOCTYPE html>
<html>
<head>
    <title>Reset Password</title>
</head>
<body>
    <h2>Reset Your Password</h2>
    <form method="POST" action="update_password.php">
        <input type="email" name="email" placeholder="Your Email" required><br>
        <input type="text" name="code" placeholder="Enter Code" required><br>
        <input type="password" name="newpass" placeholder="New Password" required><br>
        <button type="submit">Update Password</button>
    </form>
</body>
</html>
