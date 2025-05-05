import React from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from '../Header';
import './styles.css';

export const History = () => {
  const location = useLocation();
  const { cartTotal, purchasedItems, purchaseTime } = location.state || { cartTotal: 0, purchasedItems: [], purchaseTime: null };

  if (!purchasedItems || purchasedItems.length === 0) {
    // Se não houver itens comprados, mostrar uma mensagem
    return <div>Nenhum item comprado.</div>;
  }

  // Função para formatar a data de compra
  const formatPurchaseTime = (time) => {
    if (!time) return 'Data não disponível';
    const date = new Date(time);
    return date.toLocaleString(); // Exibe a data e hora no formato local
  };

  return (
    <div>
      <Header />
      <h1 className='h1-history'>Compra Concluída</h1>

      <p className='p-history'>Data da Compra: {formatPurchaseTime(purchaseTime)}</p>

      <h2>Itens Comprados:</h2>
      {purchasedItems.map((item) => (
        <div key={`${item.productId}-${item.size || 'default'}`} className="purchased-item">
          <img 
            src={item.image || '/path/to/default-image.jpg'} 
            alt={item.name} 
            className="item-image"
          />
          <p>{item.name} - Tamanho: {item.size || 'Padrão'}</p>
        </div>
      ))}

      <p>Valor Total: {cartTotal}</p>
    </div>
  );
};
