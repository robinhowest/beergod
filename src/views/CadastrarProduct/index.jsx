import { useEffect, useState } from 'react';
import './styles.css';
import { useNavigate } from 'react-router-dom';
import { Header } from '../../components/Header';
import { PedidosConfirmados } from '../PedidosConfirmados';

export function CadastrarProduct() {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [products, setProducts] = useState([]);
  const [activeTab, setActiveTab] = useState('cadastrar');
  const [activeSubTab, setActiveSubTab] = useState('processamento');
  const statusMap = {
          processamento: 'Processamento',
          confirmado: 'Pagamento Confirmado',
          enviado: 'Enviado',
          entregue: 'Entregue'
        };

  const [stock, setStock] = useState({
    P: 0, M: 0, G: 0, GG: 0,
    '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0,
  });

  const navigate = useNavigate();
  const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

  const handleStockChange = (size, value) => {
    setStock(prev => ({
      ...prev,
      [size]: parseInt(value, 10) || 0,
    }));
  };

  const handleEdit = (product) => {
    setName(product.name);
    setPrice(product.price.toString());
    setDescription(product.description);
    setStock(product.stock || {});
    setImageFile(null);
    setEditingProductId(product._id);
    setActiveTab('cadastrar');
  };

  const deleteProduct = async (productId) => {
    const token = localStorage.getItem('token');
    if (!token || !window.confirm('Tem certeza que deseja excluir este produto?')) return;

    try {
      const response = await fetch(`${API_URL}/products/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Erro ao excluir produto');

      setProducts(prev => prev.filter(p => p._id !== productId));
      setMessage('Produto excluído com sucesso!');
    } catch (error) {
      console.error(error);
      setMessage('Erro ao excluir produto.');
    }
  };

  const toggleStatus = async (productId, currentStatus) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/products/${productId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !currentStatus }),
      });

      if (!response.ok) throw new Error('Erro ao atualizar status');

      const updatedProduct = await response.json();
      setProducts(prev =>
        prev.map(p => (p._id === updatedProduct._id ? updatedProduct : p))
      );
      setMessage('Status do produto atualizado!');
    } catch (error) {
      console.error(error);
      setMessage('Erro ao atualizar status.');
    }
  };

  const uploadImageToCloudinary = async (file) => {
    const data = new FormData();
    data.append('file', file);
    data.append('upload_preset', 'unsigned_preset');
    data.append('cloud_name', 'dswplpufs');

    const res = await fetch('https://api.cloudinary.com/v1_1/dswplpufs/image/upload', {
      method: 'POST',
      body: data,
    });

    const result = await res.json();
    return result.secure_url;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) return alert('Você precisa estar logado.');

    if (!name || parseFloat(price) <= 0) {
      return setMessage('Preencha todos os campos obrigatórios corretamente.');
    }

    let imageUrl = '';
    if (imageFile) {
      setUploading(true);
      try {
        imageUrl = await uploadImageToCloudinary(imageFile);
      } catch (err) {
        setMessage('Erro ao fazer upload da imagem.');
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    const product = {
      name,
      price: parseFloat(price),
      description,
      image: imageUrl,
      stock,
    };

    try {
      const method = editingProductId ? 'PUT' : 'POST';
      const url = editingProductId
        ? `${API_URL}/products/${editingProductId}`
        : `${API_URL}/products`;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingProductId ? { ...product, image: imageUrl || undefined } : product),
      });

      const result = await response.json();
      if (!response.ok) {
        setMessage(result.msg || 'Erro ao salvar produto');
        return;
      }

      setProducts(prev =>
        editingProductId
          ? prev.map(p => (p._id === editingProductId ? result : p))
          : [...prev, result]
      );

      setMessage(editingProductId ? 'Produto atualizado com sucesso!' : 'Produto cadastrado com sucesso!');
      setEditingProductId(null);
      setName('');
      setPrice('');
      setDescription('');
      setImageFile(null);
      setStock({ P: 0, M: 0, G: 0, GG: 0, '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0 });
    } catch (error) {
      console.error(error);
      setMessage('Erro no servidor. Tente novamente.');
    }
  };

  useEffect(() => {
    const fetchProducts = async () => {
      const token = localStorage.getItem('token');
      const user = JSON.parse(localStorage.getItem('user'));

      if (!token || !user || user.role !== 'admin') {
        alert('Acesso negado.');
        navigate('/');
        return;
      }

      try {
        const res = await fetch(`${API_URL}/products`);
        const data = await res.json();
        setProducts(data);
      } catch (err) {
        console.error('Erro ao buscar produtos', err);
      }
    };

    fetchProducts();
  }, [navigate]);

  return (
    <div className="container-cadastrar">
      <Header />

      <div className="tabs">
        <button className={activeTab === 'cadastrar' ? 'active' : ''} onClick={() => setActiveTab('cadastrar')}>Cadastrar Produto</button>
        <button className={activeTab === 'cadastrados' ? 'active' : ''} onClick={() => setActiveTab('cadastrados')}>Produtos Cadastrados</button>
        <button className={activeTab === 'pedidos' ? 'active' : ''} onClick={() => setActiveTab('pedidos')}>Pedidos Confirmados</button>
      </div>

      {activeTab === 'pedidos' && (
        <div className="sub-tabs">
          {['processamento', 'confirmado', 'enviado', 'entregue'].map(tab => (
            <button
              key={tab}
              className={activeSubTab === tab ? 'active' : ''}
              onClick={() => setActiveSubTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      )}

      {message && <p className="status-message">{message}</p>}
      {uploading && <p>Enviando imagem...</p>}

      {activeTab === 'cadastrar' && (
        <>
          <h1>{editingProductId ? 'Editar Produto' : 'Cadastrar Produto'}</h1>
          <form className="form-cadastrar" onSubmit={handleSubmit}>
            <label>Nome do Produto</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />

            <label>Preço</label>
            <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />

            <label>Descrição</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />

            <label>Imagem</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files[0])} />

            <fieldset className="stock-grid">
              <legend>Estoque por Tamanho</legend>
              {Object.keys(stock).map(size => (
                <div key={size} className="stock-item">
                  <label>{size}</label>
                  <input
                    type="number"
                    min="0"
                    value={stock[size]}
                    onChange={(e) => handleStockChange(size, e.target.value)}
                  />
                </div>
              ))}
            </fieldset>

            <button type="submit" disabled={uploading}>
              {editingProductId ? 'Atualizar' : 'Cadastrar'}
            </button>
          </form>
        </>
      )}

      {activeTab === 'cadastrados' && (
        <div className="product-list">
          {products.map(product => (
            <div className="product-card" key={product._id}>
              <img src={product.image} alt={product.name} className="product-thumb" />
              <div>
                <h3>{product.name}</h3>
                <p><strong>Preço:</strong> R$ {product.price.toFixed(2)}</p>
                <p><strong>Descrição:</strong> {product.description}</p>
                <div className="stock-info">
                  <h4>Estoque:</h4>
                  <ul>
                    {Object.entries(product.stock || {}).map(([size, qty]) => (
                      <li key={size}>{size}: {qty}</li>
                    ))}
                  </ul>
                </div>
                <p><strong>Status:</strong> {product.active ? 'Ativo' : 'Inativo'}</p>
                <div>
                  <button onClick={() => handleEdit(product)} disabled={uploading}>Editar</button>
                  <button onClick={() => toggleStatus(product._id, product.active)} disabled={uploading}>
                    {product.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button onClick={() => deleteProduct(product._id)} disabled={uploading}>Excluir</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'pedidos' && (
        <PedidosConfirmados status={statusMap[activeSubTab]} />
      )}

      <button className="logout-button" onClick={() => {
        if (window.confirm('Deseja mesmo sair da conta?')) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }}>
        Sair da Conta
      </button>
    </div>
  );
}
