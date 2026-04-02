// backend/server.js - Complete Backend Server
// React + Node.js + Express + PostgreSQL + OSRM + Socket.io + WhatsApp + Stripe

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');
const axios = require('axios');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { pool, testConnection } = require('./config/database');
const dijkstraService = require('./services/dijkstra.service');
const osrmService = require('./services/osrm.service');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "http://localhost:3000"],
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ============================================
// FARE CALCULATION (Nagpur Uber rates)
// ============================================
const calculateFare = (distanceKm, durationMins) => {
  const baseFare = 25;
  const perKmRate = 12;
  const perMinRate = 1.5;
  const surgeFactor = 1.0; // Can be adjusted for peak hours
  
  const distanceFare = distanceKm * perKmRate;
  const timeFare = durationMins * perMinRate;
  const totalFare = (baseFare + distanceFare + timeFare) * surgeFactor;
  
  return {
    baseFare,
    distanceFare: Math.round(distanceFare),
    timeFare: Math.round(timeFare),
    surgeFactor,
    total: Math.max(40, Math.round(totalFare)), // Min ₹40
    currency: 'INR'
  };
};

// ============================================
// SOCKET.IO - Real-time Events
// ============================================
const activeDrivers = new Map(); // Store active driver locations
const activeRides = new Map();   // Store ongoing rides

io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  // Driver goes online
  socket.on('driver:online', (driverData) => {
    activeDrivers.set(socket.id, {
      ...driverData,
      socketId: socket.id,
      lastUpdate: Date.now()
    });
    console.log(`🚗 Driver online: ${driverData.name || socket.id}`);
    io.emit('drivers:count', activeDrivers.size);
  });

  // Driver location update
  socket.on('driver:location', (location) => {
    const driver = activeDrivers.get(socket.id);
    if (driver) {
      driver.lat = location.lat;
      driver.lng = location.lng;
      driver.lastUpdate = Date.now();
      
      // Broadcast to riders tracking this driver
      const ride = activeRides.get(driver.rideId);
      if (ride) {
        io.to(ride.riderSocketId).emit('ride:driverLocation', location);
      }
    }
  });

  // Rider requests a ride
  socket.on('ride:request', async (rideData) => {
    console.log(`📍 Ride request from ${socket.id}`);
    
    // Find nearby drivers (simplified - in production use PostGIS)
    const nearbyDrivers = Array.from(activeDrivers.values())
      .filter(d => !d.rideId) // Available drivers only
      .slice(0, 5);
    
    if (nearbyDrivers.length > 0) {
      // Notify nearby drivers
      nearbyDrivers.forEach(driver => {
        io.to(driver.socketId).emit('ride:newRequest', {
          rideId: `ride_${Date.now()}`,
          pickup: rideData.pickup,
          dropoff: rideData.dropoff,
          fare: rideData.fare,
          riderSocketId: socket.id
        });
      });
      socket.emit('ride:searching', { driversNotified: nearbyDrivers.length });
    } else {
      socket.emit('ride:noDrivers', { message: 'No drivers available nearby' });
    }
  });

  // Driver accepts ride
  socket.on('ride:accept', (rideData) => {
    const driver = activeDrivers.get(socket.id);
    if (driver) {
      driver.rideId = rideData.rideId;
      activeRides.set(rideData.rideId, {
        ...rideData,
        driverSocketId: socket.id,
        status: 'accepted'
      });
      
      // Notify rider
      io.to(rideData.riderSocketId).emit('ride:accepted', {
        driver: { name: driver.name, vehicle: driver.vehicle, rating: driver.rating },
        eta: rideData.eta
      });
    }
  });

  // Ride status updates
  socket.on('ride:status', (data) => {
    const ride = activeRides.get(data.rideId);
    if (ride) {
      ride.status = data.status;
      io.to(ride.riderSocketId).emit('ride:statusUpdate', data);
      
      if (data.status === 'completed') {
        const driver = activeDrivers.get(ride.driverSocketId);
        if (driver) driver.rideId = null;
        activeRides.delete(data.rideId);
      }
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    activeDrivers.delete(socket.id);
    console.log(`❌ Client disconnected: ${socket.id}`);
    io.emit('drivers:count', activeDrivers.size);
  });
});

