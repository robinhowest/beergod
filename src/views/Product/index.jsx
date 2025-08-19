import React, { useContext, useEffect, useRef, useState } from "react";
import "./styles.css";
import { AppContext } from "../../Context/AppContext";
import 'swiper/css';
import 'swiper/css/pagination';
import { toast } from "react-toastify";
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination } from 'swiper/modules';  

export const Product = (product) => {
  const { setCart, searchQuery, setSearchQuery } = useContext(AppContext);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const API_URL ="https://beergod.onrender.com";
  const [selectedSizes, setSelectedSizes] = useState({}); // Controle de tamanho selecionado para cada produto
  const [addedMessage, setAddedMessage] = useState('');
  const [showMessage, setShowMessage] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalImages, setModalImages] = useState([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const zoomRefs = useRef([]);
  const [zoomingIndex, setZoomingIndex] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState("Camisas");
  const [banners, setBanners] = useState([]);
  const [personalizando, setPersonalizando] = useState(null);
  const [personalizados, setPersonalizados] = useState({});
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [promoPage, setPromoPage] = useState(1);
  const [launchPage, setLaunchPage] = useState(1);
  const [encomPage, setencomePage] = useState(1);
  const handleSavePersonalizacao = async () => {
    try {
      const res = await fetch(`/api/products/${product._id}/personalizacao`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, numero, active: true }),
      });
      const updatedProduct = await res.json();

      // Atualiza estado local
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? updatedProduct : p))
      );

      setPersonalizando(null);
    } catch (err) {
      console.error("Erro ao salvar personalização:", err);
    }
  };

  const promoRef = useRef(null);
  const launchRef = useRef(null);
  const encomRef = useRef(null);
  const prontaRef = useRef(null);
  // quando mudar de página em promoções → scrolla
  useEffect(() => {
    if (promoRef.current) promoRef.current.scrollIntoView({ behavior: "smooth" });
  }, [promoPage]);

  // lançamentos
  useEffect(() => {
    if (launchRef.current) launchRef.current.scrollIntoView({ behavior: "smooth" });
  }, [launchPage]);

  // sob encomenda
  useEffect(() => {
    if (encomRef.current) encomRef.current.scrollIntoView({ behavior: "smooth" });
  }, [encomPage]);

  // pronta entrega
  useEffect(() => {
    if (prontaRef.current) prontaRef.current.scrollIntoView({ behavior: "smooth" });
  }, [currentPage]);
  
  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const res = await fetch(`${API_URL}/banners`);
        const data = await res.json();
        setBanners(data.urls || []);
      } catch (err) {
        console.error('Erro ao carregar banners:', err);
      }
    };

    fetchBanners();
  }, []);
  
  useEffect(() => {
    setCurrentPage(1),
    setPromoPage(1),
    setLaunchPage(1),
    setencomePage(1);
  }, [searchQuery]);

  useEffect(() => {
    if (banners.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % banners.length);
    }, 7000); // troca a cada 3 segundos

    return () => clearInterval(interval);
  }, [banners]);

  const handleConfirmar = () => {
    if (!personalizando) return;

    // Salva personalização no estado local
    setPersonalizados(prev => ({
      ...prev,
      [personalizando]: { nome, numero }
    }));

    toast.success("Personalização salva!");

    // Fecha formulário e limpa campos
    setPersonalizando(null);
    setNome("");
    setNumero("");
  };

  const handleCancelar = () => {
    setNome("");
    setNumero("");
    setPersonalizando(null);
  };

  const handleImageClick = (product) => {
  const images = product.images && product.images.length > 0 
    ? product.images 
    : [product.image]; // Usa array de imagens, ou imagem única fallback

    setModalImages(images.slice(0, 5)); // Máximo 5 imagens
    setActiveImageIndex(0);
    setShowModal(true);
  };

  const sizes = [
    "P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG", "36", "37", "38", "39", "40", "41", "42", "43"
  ];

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

  const handleCategoryClick = (category) => {
    setSelectedCategory(category);
    setCurrentPage(1); // sempre volta pra página 1
  };

  const handleAddToCart = (product) => {
    // Verifica se o tamanho foi selecionado
    const selectedSize = selectedSizes[product._id];
    if (!selectedSize) {
      toast.error('Por favor, selecione um tamanho antes de adicionar ao carrinho.');
      return; // Interrompe o processo de adicionar ao carrinho
    }
    const personalizacao = personalizados[product._id] || { nome: "", numero: "" };
    // Se o tamanho foi selecionado, adiciona ao carrinho
    addToCart(product, selectedSize, personalizacao);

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

  const addToCart = async (product, selectedSize, personalizacao) => {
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
          (item) =>
            item._id === product._id &&
            item.size === selectedSize &&
            JSON.stringify(item.personalizacao) === JSON.stringify(personalizacao)
        );

  
        if (existingIndex !== -1) {
          const updatedQuantity = prevCart[existingIndex].quantity + 1;
  
          // Verifique se a quantidade no carrinho não ultrapassa o estoque
          if (updatedQuantity <= availableStock) {
            // Se a quantidade for válida, atualize o item no carrinho
            const priceToUse = product.promotion || product.price;
            const updatedCart = prevCart.map((item, index) =>
              index === existingIndex
                ? { ...item, quantity: updatedQuantity, price: priceToUse }
                : item
            );

            localStorage.setItem('cart', JSON.stringify(updatedCart));
            return updatedCart;
          } else {
            // Se a quantidade ultrapassar o estoque, exibe um alerta
            toast.error(`Há apenas ${availableStock} item(s) disponível(eis) no estoque para o tamanho (${selectedSize}).`);
            return prevCart;
          }
        } else {
          // Se o produto não está no carrinho, adiciona com a quantidade 
          const priceToUse = product.promotion || product.price;
          const updatedCart = [
            ...prevCart, 
            { 
              ...product, 
              price: priceToUse, 
              quantity: 1, 
              size: selectedSize,
              personalizacao 
            }];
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
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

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
/*
  useEffect(() => {
    const timeout = setTimeout(() => {       
      const adjustedScroll = document.body.scrollHeight / 2 - 2000; // ajuste de -100px
      window.scrollTo({
        top: adjustedScroll,
        behavior: 'smooth'
      });
    }, 100);
    return () => clearTimeout(timeout);
  }, [currentPage]);
*/
  const normalize = (str = "") =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const matchesSearch = (product) => {
    const query = normalize(searchQuery);
    return normalize(product.name).includes(query) || normalize(product.description).includes(query);
  };

  // Pronta entrega
  const filteredProducts = products.filter(product =>
    product.active &&
    !product.promotion &&
    !product.toOrder &&
    (!selectedCategory || product.category?.[selectedCategory.toLowerCase()]) &&
    matchesSearch(product)
  );

  // Promoções
  const promotionalProducts = products.filter(product =>
    product.active &&
    product.promotion &&
    (!selectedCategory || product.category?.[selectedCategory.toLowerCase()]) &&
    matchesSearch(product)
  );

  // Lançamentos
  const newProducts = products.filter(product =>
    product.active &&
    product.launch &&
    (!selectedCategory || product.category?.[selectedCategory.toLowerCase()]) &&
    matchesSearch(product)
  );

  // Sob encomenda
  const newEncom = products.filter(product =>
    product.active &&
    product.toOrder &&
    (!selectedCategory || product.category?.[selectedCategory.toLowerCase()]) &&
    matchesSearch(product)
  );

      
    if (loading) {
      return (
        <div className="loading-spinner"> 
          <div className="spinner"></div> 
          <div className="spinner"></div>
          <div className="spinner"></div>
          <p>Carregando...</p>
        </div>
      );
    }
      //estado para pronta entrega
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);  
    
      // promoções
    const promoStart = (promoPage - 1) * itemsPerPage;
    const promoEnd = promoStart + itemsPerPage;
    const paginatedPromo = promotionalProducts.slice(promoStart, promoEnd);
    const promoTotalPages = Math.ceil(promotionalProducts.length / itemsPerPage);

    // lançamentos
    const launchStart = (launchPage - 1) * itemsPerPage;
    const launchEnd = launchStart + itemsPerPage;
    const paginatedLaunch = newProducts.slice(launchStart, launchEnd);
    const launchTotalPages = Math.ceil(newProducts.length / itemsPerPage);

    // sob encomenda
    const encomStart = (encomPage - 1) * itemsPerPage;
    const encomEnd = encomStart + itemsPerPage;
    const paginatedEncom = newEncom.slice(encomStart, encomEnd);
    const encomTotalPages = Math.ceil(newEncom.length / itemsPerPage);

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

  const handleMouseMove = (e, index) => {
    const container = zoomRefs.current[index];
    if (!container) return;
    const image = container.querySelector('img');
    if (!image) return;

    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    image.style.transformOrigin = `${x}% ${y}%`;
    image.style.transform = 'scale(3)';
    setZoomingIndex(index);
  };

  const handleMouseLeave = () => {
    zoomRefs.current.forEach((container) => {
      const image = container?.querySelector('img');
      if (image) {
        image.style.transform = 'scale(1)';
        image.style.transformOrigin = 'center center';
      }
    });
    setZoomingIndex(null);
  };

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
          {addedMessage}
        </div>
      )}

      <div className="banners-home">
      {banners.length > 0 ? (
        <img
          src={banners[currentIndex]}
          alt={`Banner ${currentIndex}`}
          
        />
      ) : (
        <p>Nenhum banner disponível.</p>
          )}
      </div>

      <div className="menu-opcoes">   
        {["Camisas", "Chuteiras", "Meias"].map((category) => (
          <button
            key={category}
            className={`botao-selecao ${selectedCategory === category ? 'active' : ''}`}
            onClick={() => handleCategoryClick(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {promotionalProducts.length > 0 && (
        <div  ref={promoRef}>
          <h2 className="promocoes">Promoções</h2>
          <p style={{ color: '#fff', textAlign: 'center' }}>
            Exibindo {promoStart + 1}–{Math.min(promoEnd, promotionalProducts.length)} de {promotionalProducts.length} produtos
          </p>
          <div className="container">
            {paginatedPromo.map(product => (
              <div className="container-div" key={product._id}>                
                <img 
                  src={product?.images?.[0] || product?.image || '/default.jpg'} 
                  alt={product.name} 
                  onClick={() => handleImageClick(product)} 
                  className="product-thumbnail" 
                  style={{ cursor: 'pointer' }}
                  loading="lazy" 
                />
                <div
                  className={`order-label ${product.toOrder ? "to-order" : "in-stock"}`}
                >
                  {product.toOrder ? "Sob Encomenda" : "Pronta Entrega"}
                </div>
                <div className="product-info-pri">
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>                  
                </div>

                <div className="sizes">
                  {(product.category?.chuteiras 
                    ? ["36", "37", "38", "39", "40", "41", "42", "43"] 
                    : ["P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG"] // seu array original para roupas
                  ).map((size) => (
                    <button
                      key={size}
                      className={`size-button ${
                        selectedSizes[product._id] === size ? "selected" : ""
                      } ${product.stock?.[size] === 0 ? "out-of-stock" : ""}`}
                      onClick={() => handleSizeClick(product, size)}
                      disabled={product.stock?.[size] === 0}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div className="price-info">
                  <div style={{ color: '#ccc', fontSize: '14px', gap: '10px', display: 'flex', justifyContent: 'center'}}>
                    <s>
                      {new Intl.NumberFormat('pt-BR', {
                        style: 'currency',
                        currency: 'BRL'
                      }).format(product.price)}
                    </s>
                    <strong 
                      style={{color: 'black', backgroundColor: '#ffcc00', borderRadius: '20px'}}>
                      {((product.promotion / product.price) * 100 - 100).toFixed(0)}%
                    </strong>                   
                  </div>
                  <h2 style={{ color: 'green' }} >
                    <strong>R$ {(product.promotion).toFixed(2)}</strong>
                  </h2>
                  <p className="installments">
                    Em até 12x de {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.promotion / 12)}
                  </p>
                  <p className="pix-discount">
                    ou {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.promotion * 0.9)} no Pix
                  </p>
                </div>  
                {personalizando === product._id ? (
                  <div className="personalizar-form">
                    <input
                      type="text"
                      placeholder="Nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      style={{ display: "block", marginBottom: "5px" }}
                    />
                    <input
                      type="number"
                      placeholder="Número"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      style={{ display: "block", marginBottom: "10px" }}
                    />

                    <div className="botao-personalizar">
                      <button onClick={handleConfirmar}>Confirmar</button>
                      <button onClick={handleCancelar}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="personalizar">
                    <button
                      disabled={!product.personalizacao?.active}
                      style={{
                        ...(product.personalizacao?.active
                          ? {}
                          : { backgroundColor: "gray", cursor: "not-allowed"}),
                        ...(personalizados[product._id]?.nome ? { color: "green" } : {})
                      }}
                      onClick={() => {
                        if (!product.personalizacao?.active) return; // segurança extra
                        if (personalizados[product._id]) {
                          setNome(personalizados[product._id].nome);
                          setNumero(personalizados[product._id].numero);
                        } else {
                          setNome("");
                          setNumero("");
                        }
                        setPersonalizando(product._id);
                      }}
                    >
                      {personalizados[product._id] ? "✅ Personalizado" : "Personalize"}
                    </button>

                    {personalizando === product._id && (
                      <div className="personalizacao-form">
                        <input
                          type="text"
                          placeholder="Nome"
                          value={nome}
                          onChange={(e) => setNome(e.target.value)}
                        />
                        <input
                          type="number"
                          placeholder="Número"
                          value={numero || ""}
                          onChange={(e) => setNumero(Number(e.target.value))}
                        />
                        <button onClick={handleSavePersonalizacao}>Salvar</button>
                        <button onClick={() => setPersonalizando(null)}>Cancelar</button>
                      </div>
                    )}
                  </div>
                )}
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
            ))}
          </div>
          {promoTotalPages > 1 && (
            <div className="pagination">
              {promoPage > 1 && (
                <button className="pagination-button" onClick={() => setPromoPage(promoPage - 1)}>Anterior</button>
              )}
              {Array.from({ length: promoTotalPages }, (_, i) => (
                <button
                  key={i}
                  className={`pagination-button ${promoPage === i + 1 ? 'active' : ''}`}
                  onClick={() => setPromoPage(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
              {promoPage < promoTotalPages && (
                <button className="pagination-button" onClick={() => setPromoPage(promoPage + 1)}>Próxima</button>
              )}
            </div>
          )}            
        </div>
      )}

      {newProducts.length > 0 && (
        <div ref={launchRef}>
          <h2 className="lancamentos">Lançamentos</h2>
          <p style={{ color: '#fff', textAlign: 'center' }}>
            Exibindo {launchStart + 1}–{Math.min(launchEnd, newProducts.length)} de {newProducts.length} produtos
          </p>
          <div className="container">
            {paginatedLaunch.map(product => (
              <div className="container-div" key={product._id}>                
                <img 
                  src={product?.images?.[0] || product?.image || '/default.jpg'} 
                  alt={product.name} 
                  onClick={() => handleImageClick(product)} 
                  className="product-thumbnail" 
                  style={{ cursor: 'pointer' }}
                  loading="lazy" 
                />
                <div
                  className={`order-label ${product.toOrder ? "to-order" : "in-stock"}`}
                >
                  {product.toOrder ? "Sob Encomenda" : "Pronta Entrega"}
                </div>
                <div className="product-info-pri">
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>                  
                </div>

                <div className="sizes">
                  {(product.category?.chuteiras 
                    ? ["36", "37", "38", "39", "40", "41", "42", "43"] 
                    : ["P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG"] // seu array original para roupas
                  ).map((size) => (
                    <button
                      key={size}
                      className={`size-button ${
                        selectedSizes[product._id] === size ? "selected" : ""
                      } ${product.stock?.[size] === 0 ? "out-of-stock" : ""}`}
                      onClick={() => handleSizeClick(product, size)}
                      disabled={product.stock?.[size] === 0}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div className="price-info">
                  <div>                  
                      {new Intl.NumberFormat('pt-BR', {
                        style: 'currency',
                        currency: 'BRL'
                      }).format(product.price)}                                      
                  </div>
                  <h2>
                    <strong>R$ {(product.price).toFixed(2)}</strong>
                  </h2>
                  <p className="installments">
                    Em até 12x de {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price/ 12)}
                  </p>
                  <p className="pix-discount">
                    ou {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price * 0.9)} no Pix
                  </p>
                </div> 
                {personalizando === product._id ? (
                  <div className="personalizar-form">
                    <input
                      type="text"
                      placeholder="Nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      style={{ display: "block", marginBottom: "5px" }}
                    />
                    <input
                      type="number"
                      placeholder="Número"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      style={{ display: "block", marginBottom: "10px" }}
                    />

                    <div className="botao-personalizar">
                      <button onClick={handleConfirmar}>Confirmar</button>
                      <button onClick={handleCancelar}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="personalizar">
                    <button
                      disabled={!product.personalizacao?.active}
                      style={{
                        ...(product.personalizacao?.active
                          ? {}
                          : { backgroundColor: "gray", cursor: "not-allowed"}),
                        ...(product.personalizacao?.nome ? { color: "green" } : {})
                      }}
                      onClick={() => {
                        if (!product.personalizacao?.active) return; // segurança extra
                        if (personalizados[product._id]) {
                          setNome(personalizados[product._id].nome);
                          setNumero(personalizados[product._id].numero);
                        } else {
                          setNome("");
                          setNumero("");
                        }
                        setPersonalizando(product._id);
                      }}
                    >
                      {personalizados[product._id] ? "✅ Personalizado" : "Personalize"}
                    </button>
                  </div>
                )} 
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
            ))}
          </div>
          {launchTotalPages > 1 && (
            <div className="pagination">
              {launchPage   > 1 && (
                <button className="pagination-button" onClick={() => setLaunchPage(launchPage  - 1)}>Anterior</button>
              )}
              {Array.from({ length: launchTotalPages }, (_, i) => (
                <button
                  key={i}
                  className={`pagination-button ${launchPage  === i + 1 ? 'active' : ''}`}
                  onClick={() => setLaunchPage(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
              {launchPage  < launchTotalPages && (
                <button className="pagination-button" onClick={() => setLaunchPage(launchPage  + 1)}>Próxima</button>
              )}
            </div>
          )}    
        </div>
      )}
      
      {newEncom.length > 0 && (
        <div ref={encomRef}>          
          <h2 className="sob-encomenda">Sob-Encomenda</h2>
          <strong style={{display: "flex", color:"yellow", textAlign: "center", margin: "20px"}}>
            Atenção! Produtos sob encomenda têm um prazo de envio mais longo, normalmente entre 7 a 30 dias úteis após a confirmação do envio. Em casos excepcionais, o prazo máximo pode chegar a 90 dias úteis. É importante notar que não serão efetuadas trocas ou devoluções de camisas personalizadas, de acordo com o CDC
          </strong>
          <p style={{ color: '#fff', textAlign: 'center' }}>
            Exibindo {encomStart + 1}–{Math.min(encomEnd, newEncom.length)} de {newEncom.length} produtos
          </p>          
          <div className="container">
            {paginatedEncom.map(product => (
              <div className="container-div" key={product._id}>                
                <img 
                  src={product?.images?.[0] || product?.image || '/default.jpg'} 
                  alt={product.name} 
                  onClick={() => handleImageClick(product)} 
                  className="product-thumbnail" 
                  style={{ cursor: 'pointer' }}
                  loading="lazy" 
                />
                <div
                  className={`order-label ${product.toOrder ? "to-order" : "in-stock"}`}
                >
                  {product.toOrder ? "Sob Encomenda" : "Pronta Entrega"}
                </div>
                <div className="product-info-pri">
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>                  
                </div>

                <div className="sizes">
                  {(product.category?.chuteiras 
                    ? ["36", "37", "38", "39", "40", "41", "42", "43"] 
                    : ["P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG"] // seu array original para roupas
                  ).map((size) => (
                    <button
                      key={size}
                      className={`size-button ${
                        selectedSizes[product._id] === size ? "selected" : ""
                      } ${product.stock?.[size] === 0 ? "out-of-stock" : ""}`}
                      onClick={() => handleSizeClick(product, size)}
                      disabled={product.stock?.[size] === 0}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div className="price-info">
                  <div>                  
                      {new Intl.NumberFormat('pt-BR', {
                        style: 'currency',
                        currency: 'BRL'
                      }).format(product.price)}                                      
                  </div>
                  <h2>
                    <strong>R$ {(product.price).toFixed(2)}</strong>
                  </h2>
                  <p className="installments">
                    Em até 12x de {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price/ 12)}
                  </p>
                  <p className="pix-discount">
                    ou {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    }).format(product.price * 0.9)} no Pix
                  </p>
                </div> 
                {personalizando === product._id ? (
                  <div className="personalizar-form">
                    <input
                      type="text"
                      placeholder="Nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      style={{ display: "block", marginBottom: "5px" }}
                    />
                    <input
                      type="number"
                      placeholder="Número"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      style={{ display: "block", marginBottom: "10px" }}
                    />

                    <div className="botao-personalizar">
                      <button onClick={handleConfirmar}>Confirmar</button>
                      <button onClick={handleCancelar}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="personalizar">
                    <button
                      disabled={!product.personalizacao?.active}
                      style={{
                        ...(product.personalizacao?.active
                          ? {}
                          : { backgroundColor: "gray", cursor: "not-allowed"}),
                        ...(product.personalizacao?.nome ? { color: "green" } : {})
                      }}
                      onClick={() => {
                        if (!product.personalizacao?.active) return; // segurança extra
                        if (personalizados[product._id]) {
                          setNome(personalizados[product._id].nome);
                          setNumero(personalizados[product._id].numero);
                        } else {
                          setNome("");
                          setNumero("");
                        }
                        setPersonalizando(product._id);
                      }}
                    >
                      {personalizados[product._id] ? "✅ Personalizado" : "Personalize"}
                    </button>
                  </div>
                )} 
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
            ))}
          </div>
          {encomTotalPages  > 1 && (
            <div className="pagination">
              {encomPage    > 1 && (
                <button className="pagination-button" onClick={() => setencomePage(encomPage   - 1)}>Anterior</button>
              )}
              {Array.from({ length: encomTotalPages  }, (_, i) => (
                <button
                  key={i}
                  className={`pagination-button ${encomPage   === i + 1 ? 'active' : ''}`}
                  onClick={() => setencomePage(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
              {encomPage   < encomTotalPages && (
                <button className="pagination-button" onClick={() => setencomePage(encomPage   + 1)}>Próxima</button>
              )}
            </div>
          )}    
        </div>
      )}
      <div className="produtos-home" ref={prontaRef}>
        Produtos a pronta entrega
      </div>      
      <p style={{ color: '#fff', textAlign: 'center' }}>
        Exibindo {startIndex + 1}–{Math.min(endIndex, filteredProducts.length)} de {filteredProducts.length} produtos
      </p>
      <div className="container">
        {paginatedProducts.length > 0 ? (
          paginatedProducts.map((product) => (
            <div className="container-div" key={product._id}>
              <img 
                src={product?.images?.[0] || product?.image || '/default.jpg'} 
                alt={product.name} 
                onClick={() => handleImageClick(product)} 
                className="product-thumbnail" 
                style={{ cursor: 'pointer' }}
                loading="lazy" 
              />
              <div
                  className={`order-label ${product.toOrder ? "to-order" : "in-stock"}`}
                >
                  {product.toOrder ? "Sob Encomenda" : "Pronta Entrega"}
                </div>
              <div className="product-info-pri">
                <h2>{product.name}</h2>
                <p>{product.description}</p>                  
              </div>

              <div className="sizes">
                {(product.category?.chuteiras 
                  ? ["36", "37", "38", "39", "40", "41", "42", "43"] 
                  : ["P", "M", "G", "GG", "1GG", "2GG", "3GG", "4GG"] // seu array original para roupas
                ).map((size) => (
                  <button
                    key={size}
                    className={`size-button ${
                      selectedSizes[product._id] === size ? "selected" : ""
                    } ${product.stock?.[size] === 0 ? "out-of-stock" : ""}`}
                    onClick={() => handleSizeClick(product, size)}
                    disabled={product.stock?.[size] === 0}
                  >
                    {size}
                  </button>
                ))}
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
              {personalizando === product._id ? (
                <div className="personalizar-form">
                  <input
                    type="text"
                    placeholder="Nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    style={{ display: "block", marginBottom: "5px" }}
                  />
                  <input
                    type="number"
                    placeholder="Número"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    style={{ display: "block", marginBottom: "10px" }}
                  />

                  <div className="botao-personalizar">
                    <button onClick={handleConfirmar}>Confirmar</button>
                    <button onClick={handleCancelar}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <div className="personalizar">
                  <button
                      disabled={!product.personalizacao?.active}
                      style={{
                        ...(product.personalizacao?.active
                          ? {}
                          : { backgroundColor: "gray", cursor: "not-allowed"}),
                        ...(product.personalizacao?.nome ? { color: "green" } : {})
                      }}
                      onClick={() => {
                        if (!product.personalizacao?.active) return; // segurança extra
                        if (personalizados[product._id]) {
                          setNome(personalizados[product._id].nome);
                          setNumero(personalizados[product._id].numero);
                        } else {
                          setNome("");
                          setNumero("");
                        }
                        setPersonalizando(product._id);
                      }}
                    >
                      {personalizados[product._id] ? "✅ Personalizado" : "Personalize"}
                    </button>
                </div>
              )}             
              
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

      {totalPages > 1 && (
        <div className="pagination">
          {currentPage > 1 && (
            <button
              className="pagination-button"
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              Anterior
            </button>
          )}
          {Array.from({ length: totalPages }, (_, index) => (
            <button
              key={index}
              className={`pagination-button ${currentPage === index + 1 ? 'active' : ''}`}
              onClick={() => setCurrentPage(index + 1)}
            >
              {index + 1}
            </button>
          ))}
          {currentPage < totalPages && (
            <button
              className="pagination-button"
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Próxima
            </button>
          )}

        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <Swiper
              modules={[Pagination]}
              spaceBetween={10}
              slidesPerView={1}
              pagination={{ clickable: true }}
              onSlideChange={(swiper) => setActiveImageIndex(swiper.activeIndex)}
              initialSlide={activeImageIndex}
            >
              {modalImages.map((img, index) => (
                <SwiperSlide key={index}>
                  <div
                    className="zoom-container"
                    ref={(el) => (zoomRefs.current[index] = el)}
                    onMouseMove={(e) => handleMouseMove(e, index)}
                    onMouseLeave={handleMouseLeave}
                    onTouchStart={() => setZoomingIndex(index)} // ativa zoom visual se quiser
                    onTouchEnd={() => setZoomingIndex(null)}   // remove após o toque
                  >
                    <img
                      src={img}
                      alt={`Detalhe ${index + 1}`}
                      className="zoom-image"
                    />
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
            <button className="close-modal" onClick={() => setShowModal(false)}>×</button>
          </div>
        </div>
      )}
    </>
  );
};