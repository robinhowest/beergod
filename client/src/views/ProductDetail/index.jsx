import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FiArrowLeft,
  FiLink,
  FiCheck,
  FiShare2,
  FiTruck,
  FiAward,
  FiPlus,
  FiMinus,
  FiShoppingBag,
  FiChevronDown,
  FiChevronUp,
  FiTag,
} from 'react-icons/fi';
import { API_URL } from '../../Api/config';
import { AppContext } from '../../Context/AppContext';
import './styles.css';

const formatCurrency = (value) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);

const KIDS_SIZES = ['16', '18', '20', '22', '24', '26', '28'];
const BOOT_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43'];
const DEFAULT_SHIRT_SIZES = ['P', 'M', 'G', 'GG', '1GG', '2GG', '3GG', '4GG'];
const EXTENDED_SHIRT_SIZES = ['P', 'M', 'G', 'GG', 'XG', '3GG', '4GG'];

const INTERNATIONAL_SIZE_MAP = {
  P: 'S',
  M: 'M',
  G: 'L',
  GG: 'XL',
  XG: '2XL',
  '1GG': 'XL',
  '2GG': '2XL',
  '3GG': '3XL',
  '4GG': '4XL',
};

const SHIRT_TYPE_LABELS = {
  TORCEDOR: 'Torcedor (Fan Version)',
  JOGADOR: 'Jogador (Player Version)',
  RETRO: 'Retrô (Edição Histórica)',
  FEMININA: 'Feminina',
  INFANTIL: 'Infantil (Kit Kids)',
};

function resolveSizes(product) {
  if (!product) return DEFAULT_SHIRT_SIZES;
  if (product.category?.chuteiras || product.category === 'chuteiras') {
    return BOOT_SIZES;
  }
  const stockKeys = Object.keys(product.stock || {});
  const hasKids =
    product.shirtType === 'INFANTIL' ||
    KIDS_SIZES.some((sz) => Number(product.stock?.[sz]) > 0);
  if (hasKids) return KIDS_SIZES;
  if (stockKeys.includes('XG')) return EXTENDED_SHIRT_SIZES;
  return DEFAULT_SHIRT_SIZES;
}

