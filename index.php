
<!-- ========================= -->
<!-- FriendSpace Landing Page  -->
<!-- ========================= -->

<!-- 
  Developer: Patrick Jake Bina, Yosra Dianalan
  CoDeveloper: JP Rivera, Ronie Esconar
  Date: September 2025 - November 2025
  Project: Friendster 2.0
  Type: Social Media
-->

<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- ================= HEAD SECTION ================= -->
    <meta name="patrickJakeBina" content="Your Name">
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="css/index-style.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title>FriendSpace</title>
    <!-- =============== END HEAD SECTION =============== -->
  </head>

  <body>
    <!-- ========== Main Container ========== -->
    <div class="box-container">
      <!-- ===== Title & Branding Section ===== -->
      <div class="title-welcome">Welcome to..</div>
      <div class="title-friendster">FriendSpace</div>
      <div class="no-account-text">Don't have an account yet?</div>

      <!-- ===== Register Button ===== -->
      <a href="register-page.php">
        <button class="register-btn">Register</button>
      </a>

      <!-- ===== Smiley Logo ===== -->
      <div>
        <a href="*">
          <img
            src="images/smiley.png"
            alt="smileyface"
            width="100"
            class="smiley-logo"
          />
        </a>
      </div>

      <!-- ===== Login Form Section ===== -->
      <div class="login-input">
        <form id="loginForm" action="login_action.php" method="POST">
          <label   for="email" class="login-label">Email</label>
          <input
            type="email"
            id="email"
            name="email"
            placeholder="type email here"
            class="login-email-input"
            required
          />
          <label for="password" class="login-label">Password</label>
          <!-- Error message display -->
          <span id="login-error" style="color:red; margin-right:10px;"></span>
          <input
            type="password"
            id="password"
            name="password"
            placeholder="type password here"
            class="login-password-input"
            required
          />
          <input type="checkbox" class="remember-me-checkbox" />
          <label class="remember-me-label">Remember me</label>
          <a href="forgot-pass.html" class="forgot-password">Forgot password?</a>
          <br />
          <button type="submit" class="login-btn">Login</button>
        </form>

        <!-- ===== JAVASCRIPT SECTION ===== -->
        <!-- ===== Login AJAX Script ===== -->
        
        <script>
          document.getElementById('loginForm').addEventListener('submit', function(e) {
            e.preventDefault();
            var form = e.target;
            var formData = new FormData(form);
            var errorSpan = document.getElementById('login-error');
            errorSpan.textContent = '';
            fetch('login_action.php', {
              method: 'POST',
              body: formData
            })
            .then(response => response.json())
            .then(data => {
              if (data.success && data.redirect) {
                window.location.href = data.redirect;
              } else {
                // Error display
                errorSpan.textContent = data.error || 'Login failed';
              }
            })
            .catch(() => {
              errorSpan.textContent = 'Login error';
            });
          });
        </script>
      </div>
    </div>

    <!-- ========== Description Section ========== -->
    <!-- 3 descriptions: Connect, Share, Discover -->
    <div class="description">
      <div class="desc-text">Connect with friends</div>
      <div class="desc-text">Share your moments</div>
      <div class="desc-text">Discover new connections</div>
    </div>

    <!-- ========== Images Section ========== -->
    <div class="image-container">
      <img
        src="images/image1.jpg"
        alt="connectwithfriends"
        width="300"
        class="desc-images"
      />
      <img
        src="images/image2.jpg"
        alt="connectwithfriends"
        width="300"
        class="desc-images"
      />
      <img
        src="images/image3.jpg"
        alt="connectwithfriends"
        width="300"
        class="desc-images"
      />
    </div>
  </body>
</html>
