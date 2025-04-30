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
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

  const handleEdit = (product) => {
    setName(product.name);
    setPrice(product.price);
    setDescription(product.description);
    setQuantity(product.quantity);
    setImageFile(null);
    setEditingProductId(product._id);
  };

  const toggleStatus = async (id, currentStatus) => {
    try {
      await fetch(`https://beergod.onrender.com/products/${id}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      setProducts((prev) =>
        prev.map((p) => (p._id === id ? { ...p, active: !currentStatus } : p))
      );
    } catch (err) {
      console.error('Erro ao mudar status do produto:', err);
    }
  };

  const deleteProduct = async (id) => {
    try {
      await fetch(`${API_URL}/products/${id}`, {
        method: 'DELETE',
      });

      setProducts((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      console.error('Erro ao deletar produto:', err);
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
      quantity,
    };

    try {
      if (editingProductId) {
        // Atualização
        const response = await fetch(`${API_URL}/products/${editingProductId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...product, image: imageUrl || undefined }),
        });

        const result = await response.json();

        if (!response.ok) {
          setMessage(result.msg || 'Erro ao atualizar produto');
          return;
        }

        setProducts((prev) =>
          prev.map((p) => (p._id === editingProductId ? result : p))
        );

        setMessage('Produto atualizado com sucesso!');
      } else {
        // Criação
        const response = await fetch(`${API_URL}/products`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(product),
        });

        const result = await response.json();

        if (!response.ok) {
          setMessage(result.msg || 'Erro ao cadastrar produto');
          return;
        }

        setProducts((prev) => [...prev, result]);
        setMessage('Produto cadastrado com sucesso!');
      }

      // Limpar formulário
      setEditingProductId(null);
      setName('');
      setPrice('');
      setDescription('');
      setImageFile(null);
      setQuantity(1);
    } catch (error) {
      setMessage('Erro no servidor. Tente novamente.');
      console.error(error);
    }
  };

  useEffect(() => {
    const fetchProducts = async () => {
      const token = localStorage.getItem('token');  
      if (!token) {
        navigate('/login'); // Se não tiver token, manda pro login
        return;
      }
      const user = JSON.parse(localStorage.getItem('user')); // Você precisa salvar o usuário no localStorage na hora do login

      if (!user || user.role !== 'admin') {
        alert('Acesso negado. Você não tem permissão para acessar esta página.');
        navigate('/'); // Redireciona para a home (ou outra página)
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
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <label>Preço</label>
          <input
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />

          <label>Descrição</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <label>Imagem</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files[0])}
          />

          <label>Quantidade</label>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />

          <button type="submit" disabled={uploading}>
            {editingProductId ? 'Atualizar' : 'Cadastrar'}
          </button>
        </form>

        <h2>Produtos Cadastrados</h2>
        <div className="product-list">
          {products.map((product) => (
            <div className="product-card" key={product._id}>
              <img
                src={product.image}
                alt={product.name}
                className="product-thumb"
                style={{ width: '100px', height: '100px' }}
              />
              <div>
                <h3>{product.name}</h3>
                <p><strong>Preço:</strong> R$ {product.price.toFixed(2)}</p>
                <p><strong>Descrição:</strong> {product.description}</p>
                <p><strong>Qtd:</strong> {product.quantity}</p>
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
        <PedidosConfirmados/>
        <button
          className="logout-button"
          onClick={() => {
            const confirmLogout = window.confirm('Deseja mesmo sair da conta?');
            if (confirmLogout) {
              localStorage.removeItem('token');
              navigate('/login');
            }
          }}          
        >
          Sair da Conta
      </button>
      </div>      
    </div>
  );
}
