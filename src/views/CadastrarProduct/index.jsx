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
  const [stock, setStock] = useState({
    P: 0,
    M: 0,
    G: 0,
    GG: 0,
    '1GG': 0,
    '2GG': 0,
    '3GG': 0,
    '4GG': 0,
  });

  const navigate = useNavigate();
  const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

  const handleStockChange = (size, value) => {
    setStock(prev => ({
      ...prev,
      [size]: parseInt(value, 10) || 0
    }));
  };

  const handleEdit = (product) => {
    setName(product.name);
    setPrice(product.price);
    setDescription(product.description);
    setStock(product.stock || {});
    setImageFile(null);
    setEditingProductId(product._id);
  };

  const deleteProduct = async (productId) => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Você precisa estar logado para excluir um produto.');
      return;
    }
  
    if (!window.confirm('Tem certeza que deseja excluir este produto?')) return;
  
    try {
      const response = await fetch(`${API_URL}/products/${productId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
  
      if (!response.ok) {
        throw new Error('Erro ao excluir produto');
      }
  
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      setMessage('Produto excluído com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir produto:', error);
      setMessage('Erro ao excluir produto.');
    }
  };

  const toggleStatus = async (productId, currentStatus) => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Você precisa estar logado para alterar o status do produto.');
      return;
    }
  
    try {
      const response = await fetch(`${API_URL}/products/${productId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !currentStatus }),
      });
  
      if (!response.ok) {
        throw new Error('Erro ao atualizar status do produto');
      }
  
      const updatedProduct = await response.json();
      setProducts((prev) =>
        prev.map((p) => (p._id === updatedProduct._id ? updatedProduct : p))
      );
      setMessage('Status do produto atualizado!');
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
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
    if (!token) {
      alert('Você precisa estar logado para cadastrar ou editar um produto.');
      return;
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
      let response;
      if (editingProductId) {
        response = await fetch(`${API_URL}/products/${editingProductId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...product, image: imageUrl || undefined }),
        });
      } else {
        response = await fetch(`${API_URL}/products`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(product),
        });
      }

      const result = await response.json();
      if (!response.ok) {
        setMessage(result.msg || 'Erro ao salvar produto');
        return;
      }

      if (editingProductId) {
        setProducts((prev) => prev.map((p) => (p._id === editingProductId ? result : p)));
        setMessage('Produto atualizado com sucesso!');
      } else {
        setProducts((prev) => [...prev, result]);
        setMessage('Produto cadastrado com sucesso!');
      }

      // Limpar formulário
      setEditingProductId(null);
      setName('');
      setPrice('');
      setDescription('');
      setImageFile(null);
      setStock({
        P: 0, M: 0, G: 0, GG: 0, '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0,
      });
    } catch (error) {
      console.error(error);
      setMessage('Erro no servidor. Tente novamente.');
    }
  };

  useEffect(() => {
    const fetchProducts = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user || user.role !== 'admin') {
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
    <div>
      <Header />
      <div className="container-cadastrar">
        <h1>{editingProductId ? 'Editar Produto' : 'Cadastrar Produto'}</h1>

        {message && <p className="status-message">{message}</p>}
        {uploading && <p>Enviando imagem...</p>}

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
            {Object.keys(stock).map((size) => (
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

        <h2>Produtos Cadastrados</h2>
        <div className="product-list">
          {products.map((product) => (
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
                  <button onClick={() => handleEdit(product)}>Editar</button>
                  <button onClick={() => toggleStatus(product._id, product.active)}>
                    {product.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button onClick={() => deleteProduct(product._id)}>Excluir</button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <PedidosConfirmados />
        <button className="logout-button" onClick={() => {
          if (window.confirm('Deseja mesmo sair da conta?')) {
            localStorage.removeItem('token');
            navigate('/login');
          }
        }}>
          Sair da Conta
        </button>
      </div>
    </div>
  );
}
