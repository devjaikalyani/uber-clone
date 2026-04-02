// frontend/src/components/WhatsApp/WhatsAppForm.jsx

import React, { useState } from 'react';
import './WhatsAppForm.css';

const WhatsAppForm = ({ routeId, setLoading, showNotification }) => {
  const [formData, setFormData] = useState({
    phone: '+91',
    templateName: 'hello_world',
    parameters: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.phone || formData.phone.length < 10) {
      showNotification('Please enter a valid phone number', 'error');
      return;
    }

    setLoading(true);

    try {
      const params = formData.parameters
        ? formData.parameters.split(',').map(p => p.trim())
        : [];

      const response = await fetch('http://localhost:5000/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: formData.phone,
          templateName: formData.templateName,
          parameters: params,
          routeId: routeId || null
        })
      });

      const data = await response.json();

      if (data.success) {
        showNotification(`✅ WhatsApp message sent! Message ID: ${data.messageId}`, 'success');
        setFormData({ ...formData, parameters: '' });
      } else {
        showNotification(`❌ ${data.error}`, 'error');
      }
    } catch (error) {
      console.error('WhatsApp error:', error);
      showNotification('Failed to send WhatsApp message', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="whatsapp-form">
      <div className="card">
        <h2> WhatsApp Notification</h2>

        <div className="alert alert-info">
          <strong> Important:</strong> WhatsApp requires pre-approved templates and user opt-in.
          Make sure the recipient has opted in to receive messages.
        </div>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Phone Number (with country code)</label>
            <input
              type="tel"
              placeholder="+919876543210"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              required
            />
          </div>

          <div className="input-group">
            <label>Template Name</label>
            <select
              value={formData.templateName}
              onChange={(e) => setFormData({ ...formData, templateName: e.target.value })}
            >
              <option value="hello_world">Hello World (Default)</option>
              <option value="ride_confirmation_1">Ride Confirmation</option>
              <option value="payment_confirmation_1">Payment Confirmation</option>
            </select>
          </div>

          <div className="input-group">
            <label>Parameters (comma-separated, optional)</label>
            <input
              type="text"
              placeholder="John, 5 mins, 12.5 km"
              value={formData.parameters}
              onChange={(e) => setFormData({ ...formData, parameters: e.target.value })}
            />
            <small>Example: Name, ETA, Distance</small>
          </div>

          {routeId && (
            <div className="info-box">
              <strong> Linked Route ID:</strong> {routeId}
            </div>
          )}

          <button type="submit" className="btn btn-success">
            Send WhatsApp Message
          </button>
        </form>

        <div className="features-list">
          <h3> Features Implemented:</h3>
          <ul>
            <li>✅ Meta WhatsApp Cloud API integration</li>
            <li>✅ Template-based messaging for compliance</li>
            <li>✅ User opt-in requirement handling</li>
            <li>✅ Error handling and logging</li>
            <li>✅ Database logging of all messages</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppForm;