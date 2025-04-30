import { useState, useEffect } from "react";
import "./styles.css"; // Você pode criar esse CSS depois
import { Header } from "../Header";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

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
  
        const userId = JSON.parse(userStorage)._id;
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
  }

  async function handleSubmit() {
    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      await fetch(`${API_URL}/user/${userData._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editedData),
      });
      setUserData(editedData);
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
      <Header />
      <div className="perfil-container">
        <h1>Perfil</h1>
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
            disabled={!isEditing}
          />

          <label>Cidade:</label>
          <input
            type="text"
            name="city"
            value={editedData.city}
            onChange={handleChange}
            disabled={!isEditing}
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