import React, { useContext } from 'react';
import { Minus, Plus, Sparkles } from 'lucide-react';
import { StoreContext } from '../../Context/StoreContext';
import './FoodItem.css';

const FoodItem = ({
  id,
  image,
  name,
  price,
  desc,
  category,
  available = true,
  featured = false,
}) => {
  const { cartItems, addToCart, removeFromCart, url, currency } = useContext(StoreContext);
  const quantity = cartItems[id] || 0;
  const imageSrc =
    image && (image.startsWith('http://') || image.startsWith('https://') || image.startsWith('/'))
      ? image
      : `${url}/images/${image}`;

  return (
    <article className={`food-card ${!available ? 'food-card--unavailable' : ''}`}>
      <div className="food-card__media">
        <img
          className="food-card__img"
          src={imageSrc}
          alt={name}
          loading="lazy"
        />
        <div className="food-card__badges">
          {category && <span className="food-card__category">{category}</span>}
          {featured && (
            <span className="food-card__featured">
              <Sparkles size={11} /> Chef&apos;s Pick
            </span>
          )}
        </div>
        {!available && (
          <div className="food-card__soldout">Currently Unavailable</div>
        )}
      </div>

      <div className="food-card__body">
        <div className="food-card__top">
          <h3 className="food-card__name">{name}</h3>
          <span className="food-card__price">
            {currency}
            {price}
          </span>
        </div>

        <p className="food-card__desc">{desc}</p>

        <div className="food-card__footer">
          <span className={`food-card__status ${available ? 'is-available' : 'is-unavailable'}`}>
            {available ? 'Freshly Prepared' : 'Unavailable'}
          </span>

          {available ? (
            quantity === 0 ? (
              <button
                type="button"
                className="food-card__add-btn"
                onClick={() => addToCart(id)}
                aria-label={`Add ${name} to cart`}
              >
                <Plus size={15} /> Add
              </button>
            ) : (
              <div className="food-card__stepper" aria-label={`Quantity controls for ${name}`}>
                <button
                  type="button"
                  onClick={() => removeFromCart(id)}
                  aria-label={`Decrease quantity of ${name}`}
                >
                  <Minus size={14} />
                </button>
                <span aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  onClick={() => addToCart(id)}
                  aria-label={`Increase quantity of ${name}`}
                >
                  <Plus size={14} />
                </button>
              </div>
            )
          ) : (
            <button type="button" className="food-card__add-btn" disabled>
              Unavailable
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default FoodItem;
