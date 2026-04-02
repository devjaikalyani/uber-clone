// frontend/src/App.jsx - Complete React Application

import React, { useState, useEffect } from 'react';
import MapView from './components/Map/MapView';
import WhatsAppForm from './components/Whatsapp/WhatsAppForm';
import PaymentForm from './components/Payment/PaymentForm';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import './App.css';

// Initialize Stripe (will load publishable key from backend)
let stripePromise = null;

function App() {
  const [activeTab, setActiveTab] = useState('map');
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  // Load Stripe configuration on mount
  useEffect(() => {
    const loadStripeConfig = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/payment/config');
        const data = await response.json();
        stripePromise = loadStripe(data.publishableKey);
      } catch (error) {
        console.error('Failed to load Stripe config:', error);
      }
    };
    loadStripeConfig();
  }, []);

  // Show notification
  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  // Handle route calculation
  const handleRouteCalculated = (route) => {
    setRouteData(route);
    showNotification('Route calculated successfully!', 'success');
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h1>Uber</h1>
        </div>
        <p>Map Routing • WhatsApp • Payments</p>
      </header>

      {/* Notification */}
      {notification && (
        <div className={`notification notification-${notification.type}`}>
          {notification.type === 'success' && '✓ '}
          {notification.type === 'error' && '✕ '}
          {notification.message}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="container">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => setActiveTab('map')}
          >
            📍 Ride
          </button>
          <button
            className={`tab-btn ${activeTab === 'whatsapp' ? 'active' : ''}`}
            onClick={() => setActiveTab('whatsapp')}
          >
            💬 Notify
          </button>
          <button
            className={`tab-btn ${activeTab === 'payment' ? 'active' : ''}`}
            onClick={() => setActiveTab('payment')}
          >
            💳 Pay
          </button>
        </div>

        {/* Tab Content */}
        <div className="tab-content">
          {activeTab === 'map' && (
            <MapView
              onRouteCalculated={handleRouteCalculated}
              setLoading={setLoading}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'whatsapp' && (
            <WhatsAppForm
              routeId={routeData?.routeId}
              setLoading={setLoading}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'payment' && stripePromise && (
            <Elements stripe={stripePromise}>
              <PaymentForm
                routeId={routeData?.routeId}
                amount={routeData ? parseFloat(routeData.route.totalDistance) * 10 : 250}
                setLoading={setLoading}
                showNotification={showNotification}
              />
            </Elements>
          )}
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <p>Finding your ride...</p>
        </div>
      )}

      {/* Footer */}
      <footer className="app-footer">
        <p>
          Built with React + Node.js + PostgreSQL + Dijkstra Algorithm
        </p>
      </footer>
    </div>
  );
}

export default App;