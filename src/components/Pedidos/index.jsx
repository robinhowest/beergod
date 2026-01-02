import React, { useEffect, useState } from 'react';
import './styles.css';

const API_URL ="https://beergod.onrender.com";

export const Pedidos = () => {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/my-orders`, {
           headers: {
             Authorization: `Bearer ${token}`}
        });
        const data = await response.json();
        setPedidos(data);
      } catch (error) {
        console.error('Erro ao buscar pedidos:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPedidos();
  }, []);

  if (loading) {
    return <div className="pedidos-container"><h2>Carregando pedidos...</h2></div>;
  }

  if (pedidos.length === 0) {
    return <div className="pedidos-container"><h2>Você ainda não tem pedidos.</h2></div>;
  }

  return (
    <div className="dark-page">
      <h1 className="dark-title">Meus Pedidos</h1>

      <div className="dark-list">
        <div className="pedidos-container">
          {pedidos.map((pedido) => (
            <div key={pedido._id} className="dark-card">

              <div className="dark-top">
                <span className="order-id">
                  Pedido: {pedido._id.slice(-6).toUpperCase()}
                </span>
                <span className={`dark-status ${pedido.status?.toLowerCase()}`}>
                  {pedido.status}
                </span>
              </div>
              
              <div className="dark-main">
                <div>
                  <span className="label">Data</span>
                  <span>{new Date(pedido.createdAt).toLocaleDateString('pt-BR')}</span>
                </div>

                <div>
                  <span className="label">Pagamento</span>
                  <span>{pedido.tipoPagamento}</span>
                </div>

                {pedido.tipoPagamento?.toLowerCase() === 'card' && pedido.parcelas && (
                  <p><strong>Parcelado em:</strong> {pedido.parcelas}x</p>
                )}

                <div>
                  <span className="label">Frete</span>
                  <span>
                    {pedido.freteValor} ({pedido.freteTipo || 'Tipo de frete não informado'})
                  </span>
                </div>

                <div>
                  <span className="label">Total</span>
                  <span className="price">
                    {pedido.total.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                  </span>
                </div>
              </div>

              <div className="tracking-box">
                <span className="tracking-label">Rastreio</span>

                {pedido.trackingCode ? (
                  <span className="tracking-code">{pedido.trackingCode}</span>
                ) : (
                  <span className="tracking-empty">Não disponível</span>
                )}
              </div>

              <div className="dark-products">
                <div className="dark-products-scroll">
                  {pedido.products.map((p, i) => (
                    <div key={i} className="dark-product">
                      <img src={p.image} alt={p.name} />
                      <div>
                        <strong>{p.name}</strong>
                        <span>{p.quantity}x · {p.size}</span>
                        {p.personalizacao && (
                          <span className="custom">
                            {p.personalizacao.nome} {p.personalizacao.numero}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>              
            </div>
          ))}
        </div>
      </div>  
    </div>
  );
};
