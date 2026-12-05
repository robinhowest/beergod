import React, { useState } from 'react';
import './styles.css';
import { toast } from 'react-toastify';

export const Sumary = ({ total, onCheckout, cart, freteSelecionado, userId, installments }) => {
  // Verifica se o freteSelecionado existe e tem o valor.
  const freteValor = freteSelecionado?.price ? parseFloat(freteSelecionado.price) : 0; // Apenas converte para número diretamente
  const [loading, setLoading] = useState(false);
  const subTotal = total - freteValor;

  // Obtém o número de parcelas
  const numeroParcelas = installments || 1;  // Se não tiver, assume 1 parcela

  const handleButtonClick = async () => {
    if (!userId) {
      toast.error("Você precisa fazer login para finalizar a compra.");
      return;
    }
    if (!freteSelecionado) {
      toast.error("Você precisa selecionar um frete antes de finalizar a compra.");
      return;
    }
    if (!installments) {
      toast.error("Você precisa selecionar um tipo de pagamento antes de finalizar a compra.");
      return;
    }
    setLoading(true); // começa o "Processando..."
    try {
      await onCheckout(); // aguarda a finalização do pedido
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false); // volta ao "Fazer Pedido"
    }   
  };

  return (
    <>
      <div className='box'>
        <header>Resumo da compra</header>
        <div className='info'>
          <div>
            <span>Sub-total</span>
            <span>
              {new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              }).format(subTotal)}
            </span>
          </div> 
          <div>
            <span>Frete</span>
            <span>         
              {freteSelecionado               
                ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(freteValor) // Formatando diretamente
                : 'A calcular'}
            </span>
          </div>         
        </div>
        <footer>
          <span>Total</span>
          <span>
            {new Intl.NumberFormat('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            }).format(total)}
          </span>
        </footer>
      </div>
      <button 
        className='buttonSumary' 
        onClick={handleButtonClick} 
        disabled={cart.length === 0 || loading}
      >
         {loading ? 'Processando...' : 'Fazer Pedido'}
      </button>  
    </>
  );
};
