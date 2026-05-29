<?php
include 'db.php';

if ($_SERVER["REQUEST_METHOD"] === "POST" && isset($_POST["register"])) {
	$email      = trim($_POST["email"] ?? '');
	$password   = $_POST["password"] ?? '';
	$confirm    = $_POST["confirm_password"] ?? '';
	$firstname  = trim($_POST["firstname"] ?? '');
	$lastname   = trim($_POST["lastname"] ?? '');
	$birthdate  = $_POST["birthdate"] ?? null;
	$genderRaw  = $_POST["gender"] ?? null;
	$gender     = null;
	if ($genderRaw !== null) {
		$g = strtolower(trim($genderRaw));
		if ($g === 'male' || $g === 'm') {
			$gender = 'male';
		} elseif ($g === 'female' || $g === 'f') {
			$gender = 'female';
		} else {
			$gender = $g; // pass-through for other schemas
		}
	}
	$country    = trim($_POST["country"] ?? '');

	if ($password !== $confirm) {
		die("Passwords do not match");
	}

	if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
		die("Invalid email address");
	}

	$password_hash = password_hash($password, PASSWORD_DEFAULT);

	// Detect actual column names in `users` table and map accordingly
	$columnsInDb = [];
	$resCols = $conn->query("SHOW COLUMNS FROM users");
	if ($resCols) {
		while ($row = $resCols->fetch_assoc()) {
			$columnsInDb[strtolower($row['Field'])] = true;
		}
	}

	$insertColumns = [];
	$placeholders = [];
	$params = [];
	$types = '';

	// Always-expected fields
	if (isset($columnsInDb['email'])) {
		$insertColumns[] = 'email';
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $email;
	}
	if (isset($columnsInDb['password_hash'])) {
		$insertColumns[] = 'password_hash';
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $password_hash;
	}

	// Name mapping
	$hasFirstname = isset($columnsInDb['firstname']) || isset($columnsInDb['first_name']) || isset($columnsInDb['fname']);
	$hasLastname  = isset($columnsInDb['lastname'])  || isset($columnsInDb['last_name'])  || isset($columnsInDb['lname']);
	$hasName      = isset($columnsInDb['name']);
	$fullName     = trim($firstname . ' ' . $lastname);

	if ($hasFirstname) {
		$col = isset($columnsInDb['firstname']) ? 'firstname' : (isset($columnsInDb['first_name']) ? 'first_name' : 'fname');
		$insertColumns[] = $col;
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $firstname;
	}
	if ($hasLastname) {
		$col = isset($columnsInDb['lastname']) ? 'lastname' : (isset($columnsInDb['last_name']) ? 'last_name' : 'lname');
		$insertColumns[] = $col;
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $lastname;
	}
	// Always set `name` if the column exists, regardless of firstname/lastname presence
	if ($hasName) {
		$insertColumns[] = 'name';
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $fullName;
	}

	// Gender mapping
	if (isset($columnsInDb['gender']) || isset($columnsInDb['sex'])) {
		$genderCol = isset($columnsInDb['gender']) ? 'gender' : 'sex';
		$insertColumns[] = $genderCol;
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $gender;
	}

	// Optional fields
	if (isset($columnsInDb['birthdate'])) {
		$insertColumns[] = 'birthdate';
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $birthdate;
	}
	if (isset($columnsInDb['country'])) {
		$insertColumns[] = 'country';
		$placeholders[] = '?';
		$types .= 's';
		$params[] = $country;
	}

	// created_at if exists: use NOW() (no placeholder)
	$includeCreatedAt = isset($columnsInDb['created_at']);
	if ($includeCreatedAt) {
		$insertColumns[] = 'created_at';
	}

	if (empty($insertColumns)) {
		die('No matching columns found in users table.');
	}

	$sql = 'INSERT INTO users (' . implode(', ', $insertColumns) . ') VALUES (';
	$sql .= implode(', ', $placeholders);
	if ($includeCreatedAt) {
		// Append NOW() without placeholder at the end
		$sql .= (count($placeholders) ? ', ' : '') . 'NOW()';
	}
	$sql .= ')';

	$stmt = $conn->prepare($sql);
	if (!$stmt) {
		die('Prepare failed: ' . $conn->error);
	}

	if (!empty($params)) {
		$stmt->bind_param($types, ...$params);
	}

	if ($stmt->execute()) {
		// On success, redirect to welcome page with user's full name if available
		header("Location: welcomepage.php?name=" . urlencode($fullName ?: $firstname));
		exit;
	} else {
		die("Error: " . $stmt->error);
	}
}

die("Invalid request");
?>
