import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Banknote, QrCode, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { LoadingState } from '../../components/ui/StateViews';
import UpiQrPanel from '../../components/ui/UpiQrPanel';
import './PlaceOrder.css';

const UTR_REGEX = /^[A-Z0-9]{12,22}$/;

const PlaceOrder = () => {
  const [payment, setPayment] = useState('cod');
  const [utr, setUtr] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const orderPlacedRef = useRef(false);
  const [data, setData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    street: '',
    city: 'Sanchi Region (Demo)',
    state: 'Madhya Pradesh',
    zipcode: '000000',
    country: 'India',
    phone: '',
    specialInstructions: '',
  });

  const {
    getTotalCartAmount,
    token,
    food_list,
    foodLoading,
    cartLoading,
    cartItems,
    url,
    setCartItems,
    currency,
    deliveryCharge,
    computeOrderTotals,
  } = useContext(StoreContext);

  const navigate = useNavigate();

  const orderItems = useMemo(() => {
    const items = [];
    food_list.forEach((item) => {
      if (cartItems[item._id] > 0 && item.available !== false) {
        items.push({
          _id: item._id,
          name: item.name,
          price: item.price,
          quantity: cartItems[item._id],
        });
      }
    });
    return items;
  }, [food_list, cartItems]);

  const subtotal = getTotalCartAmount();
  const totals = computeOrderTotals
    ? computeOrderTotals(subtotal)
    : {
        subtotal,
        deliveryFee: subtotal === 0 ? 0 : deliveryCharge,
        taxRatePercent: 0,
        taxAmount: 0,
        grandTotal: subtotal === 0 ? 0 : subtotal + deliveryCharge,
      };
  const total = totals.grandTotal;
  const isHydrating = Boolean(token) && (foodLoading || cartLoading);

  useEffect(() => {
    if (orderPlacedRef.current) return;
    if (!token) {
      toast.error('Please sign in first to place an order.');
      navigate('/cart');
    } else if (!isHydrating && subtotal === 0) {
      navigate('/cart');
    }
  }, [token, isHydrating, subtotal, navigate]);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!data.firstName.trim()) next.firstName = 'First name is required.';
    if (!data.lastName.trim()) next.lastName = 'Last name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!data.street.trim() || data.street.trim().length < 4) {
      next.street = 'Enter your street / room / suite address.';
    }
    if (!data.city.trim()) next.city = 'City is required.';
    if (!data.state.trim()) next.state = 'State is required.';
    if (!/^[A-Za-z0-9\s-]{4,10}$/.test(data.zipcode.trim())) {
      next.zipcode = 'Enter a valid postal / PIN code.';
    }
    const cleanPhone = data.phone.replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      next.phone = 'Enter a valid 10–15 digit phone number.';
    }
    if (payment === 'upi_qr') {
      const normalizedUtr = utr.replace(/\s+/g, '').trim().toUpperCase();
      if (!UTR_REGEX.test(normalizedUtr)) {
        next.utr = 'Enter a valid 12–22 character alphanumeric UPI UTR.';
      }
    }
    return next;
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Please review the highlighted delivery fields.');
      return;
    }

    setIsSubmitting(true);
    const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const orderData = {
      address: {
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim(),
        street: data.street.trim(),
        city: data.city.trim(),
        state: data.state.trim(),
        zipcode: data.zipcode.trim(),
        country: data.country.trim() || 'India',
        phone: data.phone.trim(),
      },
      items: orderItems.map((i) => ({ _id: i._id, quantity: i.quantity })),
      specialInstructions: data.specialInstructions.trim(),
      idempotencyKey,
    };

    try {
      if (payment === 'upi_qr') {
        const upiPayload = {
          ...orderData,
          upiTransactionReference: utr.replace(/\s+/g, '').trim().toUpperCase(),
        };
        const response = await axios.post(`${url}/api/order/placeupi`, upiPayload, {
          headers: { Authorization: `Bearer ${token}`, token },
        });
        if (response.data?.success) {
          orderPlacedRef.current = true;
          setCartItems({});
          toast.success(
            response.data.message || 'UPI order submitted. Payment will be verified by the resort.'
          );
          navigate('/myorders');
        } else {
          toast.error(response.data?.message || 'Unable to submit UPI order.');
        }
      } else {
        const response = await axios.post(`${url}/api/order/placecod`, orderData, {
          headers: { Authorization: `Bearer ${token}`, token },
        });
        if (response.data?.success) {
          orderPlacedRef.current = true;
          setCartItems({});
          toast.success(response.data.message || 'Order placed successfully!');
          navigate('/myorders');
        } else {
          toast.error(response.data?.message || 'Unable to place order.');
        }
      }
    } catch (error) {
      console.error('Failed to place order', error);
      toast.error(error.response?.data?.message || 'Something went wrong while placing your order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="heritage-section checkout-page">
      <div className="heritage-container">
        <div className="checkout-header">
          <span className="checkout-eyebrow">Secure Checkout</span>
          <h1>Complete Your Dining Order</h1>
        </div>

        {isHydrating ? (
          <LoadingState count={2} label="Preparing checkout" />
        ) : (
        <form onSubmit={placeOrder} className="checkout-grid" noValidate>
          <HeritageCard className="checkout-form-card">
            <h2>Delivery Details</h2>
            <div className="checkout-row-2">
              <div className="checkout-field">
                <label htmlFor="co-firstName">First Name *</label>
                <input
                  id="co-firstName"
                  type="text"
                  name="firstName"
                  onChange={onChangeHandler}
                  value={data.firstName}
                  required
                />
                {errors.firstName && <span className="field-error">{errors.firstName}</span>}
              </div>
              <div className="checkout-field">
                <label htmlFor="co-lastName">Last Name *</label>
                <input
                  id="co-lastName"
                  type="text"
                  name="lastName"
                  onChange={onChangeHandler}
                  value={data.lastName}
                  required
                />
                {errors.lastName && <span className="field-error">{errors.lastName}</span>}
              </div>
            </div>

            <div className="checkout-row-2">
              <div className="checkout-field">
                <label htmlFor="co-email">Email Address *</label>
                <input
                  id="co-email"
                  type="email"
                  name="email"
                  onChange={onChangeHandler}
                  value={data.email}
                  required
                />
                {errors.email && <span className="field-error">{errors.email}</span>}
              </div>
              <div className="checkout-field">
                <label htmlFor="co-phone">Phone Number *</label>
                <input
                  id="co-phone"
                  type="tel"
                  name="phone"
                  onChange={onChangeHandler}
                  value={data.phone}
                  placeholder="+91 98765 43210"
                  required
                />
                {errors.phone && <span className="field-error">{errors.phone}</span>}
              </div>
            </div>

            <div className="checkout-field">
              <label htmlFor="co-street">Street Address / Resort Room Number *</label>
              <input
                id="co-street"
                type="text"
                name="street"
                onChange={onChangeHandler}
                value={data.street}
                placeholder="Room / Cottage No. or Street Address"
                required
              />
              {errors.street && <span className="field-error">{errors.street}</span>}
            </div>

            <div className="checkout-row-2">
              <div className="checkout-field">
                <label htmlFor="co-city">City *</label>
                <input
                  id="co-city"
                  type="text"
                  name="city"
                  onChange={onChangeHandler}
                  value={data.city}
                  required
                />
                {errors.city && <span className="field-error">{errors.city}</span>}
              </div>
              <div className="checkout-field">
                <label htmlFor="co-state">State *</label>
                <input
                  id="co-state"
                  type="text"
                  name="state"
                  onChange={onChangeHandler}
                  value={data.state}
                  required
                />
                {errors.state && <span className="field-error">{errors.state}</span>}
              </div>
            </div>

            <div className="checkout-row-2">
              <div className="checkout-field">
                <label htmlFor="co-zipcode">PIN / Zip Code *</label>
                <input
                  id="co-zipcode"
                  type="text"
                  name="zipcode"
                  onChange={onChangeHandler}
                  value={data.zipcode}
                  required
                />
                {errors.zipcode && <span className="field-error">{errors.zipcode}</span>}
              </div>
              <div className="checkout-field">
                <label htmlFor="co-country">Country *</label>
                <input
                  id="co-country"
                  type="text"
                  name="country"
                  onChange={onChangeHandler}
                  value={data.country}
                  required
                />
              </div>
            </div>

            <div className="checkout-field">
              <label htmlFor="co-notes">Special Instructions (Optional)</label>
              <textarea
                id="co-notes"
                name="specialInstructions"
                rows={2}
                value={data.specialInstructions}
                onChange={onChangeHandler}
                placeholder="Less spicy, Jain preparation, cutlery, or room delivery instructions..."
              />
            </div>
          </HeritageCard>

          <div className="checkout-sidebar">
            <HeritageCard framed className="checkout-summary-card">
              <h2>Order Summary</h2>
              <ul className="checkout-items">
                {orderItems.map((item) => (
                  <li key={item._id}>
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span>
                      {currency}
                      {item.price * item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="checkout-totals">
                <div>
                  <span>Subtotal</span>
                  <span>
                    {currency}
                    {subtotal}
                  </span>
                </div>
                <div>
                  <span>Delivery Fee</span>
                  <span>
                    {currency}
                    {totals.deliveryFee}
                  </span>
                </div>
                {totals.taxRatePercent > 0 && (
                  <div>
                    <span>Tax ({totals.taxRatePercent}%)</span>
                    <span>
                      {currency}
                      {totals.taxAmount.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="checkout-totals__grand">
                  <strong>Total</strong>
                  <strong>
                    {currency}
                    {total}
                  </strong>
                </div>
              </div>
            </HeritageCard>

            <HeritageCard className="checkout-payment-card">
              <h2>Payment Method</h2>
              <div className="payment-options" role="radiogroup" aria-label="Payment method">
                <button
                  type="button"
                  role="radio"
                  aria-checked={payment === 'cod'}
                  className={`payment-choice ${payment === 'cod' ? 'is-selected' : ''}`}
                  onClick={() => setPayment('cod')}
                >
                  <Banknote size={20} />
                  <div>
                    <strong>Cash on Delivery (COD)</strong>
                    <span>Pay upon delivery at your doorstep or room</span>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={payment === 'upi_qr'}
                  className={`payment-choice ${payment === 'upi_qr' ? 'is-selected' : ''}`}
                  onClick={() => setPayment('upi_qr')}
                >
                  <QrCode size={20} />
                  <div>
                    <strong>UPI QR Payment</strong>
                    <span>Scan resort UPI QR (GPay, PhonePe, Paytm, BHIM) &amp; enter UTR</span>
                  </div>
                </button>
              </div>

              {payment === 'upi_qr' && (
                <UpiQrPanel
                  amount={total}
                  currency={currency}
                  utr={utr}
                  onUtrChange={(val) => {
                    setUtr(val);
                    if (errors.utr) setErrors((prev) => ({ ...prev, utr: '' }));
                  }}
                  utrError={errors.utr}
                />
              )}

              <p className="checkout-security-note">
                <ShieldCheck size={15} /> All prices are verified directly against our restaurant
                menu on the server.
              </p>

              <HeritageButton
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={isSubmitting || orderItems.length === 0}
              >
                {isSubmitting
                  ? 'Processing Order...'
                  : payment === 'cod'
                  ? `Place COD Order (${currency}${total})`
                  : `Submit UPI Order & UTR (${currency}${total})`}
              </HeritageButton>
            </HeritageCard>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};

export default PlaceOrder;
