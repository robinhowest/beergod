import { createContext, useEffect, useState } from "react"

export const AppContext = createContext();

export const AppProvider = ({children}) => {
    const [cart, setCart] = useState(() => {
      const savedCart = localStorage.getItem("cart");
      return savedCart ? JSON.parse(savedCart) : [];
    });
    const [searchQuery, setSearchQuery] = useState("");
    const [products, setProducts] = useState([]);
        
    return (
      <AppContext.Provider value={{cart, setCart, searchQuery, setSearchQuery, products, setProducts }}>
        {children}
      </AppContext.Provider>
    );
};