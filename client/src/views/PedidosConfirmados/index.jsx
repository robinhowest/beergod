import React, { useEffect, useState } from 'react';
import { FiCopy, FiCheck, FiMessageCircle } from 'react-icons/fi';
import './styles.css';
import { API_URL } from '../../Api/config';

function formatDoc(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 11) {
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (d.length === 14) {
    return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return raw || 'Não informado';
}

function formatCep(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 8) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return raw || 'Não informado';
}

function formatPhoneDisplay(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return raw || 'Não informado';
}

function resolveBuyer(order) {
  const c = order.customerData || {};
  const u = order.userId || {};
  const userName = `${u.firstName || ''} ${u.lastName || ''}`.trim();

  const fullName = c.fullName || userName || 'Não informado';
  const email = c.email || u.email || 'Não informado';
  const phone = c.phone || u.phone || '';
  const document = c.document || u.document || '';
  const postalCode = c.postalCode || u.postalCode || '';
  const address = c.address || u.address || '';
  const houseNumber = c.houseNumber || u.houseNumber || '';
  const neighborhood = c.neighborhood || u.neighborhood || '';
  const complement = c.complement || u.complement || '';
  const city = c.city || u.city || '';
  const state = c.state || u.state || '';
  const notes = c.notes || '';

  const addressParts = [];
  if (address) {
    addressParts.push(houseNumber ? `${address}, ${houseNumber}` : address);
  }
  if (neighborhood) addressParts.push(neighborhood);
  if (complement) addressParts.push(`(${complement})`);
  const cityState = [city, state].filter(Boolean).join(' / ');
  if (cityState) addressParts.push(cityState);

  const fullAddress =
    addressParts.length > 0
      ? `${addressParts.join(' - ')}${postalCode ? ` - CEP: ${formatCep(postalCode)}` : ''}`
      : postalCode
      ? `CEP: ${formatCep(postalCode)}`
      : 'Endereço não informado';

  return {
    fullName,
    email,
    phone,
    document,
    postalCode,
    address,
    houseNumber,
    neighborhood,
    complement,
    city,
    state,
    notes,
    fullAddress,
  };
}

