import { useEffect, useState } from 'react';
import './styles.css';

export function PedidosConfirmados() {
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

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
        setOrders(data);
      } catch (error) {
        console.error('Erro ao buscar pedidos:', error);
      }
    };

    fetchOrders();
  }, []);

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

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.msg || 'Erro ao atualizar código de rastreio');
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

  return (
    <div>
      <div className="container-pedidos">
        <h1>Pedidos Confirmados</h1>
        {message && <p className="status-message">{message}</p>}

        {orders.length === 0 ? (
          <p className="no-orders-message">Nenhum pedido confirmado até o momento.</p>
        ) : (
          orders.map((order) => (
            <div key={order._id} className="pedido-card">
              <h3>Pedido: {order._id}</h3>
              <div className="products-list">
              {order.products.map((prod, index) => (
                <div key={index} className="product-item">
                  <img src={prod.image} alt={prod.name} className="product-image" />
                  <div className="product-details">
                    <p><strong>{prod.name}</strong></p>
                    <p>Quantidade: {prod.quantity}</p>
                    <p>Preço: R$ {prod.price.toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>

              <p><strong>Total:</strong> R$ {order.total.toFixed(2)}</p>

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
              <button onClick={() => handleSaveTracking(order._id, order.trackingCode)}>
                Salvar
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}