import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { cart as cartApi } from '../api/index.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext({ cart: null, loaded: false, count: 0, refresh: () => {}, setCart: () => {} });

export function CartProvider({ children }) {
  const { session } = useAuth();
  const [cart, setCart] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    if (session?.role !== 'customer') {
      setCart(null);
      return setLoaded(true);
    }
    try {
      setCart(await cartApi.get(session.id));
    } catch {
      setCart(null); // your API returns an error until a customer's first add-to-cart; treat as empty
    }
    setLoaded(true);
  }, [session]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const count = cart?.items?.reduce((n, i) => n + i.quantity, 0) || 0;
  return <CartContext.Provider value={{ cart, loaded, count, refresh, setCart }}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
