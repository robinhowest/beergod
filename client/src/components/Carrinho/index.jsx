
import { useContext, useEffect, useMemo, useState } from 'react';
import { AppContext } from '../../Context/AppContext';
import './styles.css';
import { Sumary } from '../Sumary';
import { BiTrash } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
import CalcularFrete from '../CalcularFrete';
import { CustomerCheckoutForm } from './CustomerCheckoutForm';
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

  const [customerData, setCustomerData] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw && raw !== 'undefined') {
        const u = JSON.parse(raw);
        return {
          fullName: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
          email: u.email || '',
          phone: u.phone || '',
          document: u.document || '',
          postalCode: u.postalCode ? String(u.postalCode).replace(/\D/g, '') : '',
          address: u.address || '',
          houseNumber: u.houseNumber || '',
          neighborhood: u.neighborhood || '',
          complement: u.complement || '',
          city: u.city || '',
          state: (u.state || '').toUpperCase(),
          notes: '',
        };
      }
    } catch {
      // ignora erro de parse
    }
    return {
      fullName: '',
      email: '',
      phone: '',
      document: '',
      postalCode: '',
      address: '',
      houseNumber: '',
      neighborhood: '',
      complement: '',
      city: '',
      state: '',
      notes: '',
    };
  });

  // Carrega dados completos atualizados do perfil autenticado
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!userId || !token) return;
    fetch(`${API_URL}/user/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((u) => {
        if (!u) return;
        setCustomerData((prev) => ({
          ...prev,
          fullName: prev.fullName || `${u.firstName || ''} ${u.lastName || ''}`.trim(),
          email: prev.email || u.email || '',
          phone: prev.phone || u.phone || '',
          document: prev.document || u.document || '',
          postalCode: prev.postalCode || (u.postalCode ? String(u.postalCode).replace(/\D/g, '') : ''),
          address: prev.address || u.address || '',
          houseNumber: prev.houseNumber || u.houseNumber || '',
          neighborhood: prev.neighborhood || u.neighborhood || '',
          complement: prev.complement || u.complement || '',
          city: prev.city || u.city || '',
          state: prev.state || (u.state || '').toUpperCase(),
        }));
      })
      .catch(() => {});
  }, [userId]);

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

    // Validação dos dados do comprador (padrão de envio / etiqueta)
    const docDigits = String(customerData.document || '').replace(/\D/g, '');
    const phoneDigits = String(customerData.phone || '').replace(/\D/g, '');
    const cepDigits = String(customerData.postalCode || '').replace(/\D/g, '');
    const isOnlyPickup =
      freteSelecionado?.tipo && /retirar na loja/i.test(freteSelecionado.tipo) && !freteSelecionado?.isSplit;

    if (!customerData.fullName.trim()) {
      toast.error("Informe o nome completo do comprador.");
      return;
    }
    if (docDigits.length < 11) {
      toast.error("Informe um CPF ou CNPJ válido (mínimo 11 dígitos).");
      return;
    }
    if (phoneDigits.length < 10) {
      toast.error("Informe um WhatsApp / Telefone válido com DDD.");
      return;
    }
    if (!isOnlyPickup) {
      if (
        cepDigits.length !== 8 ||
        !customerData.address.trim() ||
        !customerData.houseNumber.trim() ||
        !customerData.neighborhood.trim() ||
        !customerData.city.trim() ||
        customerData.state.trim().length < 2
      ) {
        toast.error("Preencha o endereço completo de entrega (CEP, rua, número, bairro, cidade e UF).");
        return;
      }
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
      customerData: {
        ...customerData,
        document: docDigits,
        phone: phoneDigits,
        postalCode: cepDigits,
      },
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

  return (
    <div className="cart-page">
      <h1 className="titledefalt">Carrinho</h1>

      <div className="content">
        <aside>

          {hasToOrderProducts && (
            <div className="to-order-warning">
              <p>
                📦 Este pedido inclui itens do estoque de
                <strong> Campinas/SP</strong>.
                <br />
                O valor e o prazo real de envio são calculados abaixo para o seu CEP.
              </p>
            </div>
          )}

          <div style={{ marginTop: '12px' }}>
            <CustomerCheckoutForm
              customerData={customerData}
              setCustomerData={setCustomerData}
              onCepChange={(cep) =>
                setCustomerData((prev) => ({ ...prev, postalCode: cep }))
              }
            />

            <CalcularFrete
              setFreteSelecionado={setFreteSelecionado}
              cart={cart}
              externalCep={customerData.postalCode}
              onCepChange={(cep) =>
                setCustomerData((prev) => ({ ...prev, postalCode: cep }))
              }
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
                <th>Produtos no Carrinho</th>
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
                          Estoque Campinas/SP ·{" "}
                          {freteSelecionado?.PrazoEntrega
                            ? `Envio em ${freteSelecionado.PrazoEntrega} dias úteis`
                            : "Calcule o frete para ver o prazo"}
                        </small>
                      ) : (
                        <small className="delivery-tag pronta">
                          Pronta entrega (Tobias Barreto/SE) ·{" "}
                          {freteSelecionado?.PrazoEntrega
                            ? `Envio em até ${freteSelecionado.PrazoEntrega} dias úteis`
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

                            <strong style={{ color: "var(--accent)" }}>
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
