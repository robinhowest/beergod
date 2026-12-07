import React, { useContext, useEffect, useRef, useState } from 'react';
import './styles.css';
import { AppContext } from '../../Context/AppContext';
import 'swiper/css';
import 'swiper/css/pagination';
import { toast } from 'react-toastify';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination as SwiperPagination, Autoplay } from 'swiper/modules';
import 'swiper/css/autoplay';
import { FiTruck, FiPercent, FiCreditCard, FiSliders, FiX, FiSearch } from 'react-icons/fi';
import { API_URL } from '../../Api/config';
import { ProductCard } from './ProductCard';
import { Pagination } from './Pagination';

export const Product = () => {
  const { setCart, searchQuery, setSearchQuery } = useContext(AppContext);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [personalizados, setPersonalizados] = useState({});
  const [banners, setBanners] = useState([]);

  // Navegação por abas e facilitadores de filtro (estilo Ruby Brasil)
  const [activeTab, setActiveTab] = useState('pronta');
  const [selectedFilterSize, setSelectedFilterSize] = useState('');
  const [selectedShirtType, setSelectedShirtType] = useState('');
  const [selectedLeague, setSelectedLeague] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Modal de visualização de imagem com zoom
  const [showModal, setShowModal] = useState(false);
  const [modalImages, setModalImages] = useState([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const zoomRefs = useRef([]);
  const [, setZoomingIndex] = useState(null);

  // Carregar banners
  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const res = await fetch(`${API_URL}/banners`);
        const data = await res.json();
        if (data.urls && data.urls.length > 0) {
          setBanners(data.urls);
        }
      } catch (err) {
        console.error('Erro ao carregar banners:', err);
      }
    };
    fetchBanners();
  }, []);

  // Carregar produtos
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/products`);
        if (!response.ok) throw new Error('Falha ao buscar produtos');
        const data = await response.json();
        if (Array.isArray(data)) {
          setProducts(data);
        } else {
          setError(true);
        }
      } catch (err) {
        console.error('Erro ao buscar produtos:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  // Fechar modal no ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Reseta página quando a aba, busca ou filtros mudam
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, selectedFilterSize, selectedShirtType, selectedLeague, sortBy]);

  // Normalização para busca
  const normalize = (str = '') =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const matchesSearch = (product) => {
    if (!searchQuery) return true;
    const query = normalize(searchQuery);
    return (
      normalize(product.name).includes(query) ||
      normalize(product.description || '').includes(query) ||
      normalize(product.club || '').includes(query) ||
      normalize(product.league || '').includes(query) ||
      normalize(product.season || '').includes(query) ||
      normalize(product.shirtType || '').includes(query)
    );
  };

  const matchesQuickFilters = (product) => {
    if (selectedShirtType && (product.shirtType || '').toUpperCase() !== selectedShirtType) {
      return false;
    }
    if (selectedLeague && (product.league || '') !== selectedLeague) {
      return false;
    }
    if (selectedFilterSize) {
      if (selectedFilterSize === 'INFANTIL') {
        const kidsKeys = ['16', '18', '20', '22', '24', '26', '28'];
        const hasKids = kidsKeys.some((k) => Number(product.stock?.[k]) > 0);
        if (!hasKids) return false;
      } else {
        const qty = Number(product.stock?.[selectedFilterSize] ?? 0);
        if (qty <= 0) return false;
      }
    }
    return true;
  };

  const sortProductsList = (list) => {
    const copy = [...list];
    if (sortBy === 'price_asc') {
      copy.sort((a, b) => (a.promotion || a.price) - (b.promotion || b.price));
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => (b.promotion || b.price) - (a.promotion || a.price));
    }
    return copy;
  };

  const availableTypes = Array.from(
    new Set(products.filter((p) => p.active && p.shirtType).map((p) => p.shirtType.toUpperCase()))
  );

  const availableLeagues = Array.from(
    new Set(products.filter((p) => p.active && p.league).map((p) => p.league))
  ).sort();

  const hasActiveFilters = Boolean(
    selectedFilterSize || selectedShirtType || selectedLeague || sortBy !== 'recent'
  );

  const clearQuickFilters = () => {
    setSelectedFilterSize('');
    setSelectedShirtType('');
    setSelectedLeague('');
    setSortBy('recent');
  };

  // Filtros de produtos por categoria/tipo
  const prontaProducts = products.filter(
    (p) => p.active && !p.promotion && !p.toOrder && matchesSearch(p)
  );

  const promoProducts = products.filter(
    (p) => p.active && p.promotion && matchesSearch(p)
  );

  const launchProducts = products.filter(
    (p) => p.active && p.launch && matchesSearch(p)
  );

  const selectionProducts = products.filter(
    (p) => p.active && p.selection && matchesSearch(p)
  );

  const encomProducts = products.filter(
    (p) => p.active && p.toOrder && matchesSearch(p)
  );

  const bootProducts = products.filter(
    (p) => p.active && (p.category?.chuteiras || p.category === 'chuteiras') && matchesSearch(p)
  );

  // Mapeamento da aba ativa
  const tabDataMap = {
    pronta: { title: 'Pronta Entrega', list: prontaProducts },
    promo: { title: 'Promoções Imperdíveis', list: promoProducts },
    launch: { title: 'Novos Lançamentos', list: launchProducts },
    encom: { title: 'Sob Encomenda', list: encomProducts },
    selecao: { title: 'Coleção de Seleções', list: selectionProducts },
    chuteiras: { title: 'Chuteiras Profissionais', list: bootProducts },
  };

  const isSearching = Boolean(searchQuery && searchQuery.trim().length > 0);
  const allSearchMatches = products.filter((p) => p.active && matchesSearch(p));

  const currentTabData = isSearching
    ? { title: `Resultados para "${searchQuery.trim()}"`, list: allSearchMatches }
    : tabDataMap[activeTab] || tabDataMap.pronta;
  const activeList = sortProductsList(currentTabData.list.filter(matchesQuickFilters));
  const totalPages = Math.ceil(activeList.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedList = activeList.slice(startIndex, startIndex + itemsPerPage);

  // Verificação de estoque total
  const isProductOutOfStock = (product) => {
    if (!product.stock) return true;
    return Object.values(product.stock).every((qty) => Number(qty) === 0);
  };

  // Seleção de tamanho
  const handleSelectSize = (product, size) => {
    setSelectedSizes((prev) => ({
      ...prev,
      [product._id]: size,
    }));
  };

  // Salvar personalização
  const handleSavePersonalizacao = (productId, data) => {
    setPersonalizados((prev) => ({
      ...prev,
      [productId]: data,
    }));
    toast.success('Personalização salva!');
  };

  // Adicionar ao carrinho
  const handleAddToCart = async (product) => {
    const selectedSize = selectedSizes[product._id];
    if (!selectedSize) {
      toast.error('Por favor, selecione um tamanho antes de adicionar ao carrinho.');
      return;
    }

    const personalizacao = personalizados[product._id] || { nome: '', numero: '' };

    try {
      const response = await fetch(
        `${API_URL}/product/${product._id}/stock?size=${selectedSize}`
      );
      const stockItem = await response.json();

      if (!stockItem || stockItem.stock === undefined) {
        toast.error('Estoque não encontrado para este produto.');
        return;
      }

      const availableStock = stockItem.stock;

      setCart((prevCart) => {
        const existingIndex = prevCart.findIndex(
          (item) =>
            item._id === product._id &&
            item.size === selectedSize &&
            JSON.stringify(item.personalizacao || {}) === JSON.stringify(personalizacao)
        );

        const priceToUse = product.promotion || product.price;

        if (existingIndex !== -1) {
          const updatedQuantity = prevCart[existingIndex].quantity + 1;
          if (updatedQuantity <= availableStock) {
            const updatedCart = prevCart.map((item, index) =>
              index === existingIndex
                ? { ...item, quantity: updatedQuantity, price: priceToUse }
                : item
            );
            localStorage.setItem('cart', JSON.stringify(updatedCart));
            return updatedCart;
          } else {
            toast.error(
              `Há apenas ${availableStock} item(s) disponível(eis) no tamanho (${selectedSize}).`
            );
            return prevCart;
          }
        } else {
          const updatedCart = [
            ...prevCart,
            {
              ...product,
              price: priceToUse,
              quantity: 1,
              size: selectedSize,
              personalizacao,
            },
          ];
          localStorage.setItem('cart', JSON.stringify(updatedCart));
          return updatedCart;
        }
      });

      toast.success(`${product.name} adicionado ao carrinho!`);

      // Limpa tamanho selecionado
      setSelectedSizes((prev) => {
        const updated = { ...prev };
        delete updated[product._id];
        return updated;
      });
    } catch (err) {
      console.error('Erro ao verificar estoque:', err);
      toast.error('Erro ao verificar estoque. Tente novamente.');
    }
  };

  // Abrir modal de zoom
  const handleImageClick = (product) => {
    const images =
      product.images && product.images.length > 0 ? product.images : [product.image];
    setModalImages(images.filter(Boolean));
    setActiveImageIndex(0);
    setShowModal(true);
  };

  // Efeitos de zoom no modal
  const handleMouseMove = (e, index) => {
    const container = zoomRefs.current[index];
    if (!container) return;
    const image = container.querySelector('img');
    if (!image) return;

    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    image.style.transformOrigin = `${x}% ${y}%`;
    image.style.transform = 'scale(2.5)';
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

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
        <p>Carregando catálogo...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error">
        <p>Erro ao carregar produtos. Tente novamente mais tarde.</p>
        <button className="button-return" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </div>
    );
  }

  const menuItems = [
    { label: 'Pronta Entrega', value: 'pronta', count: prontaProducts.length },
    { label: 'Promoções', value: 'promo', count: promoProducts.length },
    { label: 'Lançamentos', value: 'launch', count: launchProducts.length },
    { label: 'Sob Encomenda', value: 'encom', count: encomProducts.length },
    { label: 'Seleções', value: 'selecao', count: selectionProducts.length },
    { label: 'Chuteiras', value: 'chuteiras', count: bootProducts.length },
  ];

  return (
    <main className="catalog-wrapper">
      {/* Faixa Minimalista de Benefícios */}
      <div className="minimal-benefits-strip">
        <div className="benefit-pill">
          <FiTruck size={14} color="var(--accent)" />
          <span>Envio seguro para todo o Brasil</span>
        </div>
        <div className="benefit-pill">
          <FiPercent size={14} color="var(--emerald)" />
          <span>10% OFF no Pix</span>
        </div>
        <div className="benefit-pill">
          <FiCreditCard size={14} color="var(--accent)" />
          <span>Até 12x no cartão</span>
        </div>
      </div>

      {/* Carrossel Minimalista de Banners */}
      {banners.length > 0 && (
        <section className="banners-carousel-section" aria-label="Destaques">
          <Swiper
            modules={[SwiperPagination, Autoplay]}
            spaceBetween={0}
            slidesPerView={1}
            loop={banners.length > 1}
            autoplay={{ delay: 5000, disableOnInteraction: false }}
            pagination={{ clickable: true }}
            className="banners-swiper"
          >
            {banners.map((url, idx) => (
              <SwiperSlide key={idx}>
                <div className="banner-slide-wrapper">
                  <img
                    src={url}
                    alt={`Banner promocional ${idx + 1}`}
                    className="banner-slide-img"
                    loading={idx === 0 ? 'eager' : 'lazy'}
                  />
                  <div className="banner-slide-overlay" />
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </section>
      )}

      {/* Barra de Pesquisa na Página Inicial (Busca global em todo o catálogo) */}
      <section className="home-search-section" aria-label="Pesquisar produtos">
        <div className="home-search-box">
          <FiSearch size={18} className="home-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="home-search-input"
            placeholder="Buscar camisa por nome, time, seleção ou liga (ex: Flamengo, Brasil, Retrô)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearchQuery('');
            }}
            aria-label="Pesquisar produtos por nome"
          />
          {isSearching && (
            <button
              type="button"
              className="home-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar pesquisa"
              title="Limpar pesquisa"
            >
              <FiX size={16} />
            </button>
          )}
        </div>
      </section>

      {/* Seletor de Categorias / Abas com Glassmorphism */}
      <nav className="menu-opcoes-wrapper" id="catalogo">
        <div className="menu-opcoes">
          {menuItems.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`botao-selecao ${activeTab === item.value ? 'active' : ''}`}
              onClick={() => setActiveTab(item.value)}
            >
              <span>{item.label}</span>
              <span className="tab-badge">{item.count}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Facilitadores de Filtro Rápido (Tamanho, Versão, Liga e Ordenação) */}
      <section className="quick-filters-bar" aria-label="Filtros rápidos do catálogo">
        <div className="quick-filter-group">
          <span className="quick-filter-label">
            <FiSliders size={13} />
            <span>Tamanho:</span>
          </span>
          <div className="quick-size-pills">
            {['', 'P', 'M', 'G', 'GG', 'XG', '2GG', '3GG', 'INFANTIL'].map((sz) => (
              <button
                key={sz || 'all'}
                type="button"
                className={`quick-pill ${selectedFilterSize === sz ? 'active' : ''}`}
                onClick={() => setSelectedFilterSize(sz)}
              >
                {sz === '' ? 'Todos' : sz === 'INFANTIL' ? 'Infantil' : sz}
              </button>
            ))}
          </div>
        </div>

        <div className="quick-filter-controls">
          {availableTypes.length > 0 && (
            <select
              className="quick-filter-select"
              aria-label="Filtrar por versão"
              value={selectedShirtType}
              onChange={(e) => setSelectedShirtType(e.target.value)}
            >
              <option value="">Todas as versões</option>
              {availableTypes.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          )}

          {availableLeagues.length > 0 && (
            <select
              className="quick-filter-select"
              aria-label="Filtrar por liga"
              value={selectedLeague}
              onChange={(e) => setSelectedLeague(e.target.value)}
            >
              <option value="">Todas as ligas</option>
              {availableLeagues.map((lg) => (
                <option key={lg} value={lg}>
                  {lg}
                </option>
              ))}
            </select>
          )}

          <select
            className="quick-filter-select"
            aria-label="Ordenar produtos"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="recent">Mais recentes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="quick-clear-btn"
              onClick={clearQuickFilters}
            >
              <FiX size={13} />
              <span>Limpar</span>
            </button>
          )}
        </div>
      </section>

      {/* Cabeçalho da Seção Ativa */}
      <header className="section-header">
        <h2 className="section-title">{currentTabData.title}</h2>
        <span className="section-count">
          {activeList.length} {activeList.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
        </span>
      </header>

      {/* Grade de Produtos da Aba Ativa */}
      {paginatedList.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#a1a1aa', padding: '60px 0' }}>
          Nenhum produto encontrado nesta categoria.
        </div>
      ) : (
        <div className="container">
          {paginatedList.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              onImageClick={handleImageClick}
              selectedSize={selectedSizes[product._id]}
              onSelectSize={handleSelectSize}
              personalizado={personalizados[product._id]}
              onSavePersonalizacao={handleSavePersonalizacao}
              onAddToCart={handleAddToCart}
              isOutOfStock={isProductOutOfStock(product)}
            />
          ))}
        </div>
      )}

      {/* Paginação Unificada */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* Modal de Zoom de Imagens */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <Swiper
              modules={[SwiperPagination]}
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
                  >
                    <img src={img} alt={`Detalhe ${index + 1}`} className="zoom-image" />
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
            <button
              className="close-modal"
              onClick={() => setShowModal(false)}
              aria-label="Fechar"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
