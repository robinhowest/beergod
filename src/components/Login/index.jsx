import { Formik, Form, Field, ErrorMessage } from "formik";
import * as yup from "yup";
import './styles.css';
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { useEffect, useRef } from "react";
import { Cadastro } from "../Cadastro";

const API_URL = "https://beergod.onrender.com";

export function Login({ onClose, onSwitchToCadastro }) {
  const [showCadastroPopup, setShowCadastroPopup] = useState(false)
  const loginRef = useRef();
  const navigate = useNavigate();
  const [loginSuccessMessage, setLoginSuccessMessage] = useState("");
  const [loginErrorMessage, setLoginErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleCadastroClick = () => {
    onSwitchToCadastro && onSwitchToCadastro();
  };
  

  useEffect(() => {
    function handleClickOutside(event) {
      if (loginRef.current && !loginRef.current.contains(event.target)) {
        onClose && onClose(); // Se tiver a função onClose, fecha
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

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
      localStorage.setItem("token", result.token);
      localStorage.setItem("userId", result.user._id);
      localStorage.setItem("user", JSON.stringify(result.user)); // <- salvar o usuário

      setTimeout(() => {
        setLoginSuccessMessage("");
        if (result.user.role === "admin") {
          navigate("/cadastrar-product");
        } else {
          location.reload();
        }
      }, 3000);     

    } catch (error) {
      console.error(error);
      alert("Erro ao tentar fazer login. Tente novamente.");
    }
  }

  return (
    <div className="login-popup">
      <div ref={loginRef}>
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
        <h1>Login</h1>
        <Formik
          initialValues={{ email: "", password: "" }} // Corrigido
          onSubmit={handleClickLogin}
          validationSchema={validationSchema}
        >
          {() => (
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
              <button className="button-login" type="submit">Login</button>
            </Form>
          )}
        </Formik>
        <span>Não tem cadastro? </span>
        <Link onClick={handleCadastroClick}>Quero me cadastrar</Link>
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
