import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Package, RefreshCw, RotateCcw } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import './MyOrders.css';

const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reorderingId, setReorderingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const { url, token, currency, quickReorder } = useContext(StoreContext);
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError('');
      const response = await axios.post(
        `${url}/api/order/userorders`,
        {},
        { headers: { token } }
      );
      if (response.data?.success && Array.isArray(response.data.data)) {
        setOrders(response.data.data);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Failed to fetch orders', err);
      setError('Could not load your order history. Please try again.');
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [url, token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleReorder = async (order) => {
    setReorderingId(order._id);
    try {
      const added = await quickReorder(order.items || []);
      if (added > 0) {
        toast.success(`Added ${added} available dish(es) to your cart.`);
        navigate('/cart');
      } else {
        toast.info('None of the dishes from this order are currently available.');
      }
    } finally {
      setReorderingId(null);
    }
  };

  const handleCancelOrder = async (orderId) => {
    setCancellingId(orderId);
    try {
      const res = await axios.post(
        `${url}/api/order/${orderId}/cancel`,
        { reason: 'Cancelled by customer' },
        { headers: { token } }
      );
      if (res.data?.success) {
        toast.success('Order cancelled.');
        await fetchOrders();
      } else {
        toast.error(res.data?.message || 'Unable to cancel order.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="heritage-section orders-page">
      <div className="heritage-container">
        <div className="orders-page__header">
          <div>
            <span className="orders-page__eyebrow">Order History</span>
            <h1>My Dining Orders</h1>
          </div>
          {token && (
            <HeritageButton variant="secondary" size="sm" onClick={fetchOrders}>
              <RefreshCw size={15} /> Refresh Status
            </HeritageButton>
          )}
        </div>

        {!token ? (
          <EmptyState
            icon={Package}
            title="Sign In to View Your Orders"
            description="Sign in to track live preparation status and reorder your favorite dishes from The Second Wife."
            actionLabel="Return Home"
            actionTo="/"
          />
        ) : isLoading ? (
          <LoadingState count={3} label="Loading your orders" />
        ) : error ? (
          <ErrorState title="Unable to Load Orders" description={error} onRetry={fetchOrders} />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No Orders Placed Yet"
            description="Once you place an order from our menu, you can track its status and reorder here."
            actionLabel="Explore Menu"
            actionTo="/#explore-menu"
          />
        ) : (
          <div className="orders-list">
            {orders.map((order) => {
              const items = Array.isArray(order.items) ? order.items : [];
              const paymentLabel = order.payment
                ? 'Paid'
                : order.paymentMethod === 'COD'
                ? 'Cash on Delivery'
                : 'Payment Pending';

              return (
                <HeritageCard key={order._id} className="order-card">
                  <div className="order-card__top">
                    <div>
                      <span className="order-card__id">
                        Order #{String(order._id).slice(-8).toUpperCase()}
                      </span>
                      <span className="order-card__date">{formatDate(order.date || order.createdAt)}</span>
                    </div>
                    <div className="order-card__badges">
                      <span className={`order-badge order-badge--status`}>
                        {order.status || 'Food Processing'}
                      </span>
                      <span
                        className={`order-badge ${
                          order.payment ? 'order-badge--paid' : 'order-badge--pending'
                        }`}
                      >
                        {paymentLabel}
                      </span>
                    </div>
                  </div>

                  <div className="order-card__items">
                    {items.map((item, idx) => (
                      <span key={`${order._id}-${idx}`} className="order-item-chip">
                        {item.name} × {item.quantity}
                      </span>
                    ))}
                  </div>

                  <div className="order-card__bottom">
                    <div className="order-card__total">
                      <span>Total Amount</span>
                      <strong>
                        {currency}
                        {Number(order.amount || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className="order-card__actions">
                      {order.status === 'Food Processing' && (
                        <HeritageButton
                          variant="ghost"
                          size="sm"
                          disabled={cancellingId === order._id}
                          onClick={() => handleCancelOrder(order._id)}
                        >
                          {cancellingId === order._id ? 'Cancelling...' : 'Cancel Order'}
                        </HeritageButton>
                      )}
                      <HeritageButton variant="secondary" size="sm" onClick={fetchOrders}>
                        <RefreshCw size={14} /> Track Status
                      </HeritageButton>
                      <HeritageButton
                        variant="primary"
                        size="sm"
                        disabled={reorderingId === order._id}
                        onClick={() => handleReorder(order)}
                      >
                        <RotateCcw size={14} />
                        {reorderingId === order._id ? 'Adding...' : 'Quick Reorder'}
                      </HeritageButton>
                    </div>
                  </div>
                </HeritageCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrders;
