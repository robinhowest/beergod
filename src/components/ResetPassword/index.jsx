import { Formik, Form, Field, ErrorMessage } from "formik";
import * as yup from "yup";
import { useParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import './styles.css';

const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [resetSuccessMessage, setResetSuccessMessage] = useState("");
  const [resetErrorMessage, setResetErrorMessage] = useState("");

  const validationSchema = yup.object().shape({
    password: yup.string().min(8, "A senha deve ter no mínimo 8 caracteres").required("Campo obrigatório"),
    confirmPassword: yup.string()
      .oneOf([yup.ref('password'), null], "As senhas não coincidem")
      .required("Confirme sua senha"),
  });

  async function handleResetPassword(values) {
    try {
      const response = await fetch(`${API_URL}/auth/reset-password/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: values.password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setResetErrorMessage(result.msg || "Erro ao redefinir senha.");
        setTimeout(() => setResetErrorMessage(""), 3000);
        return;
      }

      setResetSuccessMessage("Senha redefinida com sucesso! Redirecionando para login...");
      console.log("Redirecionando para login...");
      setTimeout(() => navigate("/"), 3000);
    } catch (error) {
      console.error(error);
      setResetErrorMessage("Erro ao redefinir senha.");
    }
  }

  return (
    <div className="reset-password-container">
      <h1>Redefinir Senha</h1>

      {resetSuccessMessage && <div className="popup-success">{resetSuccessMessage}</div>}
      {resetErrorMessage && <div className="popup-error">{resetErrorMessage}</div>}

      <Formik
        initialValues={{ password: "", confirmPassword: "" }}
        onSubmit={handleResetPassword}
        validationSchema={validationSchema}
      >
        {() => (
          <Form className="reset-password-form">
            <div className="form-group">
              <Field type="password" name="password" placeholder="Nova Senha" className="form-field" />
              <ErrorMessage component="span" name="password" className="form-error" />
            </div>

            <div className="form-group">
              <Field type="password" name="confirmPassword" placeholder="Confirmar Nova Senha" className="form-field" />
              <ErrorMessage component="span" name="confirmPassword" className="form-error" />
            </div>

            <button type="submit" className="button-login">Salvar Nova Senha</button>
          </Form>
        )}
      </Formik>
    </div>
  );
}
