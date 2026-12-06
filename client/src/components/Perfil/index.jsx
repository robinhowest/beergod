  import { useState, useEffect } from "react";
  import "./styles.css"; // Você pode criar esse CSS depois
  import { useNavigate } from "react-router-dom";
  import { toast } from "react-toastify";
  import { API_URL } from "../../Api/config";

  export const Perfil = () => {
    const [userData, setUserData] = useState(null);
    const [editedData, setEditedData] = useState({});
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
      firstName: "",
      lastName: "",
      phone: "",
      address: "",
      houseNumber: "",
      state: "",
      city: "",
      postalCode: "",
    });

    async function buscarEnderecoPorCep(cep) {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        if (!response.ok) throw new Error('Erro ao buscar CEP');
        const data = await response.json();
        if (data.erro) throw new Error('CEP não encontrado');
        return data; // Retorna { localidade, uf, ... }
      } catch (error) {
        console.error(error);
        throw error;
      }
    }
    

    useEffect(() => {
      async function fetchUserData() {
        try {
          const token = localStorage.getItem("token");
          const userStorage = localStorage.getItem("user");
    
          if (!token || !userStorage) {
            // Se não tiver token ou user, redireciona para login
            navigate("/login");
            return;
          }
    
          let parsedUser = null;
          try {
            parsedUser = JSON.parse(userStorage);
          } catch (e) {
            navigate("/login");
            return;
          }
          const userId = parsedUser?._id || parsedUser?.id;
          if (!userId) {
            navigate("/login");
            return;
          }
          const res = await fetch(`${API_URL}/user/${userId}`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
    
          if (!res.ok) {
            // Se a resposta não for OK, também redireciona
            navigate("/login");
            return;
          }
    
          const data = await res.json();
          setUserData(data.user);
          setEditedData(data.user);
          setLoading(false);
        } catch (error) {
          console.error("Erro ao buscar dados do usuário", error);
          navigate("/login"); // Em caso de erro inesperado também
        }
      }
    
      fetchUserData();
    }, [navigate]);
    

    function handleChange(e) {
      const { name, value } = e.target;
      setEditedData(prev => ({ ...prev, [name]: value }));
    
      // Se o campo alterado for "postalCode" e tiver 8 números
      if (name === 'postalCode' && value.replace(/\D/g, '').length === 8) {
        buscarEnderecoPorCep(value.replace(/\D/g, ''))
          .then(data => {
            setEditedData(prev => ({
              ...prev,
              city: data.localidade,
              state: data.uf,
            }));
          })
          .catch(err => {
            console.error('Erro ao buscar endereço pelo CEP:', err);
            // Se quiser, avise o usuário com um toast ou mensagem
            alert('CEP inválido ou não encontrado.');
          });
      }
    }
    

    async function handleSubmit() {
      try {
        // 🛑 Validação do CEP
      const cep = editedData.postalCode.replace(/\D/g, '');
      if (cep.length !== 8) {
        toast.error('Por favor, insira um CEP válido com exatamente 8 dígitos.');
        setSaving(false);
        return;
      }
        setSaving(true);
        const token = localStorage.getItem("token");
        const targetId = userData?._id || userData?.id;
        const res = await fetch(`${API_URL}/user/${targetId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(editedData),
        });

        if (!res.ok) {
          toast.error("Erro ao salvar alterações no servidor.");
          setSaving(false);
          return;
        }

        const resData = await res.json();
        const updatedProfile = resData.user || editedData;
        setUserData(updatedProfile);
        const existingStorageUser = JSON.parse(localStorage.getItem('user') || '{}');
        const updatedUser = { ...existingStorageUser, ...updatedProfile };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        toast.success("Perfil atualizado com sucesso!");
        setIsEditing(false);
        setSaving(false);
      } catch (error) {
        console.error("Erro ao salvar alterações", error);
        setSaving(false);
      }
    }

    function handleCancel() {
      setEditedData(userData);
      setIsEditing(false);
    }

    if (loading) return <div>Carregando perfil...</div>;

    return (
      <div>        
        <div className="perfil-container">
          <div className="avatar">
            <img src="/profile.svg" width={110} height={110}/> 
          </div>
          <div className="perfil-form">
            <label>Nome:</label>
            <input
              type="text"
              name="firstName"
              value={editedData.firstName}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Sobrenome:</label>
            <input
              type="text"
              name="lastName"
              value={editedData.lastName}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Telefone:</label>
            <input
              type="text"
              name="phone"
              value={editedData.phone}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Endereço:</label>
            <input
              type="text"
              name="address"
              value={editedData.address}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Número:</label>
            <input
              type="text"
              name="houseNumber"
              value={editedData.houseNumber}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Estado:</label>
            <input
              type="text"
              name="state"
              value={editedData.state}
              onChange={handleChange}
              disabled
            />

            <label>Cidade:</label>
            <input
              type="text"
              name="city"
              value={editedData.city}
              onChange={handleChange}
              disabled
            />

            <label>CEP:</label>
            <input
              type="text"
              name="postalCode"
              value={editedData.postalCode}
              onChange={handleChange}
              disabled={!isEditing}
            />

            <label>Email:</label>
            <input
              type="email"
              name="email"
              value={editedData.email}
              onChange={handleChange}
              disabled
            />

            <div className="perfil-buttons">
              {!isEditing ? (
                <button onClick={() => setIsEditing(true)}>Editar</button>
              ) : (
                <>
                  <button onClick={handleSubmit} disabled={saving}>
                    {saving ? "Salvando..." : "Salvar"}
                  </button>
                  <button onClick={handleCancel}>Cancelar</button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }