import React, { useContext, useMemo, useState } from 'react';
import { ArrowUpDown, Search, Utensils, X } from 'lucide-react';
import { StoreContext } from '../../Context/StoreContext';
import FoodItem from '../FoodItem/FoodItem';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import './FoodDisplay.css';

const FoodDisplay = ({ category, setCategory }) => {
  const {
    food_list,
    foodLoading,
    foodError,
    fetchFoodList,
    searchQuery,
    setSearchQuery,
  } = useContext(StoreContext);

  const [sortBy, setSortBy] = useState('featured');

  const filteredFoods = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = food_list.filter((item) => {
      const matchesCategory = category === 'All' || item.category === category;
      const matchesSearch =
        !query ||
        item.name?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === 'name-asc') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else {
      // Featured / popular items first, then available items first
      sorted.sort((a, b) => {
        const availDiff = (b.available !== false ? 1 : 0) - (a.available !== false ? 1 : 0);
        if (availDiff !== 0) return availDiff;
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      });
    }
    return sorted;
  }, [food_list, category, searchQuery, sortBy]);

  const handleClearFilters = () => {
    setSearchQuery('');
    if (setCategory) setCategory('All');
    setSortBy('featured');
  };

  return (
    <section className="food-display" id="food-display">
      <div className="heritage-container">
        <div className="food-display__toolbar">
          <div className="food-search">
            <Search size={17} className="food-search__icon" aria-hidden="true" />
            <input
              id="menu-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes, ingredients, or categories..."
              aria-label="Search dishes"
            />
            {searchQuery && (
              <button
                type="button"
                className="food-search__clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="food-display__controls">
            <span className="food-display__count">
              {filteredFoods.length} {filteredFoods.length === 1 ? 'dish' : 'dishes'}
            </span>
            <label className="food-sort">
              <ArrowUpDown size={15} aria-hidden="true" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort dishes"
              >
                <option value="featured">Recommended</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </label>
          </div>
        </div>

        {foodLoading ? (
          <LoadingState count={8} label="Loading restaurant menu" />
        ) : foodError ? (
          <ErrorState
            title="Menu Temporarily Unavailable"
            description={foodError}
            onRetry={fetchFoodList}
          />
        ) : filteredFoods.length === 0 ? (
          <EmptyState
            icon={Utensils}
            title="No Matching Dishes Found"
            description={
              searchQuery
                ? `No dishes matched "${searchQuery}". Try another keyword or clear your filters.`
                : 'There are currently no dishes listed in this category.'
            }
            actionLabel="Show All Dishes"
            onAction={handleClearFilters}
          />
        ) : (
          <div className="food-display-list">
            {filteredFoods.map((item) => (
              <FoodItem
                key={item._id}
                id={item._id}
                image={item.image}
                name={item.name}
                desc={item.description}
                price={item.price}
                category={item.category}
                available={item.available !== false}
                featured={Boolean(item.featured)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default FoodDisplay;
