  import React, { useContext, useEffect, useState, useRef } from "react"
  import { BiCart, BiSearch, BiHome,BiLogOut, BiPackage } from "react-icons/bi"
  import './styles.css'
  import { Header } from "../Header"
  import { Link, useNavigate, useLocation } from "react-router-dom"
  import { AppContext } from "../../Context/AppContext"
  import { FaUserCircle } from "react-icons/fa"
  import { Login } from "../Login"
  import { Cadastro } from "../Cadastro"
  import { jwtDecode } from "jwt-decode"; // ✅ certo
  import { toast } from "react-toastify"

  export const Navbar =() => {
    const [showLoginPopup, setShowLoginPopup] = useState(false);
    const [shouldRenderLogin, setShouldRenderLogin] = useState(false);
    const [showCadastroPopup, setShowCadastroPopup] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    
    const navigate = useNavigate();
    const location = useLocation();
    const { cart, setSearchQuery, searchQuery } = useContext(AppContext);
    const [userName, setUserName] = useState("");
    const [showMenu, setShowMenu] = useState(false);
    const menuRef = useRef(null);
    const totalItemsInCart = cart.reduce((total, item) => total + item.quantity, 0);

    const [ searchTerm ] = useState('');

    const openLogin = () => {
      setShouldRenderLogin(true);
      requestAnimationFrame(() => {
        setShowLoginPopup(true);
      });
    };

    const closeLogin = () => {
      setShowLoginPopup(false);
    };

    useEffect(() => {
      if (!showLoginPopup && shouldRenderLogin) {
        const timer = setTimeout(() => {
          setShouldRenderLogin(false);
        }, 300); // MESMO tempo do CSS

        return () => clearTimeout(timer);
      }
    }, [showLoginPopup, shouldRenderLogin]);

    const handleLogout = (expired = false) => {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      setUserName("");
      navigate("/");
    
      if (expired) {
        toast.error("Sua sessão expirou. Faça login novamente."); // Mostra mensagem só se foi expiração
      }
    };

    useEffect(() => {
      const token = localStorage.getItem('token');
      if (!token) return;
    
      try {
        const decoded = jwtDecode(token);
        const exp = decoded.exp * 1000; // exp é em segundos, transformamos para milissegundos
        const now = Date.now();
        const timeLeft = exp - now;
    
        if (timeLeft <= 0) {
          handleLogout(true);
        } else {
          const timer = setTimeout(() => {
            handleLogout(true);
          }, timeLeft);
    
          return () => clearTimeout(timer);
        }
      } catch (error) {
        console.error("Erro ao decodificar o token:", error);
        handleLogout(true);
      }
    }, []);
    
    useEffect(() => {
      const handleClickOutside = (event) => {
        if (menuRef.current && !menuRef.current.contains(event.target)) {
          setShowMenu(false);
        }
      };

      document.addEventListener("mousedown", handleClickOutside);

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }, []);

    useEffect(() => {
      try {
        const rawUser = localStorage.getItem("user");
        if (rawUser && rawUser !== "undefined") {
          const user = JSON.parse(rawUser);
          if (user && user.firstName) {
            setUserName(user.firstName);
          }
        }
      } catch (e) {
        console.warn("Erro ao ler usuário do localStorage:", e);
      }
    }, []); 
    
    const handleProfileClick = () => {
      if (userName) {
        navigate("/perfil");
      } else {
        openLogin();
      }
    };  

    const handleMenuClick = (path) => {
      setShowMenu(false);
      navigate(path);
    };

    return (
      <nav className="nav">
        <Header>
          {location.pathname === '/' && (
            <div className="search-div">
              <input 
                className="search" 
                type="text" 
                placeholder="Pesquisar"  
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && setSearchQuery(e.target.value)}
              /> 
            </div>
          )}       
          <div className="header-links">
            {!userName ? ( 
              <>
                <Link onClick={() => setShowCadastroPopup(true)}>Cadastre-se</Link>
                <Link onClick={openLogin}>Login</Link>
              </>
            ) : (
              <div className="user-menu">
                <div className="user-icon" onClick={() => setShowMenu((prev) => !prev)}>
                  <FaUserCircle size={28} />
                  <span>{userName}</span>
                </div>
                {showMenu && (
                  <div className="dropdown-menu" ref={menuRef}>
                    <button onClick={() => handleMenuClick("/pedidos")}>Pedidos</button>
                    <button onClick={() => handleMenuClick("/perfil")}>Perfil</button>
                    <button onClick={() => {
                      setShowMenu(false);
                      handleLogout();
                      }}>Sair
                    </button>
                  </div>
                )}
              </div>
            )}   
            <div className="cart">
              <Link to='/carrinho'>
                <BiCart/>
                {totalItemsInCart > 0 && (
                  <span className="cart-quantity">{totalItemsInCart}</span>
                )}
              </Link>
            </div>          
          </div>
        </Header>

        {shouldRenderLogin && (
          <div className={`modal-overlay ${showLoginPopup ? 'show' : ''}`}>
            <div className="modal-login">
              <Login
                onClose={closeLogin}
                successMessage={successMessage}
                onSwitchToCadastro={() => {
                  closeLogin();
                  setTimeout(() => setShowCadastroPopup(true), 300);
                }}
              />
            </div>
          </div>
        )}

        {showCadastroPopup && (
          <Cadastro 
            onClose={() => setShowCadastroPopup(false)}
            onSuccess={() => {
              setShowCadastroPopup(false);
              setShowLoginPopup(true);
              setSuccessMessage("Cadastro realizado com sucesso!");
            }}
          />
        )}

        <div className="mobile-footer">
          <button onClick={() => navigate("/")}>
            <BiHome size={24} />
          </button>
          <button onClick={handleProfileClick}>
            <FaUserCircle size={24} />
          </button>
          {userName && (  // <-- SOMENTE SE LOGADO
            <button onClick={() => navigate("/pedidos")}>
              <BiPackage size={24} />  {/* Ícone de caixinha */}
            </button>
          )}
          <button onClick={() => navigate("/carrinho")} className="cart-icon">
            <BiCart size={24} />
            {totalItemsInCart > 0 && <span className="cart-badge">{totalItemsInCart}</span>}
          </button>
          {userName && (
            <button onClick={handleLogout}>
              <BiLogOut size={24} />
            </button>
          )}
        </div>     
      </nav>
    )
  }

