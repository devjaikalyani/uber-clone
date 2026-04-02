// backend/services/osrm.service.js
// OSRM (Open Source Routing Machine) Integration
// Uses real OpenStreetMap road data for accurate routing

const axios = require('axios');

class OSRMService {
  constructor() {
    // Public OSRM demo server (for development)
    // For production: self-host OSRM with India data
    this.baseUrl = process.env.OSRM_URL || 'https://router.project-osrm.org';
    this.profile = 'driving'; // car routing
  }

  /**
   * Calculate route between two points using OSRM
   * @param {number} sourceLat - Source latitude
   * @param {number} sourceLng - Source longitude
   * @param {number} destLat - Destination latitude
   * @param {number} destLng - Destination longitude
   * @returns {Object} - Route details with distance, duration, and geometry
   */
  async calculateRoute(sourceLat, sourceLng, destLat, destLng) {
    try {
      // OSRM uses lng,lat format (opposite of Google Maps)
      const coordinates = `${sourceLng},${sourceLat};${destLng},${destLat}`;
      
      const url = `${this.baseUrl}/route/v1/${this.profile}/${coordinates}`;
      
      const response = await axios.get(url, {
        params: {
          overview: 'full',        // Get full route geometry
          geometries: 'geojson',   // Return as GeoJSON
          steps: true,             // Include turn-by-turn directions
          annotations: 'true'      // Include distance/duration per segment
        },
        timeout: 10000 // 10 second timeout
      });

      if (response.data.code !== 'Ok') {
        throw new Error(`OSRM Error: ${response.data.code}`);
      }

      const route = response.data.routes[0];
      
      return {
        success: true,
        source: {
          lat: sourceLat,
          lng: sourceLng
        },
        destination: {
          lat: destLat,
          lng: destLng
        },
        route: {
          // Distance in km (OSRM returns meters)
          totalDistance: (route.distance / 1000).toFixed(2) + ' km',
          distanceValue: route.distance / 1000,
          
          // Duration in minutes (OSRM returns seconds)
          totalDuration: Math.ceil(route.duration / 60) + ' mins',
          durationValue: route.duration,
          
          // GeoJSON geometry for map display
          geometry: route.geometry,
          
          // Coordinates array [lng, lat] for polyline
          coordinates: route.geometry.coordinates,
          
          // Turn-by-turn steps
          steps: this.formatSteps(route.legs[0].steps),
          
          // Algorithm used
          algorithm: 'OSRM'
        }
      };

    } catch (error) {
      console.error('OSRM routing error:', error.message);
      throw error;
    }
  }

  /**
   * Format turn-by-turn directions
   */
  formatSteps(steps) {
    return steps.map((step, index) => ({
      instruction: step.maneuver.type + (step.maneuver.modifier ? ` ${step.maneuver.modifier}` : ''),
      distance: (step.distance / 1000).toFixed(2) + ' km',
      duration: Math.ceil(step.duration / 60) + ' mins',
      name: step.name || 'unnamed road',
      mode: step.mode
    }));
  }

  /**
   * Get distance matrix for multiple points (for driver matching)
   * @param {Array} sources - Array of {lat, lng} source points
   * @param {Array} destinations - Array of {lat, lng} destination points
   */
  async getDistanceMatrix(sources, destinations) {
    try {
      // Format coordinates: all sources, then all destinations
      const allCoords = [...sources, ...destinations]
        .map(p => `${p.lng},${p.lat}`)
        .join(';');

      const sourceIndices = sources.map((_, i) => i).join(';');
      const destIndices = destinations.map((_, i) => i + sources.length).join(';');

      const url = `${this.baseUrl}/table/v1/${this.profile}/${allCoords}`;
      
      const response = await axios.get(url, {
        params: {
          sources: sourceIndices,
          destinations: destIndices,
          annotations: 'duration,distance'
        },
        timeout: 15000
      });

      if (response.data.code !== 'Ok') {
        throw new Error(`OSRM Table Error: ${response.data.code}`);
      }

      return {
        success: true,
        durations: response.data.durations, // seconds
        distances: response.data.distances  // meters
      };

    } catch (error) {
      console.error('OSRM distance matrix error:', error.message);
      throw error;
    }
  }

  /**
   * Find nearest road point to coordinates (snap to road)
   */
  async snapToRoad(lat, lng) {
    try {
      const url = `${this.baseUrl}/nearest/v1/${this.profile}/${lng},${lat}`;
      
      const response = await axios.get(url, {
        params: { number: 1 },
        timeout: 5000
      });

      if (response.data.code !== 'Ok' || !response.data.waypoints.length) {
        return { lat, lng }; // Return original if no snap point
      }

      const waypoint = response.data.waypoints[0];
      return {
        lat: waypoint.location[1],
        lng: waypoint.location[0],
        name: waypoint.name || 'Road',
        distance: waypoint.distance // meters from original point
      };

    } catch (error) {
      console.error('OSRM snap error:', error.message);
      return { lat, lng };
    }
  }

  /**
   * Check if OSRM service is available
   */
  async healthCheck() {
    try {
      // Simple route request to check service
      const response = await axios.get(
        `${this.baseUrl}/route/v1/driving/79.0882,21.1458;79.0900,21.1500`,
        { timeout: 5000 }
      );
      return response.data.code === 'Ok';
    } catch {
      return false;
    }
  }
}

module.exports = new OSRMService();
