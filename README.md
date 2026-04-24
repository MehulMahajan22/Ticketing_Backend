# XriseAI Mini Helpdesk - Backend

A production-ready helpdesk ticketing system built with Node.js, Express, TypeScript, and MongoDB.

## Features

- **Public Ticket Submission**: Customers can submit support tickets without login
- **Public Status Check**: Check ticket status with ticket ID and email
- **Agent Dashboard**: View assigned tickets with filtering and search
- **Role-Based Access**: Agent and Admin roles with different permissions
- **Ticket Timeline**: Event log showing ticket history (created, reassigned, replied, status changed)
- **Reply Management**: Agents can add replies to tickets
- **Ticket Reassignment**: Admins can reassign tickets between agents
- **Rate Limiting**: Public endpoints are rate-limited
- **Security**: JWT-based authentication, input validation, error handling

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: MongoDB (Mongoose ORM)
- **Auth**: JWT (jsonwebtoken)
- **Security**: Helmet, CORS
- **Validation**: Joi
- **Logging**: Pino
- **Password Hashing**: bcryptjs

## Project Structure

```
src/
├── config/           # Configuration files (database, environment)
├── controllers/      # Business logic for routes
├── middleware/       # Express middleware (auth, validation, error handling)
├── models/           # Mongoose schemas
├── routes/           # API routes
├── types/            # TypeScript interfaces and enums
├── utils/            # Utilities (logger, validators, errors)
└── index.ts          # Application entry point
```

## Setup

### Prerequisites

- Node.js 18+
- MongoDB 4.4+
- npm or yarn

### Installation

1. Clone the repository and navigate to backend folder:

```bash
cd backend
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file:

```bash
cp .env.example .env
```

4. Update `.env` with your configuration:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/xriseai-helpdesk
JWT_SECRET=your_secret_key_here
JWT_EXPIRES_IN=7d
GOOGLE_API_KEY=your_google_api_key_here
CORS_ORIGIN=http://localhost:3000
LOG_LEVEL=debug
```

> Note: The backend `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local` so your API keys are not committed.

5. Start MongoDB:

```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest

# Or use your local MongoDB instance
```

## Running the Server

### Development Mode

```bash
npm run dev
```

Server will start at `http://localhost:5000`

### Production Build

```bash
npm run build
npm start
```

## API Routes

### Public Routes (`/api/public`)

#### Submit Ticket

- **POST** `/api/public/tickets`
- Submit a new support ticket
- **Rate Limited**: 100 requests per hour
- **Body**:
  ```json
  {
    "name": "John Doe",
    "email": "john@example.com",
    "subject": "Login issue",
    "body": "I cannot login to my account",
    "priority": "high"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "ticketId": "abc-123-def"
    }
  }
  ```

#### Check Ticket Status

