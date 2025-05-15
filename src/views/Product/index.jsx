  import React, { useContext, useEffect, useState } from "react";
  import "./styles.css";
  import { AppContext } from "../../Context/AppContext";
  import 'swiper/css';
  import 'swiper/css/pagination';
import { toast } from "react-toastify";

  export const Product = () => {
    const { setCart, searchQuery, setSearchQuery } = useContext(AppContext);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const API_URL =  import.meta.env.VITE_API_URL || "https://beergod.onrender.com";
    const [selectedSizes, setSelectedSizes] = useState({}); // Controle de tamanho selecionado para cada produto
    const [addedMessage, setAddedMessage] = useState('');
    const [showMessage, setShowMessage] = useState(false);

    const sizes = ["P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG"];

    const handleSizeClick = (product, size) => {
      if (product.stock?.[size] > 0) {
        setSelectedSizes(prev => ({
          ...prev,
          [product._id]: size, // Armazena o tamanho selecionado para o produto específico
        }));
      }
    };

    const isProductOutOfStock = (product) => {
      if (!product.stock) return true;
      return Object.values(product.stock).every((quantity) => quantity === 0);
    };

    const handleAddToCart = (product) => {
      // Verifica se o tamanho foi selecionado
      const selectedSize = selectedSizes[product._id];
      if (!selectedSize) {
        toast.error('Por favor, selecione um tamanho antes de adicionar ao carrinho.');
        return; // Interrompe o processo de adicionar ao carrinho
      }

      // Se o tamanho foi selecionado, adiciona ao carrinho
      addToCart(product, selectedSize);

      // Mostrar mensagem de sucesso
      toast.success(`${product.name} adicionado ao carrinho!`);

      // Resetar o tamanho selecionado
      setSelectedSizes(prev => {
        const updatedSizes = { ...prev };
        delete updatedSizes[product._id]; // Remover o tamanho selecionado após adicionar ao carrinho
        return updatedSizes;
      });

      // Esconder a mensagem após 2 segundos
      setTimeout(() => {
        setShowMessage(false);
      }, 2000);
    };

    const addToCart = async (product, selectedSize) => {
      try {
        // Chama a API para verificar o estoque do produto e o tamanho
        const response = await fetch(`${API_URL}/product/${product._id}/stock?size=${selectedSize}`);
        const stockItem = await response.json();
        
        // Verifique se a resposta tem o estoque
        if (!stockItem || stockItem.stock === undefined) {
          alert('Estoque não encontrado.');
          return;
        }
    
        const availableStock = stockItem.stock; // Acesse diretamente o estoque retornado pela API
    
        setCart((prevCart) => {
          const existingIndex = prevCart.findIndex(
            (item) => item._id === product._id && item.size === selectedSize
          );
    
          if (existingIndex !== -1) {
            const updatedQuantity = prevCart[existingIndex].quantity + 1;
    
            // Verifique se a quantidade no carrinho não ultrapassa o estoque
            if (updatedQuantity <= availableStock) {
              // Se a quantidade for válida, atualize o item no carrinho
              const updatedCart = prevCart.map((item, index) =>
                index === existingIndex
                  ? { ...item, quantity: updatedQuantity }
                  : item
              );
              localStorage.setItem('cart', JSON.stringify(updatedCart));
              return updatedCart;
            } else {
              // Se a quantidade ultrapassar o estoque, exibe um alerta
              alert(`Há apenas ${availableStock} item(s) disponível(eis) no estoque para o tamanho (${selectedSize}).`);
              return prevCart;
            }
          } else {
            // Se o produto não está no carrinho, adiciona com a quantidade 1
            const updatedCart = [...prevCart, { ...product, quantity: 1, size: selectedSize }];
            localStorage.setItem('cart', JSON.stringify(updatedCart));
            return updatedCart;
          }
        });
      } catch (error) {
        console.error("Erro ao verificar o estoque: ", error);
        alert("Erro ao verificar estoque.");
      }
    };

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
      : [];

      if (loading) {
        return (
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Carregando produtos, por favor aguarde...</p>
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
          <div className="promo-banner">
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
        </div>
        {addedMessage && (
          <div className="added-message">
            {showMessage}
          </div>
        )}
        <div className="container">
          {filteredProducts.length > 0 ? (
            filteredProducts.map((product) => (
              <div className="container-div" key={product._id}>
                <img src={product.image} alt={product.name} />
                <div className="product-info-pri">
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>
                  <div className="sizes">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      className={`size-button ${
                        selectedSizes[product._id] === size ? "selected" : ""
                      } ${product.stock?.[size] === 0 ? "out-of-stock" : ""}`} // ✅ Agora protegido
                      onClick={() => handleSizeClick(product, size)}
                      disabled={product.stock?.[size] === 0} // ✅ Agora protegido
                    >
                      {size}
                    </button>
                  ))}

                  </div>
                </div>

                <div className="price-info">
                  <h2>
                    {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price)}
                  </h2>
                  <p className="installments">
                    Em até 12x de {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price / 12)}
                  </p>
                  <p className="pix-discount">
                    ou {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price * 0.9)} no Pix
                  </p>
                </div>
                
                <div className="button-div">
                <button
                  className={`button-product ${isProductOutOfStock(product) ? "button-out-of-stock" : ""}`}
                  type="button"
                  onClick={() => handleAddToCart(product)}
                  disabled={isProductOutOfStock(product)}
                >
                  {isProductOutOfStock(product) ? "Não há estoque" : "Adicionar"}
                </button>
                </div>
              </div>
            ))
          ) : (
            <div className="search-not">
              <p className="messenger-search">Nenhum produto encontrado</p>              
            </div>
          )}
        </div>
      </>
    );
  };