// ============================================
// DATABASE CONNECTION TEST ON STARTUP
// ============================================
testConnection();

// ============================================
// 1. MAP ROUTING API - OSRM with Dijkstra Fallback
// ============================================

/**
 * POST /api/route/calculate
 * Calculate shortest path using OSRM (real roads) with Dijkstra fallback
 */
app.post('/api/route/calculate', async (req, res) => {
  try {
    const { sourceLat, sourceLng, destLat, destLng, useOSRM = true } = req.body;

    // Validate input
    if (!sourceLat || !sourceLng || !destLat || !destLng) {
      return res.status(400).json({
        success: false,
        error: 'Missing required coordinates'
      });
    }

    console.log(`Calculating route from (${sourceLat}, ${sourceLng}) to (${destLat}, ${destLng})`);

    let route;
    let algorithmUsed = 'dijkstra';

    // Try OSRM first (real road routing)
    if (useOSRM) {
      try {
        route = await osrmService.calculateRoute(
          parseFloat(sourceLat),
          parseFloat(sourceLng),
          parseFloat(destLat),
          parseFloat(destLng)
        );
        algorithmUsed = 'OSRM';
        console.log('✅ Route calculated using OSRM');
      } catch (osrmError) {
        console.log('⚠️ OSRM failed, falling back to Dijkstra:', osrmError.message);
      }
    }

    // Fallback to Dijkstra if OSRM fails
    if (!route) {
      route = await dijkstraService.calculateRoute(
        parseFloat(sourceLat),
        parseFloat(sourceLng),
        parseFloat(destLat),
        parseFloat(destLng)
      );
      algorithmUsed = 'dijkstra';
      console.log('✅ Route calculated using Dijkstra');
    }

    // Save route to database
    const distanceNum = parseFloat(route.route.totalDistance.replace(' km', ''));
    const durationNum = parseInt(route.route.totalDuration.replace(' mins', '')) * 60;

    try {
      const insertQuery = `
        INSERT INTO routes (
          source_lat, source_lng, dest_lat, dest_lng,
          source_node_id, dest_node_id, path_nodes,
          total_distance, total_duration, route_coordinates, algorithm_used
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING route_id
      `;

      const insertResult = await pool.query(insertQuery, [
        sourceLat,
        sourceLng,
        destLat,
        destLng,
        route.source?.nodeId || null,
        route.destination?.nodeId || null,
        route.route.path || [],
        distanceNum,
        durationNum,
        JSON.stringify(route.route.coordinates),
        algorithmUsed
      ]);

      route.routeId = insertResult.rows[0].route_id;
    } catch (dbError) {
      console.log('Warning: Could not save route to database:', dbError.message);
    }

    // Add fare calculation
    route.fare = calculateFare(distanceNum, durationNum / 60);

    res.json(route);

  } catch (error) {
    console.error('Route calculation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate route',
      details: error.message
    });
  }
});

/**
 * GET /api/route/history
 * Get route calculation history
 */
app.get('/api/route/history', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const query = `
      SELECT 
        route_id,
        source_lat,
        source_lng,
        dest_lat,
        dest_lng,
        total_distance,
        total_duration,
        algorithm_used,
        created_at
      FROM routes
      ORDER BY created_at DESC
      LIMIT $1
    `;

    const result = await pool.query(query, [limit]);

    res.json({
      success: true,
      routes: result.rows
    });

  } catch (error) {
    console.error('Route history error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch route history'
    });
  }
});

// Add this to your server.js file
// Place it after the existing routes

// ============================================
// LOCATION SEARCH API - For autocomplete
// ============================================