- **GET** `/api/public/tickets/check?ticketId=abc-123-def&email=john@example.com`
- Get current status and latest reply
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "ticket": {
        "ticketId": "abc-123-def",
        "subject": "Login issue",
        "status": "in_progress",
        "priority": "high",
        "createdAt": "2026-04-21T10:00:00Z"
      },
      "latestReply": {
        "body": "We are working on your issue",
        "agentName": "Agent One",
        "createdAt": "2026-04-21T10:30:00Z"
      }
    }
  }
  ```

### Auth Routes (`/api/auth`)

#### Agent Login

- **POST** `/api/auth/login`
- **Body**:
  ```json
  {
    "email": "agent1@xriseai.com",
    "password": "password123"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIs...",
      "agent": {
        "id": "507f1f77bcf86cd799439011",
        "email": "agent1@xriseai.com",
        "name": "Agent One",
        "role": "agent"
      }
    }
  }
  ```

#### Seed Agents (Development Only)

- **POST** `/api/auth/seed-agents`
- Creates initial agent1 and admin users
- Only works in development mode

### Agent Routes (`/api/agent`) - Requires JWT Authentication

#### List Tickets

- **GET** `/api/agent/tickets`
- **Query**:
  ```
  ?status=open&priority=high&page=1&limit=10&search=login
  ```
- Agents see only their assigned tickets; Admins see all
- **Headers**:
  ```
  Authorization: Bearer <token>
  ```

#### List Agents

- **GET** `/api/agent/agents`
- Returns active agents for assignment.
- Admins receive all active agents; agents receive only themselves.
- **Headers**:
  ```
  Authorization: Bearer <token>
  ```

#### Get Ticket Detail

- **GET** `/api/agent/tickets/:ticketId`
- Returns ticket details with timeline and replies
- **Headers**:
  ```
  Authorization: Bearer <token>
  ```

#### Change Ticket Status

- **PATCH** `/api/agent/tickets/:ticketId/status`
- **Body**:
  ```json
  {
    "status": "resolved"
  }
  ```
- **Values**: `open`, `in_progress`, `resolved`, `closed`

#### Add Reply

- **POST** `/api/agent/tickets/:ticketId/replies`
- **Body**:
  ```json
  {
    "body": "We have resolved your issue"
  }
  ```

#### Reassign Ticket (Admin Only)

- **PATCH** `/api/agent/tickets/:ticketId/reassign`
- **Body**:
  ```json
  {
    "assignedAgentId": "507f1f77bcf86cd799439011"
  }
  ```

## Database Schema

### Agent

```
{
  _id: ObjectId,
  email: string (unique),
  password: string (hashed),
  name: string,
  role: "agent" | "admin",
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Ticket

```
{
  _id: ObjectId,
  ticketId: string (unique, UUID),
  customerName: string,
  customerEmail: string,
  subject: string,
  body: string,
  priority: "low" | "medium" | "high" | "urgent",
  status: "open" | "in_progress" | "resolved" | "closed",
  assignedAgentId: ObjectId (ref: Agent),
  createdAt: Date,
  updatedAt: Date
}
```

### Reply

```
{
  _id: ObjectId,
  ticketId: ObjectId (ref: Ticket),
  agentId: ObjectId (ref: Agent),
  body: string,
  isInternal: boolean,
  createdAt: Date
}
```

### Event

```
{
  _id: ObjectId,
  ticketId: ObjectId (ref: Ticket),
  agentId: ObjectId (ref: Agent, optional),
  type: "ticket_created" | "status_changed" | "assigned" | "reassigned" | "reply_added",
  data: object,
  createdAt: Date
}
```

## Indexes

- `Agent.email` - unique
- `Ticket.ticketId` - unique
- `Ticket.customerEmail`
- `Ticket.status`
- `Ticket.priority`
- `Ticket.assignedAgentId`
- `Ticket.assignedAgentId` + `Ticket.status` (compound)
- `Reply.ticketId` + `createdAt` (compound)
- `Event.ticketId` + `createdAt` (compound)

## Environment Variables

| Variable                  | Default                                    | Description                                         |
| ------------------------- | ------------------------------------------ | --------------------------------------------------- |
| `NODE_ENV`                | development                                | Environment mode                                    |
| `PORT`                    | 5000                                       | Server port                                         |
| `MONGODB_URI`             | mongodb://localhost:27017/xriseai-helpdesk | MongoDB connection string                           |
| `JWT_SECRET`              | -                                          | Secret key for JWT signing (required in production) |
| `JWT_EXPIRES_IN`          | 7d                                         | JWT token expiration                                |
| `CORS_ORIGIN`             | http://localhost:3000                      | Allowed CORS origin                                 |
| `RATE_LIMIT_WINDOW_MS`    | 3600000                                    | Rate limit time window (1 hour)                     |
| `RATE_LIMIT_MAX_REQUESTS` | 100                                        | Max requests per window                             |
| `LOG_LEVEL`               | info                                       | Logging level                                       |

## Authentication

All protected routes require a JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

Tokens are issued on successful login and expire after the duration specified by `JWT_EXPIRES_IN`.

## Error Handling

All errors return a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": {}
  }
}
```

Common error codes:

- `VALIDATION_ERROR` - Input validation failed (400)
- `UNAUTHORIZED` - Missing or invalid token (401)
- `FORBIDDEN` - Insufficient permissions (403)
- `NOT_FOUND` - Resource not found (404)
- `CONFLICT` - Resource already exists (409)
- `INTERNAL_ERROR` - Server error (500)

## Logging

Logs are structured using Pino with the following levels:

- `debug` - Detailed debugging information
- `info` - General informational messages
- `warn` - Warning messages
- `error` - Error messages

Set `LOG_LEVEL` environment variable to filter logs.

## Testing

Run tests:

```bash
npm test
```

Watch mode:

```bash
npm run test:watch
```

## Linting

```bash
npm run lint
npm run lint:fix
```

## Development Workflow

1. Create new branch for feature
2. Make changes to TypeScript files
3. Build: `npm run build`
4. Test: `npm test`
5. Lint: `npm run lint:fix`
6. Commit and push
7. Create pull request

## Production Deployment

### Environment Setup

- Set `NODE_ENV=production`
- Generate strong `JWT_SECRET`
- Configure `MONGODB_URI` to production database
- Set appropriate `CORS_ORIGIN`
- Use managed MongoDB (Atlas recommended)

### Build

```bash
npm ci
npm run build
```

### Run

```bash
npm start
```

### Health Check

```
GET /health
```

## Known Limitations

- Single process (use PM2 or similar for multi-process)
- No database transactions
- File attachments not yet supported
- Real-time updates via WebSockets not implemented

## Next Steps (Week 2-3)

1. Implement real-time ticket updates (Socket.io)
2. Add file attachment support
3. Implement AI-powered reply suggestions
4. Add comprehensive test suite
5. Performance optimization and caching
6. Advanced search capabilities

## License

MIT
