  import React, { useContext, useEffect, useState } from "react";
  import "./styles.css";
  import { AppContext } from "../../Context/AppContext";
  import { Swiper, SwiperSlide } from 'swiper/react';
  import { Pagination } from 'swiper/modules';
  import 'swiper/css';
  import 'swiper/css/pagination';

  export const Product = () => {
    const { setCart, searchQuery, setSearchQuery } = useContext(AppContext);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const API_URL = "https://beergod.onrender.com";

    useEffect(() => {
      
      const fetchProducts = async () => {
        try {
          const response = await fetch(`${API_URL}/products`);
          if (!response.ok) throw new Error("Falha ao buscar produtos");
          const data = await response.json();
          if (Array.isArray(data)) {
            setProducts(data);
          } else {
            console.error("Resposta inválida da API:", data);
            setError(true);
          }
        } catch (err) {
          console.error("Erro ao buscar produtos:", err);
          setError(true);
        } finally {
          setLoading(false);
        }
      };
      

      fetchProducts();
    }, []);

    const filteredProducts = Array.isArray(products)
    ? products
        .filter(product => product.active)
        .filter(product => {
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
        })
    : [];  // se não for array, retorna array vazio
    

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

    if (loading) {
      return (
        <div className="loading-spinner">
          <div className="spinner"></div> {/* O círculo de carregamento */}
          <p>Carregando produtos...</p>
        </div>
      );
    }

    if (error) return (
      <div className="error">
        <svg
          className="error-icon"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12" y2="16"></line>
        </svg>
        <p>Erro ao carregar produtos. Tente novamente mais tarde.</p>
        <button className="button-return" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </div>
    );  

    return (
      <>    
      <div className="promo-banner-container">
        <div className="desktop-banner">
          <div className="promo-item">
            <img src="/truck.svg" alt="Entrega" className="promo-icon-entrega" />
            <h3>RECEBA EM CASA</h3>
            <p>Enviamos para todo o Brasil</p>
          </div>
          <div className="promo-item">
            <img src="/pix.svg" alt="Pix" className="promo-icon-pix" />
            <h3>DESCONTO DE 10%</h3>
            <p>No pagamento via PIX</p>
          </div>
          <div className="promo-item">
            <img src="/cartoes.svg" alt="Cartão" className="promo-icon-cartoes" />
            <h3>PARCELE EM ATÉ 12x</h3>
            <p>Sem juros no cartão</p>
          </div>
        </div>

        <Swiper
          className="mobile-carousel"
          modules={[Pagination]}
          pagination={{ clickable: true }}
          spaceBetween={30}
          slidesPerView={1}
        >
          <SwiperSlide>
            <div className="promo-item">
              <img src="/truck.svg" alt="Entrega" className="promo-icon-entrega" />
              <h3>RECEBA EM CASA</h3>
              <p>Enviamos para todo o Brasil</p>
            </div>
          </SwiperSlide>
          <SwiperSlide>
            <div className="promo-item">
              <img src="/pix.svg" alt="Pix" className="promo-icon-pix" />
              <h3>DESCONTO DE 10%</h3>
              <p>No pagamento via PIX</p>
            </div>
          </SwiperSlide>
          <SwiperSlide>
            <div className="promo-item">
              <img src="/cartoes.svg" alt="Cartão" className="promo-icon-cartoes" />
              <h3>PARCELE EM ATÉ 12x</h3>
              <p>Sem juros no cartão</p>
            </div>
          </SwiperSlide>
        </Swiper>
      </div>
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
      </>
    );
  };
