import React, { useContext, useEffect, useState } from "react";
import "./styles.css";
import { AppContext } from "../../Context/AppContext";

export const Product = () => {
  const { setCart, searchQuery, setSearchQuery } = useContext(AppContext);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch("https://beergod.onrender.com/products");
        const data = await response.json();
        setProducts(data);
        setLoading(false);
      } catch (err) {
        console.error("Erro ao buscar produtos:", err);
        setError(true);
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const filteredProducts = products.filter(product => {
    const normalizedSearchQuery = searchQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const normalizedProductName = product.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const normalizedProductDescription = product.description
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return normalizedProductName.toLowerCase().includes(normalizedSearchQuery.toLowerCase()) ||
      normalizedProductDescription.toLowerCase().includes(normalizedSearchQuery.toLowerCase());
  });

  const addToCart = (product) => {
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item._id === product._id);

      const updatedCart = existingIndex !== -1
        ? prevCart.map((item, index) =>
            index === existingIndex ? { ...item, quantity: item.quantity + 1 } : item
          )
        : [...prevCart, { ...product, quantity: 1 }];

      localStorage.setItem('cart', JSON.stringify(updatedCart));
      return updatedCart;
    });
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  if (loading) return <div className="loading">Carregando produtos...</div>;
  if (error) return <div className="error">Erro ao carregar produtos. Tente novamente mais tarde.</div>;

  return (
    <div className="container">
      {filteredProducts.length > 0 ? (
        filteredProducts.map((product) => (
          <div className="container-div" key={product._id}>
            <img src={product.image} alt={product.name} />
            <h2>
              {new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL'
              }).format(product.price)}
            </h2>
            <div>
              <h2>{product.name}</h2>
              <p>{product.description}</p>
            </div>
            <div className="button-div">
              <button className="button-product" type="button" onClick={() => addToCart(product)}>
                Adicionar ao Carrinho
              </button>
            </div>
          </div>
        ))
      ) : (
        <div className="search-not">
          <p className="messenger-search">Nenhum produto encontrado</p>
          <button className="button-return" onClick={clearSearch}>Retornar</button>
        </div>
      )}
    </div>
  );
};
