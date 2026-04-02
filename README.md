# Uber Clone - Full Stack Ride Booking System

A complete ride-hailing application with **real-time driver tracking**, **OSRM road routing with Dijkstra fallback**, **WhatsApp notifications**, and **Stripe payments**.

![Status](https://img.shields.io/badge/Status-Production%20Ready-success)
![React](https://img.shields.io/badge/React-18.2-blue)
![Node.js](https://img.shields.io/badge/Node.js-16+-green)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-blue)
![Socket.io](https://img.shields.io/badge/Socket.io-Realtime-yellow)

## 🎯 Features

### 1. Map Routing (OSRM + Dijkstra)
- ✅ **OSRM Integration** - Real road routing with actual streets
- ✅ **Dijkstra Fallback** - Custom algorithm when OSRM unavailable
- ✅ Interactive map with Leaflet.js
- ✅ Click-to-select source and destination
- ✅ Real-time route visualization on actual roads
- ✅ Distance, duration & fare estimation
- ✅ Nagpur-based fare calculation (₹25 base + ₹12/km + ₹1.5/min)

### 2. Real-time Driver Tracking (Socket.io)
- ✅ Live driver location updates
- ✅ Driver online/offline status
- ✅ Ride request & acceptance flow
- ✅ Real-time ride status updates
- ✅ Active drivers count broadcast

### 3. WhatsApp Notification Integration
- ✅ Meta WhatsApp Cloud API integration
- ✅ Template-based messaging (`ride_confirmation_1`, `payment_confirmation_1`)
- ✅ Automated ride & payment confirmations
- ✅ Message logging in database
- ✅ Error handling and status tracking

### 4. Payment Integration with Stripe
- ✅ Secure Stripe payment flow
- ✅ React Stripe Elements
- ✅ Payment intent creation and confirmation
- ✅ Transaction logging linked to rides
- ✅ Success/failure handling

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React + Vite)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   MapView    │  │  WhatsApp    │  │   Payment    │      │
│  │ (Leaflet.js) │  │    Form      │  │ (Stripe.js)  │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │              │
│         └──────────Socket.io + REST API──────┘              │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────┼───────────────────────────────┐
│                    BACKEND (Node.js/Express)                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │    Route     │  │   WhatsApp   │  │   Payment    │      │
│  │  Controller  │  │  Controller  │  │  Controller  │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │              │
│  ┌──────┴───────┐  ┌──────┴───────┐                        │
│  │ OSRM Service │  │  Socket.io   │                        │
│  │   Dijkstra   │  │  Real-time   │                        │
│  └──────┬───────┘  └──────────────┘                        │
└─────────┼───────────────────┼───────────────────┼───────────┘
          │                   │                   │
          ▼                   ▼                   ▼
┌─────────────────┐  ┌─────────────┐  ┌─────────────┐
│   PostgreSQL    │  │  WhatsApp   │  │   Stripe    │
│   - graph_nodes │  │  Cloud API  │  │     API     │
│   - graph_edges │  └─────────────┘  └─────────────┘
│   - routes      │         │
│   - payments    │    ┌────┴────┐
│   - whatsapp_logs│   │  OSRM   │
└─────────────────┘    │  Server │
                       └─────────┘
```

## 📂 Project Structure

```
uber/
├── backend/
│   ├── server.js                    # Main server (Express + Socket.io)
│   ├── config/
│   │   └── database.js              # PostgreSQL connection
│   ├── services/
│   │   ├── dijkstra.service.js      # Dijkstra algorithm implementation
│   │   └── osrm.service.js          # OSRM road routing service
│   ├── package.json
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  # Main React component
│   │   ├── App.css                  # Main styles
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   └── MapView.jsx      # Leaflet map with routing
│   │   │   ├── Whatsapp/
│   │   │   │   └── WhatsAppForm.jsx # WhatsApp notification UI
│   │   │   └── Payment/
│   │   │       └── PaymentForm.jsx  # Stripe payment UI
│   │   └── services/                # API service layer
│   ├── vite.config.js               # Vite configuration
│   └── package.json
├── database/
│   └── schema.sql                   # Database schema with Nagpur data
├── start.sh                         # Quick start script
├── .env                             # Environment variables
├── .gitignore
└── README.md
```

## 🚀 Quick Start

### Option 1: Using Start Script
```bash
cd uber
chmod +x start.sh
./start.sh
```

### Option 2: Manual Setup

#### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

#### Step 1: Database Setup
```bash
# Login to PostgreSQL
psql -U postgres -p 5435

# Create database
CREATE DATABASE uber;
\q

# Run schema
psql -U postgres -p 5435 -d uber -f database/schema.sql
```

#### Step 2: Backend Setup
```bash
cd backend
npm install
node server.js
# Server runs on http://localhost:5000
```

#### Step 3: Frontend Setup (New Terminal)
```bash
cd frontend
npm install
npm run dev
# App opens at http://localhost:5173
```

## ⚙️ Environment Variables

Create `.env` file in root directory:
```env
# Server
PORT=5000
NODE_ENV=development

# PostgreSQL
DB_HOST=localhost
DB_PORT=5435
DB_NAME=uber
DB_USER=postgres
DB_PASSWORD=your_password

# WhatsApp Cloud API
WHATSAPP_TOKEN=your_meta_access_token
WHATSAPP_PHONE_ID=your_phone_number_id

# Stripe
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_PUBLISHABLE_KEY=pk_test_xxx
```

### Getting API Keys

#### Meta WhatsApp Cloud API
1. Go to https://developers.facebook.com/
2. Create app → Select "Business"
3. Add WhatsApp product
4. Get Access Token and Phone Number ID
5. Create message templates: `ride_confirmation_1`, `payment_confirmation_1`

#### Stripe
1. Go to https://stripe.com
2. Navigate to Developers → API Keys
3. Copy test keys (pk_test_* and sk_test_*)

## 📖 Usage Guide

### 1. Map Routing

**Click on Map:**
- Click once to set source (green marker)
- Click again to set destination (red marker)
- Route auto-calculates using OSRM (real roads)
- Falls back to Dijkstra if OSRM unavailable

**Sample Coordinates (Nagpur):**
- Sitabuldi: 21.1458, 79.0882
- Dharampeth: 21.1391, 79.0747
- Sadar: 21.1537, 79.0881

**Result:**
- Route line on actual roads
- Distance in kilometers
- Duration in minutes
- Fare estimate (₹25 base + ₹12/km + ₹1.5/min)

### 2. WhatsApp Notification

1. Navigate to WhatsApp tab
2. Enter phone number with country code (+919876543210)
3. Select template:
   - `ride_confirmation_1` - Ride booking confirmation
   - `payment_confirmation_1` - Payment success notification
4. Add parameters if needed (comma-separated)
5. Click "Send WhatsApp Message"

**Templates Required in Meta Business Manager:**
```
ride_confirmation_1:
"Your ride is confirmed! Driver {{1}} will arrive in {{2}} minutes. Vehicle number: {{3}}. Thank you for choosing us!"

payment_confirmation_1:
"Thank you! Your payment of ₹{{1}} has been confirmed for your ride. Have a safe journey!"
```

### 3. Payment Integration

1. Navigate to Payment tab
2. Amount auto-populated from fare calculation
3. Enter card details:
   - **Test Card:** 4242 4242 4242 4242
   - **Expiry:** Any future date
   - **CVC:** Any 3 digits
4. Click "Pay" button

**Test Cards:**
| Card Number         | Result             |
| ------------------- | ------------------ |
| 4242 4242 4242 4242 | Success            |
| 4000 0000 0000 0002 | Declined           |
| 4000 0000 0000 9995 | Insufficient Funds |

## 🔬 Routing Implementation

### OSRM (Primary)
- Uses Open Source Routing Machine for real road routing
- Returns actual street-level directions
- Accurate distance and duration estimates

### Dijkstra (Fallback)
- Custom implementation when OSRM unavailable
- Graph stored in PostgreSQL
- Time: O((V + E) log V) with priority queue

## 🔌 API Endpoints

### Map Routing

**POST /api/route/calculate**
```json
Request:
{
  "sourceLat": 21.1458,
  "sourceLng": 79.0882,
  "destLat": 21.1391,
  "destLng": 79.0747,
  "useOSRM": true
}

Response:
{
  "success": true,
  "route": {
    "coordinates": [[lng, lat], ...],
    "totalDistance": "2.5 km",
    "totalDuration": "8 mins"
  },
  "fare": {
    "baseFare": 25,
    "distanceFare": 30,
    "timeFare": 12,
    "total": 67,
    "currency": "INR"
  },
  "algorithmUsed": "OSRM",
  "routeId": "uuid"
}
```

### WhatsApp

**POST /api/whatsapp/send**
```json
{
  "phone": "+919876543210",
  "templateName": "ride_confirmation_1",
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

### Socket.io Events (Real-time)

```javascript
// Driver events
socket.emit('driver:online', { name, vehicleNumber });
socket.emit('driver:location', { lat, lng });

// Rider events
socket.emit('ride:request', { pickup, destination, fare });

// Server broadcasts
socket.on('ride:accepted', { driver, eta });
socket.on('ride:driverLocation', { lat, lng });
socket.on('drivers:count', count);
```

## 🧪 Testing

```bash
# Test backend
curl http://localhost:5000/health

# Test route calculation
curl -X POST http://localhost:5000/api/route/calculate \
  -H "Content-Type: application/json" \
  -d '{"sourceLat":21.1458,"sourceLng":79.0882,"destLat":21.1391,"destLng":79.0747}'
```

## 💰 Fare Calculation

```
Base Fare:     ₹25
Per Km:        ₹12
Per Minute:    ₹1.5
Minimum Fare:  ₹40
Surge:         1.0x (configurable)

Example: 5km, 15min ride
= ₹25 + (5 × ₹12) + (15 × ₹1.5)
= ₹25 + ₹60 + ₹22.5
= ₹107.50 ≈ ₹108
```

## 📊 Database Schema

### Tables
1. **graph_nodes** - Store locations (Nagpur)
2. **graph_edges** - Store connections
3. **routes** - Store calculated routes
4. **payments** - Store Stripe transactions
5. **whatsapp_logs** - Store WhatsApp messages

## 🐛 Troubleshooting

### WhatsApp Token Expired
```
Error: Session has expired
```
→ Generate new token at developers.facebook.com

### Template Not Found
```
Error: template name does not exist
```
→ Create templates in Meta Business Manager with exact names

### Database Connection Failed
```bash
# Check PostgreSQL is running
psql -U postgres -p 5435 -c "SELECT 1"
```

### Port Already in Use
```bash
# Kill process on port 5000
lsof -ti:5000 | xargs kill -9
```

## 👨‍💻 Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Leaflet.js, Stripe Elements |
| Backend | Node.js, Express, Socket.io |
| Database | PostgreSQL |
| APIs | OSRM, Meta WhatsApp Cloud, Stripe |
| Real-time | Socket.io |

## 📄 License

MIT License

## 👨‍💻 Author

Dev Jaikalyani - [GitHub](https://github.com/devjaikalyani)

