import fetchModel from "/lib/fetchModelData.js";

const state = {
  currentUser: null,
  users: [],
  photos: [],
  posts: [],
};

const appView = document.getElementById("appView");
const usersList = document.getElementById("usersList");
const toolbarMessage = document.getElementById("toolbarMessage");
const postsBtn = document.getElementById("postsBtn");
const addPostBtn = document.getElementById("addPostBtn");
const addPhotoBtn = document.getElementById("addPhotoBtn");
const logoutBtn = document.getElementById("logoutBtn");

function showMessage(msg) {
  toolbarMessage.textContent = msg;
}

function routeTo(path) {
  window.location.hash = path;
}

function getRoute() {
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) {
    return "/login";
  }
  return hash;
}

function setAuthUI(isLoggedIn) {
  postsBtn.classList.toggle("hidden", !isLoggedIn);
  addPostBtn.classList.toggle("hidden", !isLoggedIn);
  addPhotoBtn.classList.toggle("hidden", !isLoggedIn);
  logoutBtn.classList.toggle("hidden", !isLoggedIn);
  if (!isLoggedIn) {
    usersList.innerHTML = "";
  }
}

async function apiRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const body = options.body;

  if (!(body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = "Request failed";
    try {
      const payload = await response.json();
      errorMessage = payload.error || errorMessage;
    } catch (_err) {
      // Keep fallback error message if response is not JSON.
    }

    const error = new Error(errorMessage);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

function handleUnauthorized(error) {
  if (error && error.status === 401) {
    state.currentUser = null;
    state.users = [];
    state.photos = [];
    state.posts = [];
    setAuthUI(false);
    showMessage("Unauthorized. Please login again.");
    routeTo("/login");
    return true;
  }
  return false;
}

function renderUsers() {
  usersList.innerHTML = "";
  state.users.forEach((user) => {
    const btn = document.createElement("button");
    btn.className = "btn btn-outline";
    btn.textContent = `${user.first_name} ${user.last_name}`;
    btn.addEventListener("click", () => {
      routeTo(`/users/${user._id}`);
    });
    usersList.appendChild(btn);
  });
}

function getUserById(id) {
  return state.users.find((user) => user._id === id) || null;
}

function getDisplayName(user) {
  if (!user) {
    return "Unknown";
  }
  return `${user.first_name} ${user.last_name}`;
}

function renderLoginRegister(message = "") {
  showMessage("Please login to continue");
  appView.innerHTML = `
    <h2>Login / Register</h2>
    <p class="notice">${message}</p>
    <div class="form-grid">
      <div>
        <h3>Login</h3>
        <form id="loginForm">
          <input name="login_name" placeholder="Login name" required />
          <input type="password" name="password" placeholder="Password" required />
          <div style="margin-top:10px;">
            <button class="btn btn-primary" type="submit">Login</button>
          </div>
        </form>
      </div>
      <div>
        <h3>Register</h3>
        <form id="registerForm">
          <input name="first_name" placeholder="First name" required />
          <input name="last_name" placeholder="Last name" required />
          <input name="location" placeholder="Location" required />
          <input name="occupation" placeholder="Occupation" required />
          <textarea name="description" placeholder="Description" required></textarea>
          <input name="login_name" placeholder="Login name" required />
          <input type="password" name="password" placeholder="Password" required />
          <input type="password" name="confirm_password" placeholder="Confirm password" required />
          <div style="margin-top:10px;">
            <button class="btn btn-primary" type="submit">Register</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());

    try {
      const data = await apiRequest("/admin/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      state.currentUser = data.user;
      await loadUsers();
      routeTo("/posts");
    } catch (error) {
      renderLoginRegister(error.message);
    }
  });

  document.getElementById("registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());

    if (payload.password !== payload.confirm_password) {
      renderLoginRegister("Password confirmation does not match.");
      return;
    }

    delete payload.confirm_password;

    try {
      await apiRequest("/user", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      renderLoginRegister("Register success. You can login now.");
    } catch (error) {
      renderLoginRegister(error.message);
    }
  });
}

async function loadUsers() {
  try {
    state.users = await fetchModel("/user/list");
    renderUsers();
  } catch (error) {
    if (!handleUnauthorized(error)) {
      showMessage(error.message);
    }
  }
}

async function renderPostList() {
  try {
    state.posts = await fetchModel("/posts");
    showMessage("Simple Blog - Post List");
    appView.innerHTML = `
      <h2>Post List</h2>
      <div id="postList"></div>
    `;

    const postListEl = document.getElementById("postList");
    if (!state.posts.length) {
      postListEl.innerHTML = `
        <p>No posts yet.</p>
        <div class="post-actions">
          <button class="btn btn-primary" id="emptyAddPostBtn" type="button">Add New Post</button>
        </div>
      `;
      document.getElementById("emptyAddPostBtn").addEventListener("click", () => routeTo("/posts/new"));
      return;
    }

    state.posts.forEach((post) => {
      const card = document.createElement("article");
      card.className = "post-card";
      card.innerHTML = `
        <h3>${post.title}</h3>
        <p class="meta">By ${getDisplayName(post.author)} - ${new Date(post.created_at).toLocaleString()}</p>
        <p>${post.preview}</p>
        <div class="post-actions">
          <button class="btn btn-outline" type="button" data-post-id="${post._id}">Read Detail</button>
        </div>
      `;
      postListEl.appendChild(card);
    });

    postListEl.querySelectorAll("[data-post-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        routeTo(`/posts/${btn.dataset.postId}`);
      });
    });
  } catch (error) {
    if (!handleUnauthorized(error)) {
      appView.innerHTML = `<p class="notice">${error.message}</p>`;
    }
  }
}

async function renderPostDetail(postId) {
  try {
    const post = await fetchModel(`/posts/${postId}`);
    showMessage(`Post Detail: ${post.title}`);
    appView.innerHTML = `
      <h2>${post.title}</h2>
      <p class="meta">By ${getDisplayName(post.author)} - ${new Date(post.created_at).toLocaleString()}</p>
      <div class="content-block">${post.content}</div>
      <div class="post-actions">
        <button class="btn btn-outline" id="backPostListBtn" type="button">Back To Post List</button>
      </div>
    `;

    document.getElementById("backPostListBtn").addEventListener("click", () => {
      routeTo("/posts");
    });
  } catch (error) {
    if (!handleUnauthorized(error)) {
      appView.innerHTML = `<p class="notice">${error.message}</p>`;
    }
  }
}

function renderNewPostForm(message = "") {
  showMessage(`Add New Post - ${getDisplayName(state.currentUser)}`);
  appView.innerHTML = `
    <h2>Add New Post</h2>
    <p class="notice">${message}</p>
    <form id="newPostForm">
      <input name="title" placeholder="Post title" required />
      <textarea name="content" placeholder="Write your post content..." required></textarea>
      <div class="post-actions">
        <button class="btn btn-primary" type="submit">Publish Post</button>
        <button class="btn btn-outline" type="button" id="cancelPostBtn">Cancel</button>
      </div>
    </form>
  `;

  document.getElementById("cancelPostBtn").addEventListener("click", () => {
    routeTo("/posts");
  });

  document.getElementById("newPostForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());

    try {
      await apiRequest("/posts/new", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      routeTo("/posts");
    } catch (error) {
      if (!handleUnauthorized(error)) {
        renderNewPostForm(error.message);
      }
    }
  });
}

async function renderUserDetail(userId) {
  try {
    const user = await fetchModel(`/user/${userId}`);
    showMessage(`${user.first_name} ${user.last_name}`);
    appView.innerHTML = `
      <h2>User Detail</h2>
      <p><strong>Name:</strong> ${user.first_name} ${user.last_name}</p>
      <p><strong>Location:</strong> ${user.location}</p>
      <p><strong>Occupation:</strong> ${user.occupation}</p>
      <p><strong>Description:</strong> ${user.description}</p>
      <p>
        <a href="#/photos/${user._id}" class="btn btn-secondary" style="display:inline-block; text-decoration:none;">
          View ${user.first_name}'s Photos
        </a>
      </p>
    `;
  } catch (error) {
    if (!handleUnauthorized(error)) {
      appView.innerHTML = `<p class="notice">${error.message}</p>`;
    }
  }
}

async function renderUserPhotos(userId) {
  try {
    const photos = await fetchModel(`/photosOfUser/${userId}`);
    const user = getUserById(userId);
    const ownerName = user ? `${user.first_name} ${user.last_name}` : "Unknown user";
    showMessage(`Photos of ${ownerName}`);

    state.photos = photos;
    appView.innerHTML = `
      <h2>Photos of ${ownerName}</h2>
      <div id="photoList"></div>
    `;

    const photoList = document.getElementById("photoList");
    if (!photos.length) {
      photoList.innerHTML = "<p>No photos yet.</p>";
      return;
    }

    photos.forEach((photo) => {
      const card = document.createElement("article");
      card.className = "photo-card";
      const commentsHTML = (photo.comments || [])
        .map((comment) => {
          const authorLabel = comment.user
            ? `<a href="#/users/${comment.user._id}">${comment.user.first_name} ${comment.user.last_name}</a>`
            : "Unknown";

          return `
            <div class="comment">
              <strong>${authorLabel}:</strong>
              ${comment.comment}
              <div class="meta">${new Date(comment.date_time).toLocaleString()}</div>
            </div>
          `;
        })
        .join("");

      card.innerHTML = `
        <img src="/images/${photo.file_name}" alt="photo" />
        <div class="meta" style="margin:8px 0;">${new Date(photo.date_time).toLocaleString()}</div>
        <h4>Comments</h4>
        <div>${commentsHTML || "<p>No comments.</p>"}</div>
        <form data-photo-id="${photo._id}" class="commentForm" style="margin-top:8px;">
          <input name="comment" placeholder="Write a comment" required />
          <button class="btn btn-primary" type="submit" style="margin-top:8px;">Add Comment</button>
        </form>
      `;

      photoList.appendChild(card);
    });

    document.querySelectorAll(".commentForm").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const photoId = event.currentTarget.dataset.photoId;
        const formData = new FormData(event.currentTarget);
        const comment = (formData.get("comment") || "").toString().trim();
        if (!comment) {
          return;
        }

        try {
          const newComment = await apiRequest(`/commentsOfPhoto/${photoId}`, {
            method: "POST",
            body: JSON.stringify({ comment }),
          });

          const targetPhoto = state.photos.find((photoItem) => photoItem._id === photoId);
          if (targetPhoto) {
            targetPhoto.comments = targetPhoto.comments || [];
            targetPhoto.comments.push(newComment);
          }

          routeHandler();
        } catch (error) {
          if (!handleUnauthorized(error)) {
            alert(error.message);
          }
        }
      });
    });
  } catch (error) {
    if (!handleUnauthorized(error)) {
      appView.innerHTML = `<p class="notice">${error.message}</p>`;
    }
  }
}

function renderUploadView() {
  const userName = state.currentUser
    ? `${state.currentUser.first_name} ${state.currentUser.last_name}`
    : "";
  showMessage(`Add photo ${userName ? `for ${userName}` : ""}`.trim());
  appView.innerHTML = `
    <h2>Add Photo</h2>
    <form id="uploadForm">
      <input type="file" name="photo" accept="image/*" required />
      <div style="margin-top:10px;">
        <button class="btn btn-secondary" type="submit">Upload</button>
      </div>
      <p class="notice" id="uploadNotice"></p>
    </form>
  `;

  document.getElementById("uploadForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      await apiRequest("/photos/new", {
        method: "POST",
        body: formData,
      });

      routeTo(`/photos/${state.currentUser._id}`);
    } catch (error) {
      if (!handleUnauthorized(error)) {
        document.getElementById("uploadNotice").textContent = error.message;
      }
    }
  });
}

async function routeHandler() {
  const route = getRoute();

  if (!state.currentUser && route !== "/login") {
    routeTo("/login");
    return;
  }

  if (!state.currentUser) {
    renderLoginRegister();
    return;
  }

  setAuthUI(true);
  if (!state.users.length) {
    await loadUsers();
  }

  const userDetailMatch = route.match(/^\/users\/([^/]+)$/);
  if (userDetailMatch) {
    await renderUserDetail(userDetailMatch[1]);
    return;
  }

  const photosMatch = route.match(/^\/photos\/([^/]+)$/);
  if (photosMatch) {
    await renderUserPhotos(photosMatch[1]);
    return;
  }

  if (route === "/posts") {
    await renderPostList();
    return;
  }

  if (route === "/posts/new") {
    renderNewPostForm();
    return;
  }

  const postDetailMatch = route.match(/^\/posts\/([^/]+)$/);
  if (postDetailMatch) {
    await renderPostDetail(postDetailMatch[1]);
    return;
  }

  if (route === "/upload") {
    renderUploadView();
    return;
  }

  routeTo("/posts");
}

async function restoreSession() {
  try {
    const data = await apiRequest("/admin/me", { method: "GET" });
    state.currentUser = data.user;
  } catch (error) {
    if (error.status === 401) {
      state.currentUser = null;
      return;
    }
    throw error;
  }
}

async function initializeApp() {
  setAuthUI(false);
  showMessage("Simple Blog App");

  try {
    await restoreSession();
    if (state.currentUser) {
      await loadUsers();
      if (!window.location.hash || getRoute() === "/login") {
        routeTo("/posts");
        return;
      }
    }
  } catch (_error) {
    // Fall through to route handler and show login if needed.
  }

  routeHandler();
}

logoutBtn.addEventListener("click", async () => {
  try {
    await apiRequest("/admin/logout", { method: "POST" });
  } catch (_error) {
    // ignore logout errors
  }

  state.currentUser = null;
  state.users = [];
  state.photos = [];
  state.posts = [];
  setAuthUI(false);
  routeTo("/login");
});

postsBtn.addEventListener("click", () => {
  routeTo("/posts");
});

addPostBtn.addEventListener("click", () => {
  routeTo("/posts/new");
});

addPhotoBtn.addEventListener("click", () => {
  routeTo("/upload");
});

window.addEventListener("hashchange", routeHandler);

initializeApp();
