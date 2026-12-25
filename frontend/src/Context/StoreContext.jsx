import { createContext, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { menu_list } from '../assets/assets';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

export const StoreContext = createContext(null);

const GUEST_CART_KEY = 'utopia_guest_cart';

const readGuestCart = () => {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeGuestCart = (cart) => {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
  } catch {
    // Ignore storage quota errors
  }
};

const StoreContextProvider = ({ children }) => {
  const rawApiUrl =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? 'http://localhost:4000' : '');
  const url = rawApiUrl.replace(/\/+$/, '');

  useEffect(() => {
    if (import.meta.env.PROD && !url) {
      console.error(
        'VITE_API_URL is not configured for this production build. Set VITE_API_URL in Vercel project settings.'
      );
    }
  }, [url]);

  const [food_list, setFoodList] = useState([]);
  const [foodLoading, setFoodLoading] = useState(true);
  const [foodError, setFoodError] = useState('');
  const [cartItems, setCartItems] = useState(() => readGuestCart());
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [cartLoading, setCartLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [userProfile, setUserProfile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchUserProfile = useCallback(
    async (authToken) => {
      const resolved = typeof authToken === 'string' ? authToken : '';
      if (!resolved) {
        setUserProfile(null);
        return null;
      }
      try {
        const res = await axios.get(`${url}/api/user/profile`, {
          headers: { Authorization: `Bearer ${resolved}`, token: resolved },
        });
        if (res.data?.success && (res.data.profile || res.data.user)) {
          const prof = res.data.profile || res.data.user;
          setUserProfile(prof);
          return prof;
        }
      } catch {
        // Handled by cart/auth 401 guard
      }
      return null;
    },
    [url]
  );

  const currency = '₹';
  const [deliveryCharge, setDeliveryCharge] = useState(50);
  const [taxRatePercent, setTaxRatePercent] = useState(0);
  const [pricingLoaded, setPricingLoaded] = useState(false);

  const fetchPricingConfig = useCallback(async () => {
    if (!url) return;
    try {
      const res = await axios.get(`${url}/api/config/mode`);
      const pricing = res?.data?.data?.pricing;
      if (pricing) {
        if (Number.isFinite(Number(pricing.deliveryChargeInr)) && Number(pricing.deliveryChargeInr) >= 0) {
          setDeliveryCharge(Number(pricing.deliveryChargeInr));
        }
        if (
          Number.isFinite(Number(pricing.taxRatePercent)) &&
          Number(pricing.taxRatePercent) >= 0 &&
          Number(pricing.taxRatePercent) <= 50
        ) {
          setTaxRatePercent(Number(pricing.taxRatePercent));
        }
        setPricingLoaded(true);
      }
    } catch {
      // Fall back to safe prototype preview values; backend remains authoritative at checkout.
    }
  }, [url]);

  const computeOrderTotals = useCallback(
    (rawSubtotal) => {
      const subtotal = Number((Number(rawSubtotal) || 0).toFixed(2));
      if (subtotal <= 0) {
        return { subtotal: 0, deliveryFee: 0, taxRatePercent, taxAmount: 0, grandTotal: 0 };
      }
      const deliveryFee = Number(deliveryCharge.toFixed(2));
      const taxAmount = Number(((subtotal * taxRatePercent) / 100).toFixed(2));
      const grandTotal = Number((subtotal + taxAmount + deliveryFee).toFixed(2));
      return { subtotal, deliveryFee, taxRatePercent, taxAmount, grandTotal };
    },
    [deliveryCharge, taxRatePercent]
  );

  // Keep guest cart persisted in localStorage
  useEffect(() => {
    if (!token) {
      writeGuestCart(cartItems);
    }
  }, [cartItems, token]);

  const fetchFoodList = useCallback(async () => {
    if (import.meta.env.PROD && !url) {
      setFoodList([]);
      setFoodError('Our online dining menu service is being connected. Please check back shortly.');
      setFoodLoading(false);
      return;
    }
    try {
      setFoodLoading(true);
      setFoodError('');
      const response = await axios.get(`${url}/api/food/list`);
      if (response.data?.success && Array.isArray(response.data.data)) {
        setFoodList(response.data.data);
      } else {
        setFoodList([]);
        setFoodError('Unable to load menu items right now.');
      }
    } catch (error) {
      console.error('Failed to fetch food list', error);
      setFoodList([]);
      setFoodError('We could not connect to our kitchen menu. Please try again.');
    } finally {
      setFoodLoading(false);
    }
  }, [url]);

  const loadCartData = useCallback(
    async (tokenInput) => {
      const resolvedToken =
        typeof tokenInput === 'string' ? tokenInput : tokenInput?.token || '';
      if (!resolvedToken) {
        setCartLoading(false);
        return;
      }
      try {
        setCartLoading(true);
        const response = await axios.post(
          `${url}/api/cart/get`,
          {},
          { headers: { Authorization: `Bearer ${resolvedToken}`, token: resolvedToken } }
        );
        if (response.data?.success) {
          setCartItems(response.data.cartData || {});
        }
      } catch (error) {
        console.error('Failed to load cart', error);
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          setToken('');
        }
      } finally {
        setCartLoading(false);
      }
    },
    [url]
  );

  // Merge any guest cart items into the authenticated server cart upon sign-in
  const syncAndLoadCartOnLogin = useCallback(
    async (authToken) => {
      const guestCart = readGuestCart();
      const guestEntries = Object.entries(guestCart).filter(([, qty]) => qty > 0);
      if (guestEntries.length > 0) {
        for (const [itemId, qty] of guestEntries) {
          for (let i = 0; i < qty; i += 1) {
            try {
              await axios.post(
                `${url}/api/cart/add`,
                { itemId },
                { headers: { Authorization: `Bearer ${authToken}`, token: authToken } }
              );
            } catch {
              // Skip unavailable items
            }
          }
        }
        localStorage.removeItem(GUEST_CART_KEY);
      }
      await loadCartData(authToken);
    },
    [url, loadCartData]
  );

  const addToCart = async (itemId) => {
    const food = food_list.find((f) => f._id === itemId);
    if (food && food.available === false) {
      toast.info('This dish is currently unavailable.');
      return;
    }

    const previousQuantity = cartItems[itemId] || 0;
    if (previousQuantity >= 50) {
      toast.info('Maximum quantity per dish is 50.');
      return;
    }
    setCartItems((prev) => ({ ...prev, [itemId]: Math.min(50, (prev[itemId] || 0) + 1) }));

    if (token) {
      try {
        await axios.post(
          `${url}/api/cart/add`,
          { itemId },
          { headers: { Authorization: `Bearer ${token}`, token } }
        );
      } catch (error) {
        console.error('Failed to add item to cart', error);
        toast.error('Could not update cart. Please try again.');
        setCartItems((prev) => {
          const next = { ...prev };
          if (previousQuantity > 0) next[itemId] = previousQuantity;
          else delete next[itemId];
          return next;
        });
      }
    }
  };

  const removeFromCart = async (itemId) => {
    const previousQuantity = cartItems[itemId] || 0;
    if (previousQuantity <= 0) return;

    setCartItems((prev) => {
      const next = { ...prev };
      const nextQuantity = (next[itemId] || 0) - 1;
      if (nextQuantity > 0) next[itemId] = nextQuantity;
      else delete next[itemId];
      return next;
    });

    if (token) {
      try {
        await axios.post(
          `${url}/api/cart/remove`,
          { itemId },
          { headers: { Authorization: `Bearer ${token}`, token } }
        );
      } catch (error) {
        console.error('Failed to remove item from cart', error);
        toast.error('Could not update cart. Please try again.');
        setCartItems((prev) => ({ ...prev, [itemId]: previousQuantity }));
      }
    }
  };

  const removeItemCompletely = async (itemId) => {
    const previousQuantity = cartItems[itemId] || 0;
    if (previousQuantity <= 0) return;

    setCartItems((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });

    if (token) {
      try {
        await axios.post(
          `${url}/api/cart/remove`,
          { itemId, removeAll: true },
          { headers: { Authorization: `Bearer ${token}`, token } }
        );
      } catch (error) {
        console.error('Failed to remove item from cart', error);
        setCartItems((prev) => ({ ...prev, [itemId]: previousQuantity }));
      }
    }
  };

  const clearCart = async () => {
    const previousCart = { ...cartItems };
    setCartItems({});
    localStorage.removeItem(GUEST_CART_KEY);

    if (token) {
      try {
        await axios.post(
          `${url}/api/cart/clear`,
          {},
          { headers: { Authorization: `Bearer ${token}`, token } }
        );
      } catch (error) {
        console.error('Failed to clear cart', error);
        setCartItems(previousCart);
        toast.error('Could not clear cart. Please try again.');
      }
    }
  };

  const quickReorder = async (orderItems = []) => {
    if (!Array.isArray(orderItems) || orderItems.length === 0) return 0;
    let addedCount = 0;
    for (const item of orderItems) {
      const foodId = item._id || item.foodId;
      const liveItem = food_list.find(
        (f) => f._id === foodId && f.available !== false
      );
      if (liveItem) {
        const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
        for (let i = 0; i < qty; i += 1) {
          await addToCart(liveItem._id);
        }
        addedCount += 1;
      }
    }
    return addedCount;
  };

  const getTotalCartAmount = () => {
    let totalAmount = 0;
    for (const itemId in cartItems) {
      if (cartItems[itemId] > 0) {
        const itemInfo = food_list.find((product) => product._id === itemId);
        if (itemInfo && itemInfo.available !== false) {
          totalAmount += itemInfo.price * cartItems[itemId];
        }
      }
    }
    return totalAmount;
  };

  const getTotalCartCount = () => {
    let count = 0;
    for (const itemId in cartItems) {
      if (cartItems[itemId] > 0) {
        const exists = food_list.some((f) => f._id === itemId && f.available !== false);
        if (exists || food_list.length === 0) {
          count += cartItems[itemId];
        }
      }
    }
    return count;
  };

  const logout = () => {
    const activeToken = token;
    const storedRefresh = localStorage.getItem('refreshToken') || '';
    if (isSupabaseConfigured() && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    if (activeToken && url) {
      axios
        .post(
          `${url}/api/user/logout`,
          storedRefresh ? { refreshToken: storedRefresh } : {},
          { headers: { Authorization: `Bearer ${activeToken}`, token: activeToken } }
        )
        .catch(() => {});
    }
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    setToken('');
    setUserProfile(null);
    setCartItems(readGuestCart());
    toast.info('Signed out successfully.');
  };

  useEffect(() => {
    fetchFoodList();
    fetchPricingConfig();
  }, [fetchFoodList, fetchPricingConfig]);

  // Keep React state & localStorage synchronized when Supabase rotates or clears sessions.
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase || typeof supabase.auth?.onAuthStateChange !== 'function') {
      return undefined;
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session?.access_token) {
        localStorage.setItem('token', session.access_token);
        if (session.refresh_token) {
          localStorage.setItem('refreshToken', session.refresh_token);
        }
        setToken(session.access_token);
      } else if (event === 'SIGNED_OUT') {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        setToken('');
        setUserProfile(null);
      }
    });
    return () => {
      data?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (token) {
      loadCartData(token);
      fetchUserProfile(token);
    } else {
      setUserProfile(null);
    }
  }, [token, loadCartData, fetchUserProfile]);

  const contextValue = {
    url,
    food_list,
    foodLoading,
    cartLoading,
    foodError,
    fetchFoodList,
    menu_list,
    cartItems,
    addToCart,
    removeFromCart,
    removeItemCompletely,
    clearCart,
    quickReorder,
    getTotalCartAmount,
    getTotalCartCount,
    token,
    setToken,
    userProfile,
    setUserProfile,
    fetchUserProfile,
    loadCartData,
    syncAndLoadCartOnLogin,
    setCartItems,
    logout,
    currency,
    deliveryCharge,
    taxRatePercent,
    pricingLoaded,
    computeOrderTotals,
    searchQuery,
    setSearchQuery,
  };

  return <StoreContext.Provider value={contextValue}>{children}</StoreContext.Provider>;
};

export default StoreContextProvider;
