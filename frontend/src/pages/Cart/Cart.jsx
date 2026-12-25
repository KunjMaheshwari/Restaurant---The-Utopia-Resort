import React, { useContext, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/StateViews';
import './Cart.css';

const Cart = ({ setShowLogin }) => {
  const {
    cartItems,
    food_list,
    addToCart,
    removeFromCart,
    removeItemCompletely,
    clearCart,
    getTotalCartAmount,
    token,
    url,
    currency,
    deliveryCharge,
    computeOrderTotals,
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);

  const activeItems = useMemo(
    () =>
      food_list.filter(
        (item) => cartItems[item._id] > 0 && item.available !== false
      ),
    [food_list, cartItems]
  );

  const recommendedItems = useMemo(
    () => food_list.filter((item) => item.available !== false).slice(0, 3),
    [food_list]
  );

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
  const shipping = totals.deliveryFee;
  const grandTotal = totals.grandTotal;

  const handleCheckout = () => {
    if (!token) {
      toast.info('Please sign in to place your order.');
      if (setShowLogin) setShowLogin(true);
      return;
    }
    navigate('/order');
  };

  return (
    <div className="heritage-section cart-page">
      <div className="heritage-container">
        <div className="cart-page__header">
          <div>
            <span className="cart-page__eyebrow">Utopia Pure Vegetarian Restaurant · Order Bag</span>
            <h1>Your Dining Cart</h1>
          </div>
          {activeItems.length > 0 && (
            <HeritageButton
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={15} /> Clear Cart
            </HeritageButton>
          )}
        </div>

        {activeItems.length === 0 ? (
          <>
            <EmptyState
              icon={ShoppingBag}
              title="Your Cart is Currently Empty"
              description="Explore our freshly prepared pure vegetarian dishes from Utopia Pure Vegetarian Restaurant and add your favorites to begin an order."
              actionLabel="Browse Menu"
              actionTo="/dining"
            />
            {recommendedItems.length > 0 && (
              <div className="cart-recommendations">
                <h2>Chef&apos;s Suggestions</h2>
                <div className="cart-recommendations__grid">
                  {recommendedItems.map((item) => (
                    <HeritageCard key={item._id} className="cart-rec-card">
                      <img
                        src={
                          item.image?.startsWith('http') || item.image?.startsWith('/')
                            ? item.image
                            : `${url}/images/${item.image}`
                        }
                        alt={item.name}
                        loading="lazy"
                      />
                      <div className="cart-rec-card__body">
                        <h3>{item.name}</h3>
                        <p>
                          {currency}
                          {item.price}
                        </p>
                        <HeritageButton
                          variant="primary"
                          size="sm"
                          onClick={() => addToCart(item._id)}
                        >
                          <Plus size={14} /> Add to Cart
                        </HeritageButton>
                      </div>
                    </HeritageCard>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="cart-layout">
            <HeritageCard className="cart-list">
              {activeItems.map((item) => {
                const qty = cartItems[item._id];
                const imgSrc =
                  item.image?.startsWith('http') || item.image?.startsWith('/')
                    ? item.image
                    : `${url}/images/${item.image}`;
                return (
                  <div key={item._id} className="cart-row">
                    <img src={imgSrc} alt={item.name} className="cart-row__img" loading="lazy" />
                    <div className="cart-row__info">
                      <h3>{item.name}</h3>
                      <span className="cart-row__unit">
                        {currency}
                        {item.price} each
                      </span>
                    </div>
                    <div className="cart-row__stepper">
                      <button
                        type="button"
                        onClick={() => removeFromCart(item._id)}
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        onClick={() => addToCart(item._id)}
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="cart-row__subtotal">
                      {currency}
                      {item.price * qty}
                    </div>
                    <button
                      type="button"
                      className="cart-row__remove"
                      onClick={() => removeItemCompletely(item._id)}
                      aria-label={`Remove ${item.name} from cart`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </HeritageCard>

            <HeritageCard framed className="cart-summary">
              <h2>Order Summary</h2>
              <div className="cart-summary__rows">
                <div className="cart-summary__row">
                  <span>Subtotal</span>
                  <span>
                    {currency}
                    {subtotal}
                  </span>
                </div>
                <div className="cart-summary__row">
                  <span>Delivery Fee</span>
                  <span>
                    {currency}
                    {shipping}
                  </span>
                </div>
                {totals.taxRatePercent > 0 && (
                  <div className="cart-summary__row">
                    <span>Tax ({totals.taxRatePercent}%)</span>
                    <span>
                      {currency}
                      {totals.taxAmount.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="cart-summary__row cart-summary__row--total">
                  <strong>Estimated Total</strong>
                  <strong>
                    {currency}
                    {grandTotal}
                  </strong>
                </div>
              </div>
              <p className="cart-summary__note">
                Final prices and totals are verified securely by our kitchen server at checkout.
              </p>
              <HeritageButton
                variant="primary"
                size="lg"
                fullWidth
                disabled={subtotal === 0}
                onClick={handleCheckout}
              >
                Proceed to Checkout
              </HeritageButton>
            </HeritageCard>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear Your Cart?"
        message="This will remove all dishes currently in your order bag. You can always add them again from the menu."
        confirmLabel="Yes, Clear Cart"
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await clearCart();
          toast.info('Cart cleared.');
        }}
      />
    </div>
  );
};

export default Cart;
