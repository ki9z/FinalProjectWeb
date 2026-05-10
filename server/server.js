const express = require("express");
const path = require("path");
const session = require("express-session");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const {
  readUsers,
  writeUsers,
  readPhotos,
  writePhotos,
  readPosts,
  writePosts,
} = require("./data/store");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: "final-photo-app-secret",
    resave: false,
    saveUninitialized: false,
  })
);

const imagesDir = path.join(__dirname, "images");
app.use("/images", express.static(imagesDir));

function sanitizeUser(user) {
  return {
    _id: user._id,
    first_name: user.first_name,
    last_name: user.last_name,
    location: user.location,
    description: user.description,
    occupation: user.occupation,
    login_name: user.login_name,
  };
}

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return next();
}

function buildPostSummary(post, users) {
  const author = users.find((user) => user._id === post.author_id);
  const preview = (post.content || "").slice(0, 160);
  return {
    _id: post._id,
    title: post.title,
    preview,
    created_at: post.created_at,
    updated_at: post.updated_at,
    author: author
      ? {
          _id: author._id,
          first_name: author.first_name,
          last_name: author.last_name,
        }
      : null,
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, imagesDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
  },
});

const upload = multer({ storage });
const uploadPhoto = upload.fields([
  { name: "photo", maxCount: 1 },
  { name: "uploadedphoto", maxCount: 1 },
]);

app.post("/user", async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      location,
      description,
      occupation,
      login_name,
      password,
    } = req.body;

    if (
      !first_name ||
      !last_name ||
      !location ||
      !description ||
      !occupation ||
      !login_name ||
      !password
    ) {
      return res.status(400).json({ error: "All fields are required." });
    }

    const users = readUsers();
    const hasLoginName = users.some((u) => u.login_name === login_name.trim());
    if (hasLoginName) {
      return res.status(400).json({ error: "login_name already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = {
      _id: uuidv4(),
      first_name: first_name.trim(),
      last_name: last_name.trim(),
      location: location.trim(),
      description: description.trim(),
      occupation: occupation.trim(),
      login_name: login_name.trim(),
      passwordHash,
    };

    users.push(newUser);
    writeUsers(users);

    return res.status(201).json({ user: sanitizeUser(newUser) });
  } catch (_err) {
    return res.status(500).json({ error: "Could not create user." });
  }
});

app.post("/admin/login", async (req, res) => {
  try {
    const { login_name, password } = req.body;
    if (!login_name || !password) {
      return res.status(400).json({ error: "login_name and password are required." });
    }

    const users = readUsers();
    const user = users.find((u) => u.login_name === login_name.trim());
    if (!user) {
      return res.status(400).json({ error: "Invalid login_name or password." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash || "");
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid login_name or password." });
    }

    req.session.userId = user._id;
    return res.json({ user: sanitizeUser(user) });
  } catch (_err) {
    return res.status(500).json({ error: "Could not login." });
  }
});

app.post("/admin/logout", requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out" });
  });
});

app.get("/admin/me", requireAuth, (req, res) => {
  const users = readUsers();
  const user = users.find((item) => item._id === req.session.userId);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  return res.json({ user: sanitizeUser(user) });
});

app.get("/user/list", requireAuth, (_req, res) => {
  const users = readUsers().map((u) => ({
    _id: u._id,
    first_name: u.first_name,
    last_name: u.last_name,
  }));
  res.json(users);
});

