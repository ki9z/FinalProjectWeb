# Final Project Web

Project full-stack (Express + SPA) da duoc nang cap theo huong dan Lab/Slide:
- API Authentication bang Session
- Login/Logout va kiem tra session tu backend
- Protected routes (401 neu chua dang nhap)
- Simple Blog: Add New Post, Post List, Post Detail
- Cac tinh nang photo/comment tu project goc

## Run

1. Cai dependency:
   - `npm install`
2. Chay app:
   - `npm start`
3. Mo trinh duyet:
   - `http://localhost:3000`

## API chinh

- `POST /user`
- `POST /admin/login`
- `POST /admin/logout`
- `GET /admin/me`
- `GET /user/list`
- `GET /user/:id`

### Blog APIs
- `GET /posts`
- `GET /posts/:id`
- `POST /posts`
- `POST /posts/new`

### Photo APIs
- `GET /photosOfUser/:id`
- `POST /commentsOfPhoto/:photo_id`
- `POST /photos/new`

## Ghi chu

- Du lieu users/photos/posts duoc luu vao file JSON trong `server/data`.
- Anh upload duoc luu vao `server/images` voi ten duy nhat.
