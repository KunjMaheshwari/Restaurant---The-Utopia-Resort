import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './List.css';

const List = () => {
  const { authHeaders } = useAdminAuth();
  const [list, setList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [editImage, setEditImage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchList = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${url}/api/food/list`);
      if (response.data?.success && Array.isArray(response.data.data)) {
        setList(response.data.data);
      } else {
        setList([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load menu items.');
      setList([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const categories = useMemo(() => {
    const set = new Set(list.map((i) => i.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchQ =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [list, search, categoryFilter]);

  const toggleAvailability = async (item) => {
    try {
      const res = await axios.put(
        `${url}/api/food/${item._id}`,
        { available: !(item.available !== false) },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Updated availability for ${item.name}`);
        await fetchList();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update availability.');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing || saving) return;
    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('name', editing.name.trim());
      formData.append('description', editing.description.trim());
      formData.append('price', Number(editing.price));
      formData.append('category', editing.category.trim());
      formData.append('available', String(editing.available !== false));
      formData.append('featured', String(Boolean(editing.featured)));
      if (editImage) formData.append('image', editImage);

      const res = await axios.put(`${url}/api/food/${editing._id}`, formData, {
        headers: authHeaders,
      });
      if (res.data?.success) {
        toast.success('Dish updated successfully.');
        setEditing(null);
        setEditImage(null);
        await fetchList();
      } else {
        toast.error(res.data?.message || 'Update failed.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const response = await axios.post(
        `${url}/api/food/remove`,
        { id: deleteTarget._id },
        { headers: authHeaders }
      );
      if (response.data?.success) {
        toast.success('Dish removed from menu.');
        setDeleteTarget(null);
        await fetchList();
      } else {
        toast.error(response.data?.message || 'Delete failed.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <div className="admin-list-page">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Menu Catalog</span>
          <h1>Manage Menu Items ({filtered.length})</h1>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes by name or category..."
          />
        </div>
        <select
          className="admin-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {isLoading ? (
          <div className="admin-empty">Loading menu catalog...</div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty">No menu items found.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Dish</th>
                <th>Category</th>
                <th>Price</th>
                <th>Availability</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item._id}>
                  <td data-label="Dish">
                    <div className="list-dish-cell">
                      <img
                        src={
                          item.image?.startsWith('http') || item.image?.startsWith('/')
                            ? item.image
                            : `${url}/images/${item.image}`
                        }
                        alt={item.name}
                      />
                      <div>
                        <strong>{item.name}</strong>
                        {item.featured && <span className="admin-badge admin-badge--info">Featured</span>}
                      </div>
                    </div>
                  </td>
                  <td data-label="Category">{item.category}</td>
                  <td data-label="Price">
                    {currency}
                    {item.price}
                  </td>
                  <td data-label="Availability">
                    <button
                      type="button"
                      className={`admin-badge ${
                        item.available !== false ? 'admin-badge--success' : 'admin-badge--danger'
                      } avail-toggle`}
                      onClick={() => toggleAvailability(item)}
                    >
                      {item.available !== false ? 'Available' : 'Unavailable'}
                    </button>
                  </td>
                  <td data-label="Actions" data-stack="true">
                    <div className="list-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        onClick={() => setEditing({ ...item })}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <form className="admin-modal edit-modal" onSubmit={handleSaveEdit}>
            <div className="edit-modal__head">
              <h2>Edit Dish</h2>
              <button
                type="button"
                className="edit-modal__close"
                onClick={() => {
                  setEditing(null);
                  setEditImage(null);
                }}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="add-field">
              <label htmlFor="edit-dish-name">Name</label>
              <input
                id="edit-dish-name"
                type="text"
                value={editing.name}
                onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="add-field">
              <label htmlFor="edit-dish-category">Category</label>
              <input
                id="edit-dish-category"
                type="text"
                value={editing.category}
                onChange={(e) => setEditing((p) => ({ ...p, category: e.target.value }))}
                required
              />
            </div>
            <div className="add-field">
              <label htmlFor="edit-dish-price">Price (₹)</label>
              <input
                id="edit-dish-price"
                type="number"
                min="1"
                value={editing.price}
                onChange={(e) => setEditing((p) => ({ ...p, price: e.target.value }))}
                required
              />
            </div>
            <div className="add-field">
              <label htmlFor="edit-dish-desc">Description</label>
              <textarea
                id="edit-dish-desc"
                rows={3}
                value={editing.description}
                onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))}
                required
              />
            </div>
            <div className="add-field">
              <label htmlFor="edit-dish-image">Replace Image (Optional)</label>
              <input
                id="edit-dish-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setEditImage(e.target.files?.[0] || null)}
              />
            </div>
            <div className="add-toggles">
              <label className="add-checkbox">
                <input
                  type="checkbox"
                  checked={editing.available !== false}
                  onChange={(e) => setEditing((p) => ({ ...p, available: e.target.checked }))}
                />
                <span>Available</span>
              </label>
              <label className="add-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(editing.featured)}
                  onChange={(e) => setEditing((p) => ({ ...p, featured: e.target.checked }))}
                />
                <span>Featured</span>
              </label>
            </div>
            <div className="edit-modal__actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal">
            <h2>Delete &ldquo;{deleteTarget.name}&rdquo;?</h2>
            <p style={{ margin: '0.75rem 0 1.5rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              This permanently removes the dish from the restaurant menu.
            </p>
            <div className="edit-modal__actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button type="button" className="admin-btn admin-btn--danger" onClick={confirmDelete}>
                Delete Dish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default List;