app.get("/user/:id", requireAuth, (req, res) => {
  const users = readUsers();
  const user = users.find((u) => u._id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  return res.json(sanitizeUser(user));
});

app.get("/photosOfUser/:id", requireAuth, (req, res) => {
  const users = readUsers();
  const photos = readPhotos();

  const owner = users.find((u) => u._id === req.params.id);
  if (!owner) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  const result = photos
    .filter((p) => p.user_id === req.params.id)
    .map((photo) => ({
      _id: photo._id,
      user_id: photo.user_id,
      file_name: photo.file_name,
      date_time: photo.date_time,
      comments: (photo.comments || []).map((comment) => {
        const commentUser = users.find((u) => u._id === comment.user_id);
        return {
          _id: comment._id,
          comment: comment.comment,
          date_time: comment.date_time,
          user: commentUser
            ? {
                _id: commentUser._id,
                first_name: commentUser.first_name,
                last_name: commentUser.last_name,
              }
            : null,
        };
      }),
    }));

  return res.json(result);
});

app.post("/commentsOfPhoto/:photo_id", requireAuth, (req, res) => {
  const commentText = (req.body.comment || "").trim();
  if (!commentText) {
    return res.status(400).json({ error: "Comment cannot be empty." });
  }

  const photos = readPhotos();
  const photo = photos.find((p) => p._id === req.params.photo_id);
  if (!photo) {
    return res.status(404).json({ error: "Photo not found." });
  }

  const newComment = {
    _id: uuidv4(),
    user_id: req.session.userId,
    comment: commentText,
    date_time: new Date().toISOString(),
  };

  photo.comments = photo.comments || [];
  photo.comments.push(newComment);
  writePhotos(photos);

  const currentUser = readUsers().find((u) => u._id === req.session.userId);

  return res.status(201).json({
    _id: newComment._id,
    comment: newComment.comment,
    date_time: newComment.date_time,
    user: currentUser
      ? {
          _id: currentUser._id,
          first_name: currentUser.first_name,
          last_name: currentUser.last_name,
        }
      : null,
  });
});

app.post("/photos/new", requireAuth, uploadPhoto, (req, res) => {
  const uploadedFile =
    (req.files && req.files.photo && req.files.photo[0]) ||
    (req.files && req.files.uploadedphoto && req.files.uploadedphoto[0]);

  if (!uploadedFile) {
    return res.status(400).json({ error: "Photo file is required." });
  }

  const photos = readPhotos();
  const newPhoto = {
    _id: uuidv4(),
    user_id: req.session.userId,
    file_name: uploadedFile.filename,
    date_time: new Date().toISOString(),
    comments: [],
  };

  photos.push(newPhoto);
  writePhotos(photos);

  return res.status(201).json(newPhoto);
});

app.get("/posts", requireAuth, (_req, res) => {
  const users = readUsers();
  const posts = readPosts()
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((post) => buildPostSummary(post, users));

  return res.json(posts);
});

app.get("/posts/:id", requireAuth, (req, res) => {
  const users = readUsers();
  const posts = readPosts();
  const post = posts.find((item) => item._id === req.params.id);
  if (!post) {
    return res.status(404).json({ error: "Post not found." });
  }

  const author = users.find((user) => user._id === post.author_id);
  return res.json({
    _id: post._id,
    title: post.title,
    content: post.content,
    created_at: post.created_at,
    updated_at: post.updated_at,
    author: author
      ? {
          _id: author._id,
          first_name: author.first_name,
          last_name: author.last_name,
        }
      : null,
  });
});

function createPost(req, res) {
  const title = (req.body.title || "").trim();
  const content = (req.body.content || "").trim();

  if (!title || !content) {
    return res.status(400).json({ error: "Title and content are required." });
  }

  const posts = readPosts();
  const now = new Date().toISOString();
  const newPost = {
    _id: uuidv4(),
    title,
    content,
    author_id: req.session.userId,
    created_at: now,
    updated_at: now,
  };

  posts.push(newPost);
  writePosts(posts);

  const users = readUsers();
  return res.status(201).json(buildPostSummary(newPost, users));
}

app.post("/posts", requireAuth, createPost);
app.post("/posts/new", requireAuth, createPost);

app.use(express.static(path.join(__dirname, "..", "client")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "client", "index.html"));
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server is running at http://localhost:${PORT}`);
});
