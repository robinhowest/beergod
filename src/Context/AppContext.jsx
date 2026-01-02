import { createContext, useEffect, useState } from "react"

export const AppContext = createContext();

export const AppProvider = ({children}) => {
    const [cart, setCart] = useState(() => {
      const savedCart = JSON.parse(localStorage.getItem("cart")) || [];
      return savedCart.map(item => ({
        ...item,
        toOrder: item.toOrder === true
      }));
    });
    const [searchQuery, setSearchQuery] = useState("");
    const [products, setProducts] = useState([]);
        
    return (
      <AppContext.Provider value={{cart, setCart, searchQuery, setSearchQuery, products, setProducts }}>
        {children}
      </AppContext.Provider>
    );
};