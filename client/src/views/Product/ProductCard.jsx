import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const formatCurrency = (value) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);

const KIDS_SIZES = ['16', '18', '20', '22', '24', '26', '28'];
const BOOT_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43'];
const DEFAULT_SHIRT_SIZES = ['P', 'M', 'G', 'GG', '1GG', '2GG', '3GG', '4GG'];
const EXTENDED_SHIRT_SIZES = ['P', 'M', 'G', 'GG', 'XG', '3GG', '4GG'];

function resolveProductSizes(product) {
  if (product.category?.chuteiras || product.category === 'chuteiras') {
    return BOOT_SIZES;
  }
  const stockKeys = Object.keys(product.stock || {});
  const hasKidsStock =
    product.shirtType === 'INFANTIL' ||
    KIDS_SIZES.some((sz) => Number(product.stock?.[sz]) > 0);
  if (hasKidsStock) {
    return KIDS_SIZES;
  }
  if (stockKeys.includes('XG')) {
    return EXTENDED_SHIRT_SIZES;
  }
  return DEFAULT_SHIRT_SIZES;
}

export const ProductCard = ({
  product,
  onImageClick,
  selectedSize,
  onSelectSize,
  personalizado,
  onSavePersonalizacao,
  onAddToCart,
  isOutOfStock,
}) => {
  const [isEditingCustomization, setIsEditingCustomization] = useState(false);
  const [nome, setNome] = useState(personalizado?.nome || '');
  const [numero, setNumero] = useState(personalizado?.numero || '');

  const sizes = resolveProductSizes(product);
  const effectivePrice = product.promotion || product.price;
  const hasPromotion = Boolean(product.promotion && product.promotion < product.price);
  const discountPercent = hasPromotion
    ? Math.round((product.promotion / product.price) * 100 - 100)
    : 0;

  const metaParts = [product.shirtType, product.league, product.season].filter(Boolean);

  const handleOpenCustomization = () => {
    if (!product.personalizacao?.active) return;
    setNome(personalizado?.nome || '');
    setNumero(personalizado?.numero || '');
    setIsEditingCustomization(true);
  };

  const handleConfirmCustomization = () => {
    onSavePersonalizacao(product._id, {
      nome: nome.trim(),
      numero: numero ? String(numero).trim() : '',
    });
    setIsEditingCustomization(false);
  };

  const handleCancelCustomization = () => {
    setNome(personalizado?.nome || '');
    setNumero(personalizado?.numero || '');
    setIsEditingCustomization(false);
  };

  const isCustomized = Boolean(personalizado?.nome || personalizado?.numero);

  return (
    <article className="container-div">
      <Link
        to={`/produto/${product._id}`}
        className="product-card-link"
        aria-label={`Ver detalhes de ${product.name}`}
      >
        <img
          src={product?.images?.[0] || product?.image || '/default.jpg'}
          alt={product.name}
          className="product-thumbnail"
          loading="lazy"
        />
      </Link>

      <span className={`order-label ${product.toOrder ? 'to-order' : 'in-stock'}`}>
        {product.isPreSale
          ? 'Pré-Venda'
          : product.toOrder
          ? 'Sob Encomenda'
          : 'Pronta Entrega'}
      </span>

      <div className="product-info-pri">
        {metaParts.length > 0 && (
          <span className="product-meta-line">{metaParts.join(' · ')}</span>
        )}
        <Link to={`/produto/${product._id}`} className="product-title-link">
          <h2>{product.name}</h2>
        </Link>
        <p>{product.description}</p>
      </div>

      <div className="sizes" role="group" aria-label="Tamanhos disponíveis">
        {sizes.map((size) => {
          const sizeStock = Number(product.stock?.[size] ?? 0);
          const isSizeOutOfStock = sizeStock <= 0;

          return (
            <button
              key={size}
              type="button"
              className={`size-button ${selectedSize === size ? 'selected' : ''} ${
                isSizeOutOfStock ? 'out-of-stock' : ''
              }`}
              onClick={() => onSelectSize && onSelectSize(product, size)}
              disabled={isSizeOutOfStock}
              title={
                isSizeOutOfStock
                  ? 'Sem estoque neste tamanho'
                  : `Tamanho ${size} (${sizeStock} disp.)`
              }
              aria-label={`Tamanho ${size}${isSizeOutOfStock ? ' esgotado' : ''}`}
            >
              {size}
            </button>
          );
        })}
      </div>

      <div className="price-info">
        {hasPromotion && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              marginBottom: '4px',
            }}
          >
            <s style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              {formatCurrency(product.price)}
            </s>
            <span
              style={{
                color: '#09090b',
                backgroundColor: 'var(--accent)',
                padding: '1px 7px',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              {discountPercent}%
            </span>
          </div>
        )}

        <h2 style={{ color: hasPromotion ? 'var(--emerald)' : 'var(--text-primary)' }}>
          {formatCurrency(effectivePrice)}
        </h2>

        {hasPromotion ? (
          <p className="installments">Oferta especial · Pagamento à vista</p>
        ) : (
          <>
            <p className="installments">
              Em até 12x de {formatCurrency(effectivePrice / 12)}
            </p>
            <p className="pix-discount">
              ou {formatCurrency(effectivePrice * 0.9)} no Pix
            </p>
          </>
        )}
      </div>

      {isEditingCustomization ? (
        <div className="personalizar-form">
          <input
            type="text"
            placeholder="Nome na camisa"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <input
            type="number"
            placeholder="Número"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '2px',
            }}
          >
            <span style={{ color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 700 }}>
              + R$ 40,00
            </span>
          </div>
          <div className="botao-personalizar">
            <button type="button" onClick={handleConfirmCustomization}>
              Confirmar
            </button>
            <button type="button" onClick={handleCancelCustomization}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="personalizar">
          <button
            type="button"
            disabled={!product.personalizacao?.active}
            style={{
              ...(product.personalizacao?.active
                ? {}
                : { opacity: 0.4, cursor: 'not-allowed' }),
              ...(isCustomized
                ? { color: 'var(--emerald)', borderColor: 'rgba(16, 185, 129, 0.3)' }
                : {}),
            }}
            onClick={handleOpenCustomization}
          >
            {isCustomized ? '✅ Personalizado' : 'Personalize Nome/Nº'}
          </button>
        </div>
      )}

      <div className="button-div">
        <button
          className={`button-product ${isOutOfStock ? 'button-out-of-stock' : ''}`}
          type="button"
          onClick={() => onAddToCart && onAddToCart(product)}
          disabled={isOutOfStock}
        >
          {isOutOfStock ? 'Sem estoque' : 'Adicionar ao carrinho'}
        </button>
      </div>
    </article>
  );
};
