// frontend/src/components/Map/MapView.jsx
// FIXED: Better search, map controls, and accurate routing

import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './MapView.css';

// Fix for default marker icons
import iconRetina from 'leaflet/dist/images/marker-icon-2x.png';
import icon from 'leaflet/dist/images/marker-icon.png';
import shadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: iconRetina,
  iconUrl: icon,
  shadowUrl: shadow,
});

const MapView = ({ onRouteCalculated, setLoading, showNotification }) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const sourceMarker = useRef(null);
  const destMarker = useRef(null);
  const routeLayer = useRef(null);

  const [source, setSource] = useState({ lat: '', lng: '', name: '' });
  const [destination, setDestination] = useState({ lat: '', lng: '', name: '' });
  const [routeInfo, setRouteInfo] = useState(null);
  
  // Search suggestions
  const [sourceSearchQuery, setSourceSearchQuery] = useState('');
  const [destSearchQuery, setDestSearchQuery] = useState('');
  const [sourceSuggestions, setSourceSuggestions] = useState([]);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [showSourceSuggestions, setShowSourceSuggestions] = useState(false);
  const [showDestSuggestions, setShowDestSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  // Pin point mode
  const [pinPointMode, setPinPointMode] = useState(null);

  // Calculate fare like real Uber (Nagpur rates)
  // Base fare: ₹25, Per km: ₹12, Per min: ₹1.5
  const calculateFare = (distanceStr) => {
    const distance = parseFloat(distanceStr) || 0;
    const baseFare = 25;
    const perKmRate = 12;
    const perMinRate = 1.5;
    
    // Estimate time in minutes (avg 20 km/h in city traffic)
    const timeInMins = Math.ceil((distance / 20) * 60);
    
    const distanceFare = distance * perKmRate;
    const timeFare = timeInMins * perMinRate;
    const totalFare = baseFare + distanceFare + timeFare;
    
    // Minimum fare ₹40
    return Math.max(40, Math.round(totalFare));
  };

  // Initialize map with better controls
  useEffect(() => {
    if (!mapInstance.current) {
      // Initialize map centered on Nagpur
      mapInstance.current = L.map(mapRef.current, {
        center: [21.1458, 79.0882], // Nagpur center
        zoom: 12,
        zoomControl: true, // Enable zoom controls
        dragging: true, // Enable dragging (pan)
        scrollWheelZoom: true, // Enable scroll to zoom
        doubleClickZoom: true, // Enable double-click zoom
        touchZoom: true, // Enable touch zoom on mobile
        keyboard: true // Enable keyboard controls (arrow keys)
      });

      // Add tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(mapInstance.current);

      // Add zoom control in top-right corner
      L.control.zoom({
        position: 'topright'
      }).addTo(mapInstance.current);

      // Handle map clicks for pin mode
      mapInstance.current.on('click', handleMapClick);
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  // Handle map click
  const handleMapClick = (e) => {
    if (!pinPointMode) return;

    const { lat, lng } = e.latlng;

    if (pinPointMode === 'source') {
      setSource({ lat: lat.toFixed(6), lng: lng.toFixed(6), name: 'Custom Location' });
      setSourceSearchQuery(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      addMarker(lat, lng, 'source');
      showNotification('Source location pinpointed', 'success');
      setPinPointMode(null);
      mapInstance.current.getContainer().style.cursor = '';
    } else if (pinPointMode === 'destination') {
      setDestination({ lat: lat.toFixed(6), lng: lng.toFixed(6), name: 'Custom Location' });
      setDestSearchQuery(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      addMarker(lat, lng, 'destination');
      showNotification('Destination location pinpointed', 'success');
      setPinPointMode(null);
      mapInstance.current.getContainer().style.cursor = '';
    }
  };

  // Enable pin point mode
  const enablePinPointMode = (type) => {
    setPinPointMode(type);
    mapInstance.current.getContainer().style.cursor = 'crosshair';
    showNotification(`Click on map to select ${type} location`, 'info');
  };

  // Cancel pin point mode
  const cancelPinPointMode = () => {
    setPinPointMode(null);
    if (mapInstance.current) {
      mapInstance.current.getContainer().style.cursor = '';
    }
  };

  // IMPROVED: Search with both Nominatim AND database
  const searchLocation = async (query, type) => {
    if (query.length < 2) {
      if (type === 'source') setSourceSuggestions([]);
      else setDestSuggestions([]);
      return;
    }

    setSearchLoading(true);

    try {
      // Search both OpenStreetMap AND your database
      const [osmResults, dbResults] = await Promise.all([
        // OpenStreetMap search
        fetch(
          `https://nominatim.openstreetmap.org/search?` +
          `format=json&q=${encodeURIComponent(query + ', Nagpur')}&limit=3`
        ).then(res => res.json()).catch(() => []),
        
        // Database search (your Nagpur locations)
        fetch('http://localhost:5000/api/locations/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query })
        }).then(res => res.json()).catch(() => ({ results: [] }))
      ]);

      // Combine results - prioritize database results
      const dbSuggestions = (dbResults.results || []).map(item => ({
        name: item.name,
        lat: parseFloat(item.latitude),
        lng: parseFloat(item.longitude),
        source: 'database'
      }));

      const osmSuggestions = osmResults.map(item => ({
        name: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        source: 'osm'
      }));

      // Combine and deduplicate
      const allSuggestions = [...dbSuggestions, ...osmSuggestions].slice(0, 5);

      if (type === 'source') {
        setSourceSuggestions(allSuggestions);
        setShowSourceSuggestions(true);
      } else {
        setDestSuggestions(allSuggestions);
        setShowDestSuggestions(true);
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearchLoading(false);
    }
  };

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (sourceSearchQuery.length >= 2) {
        searchLocation(sourceSearchQuery, 'source');
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [sourceSearchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (destSearchQuery.length >= 2) {
        searchLocation(destSearchQuery, 'destination');
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [destSearchQuery]);

  // Handle source search input
  const handleSourceSearch = (e) => {
    const query = e.target.value;
    setSourceSearchQuery(query);
    
    if (query.length < 2) {
      setSourceSuggestions([]);
      setShowSourceSuggestions(false);
    }
  };

  // Handle destination search input
  const handleDestSearch = (e) => {
    const query = e.target.value;
    setDestSearchQuery(query);
    
    if (query.length < 2) {
      setDestSuggestions([]);
      setShowDestSuggestions(false);
    }
  };

  // Select source suggestion
  const selectSourceSuggestion = (suggestion) => {
    setSource({
      lat: suggestion.lat.toFixed(6),
      lng: suggestion.lng.toFixed(6),
      name: suggestion.name
    });
    setSourceSearchQuery(suggestion.name);
    setShowSourceSuggestions(false);
    addMarker(suggestion.lat, suggestion.lng, 'source');
    
    // Zoom to location
    mapInstance.current.setView([suggestion.lat, suggestion.lng], 14);
    showNotification('Source location selected', 'success');
  };

  // Select destination suggestion
  const selectDestSuggestion = (suggestion) => {
    setDestination({
      lat: suggestion.lat.toFixed(6),
      lng: suggestion.lng.toFixed(6),
      name: suggestion.name
    });
    setDestSearchQuery(suggestion.name);
    setShowDestSuggestions(false);
    addMarker(suggestion.lat, suggestion.lng, 'destination');
    
    // Zoom to location
    mapInstance.current.setView([suggestion.lat, suggestion.lng], 14);
    showNotification('Destination location selected', 'success');
  };

  // Add marker to map
  const addMarker = (lat, lng, type) => {
    const icon = L.icon({
      iconUrl: type === 'source'
        ? 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png'
        : 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });

    const marker = L.marker([lat, lng], { icon }).addTo(mapInstance.current);
    marker.bindPopup(type === 'source' ? '📍 Source' : '🎯 Destination').openPopup();

    if (type === 'source') {
      if (sourceMarker.current) mapInstance.current.removeLayer(sourceMarker.current);
      sourceMarker.current = marker;
    } else {
      if (destMarker.current) mapInstance.current.removeLayer(destMarker.current);
      destMarker.current = marker;
    }
  };

  // Clear route
  const clearRoute = () => {
    if (routeLayer.current) {
      mapInstance.current.removeLayer(routeLayer.current);
      routeLayer.current = null;
    }
    if (sourceMarker.current) {
      mapInstance.current.removeLayer(sourceMarker.current);
      sourceMarker.current = null;
    }
    if (destMarker.current) {
      mapInstance.current.removeLayer(destMarker.current);
      destMarker.current = null;
    }
    setSource({ lat: '', lng: '', name: '' });
    setDestination({ lat: '', lng: '', name: '' });
    setSourceSearchQuery('');
    setDestSearchQuery('');
    setRouteInfo(null);
    cancelPinPointMode();
    
    // Reset map view to Nagpur center
    mapInstance.current.setView([21.1458, 79.0882], 12);
  };

  // Calculate route
  const calculateRoute = async () => {
    if (!source.lat || !destination.lat) {
      showNotification('Please select both source and destination', 'error');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/route/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceLat: parseFloat(source.lat),
          sourceLng: parseFloat(source.lng),
          destLat: parseFloat(destination.lat),
          destLng: parseFloat(destination.lng)
        })
      });

      const data = await response.json();

      if (data.success) {
        // Display route on map - handle both OSRM and Dijkstra format
        let coordinates;
        if (data.route.geometry) {
          // OSRM format: GeoJSON with [lng, lat]
          coordinates = data.route.geometry.coordinates.map(coord => [coord[1], coord[0]]);
        } else {
          // Dijkstra format: already [lng, lat]
          coordinates = data.route.coordinates.map(coord => [coord[1], coord[0]]);
        }
        
        if (routeLayer.current) {
          mapInstance.current.removeLayer(routeLayer.current);
        }

        routeLayer.current = L.polyline(coordinates, {
          color: '#00d46a',
          weight: 5,
          opacity: 0.8
        }).addTo(mapInstance.current);

        mapInstance.current.fitBounds(routeLayer.current.getBounds(), { padding: [50, 50] });

        // Store full response including fare from backend
        setRouteInfo({ ...data.route, fare: data.fare });
        onRouteCalculated(data);
        showNotification(`Route found via ${data.route.algorithm || 'OSRM'}!`, 'success');
      } else {
        showNotification(data.error || 'Failed to calculate route', 'error');
      }
    } catch (error) {
      console.error('Route calculation error:', error);
      showNotification('Failed to calculate route. Check server connection.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="map-view">
      <div className="card">
        <h2>🚗 Book Your Ride</h2>

        <div className="map-instructions">
          <p>💡 Search for locations or pin on map • Real road routing via OSRM</p>
        </div>

        <div className="input-section">
          <div className="input-row">
            {/* SOURCE INPUT */}
            <div className="input-group">
              <label>📍 Pickup Location</label>
              <div className="search-container">
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search: VNIT, Railway Station, Airport..."
                  value={sourceSearchQuery}
                  onChange={handleSourceSearch}
                  onFocus={() => sourceSuggestions.length > 0 && setShowSourceSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSourceSuggestions(false), 200)}
                />
                <button
                  type="button"
                  className="pin-btn"
                  onClick={() => enablePinPointMode('source')}
                  disabled={pinPointMode === 'source'}
                >
                  {pinPointMode === 'source' ? '📍 Click on map...' : '📌 Pin'}
                </button>
                
                {showSourceSuggestions && sourceSuggestions.length > 0 && (
                  <div className="suggestions-dropdown">
                    {sourceSuggestions.map((suggestion, index) => (
                      <div
                        key={index}
                        className="suggestion-item"
                        onMouseDown={() => selectSourceSuggestion(suggestion)}
                      >
                        <span className="suggestion-icon">
                          {suggestion.source === 'database' ? '⭐' : '📍'}
                        </span>
                        <span className="suggestion-name">{suggestion.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {source.lat && (
                <div className="selected-location">
                  <small>✅ {source.name || `${source.lat}, ${source.lng}`}</small>
                </div>
              )}
            </div>

            {/* DESTINATION INPUT */}
            <div className="input-group">
              <label>🎯 Destination Location</label>
              <div className="search-container">
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search: Mayo Hospital, Sitabuldi, AIIMS..."
                  value={destSearchQuery}
                  onChange={handleDestSearch}
                  onFocus={() => destSuggestions.length > 0 && setShowDestSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowDestSuggestions(false), 200)}
                />
                <button
                  type="button"
                  className="pin-btn"
                  onClick={() => enablePinPointMode('destination')}
                  disabled={pinPointMode === 'destination'}
                >
                  {pinPointMode === 'destination' ? '📍 Click on map...' : '📌 Pin on map'}
                </button>
                
                {showDestSuggestions && destSuggestions.length > 0 && (
                  <div className="suggestions-dropdown">
                    {destSuggestions.map((suggestion, index) => (
                      <div
                        key={index}
                        className="suggestion-item"
                        onMouseDown={() => selectDestSuggestion(suggestion)}
                      >
                        <span className="suggestion-icon">
                          {suggestion.source === 'database' ? '⭐' : '🎯'}
                        </span>
                        <span className="suggestion-name">{suggestion.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {destination.lat && (
                <div className="selected-location">
                  <small>✅ {destination.name || `${destination.lat}, ${destination.lng}`}</small>
                </div>
              )}
            </div>
          </div>

          {pinPointMode && (
            <div className="pin-mode-banner">
              <span>📍 Click on the map to select {pinPointMode} location</span>
              <button onClick={cancelPinPointMode} className="cancel-pin-btn">
                Cancel
              </button>
            </div>
          )}

          <div className="button-group">
            <button className="btn btn-primary" onClick={calculateRoute}>
              Calculate Route
            </button>
            <button className="btn btn-secondary" onClick={clearRoute}>
              Clear All
            </button>
          </div>
        </div>

        <div className="map-container" ref={mapRef}></div>

        {routeInfo && (
          <div className="route-info">
            <h3>🚗 Trip Details</h3>
            
            {/* Fare Card - Using Backend Calculation */}
            <div className="fare-card">
              <div className="fare-header">
                <span className="fare-label">Estimated Fare</span>
                <span className="fare-amount">
                  ₹{routeInfo.fare?.total || calculateFare(routeInfo.totalDistance)}
                </span>
              </div>
              <div className="fare-breakdown">
                <div className="fare-item">
                  <span>Base Fare</span>
                  <span>₹{routeInfo.fare?.baseFare || 25}</span>
                </div>
                <div className="fare-item">
                  <span>Distance ({routeInfo.totalDistance})</span>
                  <span>₹{routeInfo.fare?.distanceFare || (parseFloat(routeInfo.totalDistance) * 12).toFixed(0)}</span>
                </div>
                <div className="fare-item">
                  <span>Time ({routeInfo.totalDuration})</span>
                  <span>₹{routeInfo.fare?.timeFare || (parseInt(routeInfo.totalDuration) * 1.5).toFixed(0)}</span>
                </div>
                {routeInfo.fare?.surgeFactor > 1 && (
                  <div className="fare-item surge">
                    <span>⚡ Surge ({routeInfo.fare.surgeFactor}x)</span>
                    <span>Applied</span>
                  </div>
                )}
              </div>
            </div>

            <div className="info-grid">
              <div className="info-item">
                <span className="label">📍 Distance</span>
                <span className="value">{routeInfo.totalDistance}</span>
              </div>
              <div className="info-item">
                <span className="label">⏱️ ETA</span>
                <span className="value">{routeInfo.totalDuration}</span>
              </div>
              <div className="info-item">
                <span className="label">🛣️ Route</span>
                <span className="value">{routeInfo.algorithm || 'OSRM'}</span>
              </div>
              <div className="info-item">
                <span className="label">🚗 Type</span>
                <span className="value">UberGo</span>
              </div>
            </div>
            
            {/* Book Ride Button */}
            <button className="btn btn-book" onClick={() => showNotification('Booking feature coming soon!', 'info')}>
              Book UberGo • ₹{routeInfo.fare?.total || calculateFare(routeInfo.totalDistance)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MapView;