app.post('/api/locations/search', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.length < 2) {
      return res.json({ results: [] });
    }

    console.log('Searching for:', query);

    // Search in database for matching locations
    const searchQuery = `
      SELECT 
        node_id,
        name,
        latitude,
        longitude,
        node_type
      FROM graph_nodes
      WHERE LOWER(name) LIKE LOWER($1)
      OR LOWER(name) LIKE LOWER($2)
      ORDER BY 
        CASE 
          WHEN LOWER(name) = LOWER($3) THEN 1
          WHEN LOWER(name) LIKE LOWER($4) THEN 2
          ELSE 3
        END,
        name
      LIMIT 15
    `;

    const result = await pool.query(searchQuery, [
      `%${query}%`,      // Contains query anywhere
      `${query}%`,       // Starts with query
      query,             // Exact match (highest priority)
      `${query}%`        // Starts with (second priority)
    ]);

    console.log(`Found ${result.rows.length} results in database`);

    res.json({
      success: true,
      results: result.rows
    });

  } catch (error) {
    console.error('Location search error:', error);
    res.json({ 
      success: false,
      results: [] 
    });
  }
});
// ============================================
// 2. WHATSAPP NOTIFICATION API
// ============================================

/**
 * POST /api/whatsapp/send
 * Send WhatsApp notification using Meta Cloud API
 */
app.post('/api/whatsapp/send', async (req, res) => {
  try {
    const { phone, templateName, parameters, routeId } = req.body;

    // Validate input
    if (!phone) {
      return res.status(400).json({
        success: false,
        error: 'Phone number is required'
      });
    }

    // Clean phone number
    const cleanPhone = phone.replace(/[^0-9]/g, '');

    console.log(`Sending WhatsApp to ${cleanPhone} with template: ${templateName}`);

    // Meta WhatsApp Cloud API endpoint
    const url = `https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_ID}/messages`;

    // Prepare message payload
    const messagePayload = {
      messaging_product: 'whatsapp',
      to: cleanPhone,
      type: 'template',
      template: {
        name: templateName || 'hello_world',
        language: {
          code: 'en_US'
        }
      }
    };

    // Add parameters if provided
    if (parameters && parameters.length > 0) {
      messagePayload.template.components = [
        {
          type: 'body',
          parameters: parameters.map(param => ({
            type: 'text',
            text: param
          }))
        }
      ];
    }

    // Send WhatsApp message
    const response = await axios.post(url, messagePayload, {
      headers: {
        'Authorization': `Bearer ${process.env.WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });

    const messageId = response.data.messages[0].id;

    // Save to database
    const insertQuery = `
      INSERT INTO whatsapp_logs (
        phone_number, template_name, parameters,
        message_id, status, route_id, whatsapp_response
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING log_id
    `;

    const insertResult = await pool.query(insertQuery, [
      cleanPhone,
      templateName || 'hello_world',
      parameters || [],
      messageId,
      'sent',
      routeId || null,
      JSON.stringify(response.data)
    ]);

    res.json({
      success: true,
      messageId,
      logId: insertResult.rows[0].log_id,
      message: 'WhatsApp message sent successfully'
    });

  } catch (error) {
    console.error('WhatsApp error:', error.response?.data || error.message);

    // Save error to database
    try {
      const { phone, templateName, parameters } = req.body;
      const cleanPhone = phone?.replace(/[^0-9]/g, '');

      await pool.query(`
        INSERT INTO whatsapp_logs (
          phone_number, template_name, parameters,
          status, error_message
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        cleanPhone || 'unknown',
        templateName || 'hello_world',
        parameters || [],
        'failed',
        error.response?.data?.error?.message || error.message
      ]);
    } catch (dbError) {
      console.error('Failed to log WhatsApp error:', dbError);
    }

    res.status(500).json({
      success: false,
      error: 'Failed to send WhatsApp message',
      details: error.response?.data?.error?.message || error.message
    });
  }
});

/**
 * GET /api/whatsapp/logs
 * Get WhatsApp notification logs
 */
app.get('/api/whatsapp/logs', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const query = `
      SELECT *
      FROM whatsapp_logs
      ORDER BY created_at DESC
      LIMIT $1
    `;

    const result = await pool.query(query, [limit]);

    res.json({
      success: true,
      logs: result.rows
    });

  } catch (error) {
    console.error('WhatsApp logs error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch WhatsApp logs'
    });
  }
});

// ============================================
// 3. PAYMENT INTEGRATION - Stripe
// ============================================

/**
 * POST /api/payment/create-intent
 * Create Stripe payment intent
 */
