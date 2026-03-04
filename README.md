# AI Powered To-Do List

Backend server built with Node.js, Express, and PostgreSQL.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Setup `.env` file (copy from `.env.example`):

```
PORT=4000
JWT_SECRET=your_secret_key_here
DATABASE_URL=postgresql://user:password@localhost:5432/aipoweredtodolist
PGSSL=false
```

3. Create PostgreSQL database:

```bash
createdb aipoweredtodolist
```

4. Run the server:

```bash
npm start  # production
npm run dev  # development with auto-reload
```

The server will:

- Auto-initialize the database schema on startup
- Create users, tasks, and lists tables
- Set up indexes for optimal performance
- Listen on port 4000

## API Endpoints

### Auth

- `POST /auth/signup` - Create new account
- `POST /auth/signin` - Sign in with email/password
- `GET /auth/me` - Get current user (requires token)
- `PATCH /auth/me` - Update user profile (requires token)

### Lists

- `GET /lists` - Get user's lists (requires token)
- `POST /lists` - Create a new list (requires token)
- `PUT /lists/:id` - Update list (requires token)
- `DELETE /lists/:id` - Delete list (requires token)

### Tasks

- `GET /tasks` - Get user's tasks and shared tasks (requires token)
- `POST /tasks` - Create a new task (requires token)
- `PUT /tasks/:id` - Update task (requires token)
- `DELETE /tasks/:id` - Delete task (requires token)

## Features

✅ User authentication with JWT
✅ Bcrypt password hashing
✅ Task and list management
✅ Collaborator support
✅ Attachment tracking
✅ User preferences storage
✅ Automatic database initialization
