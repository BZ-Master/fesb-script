import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from '../context/AuthContext.tsx'
import { ScriptsProvider } from '../context/ScriptsContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <ScriptsProvider>
        <App />
      </ScriptsProvider>
    </AuthProvider>
  </StrictMode>,
)
