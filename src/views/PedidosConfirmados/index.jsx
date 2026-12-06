import { useEffect, useState } from 'react';
import './styles.css';

export function PedidosConfirmados({ status }) {
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const API_URL ="https://beergod.onrender.com";

  const handleStatusChange = async (orderId, newStatus) => {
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

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Erro ao atualizar status:', errorText);
      setMessage('Erro ao atualizar status.');
      return;
    }

    setOrders((prev) =>
      prev.map((order) =>
        order._id === orderId ? { ...order, status: newStatus } : order
      )
    );
    setMessage('Status atualizado com sucesso!');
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
        setOrders(data);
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
        // Verifique se a resposta tem corpo e leia como texto
        const errorText = await response.text();
        console.error('Erro ao salvar rastreio:', errorText);
        setMessage('Erro ao salvar rastreio.');
        return;
      }

      // Se a resposta for bem-sucedida, leia como JSON
      const data = await response.json();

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
    <div className="pedidos-lista">
      <div className="container-pedidos">
        <h1>Pedidos Confirmados</h1>
        {message && <p className="status-message">{message}</p>}

        {orders.length === 0 ? (
          <p className="no-orders-message">Nenhum pedido confirmado até o momento.</p>
        ) : (
          orders.filter((order) => order.status === status).map((order) => (
            <div key={order._id} className="pedido-card">
              <h3>Pedido: #{order._id.slice(-6).toUpperCase()}</h3>

              <div className="user-info">
                <h4>Dados do Cliente</h4>
                <p><strong>Nome:</strong> {order.userId?.firstName} {order.userId?.lastName}</p>                
                <p><strong>Telefone:</strong> {order.userId?.phone}</p>
                <p>
                  <strong>Endereço:</strong> {order.userId?.address}, {order.userId?.houseNumber} - 
                  {order.userId?.city} / {order.userId?.state} - CEP: {order.userId?.postalCode}
                </p>
              </div>

              <div className="products-list">
                {order.products.map((prod, index) => (
                  <div key={index} className="product-item">
                    <img src={prod?.images?.[0] || prod?.image || '/default.jpg'} 
                         alt={prod.name} 
                         className="product-image"
                    />
                    <div className="product-details">
                      <p><strong>{prod.name}</strong></p>
                      <p>Quantidade: {prod.quantity}</p>
                      <p>Tamanho: {prod.size}</p>
                      {prod.personalizacao && (
                        <>
                          <p>Personalizaçao: {prod.personalizacao.nome}
                            {" "}
                            {prod.personalizacao.numero}</p>
                          
                        </>
                      )}
                      <p>Preço: R$ {prod.price.toFixed(2)}</p>                      
                    </div>                   
                  </div>                  
                ))}
              </div>

              <p><strong>Tipo de Pagamento:</strong> {order.tipoPagamento}</p>
              <p><strong>Total:</strong> R$ {order.total.toFixed(2)}</p>
              <p><strong>Frete:</strong> R$ {order.freteValor.toFixed(2)} ({order.freteTipo})</p>
              <p><strong>Pagamento:</strong> {order.tipoPagamento}</p>

              {order.tipoPagamento === 'card' && (
                <p><strong>Parcelamento:</strong> {order.parcelas}x</p>
              )}

              <p>
                <label><strong>Status:</strong></label>
                <select
                  value={order.status}
                  onChange={(e) => handleStatusChange(order._id, e.target.value)}
                >
                  <option value="Processamento">Processamento</option>
                  <option value="Pagamento Confirmado">Pagamento Confirmado</option>
                  <option value="Enviado">Enviado</option>
                  <option value="Entregue">Entregue</option>
                </select>
              </p>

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