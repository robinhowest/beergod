import React, { useState } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

export default function CalcularFrete({ setFreteSelecionado }) {
    
  const [cepDestino, setCepDestino] = useState('');
  const [fretes, setFretes] = useState([]);
  const [loading, setLoading] = useState(false);
  

  const calcularFrete = async () => {
    if (!/^\d{8}$/.test(cepDestino)) {
      toast.error('Por favor, insira um CEP válido (8 números).');
      return;
    }

    setLoading(true);
    try {
      const cepOrigem = '49300-000';
      const peso = '1';
      const comprimento = '20';
      const altura = '15';
      const largura = '15';

      const calcular = async (service) => {        
        const response = await fetch(`${API_URL}/calcular-frete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: {
              postal_code: cepOrigem.replace(/\D/g, '')
            },
            to: {
              postal_code: cepDestino.replace(/\D/g, '')
            },
            package: {
              height: Number(altura),
              width: Number(largura),
              length: Number(comprimento),
              weight: Number(peso)
            },
            service // <------ aqui você adiciona o serviço
          }),
        });
      
        if (!response.ok) {
          throw new Error('Erro ao calcular frete');
        }      
        return response.json();
      };      

      const pac = await calcular('41106');
      const sedex = await calcular('40010');

      setFretes([
        { tipo: 'PAC', ...pac },
        { tipo: 'SEDEX', ...sedex },
      ]);
      
      toast.success('Fretes calculados com sucesso!');
    } catch (error) {
      console.error('Erro ao calcular frete:', error);
      toast.error('Erro ao calcular o frete. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const selecionarFrete = (frete) => {
    setFreteSelecionado(frete);
    toast.success(`Frete ${frete.tipo} selecionado!`);
  };

  return (
    <div className="p-4">
      <ToastContainer />

      <h2 className="text-xl font-bold mb-4">Calcular Frete</h2>

      <input
        type="text"
        placeholder="Digite seu CEP (somente números)"
        value={cepDestino}
        onChange={(e) => setCepDestino(e.target.value.replace(/\D/g, ''))}
        className="border p-2 mb-4 w-full"
        maxLength={8}
      />

      <button
        onClick={calcularFrete}
        className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50 flex items-center justify-center gap-2 w-full"
        disabled={loading || cepDestino.length !== 8}
      >
        {loading ? (
          <>
            <svg
              className="animate-spin h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v8H4z"
              ></path>
            </svg>
            Calculando...
          </>
        ) : (
          'Calcular Frete'
        )}
      </button>

      <div className="mt-6">
        {fretes.map((frete, index) => (
          <div key={index} className="border p-4 mb-4 rounded shadow">
            <h3 className="text-lg font-semibold">{frete.tipo}</h3>
            <p>Valor: {frete.price ? `R$ ${parseFloat(frete.price).toFixed(2).replace('.', ',')}` : 'Valor indisponível'}</p>

            <p>Prazo: {frete.delivery_time} dias úteis</p>
            <button
              onClick={() => selecionarFrete(frete)}
              className="mt-2 bg-green-600 text-white px-4 py-2 rounded w-full"
            >
              Selecionar Frete
            </button>
          </div>        
        ))}
      </div>      
    </div>
  );
}
