import React from 'react';
import { useLocation } from 'react-router-dom';
import './styles.css';

export const History = () => {
  const location = useLocation();
  const userData = JSON.parse(localStorage.getItem('user'));

  const {
    cartTotal = 0,
    purchasedItems = [],
    purchaseTime = null,
    freteTipo = '',
    freteValor = 0,
    orderId = '',
  } = location.state || {};

  if (!purchasedItems || purchasedItems.length === 0) {
    return <div className="history-empty">Nenhum item comprado.</div>;
  }

  const formatCurrency = (value) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const formatPurchaseTime = (time) => {
    if (!time) return 'Data não disponível';
    const date = new Date(time);
    return date.toLocaleString('pt-BR');
  };

  return (
    <div className="history-container">
      <h1 className="history-title">Pedido Realizado com Sucesso!</h1>
      <h2>Em instantes seu link de pagamento será enviado pelo WhatsApp</h2>
      <button className="history-button" onClick={() => window.location.href = '/pedidos'}>Ver Pedidos</button>

      <div className="order-summary">
        <p className="history-sub">📅 <strong>Data da Compra:</strong> {formatPurchaseTime(purchaseTime)}</p>
        <p className="history-sub">📦 <strong>Tipo de Frete:</strong> {freteTipo}</p>
        <p className="history-sub">🚚 <strong>Valor do Frete:</strong> {formatCurrency(freteValor)}</p>
        <p className="history-sub">🏠 <strong>Endereço de Entrega: </strong> 
          {userData.address}, {userData.houseNumber} -{" "}
          {userData.city} / {userData.state} - CEP: {userData.postalCode}
        </p>
      </div>

      <div className="history-total">
        <strong>Total da Compra:</strong> {formatCurrency(cartTotal)}
      </div>

      <div className="order-details">
        <h2 className="history-section-title">Itens Comprados:</h2>
        <div className="items-grid">
          {purchasedItems.map((item, index) => (
            <div
              key={`${item.productId || 'temp'}-${item.size || 'nosize'}-${item.personalizacao?.nome || 'nopersonal'}-${item.personalizacao?.numero || '0'}-${index}`}
              className="item-card"
            >
              <img
                src={item?.images?.[0] || item?.image || '/default.jpg'}
                alt={item.name}
                className="item-image"
              />
              <div className="item-info">
                <h3>{item.name}</h3>
                <p><strong>Tamanho:</strong> {item.size}</p>
                <p><strong>Quantidade:</strong> {item.quantity}</p>
                <p><strong>Personalização:</strong> 
                  {item.personalizacao.nome}{" "}{item.personalizacao.numero}<br/>
                                +{(item.personalizacao?.nome ? "R$30,00" : 0)}
                </p>
                <p><strong>Preço Unitário:</strong> {formatCurrency(item.price)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>      
    </div>
  );
};
