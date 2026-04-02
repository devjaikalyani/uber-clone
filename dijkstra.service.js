// backend/services/dijkstra.service.js
// Dijkstra's Algorithm Implementation for Shortest Path Calculation

const pool = require('../config/database');

class DijkstraService {
  /**
   * Calculate shortest path between source and destination nodes
   * @param {string} sourceNodeId - Source node ID
   * @param {string} destNodeId - Destination node ID
   * @returns {Object} - Path details with distance and duration
   */
  async calculateShortestPath(sourceNodeId, destNodeId) {
    try {
      // Step 1: Get all nodes and edges from database
      const { nodes, edges } = await this.getGraphData();

      // Step 2: Build adjacency list for the graph
      const graph = this.buildGraph(nodes, edges);

      // Step 3: Run Dijkstra's algorithm
      const result = this.dijkstra(graph, sourceNodeId, destNodeId);

      if (!result.path || result.path.length === 0) {
        throw new Error('No path found between source and destination');
      }

      // Step 4: Calculate detailed route information
      const routeDetails = await this.getRouteDetails(result.path, nodes, edges);

      return {
        success: true,
        path: result.path,
        totalDistance: result.distance,
        totalDuration: result.duration,
        routeDetails
      };

    } catch (error) {
      console.error('Dijkstra calculation error:', error);
      throw error;
    }
  }

  /**
   * Find nearest node to given coordinates
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @returns {string} - Nearest node ID
   */
  async findNearestNode(lat, lng) {
    try {
      const query = `
        SELECT 
          node_id,
          name,
          latitude,
          longitude,
          (
            6371 * acos(
              cos(radians($1)) * cos(radians(latitude)) * 
              cos(radians(longitude) - radians($2)) + 
              sin(radians($1)) * sin(radians(latitude))
            )
          ) AS distance
        FROM graph_nodes
        ORDER BY distance ASC
        LIMIT 1
      `;

      const result = await pool.query(query, [lat, lng]);

      if (result.rows.length === 0) {
        throw new Error('No nodes found in database');
      }

      return result.rows[0];
    } catch (error) {
      console.error('Find nearest node error:', error);
      throw error;
    }
  }

  /**
   * Get all graph data from database
   * @returns {Object} - Nodes and edges data
   */
  async getGraphData() {
    try {
      const nodesQuery = 'SELECT * FROM graph_nodes';
      const edgesQuery = 'SELECT * FROM graph_edges';

      const [nodesResult, edgesResult] = await Promise.all([
        pool.query(nodesQuery),
        pool.query(edgesQuery)
      ]);

      return {
        nodes: nodesResult.rows,
        edges: edgesResult.rows
      };
    } catch (error) {
      console.error('Get graph data error:', error);
      throw error;
    }
  }

  /**
   * Build adjacency list representation of the graph
   * @param {Array} nodes - Array of nodes
   * @param {Array} edges - Array of edges
   * @returns {Object} - Adjacency list graph
   */
  buildGraph(nodes, edges) {
    const graph = {};

    // Initialize graph with all nodes
    nodes.forEach(node => {
      graph[node.node_id] = [];
    });

    // Add edges to the graph
    edges.forEach(edge => {
      graph[edge.from_node_id].push({
        to: edge.to_node_id,
        distance: parseFloat(edge.distance),
        duration: parseInt(edge.duration)
      });

      // If bidirectional, add reverse edge
      if (edge.is_bidirectional) {
        graph[edge.to_node_id].push({
          to: edge.from_node_id,
          distance: parseFloat(edge.distance),
          duration: parseInt(edge.duration)
        });
      }
    });

    return graph;
  }