export function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setCart } = useContext(AppContext);

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeImage, setActiveImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Personalização
  const [showCustom, setShowCustom] = useState(false);
  const [customNome, setCustomNome] = useState('');
  const [customNumero, setCustomNumero] = useState('');

  // Simulador rápido de frete
  const [cepInput, setCepInput] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw && raw !== 'undefined') {
        const user = JSON.parse(raw);
        return user?.postalCode ? String(user.postalCode).replace(/\D/g, '').padStart(8, '0') : '';
      }
    } catch {
      return '';
    }
    return '';
  });
  const [shippingOptions, setShippingOptions] = useState([]);
  const [loadingShipping, setLoadingShipping] = useState(false);

  const zoomContainerRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    let cancelled = false;

    const loadProductAndRelated = async () => {
      setLoading(true);
      setNotFound(false);
      setActiveImage(0);
      setSelectedSize('');
      setQuantity(1);
      setShowCustom(false);
      setCustomNome('');
      setCustomNumero('');
      setShippingOptions([]);

      try {
        const [prodRes, allRes] = await Promise.all([
          fetch(`${API_URL}/products/${id}`),
          fetch(`${API_URL}/products`),
        ]);

        if (!prodRes.ok) {
          if (!cancelled) setNotFound(true);
          return;
        }

        const prodData = await prodRes.json();
        const allData = allRes.ok ? await allRes.json() : [];

        if (cancelled) return;

        setProduct(prodData);

        // Pré-seleciona o primeiro tamanho disponível para agilizar a compra
        const sizes = resolveSizes(prodData);
        const firstAvailable = sizes.find((sz) => Number(prodData.stock?.[sz] ?? 0) > 0);
        if (firstAvailable) {
          setSelectedSize(firstAvailable);
        }

        // Seleciona até 4 produtos relacionados (mesma liga/tipo ou recentes)
        if (Array.isArray(allData)) {
          const candidates = allData.filter((p) => p._id !== prodData._id && p.active);
          const scored = candidates
            .map((p) => {
              let score = 0;
              if (prodData.league && p.league === prodData.league) score += 3;
              if (prodData.shirtType && p.shirtType === prodData.shirtType) score += 2;
              if (Boolean(p.toOrder) === Boolean(prodData.toOrder)) score += 1;
              return { p, score };
            })
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .map((entry) => entry.p);

          setRelatedProducts(scored);
        }
      } catch (err) {
        console.error('Erro ao carregar produto:', err);
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProductAndRelated();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const images = useMemo(() => {
    if (!product) return [];
    const list = Array.from(
      new Set([...(product.images || []), product.image].filter(Boolean))
    );
    return list.length > 0 ? list : ['/default.jpg'];
  }, [product]);

  const sizes = useMemo(() => resolveSizes(product), [product]);
  const isBootOrKids =
    Boolean(product?.category?.chuteiras) ||
    product?.shirtType === 'INFANTIL' ||
    sizes === KIDS_SIZES ||
    sizes === BOOT_SIZES;

  const selectedSizeStock = selectedSize
    ? Math.max(0, Number(product?.stock?.[selectedSize] ?? 0))
    : 0;

  const totalStock = useMemo(() => {
    if (!product?.stock) return 0;
    return Object.values(product.stock).reduce((sum, q) => sum + Math.max(0, Number(q) || 0), 0);
  }, [product]);

  // Ajusta quantidade se o usuário trocar para um tamanho com menos estoque
  useEffect(() => {
    if (selectedSizeStock > 0 && quantity > selectedSizeStock) {
      setQuantity(selectedSizeStock);
    } else if (quantity < 1) {
      setQuantity(1);
    }
  }, [selectedSize, selectedSizeStock, quantity]);

  const hasPromotion = Boolean(
    product?.promotion && Number(product.promotion) > 0 && Number(product.promotion) < Number(product.price)
  );
  const unitPrice = hasPromotion ? Number(product.promotion) : Number(product?.price || 0);
  const discountPercent = hasPromotion
    ? Math.round((1 - Number(product.promotion) / Number(product.price)) * 100)
    : 0;

  const hasCustomization = Boolean(customNome.trim() || customNumero.trim());
  const customizationUnitCost = hasCustomization ? 40 : 0;
  const totalButtonPrice = (unitPrice + customizationUnitCost) * quantity;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success('Link do produto copiado!');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.info('Copie o endereço na barra do navegador.');
    }
  };

  const handleShareWhatsApp = () => {
    if (!product) return;
    const text = `Confira ${product.name} por ${formatCurrency(unitPrice)} na BeerGod: ${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleMouseMove = (e) => {
    const container = zoomContainerRef.current;
    if (!container) return;
    const img = container.querySelector('img');
    if (!img) return;
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    img.style.transformOrigin = `${x}% ${y}%`;
    img.style.transform = 'scale(1.85)';
  };

  const handleMouseLeave = () => {
    const container = zoomContainerRef.current;
    const img = container?.querySelector('img');
    if (img) {
      img.style.transform = 'scale(1)';
      img.style.transformOrigin = 'center center';
    }
  };

  const handleSimulateShipping = async (e) => {
    e.preventDefault();
    const digits = cepInput.replace(/\D/g, '');
    if (digits.length !== 8) {
      toast.error('Digite um CEP válido com 8 números.');
      return;
    }
    setLoadingShipping(true);
    try {
      const res = await fetch(`${API_URL}/calcular-frete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: { postal_code: digits },
          cart: [{ toOrder: Boolean(product.toOrder), quantity }],
        }),
      });
      if (!res.ok) throw new Error('Erro ao calcular frete');
      const data = await res.json();
      setShippingOptions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      toast.error('Não foi possível calcular o frete agora.');
    } finally {
      setLoadingShipping(false);
    }
  };

  const handleAddToCart = async (goToCartAfter = false) => {
    if (!selectedSize) {
      toast.error('Selecione um tamanho antes de adicionar ao carrinho.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/product/${product._id}/stock?size=${selectedSize}`);
      const stockData = await res.json();
      const liveStock = Number(stockData?.stock ?? 0);

      if (liveStock < quantity) {
        toast.error(`Apenas ${liveStock} unidade(s) disponível(eis) no tamanho ${selectedSize}.`);
        return;
      }

      const personalizacao = {
        nome: customNome.trim(),
        numero: customNumero.trim(),
      };

      let addedOk = true;
      setCart((prevCart) => {
        const existingIndex = prevCart.findIndex(
          (item) =>
            item._id === product._id &&
            item.size === selectedSize &&
            JSON.stringify(item.personalizacao || {}) === JSON.stringify(personalizacao)
        );

        if (existingIndex !== -1) {
          const newQty = prevCart[existingIndex].quantity + quantity;
          if (newQty > liveStock) {
            addedOk = false;
            toast.error(
              `Você já tem ${prevCart[existingIndex].quantity} no carrinho. Máximo disponível no tamanho ${selectedSize}: ${liveStock}.`
            );
            return prevCart;
          }
          const updated = prevCart.map((item, idx) =>
            idx === existingIndex ? { ...item, quantity: newQty, price: unitPrice } : item
          );
          localStorage.setItem('cart', JSON.stringify(updated));
          return updated;
        }

        const updated = [
          ...prevCart,
          {
            ...product,
            price: unitPrice,
            quantity,
            size: selectedSize,
            personalizacao,
          },
        ];
        localStorage.setItem('cart', JSON.stringify(updated));
        return updated;
      });

      if (addedOk) {
        toast.success(`${product.name} (${selectedSize}) adicionado ao carrinho!`);
        if (goToCartAfter) {
          navigate('/carrinho');
        }
      }
    } catch (err) {
      console.error('Erro ao adicionar ao carrinho:', err);
      toast.error('Erro ao verificar estoque. Tente novamente.');
    }
  };

  if (loading) {
    return (
      <main className="pdp-page">
        <div className="pdp-loading">
          <div className="spinner" />
          <p>Carregando detalhes do produto...</p>
        </div>
      </main>
    );
  }

  if (notFound || !product) {
    return (
      <main className="pdp-page">
        <div className="pdp-not-found">
          <h1>Produto não encontrado</h1>
          <p>Este item pode ter sido removido ou não está mais disponível no catálogo.</p>
          <Link to="/" className="pdp-back-primary">
            <FiArrowLeft size={16} />
            <span>Voltar ao Catálogo</span>
          </Link>
        </div>
      </main>
    );
  }

  const subtitleParts = [
    product.league,
    product.club,
    product.season ? `(${product.season})` : '',
  ].filter(Boolean);

  const versionLabel = product.shirtType
    ? SHIRT_TYPE_LABELS[product.shirtType.toUpperCase()] || product.shirtType
    : null;

  return (
    <main className="pdp-page">
      {/* Barra Superior de Navegação & Compartilhamento */}
      <div className="pdp-topbar">
        <Link to="/" className="pdp-back-link">
          <FiArrowLeft size={16} />
          <span>Voltar ao Catálogo</span>
        </Link>

        <div className="pdp-share-actions">
          <button type="button" className="pdp-share-btn" onClick={handleCopyLink}>
            {copiedLink ? <FiCheck size={14} color="var(--emerald)" /> : <FiLink size={14} />}
            <span>{copiedLink ? 'Link Copiado' : 'Copiar Link'}</span>
          </button>
          <button type="button" className="pdp-share-btn pdp-share-wa" onClick={handleShareWhatsApp}>
            <FiShare2 size={14} />
            <span>WhatsApp</span>
          </button>
        </div>
      </div>

      {/* Grid Principal 2 Colunas (Galeria | Compra) */}
      <section className="pdp-main-grid">
        {/* Coluna Esquerda: Galeria + Selos */}
        <div className="pdp-gallery-col">
          <div
            className="pdp-main-image-box"
            ref={zoomContainerRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <img
              src={images[activeImage] || images[0]}
              alt={product.name}
              className="pdp-main-image"
            />

            <div className="pdp-image-badges">
              {hasPromotion && (
                <span className="pdp-badge pdp-badge-discount">-{discountPercent}% Oferta</span>
              )}
              <span className={`pdp-badge ${product.toOrder ? 'pdp-badge-order' : 'pdp-badge-ready'}`}>
                {product.isPreSale
                  ? 'Pré-Venda'
                  : product.toOrder
                  ? 'Envio Rápido · CD Campinas/SP'
                  : 'Pronta Entrega'}
              </span>
            </div>
          </div>

          {images.length > 1 && (
            <div className="pdp-thumbs-row" role="list" aria-label="Miniaturas do produto">
              {images.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`pdp-thumb-btn ${activeImage === idx ? 'active' : ''}`}
                  onClick={() => setActiveImage(idx)}
                  aria-label={`Ver imagem ${idx + 1}`}
                >
                  <img src={imgUrl} alt={`${product.name} - foto ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          {/* Selos de Confiança (Padrão Editorial Limpo) */}
          <div className="pdp-trust-grid">
            <div className="pdp-trust-card">
              <div className="pdp-trust-icon">
                <FiTruck size={18} color="var(--accent)" />
              </div>
              <div>
                <strong>Envio Seguro</strong>
                <span>PAC e SEDEX para todo o Brasil</span>
              </div>
            </div>
            <div className="pdp-trust-card">
              <div className="pdp-trust-icon">
                <FiAward size={18} color="var(--emerald)" />
              </div>
              <div>
                <strong>Qualidade 1:1</strong>
                <span>Padrão Tailandesa Oficial</span>
              </div>
            </div>
          </div>
        </div>

        {/* Coluna Direita: Detalhes, Tamanhos, Quantidade, Frete e CTA */}
        <div className="pdp-info-col">
          {subtitleParts.length > 0 && (
            <div className="pdp-meta-breadcrumb">{subtitleParts.join(' • ')}</div>
          )}

          <h1 className="pdp-title">{product.name}</h1>

          {versionLabel && (
            <span className="pdp-version-pill">
              <FiTag size={12} />
              <span>{versionLabel}</span>
            </span>
          )}

          {/* Bloco de Preço */}
          <div className="pdp-price-card">
            <div className="pdp-price-row">
              <strong className="pdp-price-current">{formatCurrency(unitPrice)}</strong>
              {hasPromotion && (
                <>
                  <s className="pdp-price-old">{formatCurrency(product.price)}</s>
                  <span className="pdp-discount-tag">{discountPercent}% off</span>
                </>
              )}
            </div>

            {hasPromotion ? (
              <p className="pdp-payment-hint">Oferta especial · Pagamento à vista</p>
            ) : (
              <div className="pdp-payment-breakdown">
                <span>
                  Em até <strong>12x de {formatCurrency(unitPrice / 12)}</strong> sem juros
                </span>
                <span className="pdp-pix-highlight">
                  ou <strong>{formatCurrency(unitPrice * 0.9)}</strong> com 10% OFF no Pix
                </span>
              </div>
            )}
          </div>

          {/* Descrição */}
          <p className="pdp-description">
            {product.description && product.description.trim()
              ? product.description
              : 'Camisa confeccionada em tecido de alta tecnologia respirável, acabamento impecável, escudos em alta definição e etiquetas oficiais de fábrica.'}
          </p>

          {/* Seletor de Tamanho (BR / EN) */}
          <div className="pdp-block">
            <div className="pdp-block-header">
              <label>
                {isBootOrKids ? 'Selecione o Tamanho' : 'Selecione o Tamanho (BR / EN)'}
              </label>
              <span className="pdp-stock-counter">
                {selectedSize
                  ? `${selectedSizeStock} disponível(is)`
                  : totalStock > 0
                  ? `${totalStock} un. em estoque`
                  : 'Esgotado'}
              </span>
            </div>

            <div className="pdp-sizes-grid" role="group" aria-label="Tamanhos disponíveis">
              {sizes.map((sz) => {
                const qty = Number(product.stock?.[sz] ?? 0);
                const disabled = qty <= 0;
                const intl = !isBootOrKids ? INTERNATIONAL_SIZE_MAP[sz] : null;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={disabled}
                    className={`pdp-size-btn ${selectedSize === sz ? 'selected' : ''} ${
                      disabled ? 'disabled' : ''
                    }`}
                    onClick={() => setSelectedSize(sz)}
                    title={disabled ? 'Tamanho esgotado' : `${sz} (${qty} disponível)`}
                  >
                    <span className="pdp-size-main">{sz}</span>
                    {intl && intl !== sz && <span className="pdp-size-sub">{intl}</span>}
                  </button>
                );
              })}
            </div>

            {/* Guia de Conversão de Tamanhos (Acordeão) */}
            {!isBootOrKids && (
              <div className="pdp-size-guide">
                <button
                  type="button"
                  className="pdp-guide-toggle"
                  onClick={() => setShowSizeGuide((prev) => !prev)}
                  aria-expanded={showSizeGuide}
                >
                  <span>Guia de Conversão de Tamanhos (BR → Internacional)</span>
                  {showSizeGuide ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                </button>
                {showSizeGuide && (
                  <div className="pdp-guide-content">
                    <span><strong>P</strong> = S</span>
                    <span><strong>M</strong> = M</span>
                    <span><strong>G</strong> = L</span>
                    <span><strong>GG</strong> = XL</span>
                    <span><strong>XG / 2GG</strong> = 2XL</span>
                    <span><strong>3GG</strong> = 3XL</span>
                    <span><strong>4GG</strong> = 4XL</span>
                    <span><strong>16–28</strong> = Kids Kit</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Personalização Nome & Número */}
          {product.personalizacao?.active !== false && (
            <div className="pdp-custom-box">
              <button
                type="button"
                className="pdp-guide-toggle"
                onClick={() => setShowCustom((prev) => !prev)}
                aria-expanded={showCustom}
              >
                <span>
                  Personalizar com Nome e Número <strong>(+ R$ 40,00)</strong>
                  {hasCustomization && ' · Ativo'}
                </span>
                {showCustom ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
              </button>

              {showCustom && (
                <div className="pdp-custom-inputs">
                  <input
                    type="text"
                    placeholder="Nome nas costas (opcional)"
                    value={customNome}
                    onChange={(e) => setCustomNome(e.target.value)}
                    maxLength={20}
                  />
                  <input
                    type="number"
                    placeholder="Número (ex: 10)"
                    value={customNumero}
                    onChange={(e) => setCustomNumero(e.target.value)}
                    min="0"
                    max="99"
                  />
                </div>
              )}
            </div>
          )}

          {/* Seletor de Quantidade */}
          <div className="pdp-qty-row">
            <div>
              <label className="pdp-qty-label">Quantidade</label>
              <span className="pdp-qty-max">
                Máximo disponível: <strong>{selectedSizeStock} un.</strong>
              </span>
            </div>

            <div className="pdp-qty-stepper">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Diminuir quantidade"
              >
                <FiMinus size={14} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(selectedSizeStock || 1, q + 1))}
                disabled={selectedSizeStock <= 0 || quantity >= selectedSizeStock}
                aria-label="Aumentar quantidade"
              >
                <FiPlus size={14} />
              </button>
            </div>
          </div>

          {/* Botões de Compra */}
          <div className="pdp-cta-stack">
            <button
              type="button"
              className="pdp-btn-primary"
              disabled={totalStock <= 0 || !selectedSize}
              onClick={() => handleAddToCart(false)}
            >
              <FiShoppingBag size={18} />
              <span>
                {totalStock <= 0
                  ? 'Produto Esgotado'
                  : `Adicionar ao Carrinho • ${formatCurrency(totalButtonPrice)}`}
              </span>
            </button>

            <button
              type="button"
              className="pdp-btn-secondary"
              disabled={totalStock <= 0 || !selectedSize}
              onClick={() => handleAddToCart(true)}
            >
              Comprar Agora
            </button>
          </div>

          {/* Simulador Rápido de Frete */}
          <form className="pdp-shipping-sim" onSubmit={handleSimulateShipping}>
            <label htmlFor="pdp-cep-input">Calcular frete e prazo</label>
            <div className="pdp-shipping-row">
              <input
                id="pdp-cep-input"
                type="text"
                placeholder="Digite seu CEP (ex: 49300000)"
                value={cepInput}
                onChange={(e) => setCepInput(e.target.value.replace(/\D/g, ''))}
                maxLength={8}
              />
              <button type="submit" disabled={loadingShipping || cepInput.length !== 8}>
                {loadingShipping ? 'Calculando...' : 'Calcular'}
              </button>
            </div>

            {shippingOptions.length > 0 && (
              <div className="pdp-shipping-results">
                {shippingOptions.map((opt, idx) => (
                  <div key={idx} className="pdp-shipping-option">
                    <div>
                      <strong>{opt.name}</strong>
                      <span>{opt.prazoDetalhado || `${opt.delivery_time} dias úteis`}</span>
                    </div>
                    <strong className="pdp-shipping-price">
                      {Number(opt.price) === 0 ? 'Grátis' : formatCurrency(opt.price)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Seção: Você Também Pode Gostar */}
      {relatedProducts.length > 0 && (
        <section className="pdp-related-section" aria-label="Produtos relacionados">
          <div className="pdp-related-header">
            <div>
              <h2>Você Também Pode Gostar</h2>
              <p>Outros mantos oficiais 1:1 disponíveis em nosso catálogo.</p>
            </div>
            <Link to="/" className="pdp-view-all-link">
              Ver Tudo
            </Link>
          </div>

          <div className="pdp-related-grid">
            {relatedProducts.map((item) => {
              const itemHasPromo = Boolean(item.promotion && item.promotion < item.price);
              const itemPrice = itemHasPromo ? item.promotion : item.price;
              const itemDiscount = itemHasPromo
                ? Math.round((1 - item.promotion / item.price) * 100)
                : 0;

              return (
                <Link
                  key={item._id}
                  to={`/produto/${item._id}`}
                  className="pdp-related-card"
                >
                  <div className="pdp-related-thumb">
                    <img
                      src={item.images?.[0] || item.image || '/default.jpg'}
                      alt={item.name}
                      loading="lazy"
                    />
                    {itemHasPromo && (
                      <span className="pdp-related-discount">-{itemDiscount}%</span>
                    )}
                  </div>
                  <div className="pdp-related-body">
                    {item.league && <span className="pdp-related-meta">{item.league}</span>}
                    <h3>{item.name}</h3>
                    <div className="pdp-related-prices">
                      <strong>{formatCurrency(itemPrice)}</strong>
                      {itemHasPromo && <s>{formatCurrency(item.price)}</s>}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
