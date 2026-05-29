
<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- ================= HEAD SECTION ================= -->
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="css/register-page-style.css" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
      rel="stylesheet"
    />
    <title>Register</title>
    <!-- =============== END HEAD SECTION =============== -->
  </head>

  <body>
    <div class="container">
      <!-- ================= REGISTER FORM SECTION ================= -->
      <form
        class="form-container"
        action="register_action.php"
        method="POST"
        onsubmit="return validateForm()"
      >
        <h2>Join FriendSpace</h2>

        <!-- ========== EMAIL FIELD ========== -->
        <label for="email" class="register-email">Email</label>
        <input
          type="email"
          id="email"
          name="email"
          placeholder="enter email here"
          class="register-email"
          required
        />
        <!-- Email error message -->
        <div id="email-error" class="error" style="display:none;"><p style="color:Tomato;">Email already exists!</p></div>

        <!-- ========== PASSWORD FIELDS ========== -->
        <label for="password" class="register-password">Password</label>
        <input
          type="password"
          id="password"
          name="password"
          placeholder="enter password here"
          class="register-password"
          required
        />
        <label for="confirm-password" class="register-password">Confirm Password</label>
        <input
          type="password"
          id="confirm-password"
          name="confirm_password"
          placeholder="re-enter password here"
          class="register-password"
          required
        />
        <!-- Password error message -->
        <div id="password-error" class="error" style="display:none;"><p style="color:Tomato;">Passwords do not match!</p></div>

        <!-- ========== NAME FIELDS ========== -->
        <label for="fname" class="register-fname">First name</label>
        <input
          type="text"
          id="fname"
          name="firstname"
          placeholder="first name"
          class="register-fname"
          required
        />
        <label for="lname" class="register-lname">Last name</label>
        <input
          type="text"
          id="lname"
          name="lastname"
          placeholder="last name"
          class="register-lname"
          required
        />

        <!-- ========== BIRTHDATE FIELD ========== -->
        <label for="bday" class="register-bday">Birthdate</label>
        <input
          type="date"
          id="bday"
          name="birthdate"
          placeholder="Birthdate"
          class="register-bday"
          required
        />
        <!-- Birthdate error message -->
        <div id="bday-error" class="error" style="display:none;"><p style="color:Tomato;">You must be at least 18 years old to register.</p></div>

        <!-- ========== GENDER FIELD ========== -->
        <div class="gender-container">
          <label>
            <input type="radio" name="gender" value="male" required />
            Male
          </label>
          <label>
            <input type="radio" name="gender" value="female" required />
            Female
          </label>
        </div>

        <!-- ========== COUNTRY FIELD ========== -->
        <div class="country-container">
          <label for="country">Country</label>
          <select id="country" name="country" required>
            <option value="">Choose a country</option>
            <option value="Philippines">Philippines</option>
            <option value="United States">United States</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="Canada">Canada</option>
            <option value="Australia">Australia</option>
            <option value="Japan">Japan</option>
            <option value="South Korea">South Korea</option>
            <option value="Germany">Germany</option>
            <option value="France">France</option>
            <option value="India">India</option>
          </select>
        </div>

        <!-- ========== FORM BUTTONS ========== -->
        <input type="submit" name="register" value="Register" class="buttons" />
        <input type="reset" value="Reset" class="buttons" />
      </form>
      <!-- =============== END REGISTER FORM SECTION =============== -->

      <!-- ================= JAVASCRIPT SECTION ================= -->
      <script>
        // ========== FORM VALIDATION FUNCTION ========== //
        function validateForm() {
          var password = document.getElementById("password").value;
          var confirmPassword = document.getElementById("confirm-password").value;
          var passError = document.getElementById("password-error");
          var emailError = document.getElementById("email-error");
          var bday = document.getElementById("bday").value;
          var bdayError = document.getElementById("bday-error");

          // Password check
          if (password !== confirmPassword) {
            passError.style.display = "block";
            return false;
          } else {
            passError.style.display = "none";
          }

          // Email check (if already flagged as exists, block submit)
          if (emailError.style.display !== "none") {
            return false;
          }

          // Birthdate check (must be 18+)
          if (bday) {
            var today = new Date();
            var birthDate = new Date(bday);
            var age = today.getFullYear() - birthDate.getFullYear();
            var m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
              age--;
            }
            if (age < 18) {
              bdayError.style.display = "block";
              return false;
            } else {
              bdayError.style.display = "none";
            }
          }

          return true; // allow submission
        }

        // ========== AJAX EMAIL EXISTENCE CHECK ========== //
        document.getElementById("email").addEventListener("blur", function () {
          var email = this.value.trim();
          var emailError = document.getElementById("email-error");

          if (email.length === 0) {
            emailError.style.display = "none";
            return;
          }

          var xhr = new XMLHttpRequest();
          xhr.open("GET", "check_email.php?email=" + encodeURIComponent(email), true);
          xhr.onload = function () {
            if (xhr.status === 200) {
              if (xhr.responseText.trim() === "exists") {
                emailError.style.display = "block";
              } else {
                emailError.style.display = "none";
              }
            }
          };
          xhr.send();
        });
      </script>
      <!-- =============== END JAVASCRIPT SECTION =============== -->
    </div>
  </body>
</html>
