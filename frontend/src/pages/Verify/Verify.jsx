import React, { useContext, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle2, XCircle } from 'lucide-react';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import './Verify.css';

const Verify = () => {
  const { url, token, setCartItems } = useContext(StoreContext);
  const [searchParams] = useSearchParams();
  const success = searchParams.get('success');
  const orderId = searchParams.get('orderId');
  const sessionId = searchParams.get('session_id');
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('Checking your order payment status...');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const verifyPayment = async () => {
      if (!success || !orderId) {
        navigate('/');
        return;
      }
      try {
        const response = await axios.post(
          `${url}/api/order/verify`,
          { success, orderId, session_id: sessionId },
          token ? { headers: { Authorization: `Bearer ${token}`, token } } : undefined
        );
        if (!active) return;
        if (response.data?.success) {
          setCartItems({});
          setStatus('success');
          setMessage('Payment verified! Redirecting to your order history...');
          setTimeout(() => navigate('/myorders'), 1200);
        } else {
          setStatus('failed');
          setMessage(response.data?.message || 'Payment was cancelled or could not be verified.');
        }
      } catch (error) {
        if (!active) return;
        setStatus('failed');
        setMessage(
          error.response?.data?.message || 'Unable to verify payment right now. Please check My Orders.'
        );
      }
    };
    verifyPayment();
    return () => {
      active = false;
    };
  }, [success, orderId, sessionId, url, token, navigate, setCartItems]);

  return (
    <div className="verify-page">
      <div className="verify-card" role="status" aria-live="polite">
        {status === 'verifying' && <div className="verify-spinner" />}
        {status === 'success' && <CheckCircle2 size={44} className="verify-icon--success" />}
        {status === 'failed' && <XCircle size={44} className="verify-icon--failed" />}
        <h1>
          {status === 'verifying'
            ? 'Verifying Payment'
            : status === 'success'
            ? 'Payment Confirmed'
            : 'Payment Not Completed'}
        </h1>
        <p>{message}</p>
        {status === 'failed' && (
          <div className="verify-actions">
            <HeritageButton variant="primary" size="sm" to="/cart">
              Return to Cart
            </HeritageButton>
            <HeritageButton variant="secondary" size="sm" to="/myorders">
              View Orders
            </HeritageButton>
          </div>
        )}
      </div>
    </div>
  );
};

export default Verify;
