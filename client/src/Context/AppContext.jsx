import React, { createContext, useState } from "react";

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const raw = localStorage.getItem("cart");
      if (!raw || raw === "undefined") return [];
      const savedCart = JSON.parse(raw);
      if (!Array.isArray(savedCart)) return [];
      return savedCart.map((item) => ({
        ...item,
        toOrder: item.toOrder === true,
      }));
    } catch (e) {
      console.warn("Erro ao carregar carrinho do localStorage:", e);
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState([]);

  return (
    <AppContext.Provider
      value={{ cart, setCart, searchQuery, setSearchQuery, products, setProducts }}
    >
      {children}
    </AppContext.Provider>
  );
};
