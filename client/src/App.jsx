import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Router } from './Router';
import { ToastContainer } from 'react-toastify';
import { Navbar } from './components/Navbar';

export function App() {
  return (   
    <BrowserRouter>    
      <Navbar />  
      <Router />
      <ToastContainer />
    </BrowserRouter>     
  );
}
