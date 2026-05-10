const fs = require("fs");
const path = require("path");

const DATA_DIR = __dirname;
const USERS_FILE = path.join(DATA_DIR, "users.json");
const PHOTOS_FILE = path.join(DATA_DIR, "photos.json");
const POSTS_FILE = path.join(DATA_DIR, "posts.json");

function ensureFile(filePath, initialValue) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(initialValue, null, 2), "utf8");
  }
}

ensureFile(USERS_FILE, []);
ensureFile(PHOTOS_FILE, []);
ensureFile(POSTS_FILE, []);

function readUsers() {
  return JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf8");
}

function readPhotos() {
  return JSON.parse(fs.readFileSync(PHOTOS_FILE, "utf8"));
}

function writePhotos(photos) {
  fs.writeFileSync(PHOTOS_FILE, JSON.stringify(photos, null, 2), "utf8");
}

function readPosts() {
  return JSON.parse(fs.readFileSync(POSTS_FILE, "utf8"));
}

function writePosts(posts) {
  fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2), "utf8");
}

module.exports = {
  readUsers,
  writeUsers,
  readPhotos,
  writePhotos,
  readPosts,
  writePosts,
};
