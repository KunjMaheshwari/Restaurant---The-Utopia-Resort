import React, { useContext, useMemo } from 'react';
import { FileText } from 'lucide-react';
import { StoreContext } from '../../Context/StoreContext';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import SectionHeading from '../ui/SectionHeading';
import './ExploreMenu.css';

const ExploreMenu = ({ category, setCategory }) => {
  const { menu_list, food_list } = useContext(StoreContext);

  // Combine verified categories from live database items with baseline menu categories
  const categories = useMemo(() => {
    const map = new Map();
    menu_list.forEach((m) => {
      map.set(m.menu_name, { name: m.menu_name, image: m.menu_image });
    });
    food_list.forEach((item) => {
      if (item.category && !map.has(item.category)) {
        map.set(item.category, { name: item.category, image: null });
      }
    });
    return Array.from(map.values());
  }, [menu_list, food_list]);

  return (
    <section className="explore-menu" id="explore-menu">
      <div className="heritage-container">
        <div className="explore-menu__header">
          <SectionHeading
            align="left"
            eyebrow={`${RESORT_INFO.restaurantName} · Fine Dining`}
            title="Explore Our Culinary Menu"
            subtitle="Crafted with fresh ingredients and timeless Indian culinary care. Filter by course or browse the complete restaurant menu."
            showDivider={false}
          />
          <HeritageButton
            variant="secondary"
            size="sm"
            href={RESORT_INFO.links.menuPdf}
            target="_blank"
          >
            <FileText size={15} /> Full Menu PDF
          </HeritageButton>
        </div>

        <div className="explore-menu__pills" role="tablist" aria-label="Menu categories">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'All'}
            className={`menu-pill ${category === 'All' ? 'menu-pill--active' : ''}`}
            onClick={() => setCategory('All')}
          >
            All Dishes
          </button>
          {categories.map((item) => (
            <button
              type="button"
              role="tab"
              key={item.name}
              aria-selected={category === item.name}
              className={`menu-pill ${category === item.name ? 'menu-pill--active' : ''}`}
              onClick={() => setCategory((prev) => (prev === item.name ? 'All' : item.name))}
            >
              {item.image && (
                <img
                  src={item.image}
                  alt=""
                  aria-hidden="true"
                  className="menu-pill__thumb"
                  loading="lazy"
                />
              )}
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ExploreMenu;
