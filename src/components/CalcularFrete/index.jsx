import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
const API_URL ="https://beergod.onrender.com";
import './styles.css';
import { replace, useNavigate } from 'react-router-dom';
import { Login } from '../Login';
import { Cadastro } from '../Cadastro';

export default function CalcularFrete({ setFreteSelecionado, cart }) {
  const [cepDestino, setCepDestino] = useState('');
  const todosSobEncomenda = cart.length > 0 && cart.every(item => item.toOrder === true);
  const [fretes, setFretes] = useState([]);
  const [loading, setLoading] = useState(false);
  const Navigate = useNavigate();
//  const user = JSON.parse(localStorage.getItem('user'));
  const [freteSelecionadoIndex, setFreteSelecionadoIndex] = useState(null);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const [showCadastroPopup, setShowCadastroPopup] = useState(false);
  const [userState, setUserState] = useState(() => {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  });

  useEffect(() => {
    const userData = localStorage.getItem('user'); // <-- Pega o user do localStorage
    if (userData) {
      const user = JSON.parse(userData);
      if (user.postalCode) {
        setCepDestino(user.postalCode.toString().padStart(8, '0')); 
        // .toString().padStart(8, '0') garante que fique com 8 dígitos
      }
    }
  }, []);

  const temFreteGratis = (carrinho = cart) => {
    const quantidadeTotal = carrinho.reduce((total, item) => total + (item.quantity || 1), 0);
    return quantidadeTotal >= 4;
  };

  useEffect(() => {
  if (cart.length > 0 && cepDestino.length === 8) {
    calcularFrete();
  }
  setFreteSelecionado(null);
  setFreteSelecionadoIndex(null);
}, [cart, cepDestino]);
  

  const calcularPeso = () => {
    return cart.reduce((total, item) => {
      const pesoPorItem = item.weight || 0.3; // Peso padrão de 0.3kg se não tiver definido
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

   // 🔥 REGRA: TODOS OS PRODUTOS SOB ENCOMENDA
if (todosSobEncomenda) {
  const freteEncomenda = {
    name: "Produção + Envio (Sob Encomenda)",
    price: 0, // ou valor fixo se quiser
    delivery_time: 30,
  };

  setFretes([freteEncomenda]);
  setLoading(false);

  setTimeout(() => {
    toast.info("📦 Todos os produtos são sob encomenda. Prazo médio: 30 dias.");
  }, 100);

  return; // 🛑 MUITO IMPORTANTE: não continua o cálculo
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
    const cepOrigem = '49300-000';
    const comprimento = '20';
    const altura = '15';
    const largura = '15';
    const peso = calcularPeso();
    
    const cepFormatado = cepDestino.replace(/\D/g, '');

    if (temFreteGratis(cart) || cepFormatado === '49300000') { // <-- Verifica aqui, antes de chamar API
      setFretes([{ name: "Frete Grátis", price: 0, delivery_time: 3 }]);
      setTimeout(() => {
        toast.success('Frete grátis aplicado!');
      }, 100);
      return; // 🛑 Sai daqui. Nem chama API.
    }

    // Se não tem frete grátis, aí sim calcula normal:
    const response = await fetch(`${API_URL}/calcular-frete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: { postal_code: cepOrigem.replace(/\D/g, '') },
        to: { postal_code: cepDestino.replace(/\D/g, '') },
        package: {
          height: Number(altura),
          width: Number(largura),
          length: Number(comprimento),
          weight: Number(peso),
        },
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

    const pac = data.find(f => f.name.includes('PAC'));
    const sedex = data.find(f => f.name.includes('SEDEX'));
    const opcoesFrete = [pac, sedex].filter(Boolean);

    setFretes(opcoesFrete);
    setTimeout(() => {
      toast.success('Fretes calculados com sucesso!');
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
    if (frete && frete.name && (frete.price != null) && frete.delivery_time !== undefined)
      {
      const freteAdaptado = {
        tipo: frete.name,
        price: frete.price,
        PrazoEntrega: frete.delivery_time,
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
        placeholder={cepDestino ? '' : "Necessario Login para calcular frete"}
        value={cepDestino}
        onChange={(e) => setCepDestino(e.target.value.replace(/\D/g, ''))}
        className="frete-input"
        maxLength={8}
        disabled
      />
{/*
      <button
        onClick={calcularFrete}
        className="frete-button"
        disabled={loading || cepDestino.length !== 8}
      >
        {loading ? 'Calculando...' : 'Calcular Frete'}
      </button>
*/}      
      <div style={{ marginTop: '20px' }}>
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
        Alterar Endereço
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
      <div className="mt-6">
        {fretes.map((frete, index) => {
          const valorDisponivel = frete.price !== undefined && frete.price !== null;
          const isSelectable = valorDisponivel && !loading; // 🔥 Adicionado: só pode clicar se loading = false
          return (
            <div key={index} className="frete-card" onClick={() => {
              if (isSelectable) { // Só permite clicar se o valor estiver disponível
                selecionarFrete(frete);
                setFreteSelecionadoIndex(index);
              }
            }}  style={{ 
              display: 'flex', 
              alignItems: 'center', 
              cursor: isSelectable ? 'pointer' : 'not-allowed', // 🔥 Altera o cursor
              opacity: isSelectable ? 1 : 0.6, // 🔥 Deixa visualmente desativado
              marginBottom: '10px' 
            }}
          >
            {/* Bolinha */}
          <div style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            border: '2px solid #333',
            marginRight: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: freteSelecionadoIndex === index ? '#cfddd3' : 'transparent'
          }}>
          </div>

          {/* Texto do frete */}
          <div>
            <h3>{frete.name}</h3>
            <p>Valor: {valorDisponivel
              ? `R$ ${parseFloat(frete.price).toFixed(2).replace('.', ',')}`
              : 'Valor indisponível'}
            </p>
            <p>
              Prazo: {frete.delivery_time} dias
              {todosSobEncomenda && (
                <span style={{ color: "#ffc107", marginLeft: 6 }}>
                  (produção + envio)
                </span>
              )}
            </p>
          </div>
        </div>
      );
    })}
      </div>
    </div>
  );
}