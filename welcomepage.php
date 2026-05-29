<?php
$name = $_GET['name'] ?? '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1.0" />
	<title>Welcome</title>
	<style>
		body { font-family: Arial, sans-serif; margin: 40px; }
		.container { max-width: 600px; margin: 0 auto; text-align: center; }
		h1 { color: #2c3e50; }
		p { color: #34495e; }
		.btn { display: inline-block; margin-top: 20px; padding: 10px 16px; background: #2d89ef; color: #fff; text-decoration: none; border-radius: 4px; }
		.btn:hover { background: #1b69bf; }
	</style>
</head>
<body>
	<div class="container">
		<h1>Thank you for registering<?php echo $name ? ', ' . htmlspecialchars($name) : '';?>!</h1>
		<p>Your account has been created successfully.</p>
		<a class="btn" href="index.php">Continue</a>
	</div>
</body>
</html>


