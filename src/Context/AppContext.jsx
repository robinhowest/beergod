import { createContext, useEffect, useState } from "react"

export const AppContext = createContext();

/*
useEffect(() => {
  fetch('"https://beergod.onrender.com"') // ajusta com seu endpoint real
    .then(res => res.json())
    .then(data => setProducts(data));
}, []);
*/

export const AppProvider = ({children}) => {
    const [cart, setCart] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [products, setProducts] = useState([]);


    useEffect(() => {
      const savedCart = localStorage.getItem("cart");
      if (savedCart) {
        setCart(JSON.parse(savedCart));
      }
    }, []);
    
    return (
      <AppContext.Provider value={{cart, setCart, searchQuery, setSearchQuery, products, setProducts }}>
        {children}
      </AppContext.Provider>
    );
};