app.post('/api/payment/create-intent', async (req, res) => {
  try {
    const { amount, routeId, customerEmail, customerPhone } = req.body;

    // Validate amount
    if (!amount || amount < 1) {
      return res.status(400).json({
        success: false,
        error: 'Invalid amount'
      });
    }

    console.log(`Creating payment intent for amount: ₹${amount}`);

    // Create Stripe Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to paise
      currency: 'inr',
      payment_method_types: ['card'],
      metadata: {
        route_id: routeId || 'none',
        customer_email: customerEmail || 'none',
        customer_phone: customerPhone || 'none'
      }
    });

    // Save to database
    const insertQuery = `
      INSERT INTO payments (
        stripe_payment_intent_id, route_id, amount,
        currency, status, customer_email, customer_phone,
        metadata, stripe_response
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING payment_id
    `;

    const insertResult = await pool.query(insertQuery, [
      paymentIntent.id,
      routeId || null,
      amount,
      'INR',
      'pending',
      customerEmail || null,
      customerPhone || null,
      JSON.stringify(paymentIntent.metadata),
      JSON.stringify(paymentIntent)
    ]);

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      paymentId: insertResult.rows[0].payment_id
    });

  } catch (error) {
    console.error('Payment intent error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create payment intent',
      details: error.message
    });
  }
});

/**
 * POST /api/payment/confirm
 * Confirm payment status
 */
app.post('/api/payment/confirm', async (req, res) => {
  try {
    const { paymentIntentId } = req.body;

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    // Update database
    const updateQuery = `
      UPDATE payments
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE stripe_payment_intent_id = $2
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [
      paymentIntent.status,
      paymentIntentId
    ]);

    res.json({
      success: true,
      status: paymentIntent.status,
      amount: paymentIntent.amount / 100,
      currency: paymentIntent.currency,
      payment: result.rows[0]
    });

  } catch (error) {
    console.error('Payment confirmation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to confirm payment',
      details: error.message
    });
  }
});

/**
 * GET /api/payment/history
 * Get payment history
 */
app.get('/api/payment/history', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const query = `
      SELECT 
        payment_id,
        stripe_payment_intent_id,
        amount,
        currency,
        status,
        customer_email,
        customer_phone,
        created_at
      FROM payments
      ORDER BY created_at DESC
      LIMIT $1
    `;

    const result = await pool.query(query, [limit]);

    res.json({
      success: true,
      payments: result.rows
    });

  } catch (error) {
    console.error('Payment history error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch payment history'
    });
  }
});

/**
 * GET /api/payment/config
 * Get Stripe publishable key
 */
app.get('/api/payment/config', (req, res) => {
  res.json({
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY
  });
});

// ============================================
// HEALTH CHECK & STATISTICS
// ============================================

/**
 * GET /health
 * Health check endpoint
 */
app.get('/health', async (req, res) => {
  try {
    // Test database connection
    await pool.query('SELECT 1');

    res.json({
      status: 'OK',
      message: 'Server is running',
      database: 'Connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Database connection failed',
      error: error.message
    });
  }
});

/**
 * GET /api/stats
 * Get application statistics
 */
app.get('/api/stats', async (req, res) => {
  try {
    const routesCount = await pool.query('SELECT COUNT(*) FROM routes');
    const paymentsCount = await pool.query('SELECT COUNT(*) FROM payments');
    const whatsappCount = await pool.query('SELECT COUNT(*) FROM whatsapp_logs');

    res.json({
      success: true,
      stats: {
        totalRoutes: parseInt(routesCount.rows[0].count),
        totalPayments: parseInt(paymentsCount.rows[0].count),
        totalWhatsAppMessages: parseInt(whatsappCount.rows[0].count)
      }
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch statistics'
    });
  }
});

// ============================================
// ERROR HANDLING MIDDLEWARE
// ============================================
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ============================================
// START SERVER
// ============================================
server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   ✅ Server running on http://localhost:${PORT}            ║
║                                                           ║
║   🗺️  Routing: POST /api/route/calculate (OSRM + Dijkstra)║
║   📱 WhatsApp: POST /api/whatsapp/send                    ║
║   💳 Payment: POST /api/payment/create-intent             ║
║   🔌 Socket.io: Real-time driver tracking enabled         ║
║   📊 Health: GET /health                                  ║
║                                                           ║
║   🚗 Nagpur Uber Clone - Ready!                           ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

module.exports = { app, io };