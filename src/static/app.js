document.addEventListener("DOMContentLoaded", () => {
  const TEACHER_TOKEN_KEY = "teacherAuthToken";

  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const teacherOnlyNote = document.getElementById("teacher-only-note");
  const userIconBtn = document.getElementById("user-icon-btn");
  const userDropdown = document.getElementById("user-dropdown");
  const authStatusText = document.getElementById("auth-status-text");
  const authActionBtn = document.getElementById("auth-action-btn");
  const loginModal = document.getElementById("login-modal");
  const loginForm = document.getElementById("login-form");
  const cancelLoginBtn = document.getElementById("cancel-login-btn");
  const usernameInput = document.getElementById("teacher-username");
  const passwordInput = document.getElementById("teacher-password");

  let teacherToken = localStorage.getItem(TEACHER_TOKEN_KEY) || "";
  let teacherUsername = "";

  function showMessage(text, type) {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");

    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function setAuthUI() {
    const isTeacherLoggedIn = Boolean(teacherToken);

    if (isTeacherLoggedIn) {
      authStatusText.textContent = `Teacher: ${teacherUsername}`;
      authActionBtn.textContent = "Logout";
      signupForm.classList.remove("hidden");
      teacherOnlyNote.classList.add("hidden");
    } else {
      authStatusText.textContent = "Student View";
      authActionBtn.textContent = "Login as Teacher";
      signupForm.classList.add("hidden");
      teacherOnlyNote.classList.remove("hidden");
    }
  }

  function getAuthHeaders() {
    if (!teacherToken) {
      return {};
    }

    return {
      "x-teacher-token": teacherToken,
    };
  }

  async function checkAuthStatus() {
    if (!teacherToken) {
      setAuthUI();
      return;
    }

    try {
      const response = await fetch("/auth/status", {
        headers: getAuthHeaders(),
      });
      const result = await response.json();

      if (result.authenticated) {
        teacherUsername = result.username || "teacher";
      } else {
        teacherToken = "";
        teacherUsername = "";
        localStorage.removeItem(TEACHER_TOKEN_KEY);
      }
    } catch (error) {
      teacherToken = "";
      teacherUsername = "";
      localStorage.removeItem(TEACHER_TOKEN_KEY);
      console.error("Error checking auth status:", error);
    }

    setAuthUI();
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();
      const isTeacherLoggedIn = Boolean(teacherToken);

      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Clear loading message
      activitiesList.innerHTML = "";

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;

        // Create participants HTML with delete icons instead of bullet points
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span>${
                        isTeacherLoggedIn
                          ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>`
                          : ""
                      }</li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      // Add event listeners to delete buttons
      if (isTeacherLoggedIn) {
        document.querySelectorAll(".delete-btn").forEach((button) => {
          button.addEventListener("click", handleUnregister);
        });
      }
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle unregister functionality
  async function handleUnregister(event) {
    if (!teacherToken) {
      showMessage("Teacher login required.", "error");
      return;
    }

    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!teacherToken) {
      showMessage("Teacher login required.", "error");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  userIconBtn.addEventListener("click", () => {
    userDropdown.classList.toggle("hidden");
  });

  cancelLoginBtn.addEventListener("click", () => {
    loginModal.classList.add("hidden");
    loginForm.reset();
  });

  authActionBtn.addEventListener("click", async () => {
    userDropdown.classList.add("hidden");

    if (teacherToken) {
      try {
        await fetch("/auth/logout", {
          method: "POST",
          headers: getAuthHeaders(),
        });
      } catch (error) {
        console.error("Error logging out:", error);
      }

      teacherToken = "";
      teacherUsername = "";
      localStorage.removeItem(TEACHER_TOKEN_KEY);
      setAuthUI();
      fetchActivities();
      showMessage("Logged out successfully.", "info");
      return;
    }

    loginModal.classList.remove("hidden");
    usernameInput.focus();
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        showMessage(result.detail || "Login failed", "error");
        return;
      }

      teacherToken = result.token;
      teacherUsername = result.username;
      localStorage.setItem(TEACHER_TOKEN_KEY, teacherToken);
      loginModal.classList.add("hidden");
      loginForm.reset();
      setAuthUI();
      fetchActivities();
      showMessage(`Welcome, ${teacherUsername}.`, "success");
    } catch (error) {
      showMessage("Login failed. Please try again.", "error");
      console.error("Error logging in:", error);
    }
  });

  document.addEventListener("click", (event) => {
    if (!userIconBtn.contains(event.target) && !userDropdown.contains(event.target)) {
      userDropdown.classList.add("hidden");
    }

    if (event.target === loginModal) {
      loginModal.classList.add("hidden");
    }
  });

  // Initialize app
  checkAuthStatus().then(fetchActivities);
});
