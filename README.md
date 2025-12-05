# SNHU Food Waste Backend API

Express.js backend API for the SNHU Food Waste Tracker application.

## Quick Start

### Installation

```bash
npm install
```

### Configuration

1. Copy `.env.example` to `.env`
2. Fill in your Firebase credentials
3. Update CORS origins for your frontend

### Running

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

## API Endpoints

### Health Check
- GET `/health` - Server health status

### Authentication
- POST `/api/auth/signup` - Create new user
- POST `/api/auth/login` - Login user
- POST `/api/auth/logout` - Logout user (requires auth)
- GET `/api/auth/me` - Get current user (requires auth)
- PUT `/api/auth/me` - Update profile (requires auth)
- POST `/api/auth/forgot-password` - Request password reset
- POST `/api/auth/change-password` - Change password (requires auth)

### Food Waste
- POST `/api/food-waste` - Create entry (requires auth)
- GET `/api/food-waste` - Get entries (requires auth)
- PUT `/api/food-waste/:id` - Update entry (requires auth)
- DELETE `/api/food-waste/:id` - Delete entry (requires auth)

### Analytics
- GET `/api/analytics/dashboard` - Dashboard stats (requires auth)
- GET `/api/analytics/weekly-report` - Weekly report (requires auth)
- GET `/api/analytics/trends` - Waste trends (requires auth)
- GET `/api/analytics/leaderboard` - User leaderboard (requires auth)

### Feedback
- POST `/api/feedback` - Submit feedback (requires auth)
- GET `/api/feedback` - Get all feedback (requires auth, staff/admin)
- GET `/api/feedback/:id` - Get feedback by ID (requires auth)
- PUT `/api/feedback/:id/status` - Update status (requires auth, staff/admin)
- DELETE `/api/feedback/:id` - Delete feedback (requires auth, admin)

### Admin
- GET `/api/admin/users` - Get all users (requires admin)
- PUT `/api/admin/users/:userId/role` - Update user role (requires admin)
- DELETE `/api/admin/users/:userId` - Delete user (requires admin)
- GET `/api/admin/stats` - System statistics (requires admin)
- GET `/api/admin/export` - Export data (requires admin)
- POST `/api/admin/bulk-delete` - Bulk delete entries (requires admin)

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <firebase-id-token>
```

Get the token from Firebase Authentication on the client side.

## Environment Variables

See `.env.example` for all required environment variables.

## Docker

```bash
# Build
docker build -t snhu-foodwaste-backend .

# Run
docker run -p 5000:5000 --env-file .env snhu-foodwaste-backend

# Or use docker-compose
docker-compose up
```

## Deployment

### Heroku
```bash
heroku create
git push heroku main
```

### Google Cloud Run
```bash
gcloud run deploy --source .
```

## License

MIT

