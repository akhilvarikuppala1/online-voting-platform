import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="bottom-right"
      toastOptions={{
        duration: 3600,
        style: { borderRadius: '14px', background: '#11172c', color: '#fff', padding: '14px 16px', boxShadow: '0 18px 44px rgba(20, 27, 65, .24)' },
      }}
    />
  </React.StrictMode>
)
