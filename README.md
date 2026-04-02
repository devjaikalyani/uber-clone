# 🚗 Uber-Style Assignment - Complete Implementation

A full-stack application implementing map routing with **Dijkstra's Algorithm**, WhatsApp notifications, and Stripe payment integration.

![Status](https://img.shields.io/badge/Status-Production%20Ready-success)
![React](https://img.shields.io/badge/React-18.2-blue)
![Node.js](https://img.shields.io/badge/Node.js-16+-green)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-blue)

## 🎯 Features

### 1. Map Routing with Dijkstra Algorithm
- ✅ Custom implementation of Dijkstra's shortest path algorithm
- ✅ Interactive map with Leaflet.js
- ✅ Click-to-select source and destination
- ✅ Real-time route calculation and visualization
- ✅ Distance and duration estimation
- ✅ PostgreSQL-based graph storage

### 2. WhatsApp Notification Integration
- ✅ Meta WhatsApp Cloud API integration
- ✅ Template-based messaging for compliance
- ✅ User opt-in handling
- ✅ Message logging in database
- ✅ Error handling and status tracking

### 3. Payment Integration with Stripe
- ✅ Secure Stripe payment flow
- ✅ React Stripe Elements
- ✅ Payment intent creation and confirmation
- ✅ Transaction logging
- ✅ Success/failure handling

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────┐
│                   FRONTEND (React)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   MapView    │  │  WhatsApp    │  │   Payment    │ │
│  │ (Leaflet.js) │  │    Form      │  │ (Stripe.js)  │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘ │
│         │                  │                  │         │
│         └──────────────────┴──────────────────┘        │
│                            │                            │
└────────────────────────────┼────────────────────────────┘
                             │ HTTP/REST API
┌────────────────────────────┼────────────────────────────┐
│                   BACKEND (Node.js/Express)             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │    Route     │  │   WhatsApp   │  │   Payment    │ │
│  │  Controller  │  │  Controller  │  │  Controller  │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘ │
│         │                  │                  │         │
│  ┌──────┴───────┐          │                  │        │
│  │   Dijkstra   │          │                  │        │
│  │   Service    │          │                  │        │
│  └──────┬───────┘          │                  │        │
│         │                  │                  │         │
└─────────┼──────────────────┼──────────────────┼─────────┘
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────┐  ┌─────────────┐  ┌─────────────┐
│   PostgreSQL    │  │  WhatsApp   │  │   Stripe    │
│   - graph_nodes │  │  Cloud API  │  │     API     │
│   - graph_edges │  └─────────────┘  └─────────────┘
│   - routes      │
│   - payments    │
│   - whatsapp_logs│
└─────────────────┘
```

## 📂 Project Structure

```
uber-assignment/
├── backend/
│   ├── server.js                    # Main server file
│   ├── config/
│   │   └── database.js             # PostgreSQL connection
│   ├── services/
│   │   └── dijkstra.service.js     # Dijkstra algorithm implementation
│   ├── package.json
│   └── .env
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx                 # Main React component
│   │   ├── App.css                 # Main styles
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   ├── MapView.jsx
│   │   │   │   └── MapView.css
│   │   │   ├── WhatsApp/
│   │   │   │   ├── WhatsAppForm.jsx
│   │   │   │   └── WhatsAppForm.css
│   │   │   └── Payment/
│   │   │       ├── PaymentForm.jsx
│   │   │       └── PaymentForm.css
│   │   └── index.js
│   └── package.json
├── database/
│   └── schema.sql                  # Database schema with sample data
├── .gitignore
└── README.md
```

## 🚀 Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn
- Git

### Step 1: Clone Repository
```bash
git clone https://github.com/yourusername/uber-assignment.git
cd uber-assignment
```

### Step 2: Database Setup

#### Install PostgreSQL
```bash
# macOS
brew install postgresql@14
brew services start postgresql@14

# Ubuntu/Debian
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql

# Windows
# Download from https://www.postgresql.org/download/windows/
```

#### Create Database
```bash
# Login to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE uber_assignment;

# Exit
\q
```

#### Run Schema
```bash
psql -U postgres -d uber_assignment -f database/schema.sql
```

### Step 3: Backend Setup
```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

**Required .env variables:**
```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=uber_assignment
DB_USER=postgres
DB_PASSWORD=your_password

WHATSAPP_TOKEN=your_token
WHATSAPP_PHONE_ID=your_phone_id

STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_PUBLISHABLE_KEY=pk_test_xxx
```

### Step 4: Frontend Setup
```bash
cd frontend

# Install dependencies
npm install
```

### Step 5: Get API Keys

#### Meta WhatsApp Cloud API
1. Go to https://developers.facebook.com/
2. Create app → Select "Business"
3. Add WhatsApp product
4. Get Access Token and Phone Number ID
5. Add your phone number for testing

#### Stripe
1. Go to https://stripe.com
2. Sign up for account
3. Navigate to Developers → API Keys
4. Copy test keys (pk_test_* and sk_test_*)

### Step 6: Run Application

#### Start Backend
```bash
cd backend
npm run dev
# Server runs on http://localhost:5000
```

#### Start Frontend (New Terminal)
```bash
cd frontend
npm start
# App opens at http://localhost:3000
```

## 📖 Usage Guide

### 1. Map Routing

**Method 1: Click on Map**
- Click once to set source (green marker)
- Click again to set destination (red marker)
- Click "Calculate Route (Dijkstra)" button

**Method 2: Enter Coordinates**
- Enter source latitude/longitude
- Enter destination latitude/longitude
- Click "Calculate Route (Dijkstra)" button

**Sample Coordinates (India):**
- Mumbai Central: 19.0760, 72.8777
- Andheri: 19.1136, 72.8697
- Bandra: 19.0596, 72.8295

**Result:**
- Blue route line on map
- Distance in kilometers
- Duration in minutes
- Path showing intermediate nodes

### 2. WhatsApp Notification

1. Navigate to WhatsApp tab
2. Enter phone number with country code (+919876543210)
3. Select template (default: hello_world)
4. Add parameters if needed (comma-separated)
5. Click "Send WhatsApp Message"

**Important:**
- Recipient must opt-in to receive messages
- Templates must be pre-approved by Meta
- Use your own number for testing

### 3. Payment Integration

1. Navigate to Payment tab
2. Enter amount (₹)
3. Enter optional email/phone
4. Enter card details:
   - **Test Card:** 4242 4242 4242 4242
   - **Expiry:** Any future date
   - **CVC:** Any 3 digits
5. Click "Pay" button

**Test Cards:**
| Card Number         | Result             |
| ------------------- | ------------------ |
| 4242 4242 4242 4242 | Success            |
| 4000 0000 0000 0002 | Declined           |
| 4000 0000 0000 9995 | Insufficient Funds |

## 🔬 Dijkstra Algorithm Implementation

### How It Works

1. **Graph Construction:**
   - Nodes: Locations stored in `graph_nodes` table
   - Edges: Connections in `graph_edges` table with distances

2. **Algorithm Steps:**
   - Find nearest nodes to source/destination coordinates
   - Build adjacency list from database
   - Initialize distances to infinity
   - Use priority queue to explore nodes
   - Calculate shortest path
   - Return path with total distance/duration

3. **Complexity:**
   - Time: O((V + E) log V) with binary heap
   - Space: O(V) for distances and visited sets

### Database Schema

```sql
graph_nodes: Locations
├── node_id (PK)
├── name
├── latitude
├── longitude
└── created_at

graph_edges: Connections
├── id (PK)
├── from_node_id (FK)
├── to_node_id (FK)
├── distance
├── duration
└── is_bidirectional
```

## 🔌 API Endpoints

### Map Routing

**POST /api/route/calculate**
```json
Request:
{
  "sourceLat": 19.0760,
  "sourceLng": 72.8777,
  "destLat": 19.1136,
  "destLng": 72.8697
}

Response:
{
  "success": true,
  "route": {
    "path": ["node1", "node2", "node3"],
    "totalDistance": "12.5 km",
    "totalDuration": "35 mins",
    "coordinates": [[lng, lat], ...]
  },
  "routeId": "uuid"
}
```

**GET /api/route/history?limit=10**

### WhatsApp

**POST /api/whatsapp/send**
```json
{
  "phone": "+919876543210",
  "templateName": "hello_world",
  "parameters": ["John", "5 mins"],
  "routeId": "uuid"
}
```

**GET /api/whatsapp/logs?limit=10**

### Payment

**POST /api/payment/create-intent**
```json
{
  "amount": 250,
  "routeId": "uuid",
  "customerEmail": "test@example.com"
}
```

**POST /api/payment/confirm**
```json
{
  "paymentIntentId": "pi_xxx"
}
```

**GET /api/payment/config**

**GET /api/payment/history?limit=10**

### Health & Stats

**GET /health** - Server health check

**GET /api/stats** - Application statistics

## 🧪 Testing

### Backend Testing
```bash
cd backend

# Test database connection
npm run dev
# Check console for "✅ Connected to PostgreSQL database"

# Test routes with curl
curl http://localhost:5000/health
curl http://localhost:5000/api/stats
```

### Frontend Testing
```bash
cd frontend
npm start
# Opens http://localhost:3000
```

### Integration Testing
1. Calculate a route
2. Send WhatsApp notification with route ID
3. Process payment with route ID
4. Check database for linked records

## 🔒 Security Best Practices

### Implemented
- ✅ Environment variables for sensitive data
- ✅ CORS configuration
- ✅ Input validation on all endpoints
- ✅ Parameterized SQL queries (SQL injection prevention)
- ✅ Error handling without exposing internals
- ✅ Stripe handles PCI compliance

### Recommended for Production
- Add authentication (JWT)
- Implement rate limiting
- Add request logging
- Use HTTPS only
- Add API key authentication
- Implement CSRF protection
- Add input sanitization
- Use security headers (helmet.js)

## 📊 Database Schema Details

### Tables
1. **graph_nodes** - Store locations
2. **graph_edges** - Store connections
3. **routes** - Store calculated routes
4. **payments** - Store Stripe transactions
5. **whatsapp_logs** - Store WhatsApp messages

### Sample Data
- 7 nodes (Mumbai locations)
- 14 edges (bidirectional connections)
- Real distances and durations

### Views
- **payment_statistics** - Daily payment stats
- **route_statistics** - Daily route stats

## ⚙️ Configuration

### Backend (.env)
```env
PORT=5000
DB_HOST=localhost
DB_NAME=uber_assignment
WHATSAPP_TOKEN=xxx
STRIPE_SECRET_KEY=sk_test_xxx
```

### Frontend (proxy in package.json)
```json
"proxy": "http://localhost:5000"
```

## 📝 Assumptions & Limitations

### Assumptions
1. Graph nodes represent major locations
2. Edges have fixed distances (no real-time traffic)
3. Users understand test mode limitations
4. PostgreSQL is available locally or via cloud
5. Sample data covers Mumbai area only

### Limitations
1. **Dijkstra Algorithm:**
   - Requires pre-defined graph in database
   - Limited to nodes in database
   - No real-time traffic consideration
   - Static edge weights

2. **Map Display:**
   - Uses Leaflet.js (not Google Maps)
   - Straight lines between nodes
   - Limited to pre-defined locations

3. **WhatsApp:**
   - Requires approved templates
   - Recipient must opt-in
   - Rate limits apply per Meta policies

4. **Payment:**
   - Test mode only
   - Single currency (INR)
   - No subscription/recurring payments
   - No saved payment methods

5. **General:**
   - No user authentication
   - No real-time updates
   - Single server instance
   - No caching layer

## 🚀 Future Enhancements

1. **Map Routing:**
   - Real-time traffic integration
   - Multiple routing algorithms (A*, Bellman-Ford)
   - Dynamic graph updates
   - GPS tracking

2. **Backend:**
   - User authentication (JWT)
   - Rate limiting
   - Caching (Redis)
   - Microservices architecture

3. **Frontend:**
   - Progressive Web App (PWA)
   - Offline support
   - Real-time notifications
   - Dashboard analytics

4. **Features:**
   - Ride booking system
   - Driver matching
   - Real-time location sharing
   - Ride history

## 🐛 Troubleshooting

### Database Connection Failed
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Check connection
psql -U postgres -d uber_assignment -c "SELECT 1"

# Reset password if needed
sudo -u postgres psql
ALTER USER postgres PASSWORD 'new_password';
```

### Backend Won't Start
```bash
# Clear node_modules
rm -rf node_modules package-lock.json
npm install

# Check port availability
lsof -ti:5000 | xargs kill -9
```

### Frontend Build Errors
```bash
# Clear cache
rm -rf node_modules package-lock.json
npm install

# Check React version
npm list react react-dom
```

### Route Calculation Fails
- Verify database has sample data
- Check coordinates are within graph coverage
- Ensure graph_nodes and graph_edges have data

### WhatsApp Not Sending
- Verify template is approved
- Check phone number has opted in
- Confirm access token is valid (24h expiry)
- Check Meta Dashboard for errors

### Payment Fails
- Use test card: 4242 4242 4242 4242
- Verify Stripe keys are test mode
- Check amount is >= 1
- Review Stripe Dashboard logs

## 📄 License

MIT License - Free to use for learning and interviews

## 👨‍💻 Author

Your Name - [GitHub Profile](https://github.com/devjaikalyani)

## 🙏 Acknowledgments

- PostgreSQL for robust database
- Leaflet.js for maps
- Meta for WhatsApp Cloud API
- Stripe for payment processing
- React team for amazing framework

