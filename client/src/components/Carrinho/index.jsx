
import { useContext, useEffect, useMemo, useState } from 'react';
import { AppContext } from '../../Context/AppContext';
import './styles.css';
import { Sumary } from '../Sumary';
import { BiTrash } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
import CalcularFrete from '../CalcularFrete';
import { toast } from 'react-toastify';
import { API_URL } from '../../Api/config';

const formatBRL = (value) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);

// Identifica se o produto possui preço promocional
const isPromotionalProduct = (item) => {
  return (
    item.promotion !== undefined &&
    item.promotion !== null &&
    item.promotion !== '' &&
    Number(item.promotion) > 0
  );
};

export const Cart = () => {
  const [freteSelecionado, setFreteSelecionado] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [installments, setInstallments] = useState(1);

  const { cart, setCart } = useContext(AppContext);
  const navigate = useNavigate();
  const userId = localStorage.getItem('userId');

  const freteValor =
    freteSelecionado?.price !== undefined && freteSelecionado?.price !== null
      ? typeof freteSelecionado.price === 'string'
        ? parseFloat(freteSelecionado.price.replace(',', '.')) || 0
        : Number(freteSelecionado.price) || 0
      : 0;

  // Separa os valores dos produtos normais e promocionais
  const { regularTotal, promotionalTotal } = useMemo(() => {
    return cart.reduce(
      (totals, item) => {
        const personalizationCost =
          item.personalizacao?.nome || item.personalizacao?.numero
            ? 40
            : 0;

        const itemTotal =
          (Number(item.price) + personalizationCost) *
          Number(item.quantity);

        if (isPromotionalProduct(item)) {
          totals.promotionalTotal += itemTotal;
        } else {
          totals.regularTotal += itemTotal;
        }

        return totals;
      },
      {
        regularTotal: 0,
        promotionalTotal: 0
      }
    );
  }, [cart]);

  // Total antes do desconto
  const baseTotal = regularTotal + promotionalTotal;

  // Desconto PIX somente nos produtos que NÃO estão em promoção
  const cartTotal = useMemo(() => {
    if (paymentMethod === 'pix') {
      return (regularTotal * 0.9) + promotionalTotal;
    }

    return baseTotal;
  }, [regularTotal, promotionalTotal, baseTotal, paymentMethod]);

  // Verifica se todos os produtos do carrinho estão em promoção
  const onlyPromotionalProducts = useMemo(() => {
    return cart.length > 0 && cart.every(isPromotionalProduct);
  }, [cart]);

  // Produtos somente promocionais: 1x
  // Carrinho normal ou misto: até 12x
  const maxInstallments = onlyPromotionalProducts ? 1 : 12;

  // Garante que o número de parcelas respeite o carrinho
  useEffect(() => {
    if (installments > maxInstallments) {
      setInstallments(maxInstallments);
    }
  }, [installments, maxInstallments]);

  const validateStock = async () => {
    try {
      const stockChecks = await Promise.all(
        cart.map(async (item) => {
          const res = await fetch(
            `${API_URL}/product/${item._id}/stock?size=${item.size}`
          );

          const stockItem = await res.json();

          return { item, stockItem };
        })
      );

      for (const { item, stockItem } of stockChecks) {
        if (!stockItem || stockItem.stock === undefined) {
          toast.error(`Estoque do produto ${item.name} não encontrado.`);
          return false;
        }

        if (item.quantity > stockItem.stock) {
          toast.error(
            `Estoque insuficiente para ${item.name} (Tamanho: ${item.size}). Apenas ${stockItem.stock} disponível(s).`
          );
          return false;
        }
      }

      return true;
    } catch (err) {
      console.error(err);
      toast.error("Erro ao verificar estoque.");
      return false;
    }
  };

  const handleCheckout = async () => {
    if (!cart.every(item => item.size)) {
      toast.error("Selecione o tamanho para todos os produtos.");
      return;
    }

    if (!userId) {
      toast.error("Faça login antes de finalizar a compra.");
      return;
    }

    if (!paymentMethod) {
      toast.error("Selecione um método de pagamento.");
      return;
    }

    const isValid = await validateStock();
    if (!isValid) return;

    const token = localStorage.getItem("token");

    const orderData = {
      products: cart.map(item => ({
        productId: item._id,
        name: item.name,
        price: item.price,
        unitPrice: item.price,
        quantity: item.quantity,
        image: item.images?.[0] || item.image || 'sem-imagem',
        size: item.size,
        personalizacao: item.personalizacao || { nome: '', numero: '' }
      })),

      // Total já calculado com o desconto correto
      total: cartTotal,
      freteValor: freteValor,
      freteTipo: freteSelecionado?.tipo || freteSelecionado?.type || freteSelecionado?.name || 'Frete Padrão',
      tipoPagamento: paymentMethod,
      userId,

      parcelas: paymentMethod === 'card' ? installments : 1
    };

    try {
      const res = await fetch(`${API_URL}/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(orderData)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        toast.error(errorData.msg || errorData.error || "Erro ao finalizar pedido.");
        return;
      }

      const savedOrder = await res.json();

      setCart([]);
      localStorage.removeItem('cart');

      const purchaseTime = new Date().toISOString();

      navigate('/checkout', {
        state: {
          cartTotal: cartTotal + freteValor,
          purchasedItems: cart,
          purchaseTime,
          orderId: savedOrder._id,

          freteTipo:
            freteSelecionado?.tipo ||
            freteSelecionado?.type ||
            freteSelecionado?.name ||
            'frete-padrão',

          freteValor
        }
      });

    } catch (err) {
      console.error(err);
      toast.error("Erro ao finalizar pedido.");
    }
  };

  const isSameCartItem = (a, b) => {
    return (
      a._id === b._id &&
      a.size === b.size &&
      (a.personalizacao?.nome || "") ===
        (b.personalizacao?.nome || "") &&
      (a.personalizacao?.numero || "") ===
        (b.personalizacao?.numero || "")
    );
  };

  const handleDec = (itemToUpdate) => {
    const updatedCart = cart.map((item) => {
      if (isSameCartItem(item, itemToUpdate)) {
        return {
          ...item,
          quantity: Math.max(1, item.quantity - 1)
        };
      }

      return item;
    });

    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const handleAdd = async (itemToUpdate) => {
    try {
      const res = await fetch(
        `${API_URL}/product/${itemToUpdate._id}/stock?size=${itemToUpdate.size}`
      );

      const stockItem = await res.json();

      const updatedCart = cart.map(item => {
        if (isSameCartItem(item, itemToUpdate)) {
          const newQty = item.quantity + 1;

          if (newQty <= stockItem.stock) {
            return { ...item, quantity: newQty };
          } else {
            toast.error(
              `Apenas ${stockItem.stock} unidades disponíveis para ${item.name} (${item.size}).`
            );
          }
        }

        return item;
      });

      setCart(updatedCart);
      localStorage.setItem('cart', JSON.stringify(updatedCart));

    } catch (err) {
      console.error(err);
      toast.error("Erro ao verificar estoque.");
    }
  };

  const handleRemove = (itemToRemove) => {
    const updatedCart = cart.filter(
      item => !isSameCartItem(item, itemToRemove)
    );

    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const hasToOrderProducts = useMemo(() => {
    return cart.some(item => item.toOrder === true);
  }, [cart]);

  useEffect(() => {
    const alreadyWarned = sessionStorage.getItem("toOrderWarned");

    if (hasToOrderProducts && !alreadyWarned) {
      toast.info(
        "⚠️ Existem produtos sob encomenda no carrinho. Prazo médio: 30 dias.",
        { autoClose: 6000 }
      );

      sessionStorage.setItem("toOrderWarned", "true");
    }
  }, [hasToOrderProducts]);

  return (
    <div>
      <h1 className="titledefalt">Carrinho</h1>

      <div className="content">
        <aside>

          {hasToOrderProducts && (
            <div className="to-order-warning">
              <p>
                ⚠️ Existem produtos no carrinho que são
                <strong> sob encomenda</strong>.
                <br />
                O prazo de entrega é em média
                <strong> 30 dias</strong>.
              </p>
            </div>
          )}

          <div style={{ marginTop: '20px' }}>
            <CalcularFrete
              setFreteSelecionado={setFreteSelecionado}
              cart={cart}
            />

            {freteSelecionado && (
              <div className="payment-options">
                <h2>Selecione o método de pagamento:</h2>

                <div className="payment-methods">

                  {/* PIX */}
                  <label>
                    <input
                      type="radio"
                      name="payment"
                      value="pix"
                      checked={paymentMethod === 'pix'}
                      onChange={() => {
                        setPaymentMethod('pix');
                        setInstallments(1);
                      }}
                    />

                    <div className="promo-item">
                      <img
                        src="/pix.svg"
                        alt="Pix"
                        className="promo-icon-pix"
                      />

                      <h3>DESCONTO DE 10%</h3>
                      <p>
                        No pagamento via PIX
                      </p>
                    </div>
                  </label>

                  {/* CARTÃO */}
                  <label>
                    <input
                      type="radio"
                      name="payment"
                      value="card"
                      checked={paymentMethod === 'card'}
                      onChange={() => setPaymentMethod('card')}
                    />

                    <div className="promo-item">
                      <img
                        src="/cartoes.svg"
                        alt="Cartão"
                        className="promo-icon-cartoes"
                      />

                      <h3>
                        PARCELE EM ATÉ {maxInstallments}x
                      </h3>

                      <p>
                        Sem juros no cartão
                      </p>
                    </div>
                  </label>

                </div>

                {paymentMethod === 'card' && (
                  <div className="installments-select">
                    <label>
                      Selecione o número de parcelas:
                    </label>

                    <select
                      value={installments}
                      onChange={(e) =>
                        setInstallments(Number(e.target.value))
                      }
                    >
                      {Array.from(
                        { length: maxInstallments },
                        (_, i) => i + 1
                      ).map(num => (
                        <option key={num} value={num}>
                          {num}x de {
                            formatBRL(
                              (cartTotal + freteValor) / num
                            )
                          }
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              </div>
            )}
          </div>

          <Sumary
            total={cartTotal + freteValor}
            onCheckout={handleCheckout}
            cart={cart}
            freteSelecionado={freteSelecionado}
            userId={userId}
            installments={installments}
          />

        </aside>

        <section>
          <table>
            <thead>
              <tr>
                <th style={{
                  fontFamily: "Times New Roman, Times, serif"
                }}>
                  Produtos
                </th>
              </tr>
            </thead>

            <tbody>
              {cart.length > 0 ? (
                cart.map(item => (
                  <tr
                    key={`item-${item._id}-${item.size}`}
                    className="cart-item"
                  >
                    <td className="product-info">
                      <img
                        src={
                          item?.images?.[0] ||
                          item?.image ||
                          '/default.jpg'
                        }
                        alt={item.name}
                      />

                      <div className="product-name">
                        <span>{item.name}</span>
                      </div>
                    </td>

                    <td className="item-details">

                      {item.toOrder ? (
                        <small className="delivery-tag encomenda">
                          Sob encomenda · prazo médio 30 dias
                        </small>
                      ) : (
                        <small className="delivery-tag pronta">
                          Pronta entrega •{" "}
                          {freteSelecionado?.PrazoEntrega
                            ? `Envio em até ${freteSelecionado.PrazoEntrega} dias`
                            : "Calcule o frete para ver o prazo"}
                        </small>
                      )}

                      <div className="price">
                        {formatBRL(item.price)}
                      </div>

                      {isPromotionalProduct(item) && (
                        <small style={{ color: 'green' }}>
                          Produto em promoção
                        </small>
                      )}

                      <div className="size">
                        <p>
                          Tamanho: <strong>{item.size}</strong>
                        </p>

                        {(item.personalizacao?.nome ||
                          item.personalizacao?.numero) && (
                          <p style={{ fontSize: "13px" }}>
                            Personalização:
                            <br />

                            <strong style={{ color: "#ffcc00e0" }}>
                              {item.personalizacao.nome}{" "}
                              {item.personalizacao.numero}
                              <br />
                              +{formatBRL(40)}
                            </strong>
                          </p>
                        )}
                      </div>

                    </td>

                    <td>
                      <div className="qty">
                        <button
                          onClick={() => handleDec(item)}
                          aria-label="Diminuir quantidade"
                        >
                          -
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          onClick={() => handleAdd(item)}
                          aria-label="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>
                    </td>

                    <td>
                      <button
                        className="remove"
                        onClick={() => handleRemove(item)}
                        aria-label="Remover item"
                      >
                        <BiTrash />
                      </button>
                    </td>

                  </tr>
                ))
              ) : (
                <tr key="empty-cart">
                  <td colSpan="6">
                    <h2 style={{ textAlign: 'center' }}>
                      Seu carrinho está vazio
                    </h2>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

      </div>
    </div>
  );
};