export function PedidosConfirmados({ status, onOrderStatusUpdated }) {
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const handleStatusChange = async (orderId, newStatus) => {
    if (
      newStatus === 'Cancelado' &&
      !window.confirm('Cancelar este pedido e devolver automaticamente os itens ao estoque?')
    ) {
      return;
    }

    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error('Erro ao atualizar status:', data);
        setMessage(data.msg || 'Erro ao atualizar status.');
        return;
      }

      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId
            ? {
                ...order,
                status: newStatus,
                stockRestored:
                  data.stockRestored !== undefined ? data.stockRestored : order.stockRestored,
                stockRestoredAt:
                  data.stockRestoredAt !== undefined ? data.stockRestoredAt : order.stockRestoredAt,
              }
            : order
        )
      );
      setMessage(data.msg || 'Status atualizado com sucesso!');
      if (onOrderStatusUpdated) {
        onOrderStatusUpdated();
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      setMessage('Erro ao atualizar status.');
    }
  };

  useEffect(() => {
    const fetchOrders = async () => {
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`${API_URL}/order`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();
        setOrders(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Erro ao buscar pedidos:', error);
      }
    };

    fetchOrders();
  }, [status]);

  const handleSaveTracking = async (orderId, trackingCode) => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${API_URL}/orders/${orderId}/tracking`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ trackingCode }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Erro ao salvar rastreio:', errorText);
        setMessage('Erro ao salvar rastreio.');
        return;
      }

      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId ? { ...order, trackingCode } : order
        )
      );
      setMessage('Código de rastreio atualizado com sucesso!');
    } catch (error) {
      console.error('Erro ao salvar rastreio:', error);
      setMessage('Erro ao salvar código de rastreio');
    }
  };

  const handleCopyLabel = async (order, buyer) => {
    const code = order._id.slice(-6).toUpperCase();
    const itemsText = (order.products || [])
      .map((p) => {
        const custom =
          p.personalizacao?.nome || p.personalizacao?.numero
            ? ` [Pers: ${p.personalizacao.nome || ''} ${p.personalizacao.numero || ''}]`
            : '';
        return `- ${p.name} (Tam: ${p.size}) x${p.quantity}${custom}`;
      })
      .join('\n');

    const labelText = [
      `PEDIDO #${code}`,
      `Destinatário: ${buyer.fullName}`,
      `CPF/CNPJ: ${formatDoc(buyer.document)}`,
      `Telefone: ${formatPhoneDisplay(buyer.phone)}`,
      `E-mail: ${buyer.email}`,
      `Endereço: ${buyer.fullAddress}`,
      buyer.notes ? `Obs: ${buyer.notes}` : null,
      `Entrega: ${order.freteTipo || 'Padrão'} (R$ ${(Number(order.freteValor) || 0).toFixed(2)})`,
      `Itens:\n${itemsText}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(labelText);
      setCopiedId(order._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setMessage('Não foi possível copiar automaticamente.');
    }
  };

  const handleOpenWhatsApp = (order, buyer) => {
    const phoneDigits = String(buyer.phone || '').replace(/\D/g, '');
    if (!phoneDigits) return;
    const intlPhone = phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`;
    const code = order._id.slice(-6).toUpperCase();
    const text = `Olá ${buyer.fullName}, tudo bem? Sobre o seu pedido #${code} na BeerGod:`;
    window.open(
      `https://wa.me/${intlPhone}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const filteredOrders = orders.filter((order) => order.status === status);

  return (
    <div className="pedidos-lista">
      <div className="container-pedidos">
        <h1>Pedidos Confirmados</h1>
        {message && <p className="status-message">{message}</p>}

        {filteredOrders.length === 0 ? (
          <p className="no-orders-message">Nenhum pedido nesta etapa no momento.</p>
        ) : (
          filteredOrders.map((order) => {
            const buyer = resolveBuyer(order);
            const hasPhone = String(buyer.phone || '').replace(/\D/g, '').length >= 10;

            return (
              <div key={order._id} className="pedido-card">
                <div className="pedido-card-top">
                  <div className="pedido-title-row">
                    <h3>Pedido: #{order._id.slice(-6).toUpperCase()}</h3>
                    {order.stockRestored && (
                      <span className="stock-restored-badge">Estoque devolvido</span>
                    )}
                  </div>
                  <div className="pedido-quick-actions">
                    <button
                      type="button"
                      className="pedido-action-chip"
                      onClick={() => handleCopyLabel(order, buyer)}
                    >
                      {copiedId === order._id ? (
                        <>
                          <FiCheck size={14} color="var(--emerald)" />
                          <span>Copiado!</span>
                        </>
                      ) : (
                        <>
                          <FiCopy size={14} />
                          <span>Copiar p/ Etiqueta</span>
                        </>
                      )}
                    </button>

                    {hasPhone && (
                      <button
                        type="button"
                        className="pedido-action-chip pedido-action-wa"
                        onClick={() => handleOpenWhatsApp(order, buyer)}
                      >
                        <FiMessageCircle size={14} />
                        <span>WhatsApp</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="user-info">
                  <h4>Dados do Comprador & Entrega</h4>
                  <div className="buyer-details-grid">
                    <p><strong>Nome:</strong> {buyer.fullName}</p>
                    <p><strong>CPF/CNPJ:</strong> {formatDoc(buyer.document)}</p>
                    <p><strong>WhatsApp / Tel:</strong> {formatPhoneDisplay(buyer.phone)}</p>
                    <p><strong>E-mail:</strong> {buyer.email}</p>
                  </div>
                  <p className="buyer-address-line">
                    <strong>Endereço:</strong> {buyer.fullAddress}
                  </p>
                  {buyer.notes && (
                    <p className="buyer-notes-line">
                      <strong>Observações:</strong> {buyer.notes}
                    </p>
                  )}
                </div>

                <div className="products-list">
                  {(order.products || []).map((prod, index) => (
                    <div key={index} className="product-item">
                      <img
                        src={prod?.images?.[0] || prod?.image || '/default.jpg'}
                        alt={prod.name}
                        className="product-image"
                      />
                      <div className="product-details">
                        <p><strong>{prod.name}</strong></p>
                        <p>Quantidade: {prod.quantity} · Tamanho: {prod.size}</p>
                        {(prod.personalizacao?.nome || prod.personalizacao?.numero) && (
                          <p>
                            Personalização: {prod.personalizacao.nome} {prod.personalizacao.numero}
                          </p>
                        )}
                        <p>Preço: R$ {(Number(prod.price ?? prod.unitPrice) || 0).toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pedido-financial-row">
                  <p>
                    <strong>Total:</strong> R$ {(Number(order.total) || 0).toFixed(2)}
                  </p>
                  <p>
                    <strong>Frete:</strong> R$ {(Number(order.freteValor) || 0).toFixed(2)} ({order.freteTipo || 'Padrão'})
                  </p>
                  <p>
                    <strong>Pagamento:</strong> {order.tipoPagamento || '-'}
                    {order.tipoPagamento === 'card' && order.parcelas ? ` (${order.parcelas}x)` : ''}
                  </p>
                </div>

                <div className="pedido-status-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', margin: '12px 0' }}>
                  <div>
                    <label><strong>Status: </strong></label>
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    >
                      <option value="Processamento">Processamento</option>
                      <option value="Pagamento Confirmado">Pagamento Confirmado</option>
                      <option value="Enviado">Enviado</option>
                      <option value="Entregue">Entregue</option>
                      <option value="Cancelado">Cancelado</option>
                    </select>
                  </div>

                  {status === 'Processamento' && (
                    <button
                      type="button"
                      className="pedido-cancel-btn"
                      onClick={() => handleStatusChange(order._id, 'Cancelado')}
                    >
                      Cancelar Pedido
                    </button>
                  )}
                </div>


                <label>Código de Rastreio:</label>
                <input
                  type="text"
                  value={order.trackingCode || ''}
                  onChange={(e) => {
                    const newCode = e.target.value;
                    setOrders((prev) =>
                      prev.map((o) =>
                        o._id === order._id ? { ...o, trackingCode: newCode } : o
                      )
                    );
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleSaveTracking(order._id, order.trackingCode)}
                >
                  Salvar Rastreio
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
