import { Formik, Form, Field, ErrorMessage } from "formik";
import * as yup from "yup";
import './styles.css';
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { Cadastro } from "../Cadastro";
import { API_URL } from "../../Api/config";

export function Login({ onClose, onSwitchToCadastro, successMessage, onLoginSuccess }) {
  const [showCadastroPopup, setShowCadastroPopup] = useState(false)
  const loginRef = useRef();
  const navigate = useNavigate();
  const [loginErrorMessage, setLoginErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [forgotPasswordSuccess, setForgotPasswordSuccess] = useState("");
  const [forgotPasswordError, setForgotPasswordError] = useState("");
  const [loginSuccessMessage, setLoginSuccessMessage] = useState("");

  async function handleForgotPassword(values) {
    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });

      const result = await response.json();

      if (!response.ok) {
        setForgotPasswordError(result.msg || "Erro ao enviar e-mail de recuperação.");
        setTimeout(() => setForgotPasswordError(""), 3000);
        return;
      }

      setForgotPasswordSuccess("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
      setTimeout(() => {
        setShowForgotPassword(false);
        setForgotPasswordSuccess("");
      }, 3000);
    } catch (error) {
      console.error(error);
      setForgotPasswordError("Erro ao tentar enviar o e-mail.");
    }
  }
  
  const handleCadastroClick = () => {
    onSwitchToCadastro && onSwitchToCadastro();
  };
  
  function handleUnauthorized() {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('user');
    window.location.href = '/'; // ou navigate('/'), depende do seu sistema de rotas
  }

  async function fetchWithAuth(url, options = {}) {
    const token = localStorage.getItem('token');
    
    if (!token) {
      handleUnauthorized(); // Caso não tenha token, chama o logout imediatamente
      return;
    }
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers, // Permite sobrescrever os headers quando necessário
    };
  
    const response = await fetch(url, { ...options, headers });
  
    if (response.status === 401) {
      handleUnauthorized(); // Token expirado ou inválido
      throw new Error('Unauthorized');
    }
  
    return response;
  }

  const validationSchema = yup.object().shape({
    email: yup
      .string()
      .email("Não é um email válido")
      .required("Este campo é obrigatório"),
    password: yup
      .string()
      .min(8, "A senha deve ter no mínimo 8 caracteres")
      .required("Este campo é obrigatório"),
  });

  async function handleClickLogin(values) {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST", // Corrigido
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: values.email,
          password: values.password
        })
      });

      const result = await response.json();

      if (!response.ok) {
        setLoginErrorMessage(result.msg || "Erro ao fazer login");
        setTimeout(() => setLoginErrorMessage(""), 3000);
        return;
      }
      
      setLoginSuccessMessage("Login realizado com sucesso!");
      const resolvedUserId = result.user?._id || result.user?.id || '';
      localStorage.setItem("token", result.token);
      localStorage.setItem("userId", resolvedUserId);
      localStorage.setItem("user", JSON.stringify(result.user));

      if (onLoginSuccess) {
        onLoginSuccess(result.user);
        return;
      }

      setTimeout(() => {
        setLoginSuccessMessage("");
        if (result.user?.role === "admin") {
          navigate("/cadastrar-product");
        } else {
          location.reload();
        }
      }, 1500);     

    } catch (error) {
      console.error(error);
      alert("Erro ao tentar fazer login. Tente novamente.");
    }
  }

  useEffect(() => {
    if (successMessage) {
      setLoginSuccessMessage(successMessage);
      setTimeout(() => setLoginSuccessMessage(""), 3000);
    }
  }, [successMessage]);

  const handleClose = () => {
    setShowForgotPassword(false);
    setForgotPasswordError("");
    setForgotPasswordSuccess("");
    setLoginErrorMessage("");
    setLoginSuccessMessage("");
    onClose && onClose();
  };
  
  useEffect(() => {
    function handleClickOutside(event) {
      if (loginRef.current && !loginRef.current.contains(event.target)) {
        setShowForgotPassword(false);
        handleClose(); // Se tiver a função onClose, fecha
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]); 

  return (
    <div className="login-popup"> 
      <div ref={loginRef} className="login-card">
      <div className="avatar">
        <img src="/profile.svg" width={110} height={110}/> 
      </div>
      {loginSuccessMessage && (
        <div className="popup-success">
          {loginSuccessMessage}
        </div>
      )}

      {loginErrorMessage && (
        <div className="popup-error">
          {loginErrorMessage}
        </div>
      )}

      <div className="container-login">
        <Formik
          initialValues={{ email: "", password: "" }} // Corrigido
          onSubmit={handleClickLogin}
          validationSchema={validationSchema}
        >
          <div className={`login-inner ${showForgotPassword ? "forgot" : "login"}`}>
            <div className="login-view">
              <Form className="login-form">
              <div className="login-form-group">
                <Field
                  name="email"
                  className="form-field"
                  placeholder="Email" // Corrigido
                />
                <ErrorMessage
                  component="span"
                  name="email"
                  className="form-error"
                />
              </div>
              <div className="login-form-group">
                <div className="password-input-wrapper">
                  <Field
                    type={showPassword ? "text" : "password"}
                    name="password"
                    className="form-field"
                    placeholder="Senha"
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
                <ErrorMessage
                  component="span"
                  name="password"
                  className="form-error"
                />                
              </div>
              <div className="forgot-password">
                <Link onClick={handleCadastroClick} style={{ color: '#a0a7b3' }}>Cadastre-se</Link>
                <Link onClick={() => setShowForgotPassword(true)} style={{ color: '#a0a7b3' }}>Esqueceu a senha?</Link>
              </div>
              <button className="button-login" type="submit">Login</button>
            </Form>
            </div>

            <div className="forgot-view">
              <div className="forgot-password-container">
                {forgotPasswordSuccess && <div className="popup-success">{forgotPasswordSuccess}</div>}
                {forgotPasswordError && <div className="popup-error">{forgotPasswordError}</div>}

                <Formik
                  initialValues={{ email: "" }}
                  onSubmit={handleForgotPassword}
                  validationSchema={yup.object({
                    email: yup.string().email("Email inválido").required("Campo obrigatório"),
                  })}
                >
                  {() => (
                    <Form className="forgot-password-form">
                      <div className="form-group" style={{marginTop: "90px"}}>
                        <Field
                          name="email"
                          type="email"
                          placeholder="Digite seu e-mail"
                          className="form-field"
                        />
                        <ErrorMessage
                          component="span"
                          name="email"
                          className="form-error"
                        />
                      </div>
                      <button type="submit" className="button-login" style={{marginTop: "40px"}}>
                        Enviar
                      </button>
                    </Form>
                  )}
                </Formik>

                <button onClick={() => setShowForgotPassword(false)} className="back-to-login">
                  Voltar ao login
                </button>
              </div>
            </div>
          </div>          
        </Formik>
      </div>
      {showCadastroPopup && (
        <Cadastro onClose={() => {
          setShowCadastroPopup(false);
          setShowLoginPopup(true); // Quando fechar o Cadastro, volta a mostrar o Login
        }}/>
      )}
      </div>
    </div>
  );
}
