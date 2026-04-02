#!/bin/bash

# ============================================
# Nagpur Uber Clone - Startup Script
# Runs both backend and frontend concurrently
# ============================================

echo "🚗 Starting Nagpur Uber Clone..."
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Kill any existing processes on ports 5000 and 5173
echo "🧹 Cleaning up old processes..."
lsof -ti:5000 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null

# Start Backend
echo -e "${BLUE}📦 Starting Backend (Port 5000)...${NC}"
cd "$SCRIPT_DIR/backend"
npm install --silent 2>/dev/null

# Use nodemon if available, otherwise use node
if command -v nodemon &> /dev/null; then
    nodemon server.js &
else
    node server.js &
fi
BACKEND_PID=$!

# Wait for backend to start
sleep 3

# Start Frontend
echo -e "${GREEN}🎨 Starting Frontend (Port 5173)...${NC}"
cd "$SCRIPT_DIR/frontend"
npm install --silent 2>/dev/null
npm run dev &
FRONTEND_PID=$!

# Wait a moment
sleep 2

echo ""
echo "============================================"
echo -e "${GREEN}✅ Uber Clone is running!${NC}"
echo "============================================"
echo ""
echo "🌐 Frontend: http://localhost:5173"
echo "🔧 Backend:  http://localhost:5000"
echo "❤️  Health:   http://localhost:5000/health"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Handle Ctrl+C
cleanup() {
    echo ""
    echo "🛑 Shutting down..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit 0
}

trap cleanup SIGINT SIGTERM

# Wait for processes
wait
