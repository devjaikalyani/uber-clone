// frontend/src/components/Payment/PaymentForm.jsx

import React, { useState } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import './PaymentForm.css';

const PaymentForm = ({ routeId, amount, setLoading, showNotification }) => {
  const stripe = useStripe();
  const elements = useElements();

  const [paymentAmount, setPaymentAmount] = useState(amount || 250);
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentStatus, setPaymentStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      showNotification('Stripe has not loaded yet', 'error');
      return;
    }

    if (paymentAmount < 1) {
      showNotification('Amount must be at least ₹1', 'error');
      return;
    }

    setLoading(true);
    setPaymentStatus(null);

    try {
      // Step 1: Create payment intent
      const intentResponse = await fetch('http://localhost:5000/api/payment/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: paymentAmount,
          routeId: routeId || null,
          customerEmail,
          customerPhone
        })
      });

      const intentData = await intentResponse.json();

      if (!intentData.success) {
        throw new Error(intentData.error);
      }

      // Step 2: Confirm payment with Stripe
      const cardElement = elements.getElement(CardElement);
      
      const { error, paymentIntent } = await stripe.confirmCardPayment(
        intentData.clientSecret,
        {
          payment_method: {
            card: cardElement,
            billing_details: {
              email: customerEmail || undefined,
              phone: customerPhone || undefined
            }
          }
        }
      );

      if (error) {
        setPaymentStatus({
          success: false,
          message: error.message
        });
        showNotification(`❌ Payment failed: ${error.message}`, 'error');
      } else if (paymentIntent.status === 'succeeded') {
        // Step 3: Confirm payment in backend
        await fetch('http://localhost:5000/api/payment/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentIntentId: paymentIntent.id
          })
        });

        setPaymentStatus({
          success: true,
          message: `Payment of ₹${paymentAmount} successful!`,
          paymentId: paymentIntent.id
        });
        showNotification(`✅ Payment successful! Amount: ₹${paymentAmount}`, 'success');

        // Clear form
        cardElement.clear();
        setCustomerEmail('');
        setCustomerPhone('');
      }
    } catch (error) {
      console.error('Payment error:', error);
      setPaymentStatus({
        success: false,
        message: error.message
      });
      showNotification('Payment failed. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: '#32325d',
        fontFamily: '"Segoe UI", sans-serif',
        '::placeholder': {
          color: '#aab7c4'
        }
      },
      invalid: {
        color: '#fa755a',
        iconColor: '#fa755a'
      }
    }
  };

  return (
    <div className="payment-form">
      <div className="card">
        <h2> Payment Integration</h2>

        <div className="alert alert-warning">
          <strong> Test Mode:</strong> Use test card 4242 4242 4242 4242, any future expiry, any CVC
        </div>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Amount (₹)</label>
            <input
              type="number"
              placeholder="250"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(parseFloat(e.target.value))}
              min="1"
              step="0.01"
              required
            />
          </div>

          <div className="input-group">
            <label>Email (optional)</label>
            <input
              type="email"
              placeholder="customer@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label>Phone (optional)</label>
            <input
              type="tel"
              placeholder="+919876543210"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label>Card Details</label>
            <div className="card-element-container">
              <CardElement options={cardElementOptions} />
            </div>
          </div>

          {routeId && (
            <div className="info-box">
              <strong> Linked Route ID:</strong> {routeId}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={!stripe}
          >
            Pay ₹{paymentAmount}
          </button>
        </form>

        {paymentStatus && (
          <div className={`payment-result ${paymentStatus.success ? 'success' : 'error'}`}>
            <div className="result-icon">
              {paymentStatus.success ? '✓' : '✗'}
            </div>
            <h3>{paymentStatus.success ? 'Payment Successful!' : 'Payment Failed'}</h3>
            <p>{paymentStatus.message}</p>
            {paymentStatus.paymentId && (
              <small>Payment ID: {paymentStatus.paymentId}</small>
            )}
          </div>
        )}

        <div className="test-cards">
          <h3> Test Cards:</h3>
          <table>
            <thead>
              <tr>
                <th>Card Number</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>4242 4242 4242 4242</td>
                <td>✅ Success</td>
              </tr>
              <tr>
                <td>4000 0000 0000 0002</td>
                <td>❌ Declined</td>
              </tr>
              <tr>
                <td>4000 0000 0000 9995</td>
                <td>⚠️ Insufficient Funds</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="features-list">
          <h3> Features Implemented:</h3>
          <ul>
            <li>✅ Stripe payment integration</li>
            <li>✅ Secure payment flow</li>
            <li>✅ Real-time status updates</li>
            <li>✅ Database logging of transactions</li>
            <li>✅ Error handling and recovery</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default PaymentForm;