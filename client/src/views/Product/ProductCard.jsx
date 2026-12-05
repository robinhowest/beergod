import React, { useState } from 'react';

const formatCurrency = (value) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);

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

  const isBoot = Boolean(product.category?.chuteiras);
  const sizes = isBoot
    ? ['36', '37', '38', '39', '40', '41', '42', '43']
    : ['P', 'M', 'G', 'GG', '1GG', '2GG', '3GG', '4GG'];

  const effectivePrice = product.promotion || product.price;
  const hasPromotion = Boolean(product.promotion && product.promotion < product.price);
  const discountPercent = hasPromotion
    ? Math.round(((product.promotion / product.price) * 100) - 100)
    : 0;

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
      <img
        src={product?.images?.[0] || product?.image || '/default.jpg'}
        alt={product.name}
        onClick={() => onImageClick && onImageClick(product)}
        className="product-thumbnail"
        style={{ cursor: 'pointer' }}
        loading="lazy"
      />

      <span className={`order-label ${product.toOrder ? 'to-order' : 'in-stock'}`}>
        {product.toOrder ? 'Sob Encomenda' : 'Pronta Entrega'}
      </span>

      <div className="product-info-pri">
        <h2>{product.name}</h2>
        <p>{product.description}</p>
      </div>

      <div className="sizes" role="group" aria-label="Tamanhos disponíveis">
        {sizes.map((size) => {
          const sizeStock = product.stock?.[size];
          const isSizeOutOfStock = sizeStock === 0;

          return (
            <button
              key={size}
              type="button"
              className={`size-button ${selectedSize === size ? 'selected' : ''} ${
                isSizeOutOfStock ? 'out-of-stock' : ''
              }`}
              onClick={() => onSelectSize && onSelectSize(product, size)}
              disabled={isSizeOutOfStock}
              title={isSizeOutOfStock ? 'Sem estoque neste tamanho' : `Tamanho ${size}`}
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

        <p className="installments">
          Em até 12x de {formatCurrency(effectivePrice / 12)}
        </p>

        <p className="pix-discount">
          ou {formatCurrency(effectivePrice * 0.9)} no Pix
        </p>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
            <span style={{ color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 700 }}>
              + R$ 30,00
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
              ...(isCustomized ? { color: 'var(--emerald)', borderColor: 'rgba(16, 185, 129, 0.3)' } : {}),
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
