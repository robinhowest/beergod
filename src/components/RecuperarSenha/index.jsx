import { useState } from "react";
import { Formik, Form, Field, ErrorMessage } from "formik";
import * as yup from "yup";

const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com"; // mesmo endpoint

export function RecuperarSenha() {
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const validationSchema = yup.object().shape({
    email: yup.string().email("Email inválido").required("Campo obrigatório"),
  });

  async function handlePasswordReset(values) {
    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });

      const result = await response.json();

      if (!response.ok) {
        setErrorMessage(result.msg || "Erro ao enviar e-mail.");
        setTimeout(() => setErrorMessage(""), 3000);
        return;
      }

      setSuccessMessage("Email de recuperação enviado! Verifique sua caixa de entrada.");
    } catch (error) {
      console.error(error);
      setErrorMessage("Erro ao enviar e-mail.");
    }
  }

  return (
    <div className="recuperar-senha-page">
      <h1>Recuperar Senha</h1>
      
      {successMessage && <div className="popup-success">{successMessage}</div>}
      {errorMessage && <div className="popup-error">{errorMessage}</div>}
      
      <Formik
        initialValues={{ email: "" }}
        onSubmit={handlePasswordReset}
        validationSchema={validationSchema}
      >
        {() => (
          <Form className="recuperar-form">
            <div className="form-group">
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
            <button type="submit" className="button-login">
              Enviar link de recuperação
            </button>
          </Form>
        )}
      </Formik>
    </div>
  );
}