  /**
   * Dijkstra's Algorithm Implementation
   * @param {Object} graph - Adjacency list graph
   * @param {string} start - Start node ID
   * @param {string} end - End node ID
   * @returns {Object} - Shortest path details
   */
  dijkstra(graph, start, end) {
    // Priority queue implementation using array (can be optimized with heap)
    const distances = {};
    const durations = {};
    const previous = {};
    const visited = new Set();
    const queue = [];

    // Initialize distances to infinity
    Object.keys(graph).forEach(node => {
      distances[node] = Infinity;
      durations[node] = Infinity;
      previous[node] = null;
    });

    // Distance to start node is 0
    distances[start] = 0;
    durations[start] = 0;
    queue.push({ node: start, distance: 0 });

    while (queue.length > 0) {
      // Sort queue by distance (can be optimized with min-heap)
      queue.sort((a, b) => a.distance - b.distance);
      
      const { node: currentNode } = queue.shift();

      // Skip if already visited
      if (visited.has(currentNode)) continue;
      
      // Mark as visited
      visited.add(currentNode);

      // If we reached the destination, stop
      if (currentNode === end) break;

      // Check all neighbors
      const neighbors = graph[currentNode] || [];
      
      neighbors.forEach(neighbor => {
        if (visited.has(neighbor.to)) return;

        const newDistance = distances[currentNode] + neighbor.distance;
        const newDuration = durations[currentNode] + neighbor.duration;

        // If we found a shorter path, update it
        if (newDistance < distances[neighbor.to]) {
          distances[neighbor.to] = newDistance;
          durations[neighbor.to] = newDuration;
          previous[neighbor.to] = currentNode;
          queue.push({ node: neighbor.to, distance: newDistance });
        }
      });
    }

    // Reconstruct path from end to start
    const path = [];
    let currentNode = end;

    while (currentNode !== null) {
      path.unshift(currentNode);
      currentNode = previous[currentNode];
    }

    // If path doesn't start with start node, no path exists
    if (path[0] !== start) {
      return {
        path: [],
        distance: Infinity,
        duration: Infinity
      };
    }

    return {
      path,
      distance: distances[end],
      duration: durations[end]
    };
  }

  /**
   * Get detailed route information including coordinates
   * @param {Array} path - Array of node IDs in the path
   * @param {Array} nodes - All nodes data
   * @param {Array} edges - All edges data
   * @returns {Object} - Detailed route information
   */
  async getRouteDetails(path, nodes, edges) {
    const nodeMap = {};
    nodes.forEach(node => {
      nodeMap[node.node_id] = node;
    });

    const routeDetails = {
      nodes: [],
      coordinates: [],
      segments: []
    };

    // Add node details and coordinates
    path.forEach(nodeId => {
      const node = nodeMap[nodeId];
      if (node) {
        routeDetails.nodes.push({
          id: node.node_id,
          name: node.name,
          lat: parseFloat(node.latitude),
          lng: parseFloat(node.longitude)
        });
        routeDetails.coordinates.push([
          parseFloat(node.longitude),
          parseFloat(node.latitude)
        ]);
      }
    });

    // Add segment details (connections between nodes)
    for (let i = 0; i < path.length - 1; i++) {
      const fromNode = path[i];
      const toNode = path[i + 1];

      const edge = edges.find(e => 
        e.from_node_id === fromNode && e.to_node_id === toNode
      );

      if (edge) {
        routeDetails.segments.push({
          from: fromNode,
          to: toNode,
          distance: parseFloat(edge.distance),
          duration: parseInt(edge.duration),
          roadType: edge.road_type
        });
      }
    }

    return routeDetails;
  }

  /**
   * Calculate route between two coordinates
   * @param {number} sourceLat - Source latitude
   * @param {number} sourceLng - Source longitude
   * @param {number} destLat - Destination latitude
   * @param {number} destLng - Destination longitude
   * @returns {Object} - Complete route information
   */
  async calculateRoute(sourceLat, sourceLng, destLat, destLng) {
    try {
      // Find nearest nodes to source and destination coordinates
      const sourceNode = await this.findNearestNode(sourceLat, sourceLng);
      const destNode = await this.findNearestNode(destLat, destLng);

      console.log('Source node:', sourceNode.name);
      console.log('Destination node:', destNode.name);

      // Calculate shortest path using Dijkstra
      const pathResult = await this.calculateShortestPath(
        sourceNode.node_id,
        destNode.node_id
      );

      // Format response
      return {
        success: true,
        source: {
          lat: sourceLat,
          lng: sourceLng,
          nearestNode: sourceNode.name,
          nodeId: sourceNode.node_id
        },
        destination: {
          lat: destLat,
          lng: destLng,
          nearestNode: destNode.name,
          nodeId: destNode.node_id
        },
        route: {
          path: pathResult.path,
          nodes: pathResult.routeDetails.nodes,
          coordinates: pathResult.routeDetails.coordinates,
          segments: pathResult.routeDetails.segments,
          totalDistance: pathResult.totalDistance.toFixed(2) + ' km',
          totalDuration: Math.round(pathResult.totalDuration / 60) + ' mins',
          algorithm: 'dijkstra'
        }
      };

    } catch (error) {
      console.error('Calculate route error:', error);
      throw error;
    }
  }
}

module.exports = new DijkstraService();