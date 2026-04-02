// frontend/src/services/socket.js
// Socket.io client for real-time features

import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    if (this.socket?.connected) return this.socket;

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true
    });

    this.socket.on('connect', () => {
      console.log('🔌 Connected to server');
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Disconnected from server');
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // ==================== RIDER EVENTS ====================

  // Request a ride
  requestRide(rideData) {
    this.socket?.emit('ride:request', rideData);
  }

  // Listen for ride accepted
  onRideAccepted(callback) {
    this.socket?.on('ride:accepted', callback);
  }

  // Listen for driver location updates
  onDriverLocation(callback) {
    this.socket?.on('ride:driverLocation', callback);
  }

  // Listen for ride status updates
  onRideStatus(callback) {
    this.socket?.on('ride:statusUpdate', callback);
  }

  // Listen for no drivers available
  onNoDrivers(callback) {
    this.socket?.on('ride:noDrivers', callback);
  }

  // Listen for searching status
  onSearching(callback) {
    this.socket?.on('ride:searching', callback);
  }

  // ==================== DRIVER EVENTS ====================

  // Go online as driver
  goOnline(driverData) {
    this.socket?.emit('driver:online', driverData);
  }

  // Update driver location
  updateLocation(location) {
    this.socket?.emit('driver:location', location);
  }

  // Listen for new ride requests
  onNewRideRequest(callback) {
    this.socket?.on('ride:newRequest', callback);
  }

  // Accept a ride
  acceptRide(rideData) {
    this.socket?.emit('ride:accept', rideData);
  }

  // Update ride status (arrived, started, completed)
  updateRideStatus(rideId, status) {
    this.socket?.emit('ride:status', { rideId, status });
  }

  // ==================== GENERAL ====================

  // Get active drivers count
  onDriversCount(callback) {
    this.socket?.on('drivers:count', callback);
  }

  // Remove listener
  off(event) {
    this.socket?.off(event);
  }

  // Remove all listeners
  removeAllListeners() {
    this.socket?.removeAllListeners();
  }
}

export const socketService = new SocketService();
export default socketService;
