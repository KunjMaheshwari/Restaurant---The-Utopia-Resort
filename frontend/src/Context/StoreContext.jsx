import { createContext, useEffect, useState } from "react";
import { menu_list } from "../assets/assets";
import axios from "axios";
export const StoreContext = createContext(null);

const StoreContextProvider = (props) => {

    const url = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
    const [food_list, setFoodList] = useState([]);
    const [cartItems, setCartItems] = useState({});
    const [token, setToken] = useState("")
    const currency = "₹";
    const deliveryCharge = 50;

    const addToCart = async (itemId) => {
        const previousQuantity = cartItems[itemId] || 0;
        setCartItems((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
        if (token) {
            try {
                await axios.post(url + "/api/cart/add", { itemId }, { headers: { token } });
            } catch (error) {
                console.error("Failed to add item to cart", error);
                setCartItems((prev) => {
                    const next = { ...prev };
                    if (previousQuantity > 0) {
                        next[itemId] = previousQuantity;
                    } else {
                        delete next[itemId];
                    }
                    return next;
                });
            }
        }
    }

    const removeFromCart = async (itemId) => {
        const previousQuantity = cartItems[itemId] || 0;
        if (previousQuantity <= 0) return;
        setCartItems((prev) => {
            const next = { ...prev };
            const nextQuantity = (next[itemId] || 0) - 1;
            if (nextQuantity > 0) {
                next[itemId] = nextQuantity;
            } else {
                delete next[itemId];
            }
            return next;
        })
        if (token) {
            try {
                await axios.post(url + "/api/cart/remove", { itemId }, { headers: { token } });
            } catch (error) {
                console.error("Failed to remove item from cart", error);
                setCartItems((prev) => ({ ...prev, [itemId]: previousQuantity }));
            }
        }
    }

    const getTotalCartAmount = () => {
        let totalAmount = 0;
        for (const item in cartItems) {
            try {
              if (cartItems[item] > 0) {
                let itemInfo = food_list.find((product) => product._id === item);
                if (itemInfo) {
                    totalAmount += itemInfo.price * cartItems[item];
                }
            }  
            } catch (error) {
                console.error("Failed to calculate cart total", error);
            }
            
        }
        return totalAmount;
    }

    const fetchFoodList = async () => {
        try {
            const response = await axios.get(url + "/api/food/list");
            setFoodList(Array.isArray(response.data.data) ? response.data.data : [])
        } catch (error) {
            console.error("Failed to fetch food list", error);
            setFoodList([]);
        }
    }

    const loadCartData = async (tokenHeader) => {
        const headers = typeof tokenHeader === "string" ? { token: tokenHeader } : tokenHeader;
        try {
            const response = await axios.post(url + "/api/cart/get", {}, { headers });
            setCartItems(response.data.cartData || {});
        } catch (error) {
            console.error("Failed to load cart", error);
            setCartItems({});
        }
    }

    useEffect(() => {
        async function loadData() {
            await fetchFoodList();
            if (localStorage.getItem("token")) {
                setToken(localStorage.getItem("token"))
                await loadCartData(localStorage.getItem("token"))
            }
        }
        loadData()
    }, [])

    const contextValue = {
        url,
        food_list,
        menu_list,
        cartItems,
        addToCart,
        removeFromCart,
        getTotalCartAmount,
        token,
        setToken,
        loadCartData,
        setCartItems,
        currency,
        deliveryCharge
    };

    return (
        <StoreContext.Provider value={contextValue}>
            {props.children}
        </StoreContext.Provider>
    )

}

export default StoreContextProvider;
