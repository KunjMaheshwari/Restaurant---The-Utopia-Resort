import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { UploadCloud } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Add.css';

const CATEGORIES = [
  'Pure Veg',
  'Salad',
  'Rolls',
  'Deserts',
  'Sandwich',
  'Cake',
  'Pasta',
  'Noodles',
  'North Indian',
  'Tandoor',
  'Beverages',
];

const Add = () => {
  const { authHeaders } = useAdminAuth();
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [data, setData] = useState({
    name: '',
    description: '',
    price: '',
    category: 'Pure Veg',
    available: true,
    featured: false,
  });

  useEffect(() => {
    if (!image) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(image);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [image]);

  const onChangeHandler = (event) => {
    const { name, value, type, checked } = event.target;
    setData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!image) {
      toast.error('Please upload a dish photograph.');
      return;
    }
    if (Number(data.price) <= 0) {
      toast.error('Please enter a valid price greater than 0.');
      return;
    }

    const formData = new FormData();
    formData.append('name', data.name.trim());
    formData.append('description', data.description.trim());
    formData.append('price', Number(data.price));
    formData.append('category', data.category);
    formData.append('available', String(data.available));
    formData.append('featured', String(data.featured));
    formData.append('image', image);

    try {
      setIsSubmitting(true);
      const response = await axios.post(`${url}/api/food/add`, formData, {
        headers: authHeaders,
      });
      if (response.data?.success) {
        toast.success(response.data.message || 'Dish added to menu.');
        setData({
          name: '',
          description: '',
          price: '',
          category: data.category,
          available: true,
          featured: false,
        });
        setImage(null);
      } else {
        toast.error(response.data?.message || 'Failed to add dish.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add dish.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="admin-add">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Menu Management</span>
          <h1>Add New Dish</h1>
        </div>
      </div>

      <form className="admin-card add-form" onSubmit={onSubmitHandler}>
        <div className="add-upload">
          <label htmlFor="dish-image" className="add-upload__box">
            {previewUrl ? (
              <img src={previewUrl} alt="Dish preview" className="add-upload__preview" />
            ) : (
              <div className="add-upload__placeholder">
                <UploadCloud size={28} />
                <span>Click to upload dish image (JPG, PNG, WebP · max 5MB)</span>
              </div>
            )}
          </label>
          <input
            id="dish-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setImage(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="add-grid">
          <div className="add-field">
            <label htmlFor="dish-name">Dish Name *</label>
            <input
              id="dish-name"
              name="name"
              type="text"
              value={data.name}
              onChange={onChangeHandler}
              placeholder="e.g. Paneer Tikka Masala"
              required
            />
          </div>

          <div className="add-field">
            <label htmlFor="dish-category">Category *</label>
            <select
              id="dish-category"
              name="category"
              value={data.category}
              onChange={onChangeHandler}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="add-field">
            <label htmlFor="dish-price">Price (₹ INR) *</label>
            <input
              id="dish-price"
              name="price"
              type="number"
              min="1"
              step="1"
              value={data.price}
              onChange={onChangeHandler}
              placeholder="250"
              required
            />
          </div>
        </div>

        <div className="add-field">
          <label htmlFor="dish-desc">Description *</label>
          <textarea
            id="dish-desc"
            name="description"
            rows={4}
            value={data.description}
            onChange={onChangeHandler}
            placeholder="Describe key ingredients and preparation style..."
            required
          />
        </div>

        <div className="add-toggles">
          <label className="add-checkbox">
            <input
              type="checkbox"
              name="available"
              checked={data.available}
              onChange={onChangeHandler}
            />
            <span>Available for ordering</span>
          </label>
          <label className="add-checkbox">
            <input
              type="checkbox"
              name="featured"
              checked={data.featured}
              onChange={onChangeHandler}
            />
            <span>Mark as Chef&apos;s Pick (Featured)</span>
          </label>
        </div>

        <button type="submit" className="admin-btn admin-btn--primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving Dish...' : 'Add Dish to Menu'}
        </button>
      </form>
    </div>
  );
};

export default Add;
