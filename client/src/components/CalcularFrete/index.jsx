import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { API_URL } from '../../Api/config';
import './styles.css';
import { replace, useNavigate } from 'react-router-dom';
import { Login } from '../Login';
import { Cadastro } from '../Cadastro';

export default function CalcularFrete({ setFreteSelecionado, cart, externalCep, onCepChange }) {
  const [cepDestino, setCepDestino] = useState('');
  const hasPronta = cart.length > 0 && cart.some(item => !item.toOrder);
  const hasEncomenda = cart.length > 0 && cart.some(item => item.toOrder === true);
  const isMisto = hasPronta && hasEncomenda;

  const [fretes, setFretes] = useState([]);
  const [loading, setLoading] = useState(false);
  const Navigate = useNavigate();
  const [freteSelecionadoIndex, setFreteSelecionadoIndex] = useState(null);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const [showCadastroPopup, setShowCadastroPopup] = useState(false);
  const [userState, setUserState] = useState(() => {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  });

  useEffect(() => {
    if (externalCep !== undefined && externalCep !== cepDestino) {
      setCepDestino(String(externalCep).replace(/\D/g, '').slice(0, 8));
    }
  }, [externalCep]);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      const user = JSON.parse(userData);
      if (user.postalCode && !cepDestino) {
        setCepDestino(user.postalCode.toString().replace(/\D/g, '').padStart(8, '0'));
      }
    }
  }, []);

  useEffect(() => {
    if (cart.length > 0 && cepDestino.length === 8) {
      calcularFrete();
    }
    setFreteSelecionado(null);
    setFreteSelecionadoIndex(null);
  }, [cart, cepDestino]);

  const calcularPeso = () => {
    return cart.reduce((total, item) => {
      const pesoPorItem = item.weight || 0.3;
      return total + (pesoPorItem * (item.quantity || 1));
    }, 0);
  };

  const calcularFrete = async () => {
    if (!cart || cart.length === 0) {
      setTimeout(() => {
        toast.error('Seu carrinho está vazio. Adicione produtos antes de calcular o frete.');
      }, 100);
      return;
    }

    if (!/^\d{8}$/.test(cepDestino)) {
      setTimeout(() => {
        toast.error('Por favor, insira um CEP válido (8 números).');
      }, 100);
      return;
    }

    const cartSnapshot = JSON.stringify(cart);
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/calcular-frete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: { postal_code: cepDestino.replace(/\D/g, '') },
          cart: cart.map(item => ({
            _id: item._id,
            toOrder: Boolean(item.toOrder),
            quantity: item.quantity || 1,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error('Erro ao calcular frete');
      }

      const data = await response.json();

      if (cartSnapshot !== JSON.stringify(cart)) {
        setTimeout(() => {
          toast.error('Carrinho alterado durante o cálculo. Recalcule o frete.');
        }, 100);
        return;
      }

      const opcoesFrete = Array.isArray(data) ? data.filter(Boolean) : [];

      setFretes(opcoesFrete);
      setTimeout(() => {
        toast.success(isMisto ? 'Fretes calculados para 2 remessas!' : 'Opções de entrega calculadas com sucesso!');
      }, 100);

    } catch (error) {
      console.error('Erro ao calcular frete:', error);
      setTimeout(() => {
        toast.error('Erro ao calcular o frete. Tente novamente.');
      }, 100);
    } finally {
      setLoading(false);
    }
  };

  const selecionarFrete = (frete) => {
    if (frete && frete.name && frete.price != null && frete.delivery_time !== undefined) {
      const freteAdaptado = {
        tipo: frete.name,
        price: frete.price,
        PrazoEntrega: frete.delivery_time,
        prazoDetalhado: frete.prazoDetalhado || `${frete.delivery_time} dias`,
        isSplit: Boolean(frete.isSplit),
        remessas: frete.remessas || null,
      };

      setFreteSelecionado(freteAdaptado);
      setTimeout(() => {
        toast.success(`Frete ${freteAdaptado.tipo} selecionado!`);
      }, 100);
    } else {
      console.error('Tentou selecionar um frete inválido:', frete);
      setTimeout(() => {
        toast.error('Erro ao selecionar frete. Tente novamente.');
      }, 100);
    }
  };
  

  return (
    <div className="frete-container">
      <h2>Frete</h2>
      <input
        type="text"
        placeholder="Digite seu CEP (ex: 49300000)"
        value={cepDestino}
        onChange={(e) => {
          const val = e.target.value.replace(/\D/g, '').slice(0, 8);
          setCepDestino(val);
          if (onCepChange) onCepChange(val);
        }}
        className="frete-input"
        maxLength={8}
        aria-label="CEP de destino"
      />

      <div style={{ marginTop: '12px' }}>
      <button
        className="frete-button"
        onClick={() => {
          if (userState) {
            Navigate("/perfil");
          } else {
            setShowLoginPopup(true);
          }
        }}
      >
        {userState ? 'Alterar Endereço' : 'Fazer Login / Usar Meu Endereço'}
      </button>
      {showLoginPopup && (
        <Login
          onClose={() => setShowLoginPopup(false)}
          onSwitchToCadastro={() => {
            setShowLoginPopup(false);
            setShowCadastroPopup(true);
          }}
          onLoginSuccess={(user) => {
            localStorage.setItem('user', JSON.stringify(user));
            setUserState(user);
            setCepDestino(user.postalCode?.toString().padStart(8, '0') || '');
            setShowLoginPopup(false);
            toast.success('Login realizado com sucesso!');
          }}
        />
      )}

      {showCadastroPopup && (
        <Cadastro
          onClose={() => setShowCadastroPopup(false)}
          onSwitchToLogin={() => {
            setShowCadastroPopup(false);
            setShowLoginPopup(true);
          }}
        />
      )}

      <div className='frete-address'>
        <p><strong>Endereço de entrega:</strong></p>
        <p><strong>Rua:</strong> {userState?.address || '-'}
          <strong>, </strong> {userState?.houseNumber || '-'}</p>
        <p><strong>Cidade:</strong> {userState?.city || '-'}
          <strong> - </strong> {userState?.state || '-'}</p>
      </div>
    </div>

      {isMisto && (
        <div className="frete-split-banner">
          <span className="split-icon">📦</span>
          <div>
            <strong>Envio em 2 Remessas Separadas</strong>
            <p>Seu pedido contém itens de Tobias Barreto/SE (Pronta Entrega) e de Campinas/SP. Os valores e prazos abaixo cobrem ambos os envios.</p>
          </div>
        </div>
      )}

      <div className="frete-options-list">
        {fretes.map((frete, index) => {
          const valorDisponivel = frete.price !== undefined && frete.price !== null;
          const isSelectable = valorDisponivel && !loading;
          const isSelected = freteSelecionadoIndex === index;

          return (
            <div
              key={index}
              className={`frete-card ${isSelected ? 'selected' : ''}`}
              onClick={() => {
                if (isSelectable) {
                  selecionarFrete(frete);
                  setFreteSelecionadoIndex(index);
                }
              }}
              style={{
                cursor: isSelectable ? 'pointer' : 'not-allowed',
                opacity: isSelectable ? 1 : 0.6,
              }}
            >
              {/* Indicador de Seleção */}
              <div className={`frete-radio-circle ${isSelected ? 'active' : ''}`} />

              {/* Informações da Opção de Frete */}
              <div className="frete-info-body">
                <div className="frete-header-row">
                  <h3 className="frete-title">{frete.name}</h3>
                  <span className="frete-price" style={Number(frete.price) === 0 ? { color: 'var(--emerald)' } : undefined}>
                    {valorDisponivel
                      ? Number(frete.price) === 0
                        ? 'Grátis'
                        : `R$ ${parseFloat(frete.price).toFixed(2).replace('.', ',')}`
                      : 'Indisponível'}
                  </span>
                </div>

                <p className="frete-prazo">
                  {frete.prazoDetalhado || `Prazo: ${frete.delivery_time} dias`}
                </p>

                {/* Detalhamento das Remessas quando Misto */}
                {frete.isSplit && frete.remessas && (
                  <div className="frete-remessas-container">
                    {frete.remessas.map((rem, rIdx) => (
                      <div key={rIdx} className="remessa-chip">
                        <span className="remessa-badge">{rem.tipo}</span>
                        <span className="remessa-desc">
                          {Number(rem.price) === 0
                            ? 'Grátis · Retirada na loja'
                            : `R$ ${rem.price.toFixed(2).replace('.', ',')} · ~${rem.prazo} ${rem.prazo === 1 ? 'dia' : 'dias'}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}