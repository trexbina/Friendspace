
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="signupstyle.css" />
    <title>Sign Up</title>
    <style>
      .error {
        color: red;
        font-size: 14px;
        margin-top: 5px;
        display: none; /* hidden by default */
      }
    </style>
  </head>

  <body>
    <div class="form-container">
      <h1>Join Friendtser 2.0</h1>
      <form class="form" action="register_action.php" method="POST" onsubmit="return validateForm()">
        
        <!-- EMAIL -->
        <label for="username">Email: </label>
        <input
          type="email"
          id="email"
          name="email"
          placeholder="Example: ysrdnln@form.com"
          required
        />
        <div id="email-error" class="error">Email already exists!</div>
        <br />

        <!-- PASSWORD -->
        <label for="password"> Password: </label>
        <input
          type="password"
          id="password"
          name="password"
          placeholder="enter your password here"
          required
        /><br />

        <!-- CONFIRM PASSWORD -->
        <label for="confirm-password">Confirm Pass:</label>
        <input
          type="password"
          class="confirm-password-input"
          id="confirm-password"
          name="confirm_password"
          placeholder="re-enter your password here"
          required
        />
        <div id="password-error" class="error">Passwords do not match!</div>
        <br />

        <!-- OTHER FIELDS -->
        <label for="fname">First Name:</label>
        <input
          type="text"
          class="firstname"
          id="fname"
          name="firstname"
          placeholder="what's your name?"
          required
        />
        <br />
        <label for="lname">Last Name:</label>
        <input
          type="text"
          class="lastname"
          id="lname"
          name="lastname"
          placeholder="what's your last name?"
          required
        />
        <br />
        <label for="birthday">Birthday:</label>
        <input
          type="date"
          class="bday"
          id="birthday"
          name="birthdate"
          required
        />
        <br />
        <label for="gender">Gender:</label>
        <select id="gender" name="gender" class="gendertype">
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
        <br />
        <label for="country">Country:</label>
        <select id="country" name="country" class="countrytype">
          <option value="Philippines">Philippines</option>
          <option value="Japan">Japan</option>
          <option value="India">India</option>
          <option value="China">China</option>
        </select>
        <br />
        <input type="submit" name="register" value="Submit" class="submit1" />
        <input type="reset" value="Reset" class="reset1" />
      </form>
    </div>

    <script>
      // Validate form before submit
      function validateForm() {
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirm-password").value;
        const passError = document.getElementById("password-error");
        const emailError = document.getElementById("email-error");

        // Password check
        if (password !== confirmPassword) {
          passError.style.display = "block";
          return false;
        } else {
          passError.style.display = "none";
        }

        // Email check (if already flagged as exists, block submit)
        if (emailError.style.display === "block") {
          return false;
        }

        return true; // allow submission
      }

      // AJAX check for email existence
      document.getElementById("email").addEventListener("blur", function () {
        const email = this.value.trim();
        const emailError = document.getElementById("email-error");

        if (email.length === 0) {
          emailError.style.display = "none";
          return;
        }

        const xhr = new XMLHttpRequest();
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
  </body>
</html>

