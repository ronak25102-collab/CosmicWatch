import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import { dark } from '@clerk/themes'
import App from './App.jsx'
import './index.css'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in environment variables')
}

const clerkAppearance = {
  baseTheme: dark,
  variables: {
    colorPrimary: '#00eaff',
    colorPrimaryText: '#181c2f',
    colorBackground: 'rgba(10, 10, 30, 0.98)',
    colorText: '#e0eaff',
    colorInputBackground: 'rgba(0, 212, 255, 0.10)',
    colorInputText: '#e0eaff',
    colorDanger: '#ff3b6b',
    borderRadius: '18px',
    fontFamily: 'Raleway, Orbitron, sans-serif',
    fontSize: '1.1rem',
    shadowShimmer: '0 0 32px 4px #00eaff44',
  },
  elements: {
    card: {
      boxShadow: '0 0 60px 0 #00eaff33, 0 0 0 2px #00eaff22',
      border: '1.5px solid #00eaff55',
      background: 'linear-gradient(135deg, rgba(10,10,30,0.98) 80%, #1a1a2f 100%)',
      padding: '2.5rem 2rem',
      maxWidth: '420px',
      margin: 'auto',
    },
    headerTitle: {
      fontFamily: 'Orbitron, Raleway, sans-serif',
      fontWeight: 800,
      fontSize: '2.1rem',
      letterSpacing: '0.04em',
      color: '#00eaff',
      textShadow: '0 0 12px #00eaff88',
      marginBottom: '0.5rem',
    },
    formFieldInput: {
      fontSize: '1.15rem',
      padding: '1.1rem 1.2rem',
      borderRadius: '14px',
      border: '1.5px solid #00eaff55',
      background: 'rgba(0, 212, 255, 0.10)',
      color: '#e0eaff',
      marginBottom: '1.2rem',
      boxShadow: '0 0 0 2px #00eaff22',
      transition: 'border 0.2s, box-shadow 0.2s',
    },
    formFieldInput__focused: {
      border: '1.5px solid #00eaff',
      boxShadow: '0 0 0 3px #00eaff55',
    },
    formButtonPrimary: {
      background: 'linear-gradient(90deg, #00eaff 0%, #7b2ff7 100%)',
      color: '#181c2f',
      fontWeight: 700,
      fontSize: '1.15rem',
      borderRadius: '14px',
      padding: '1.1rem 0',
      marginTop: '1.2rem',
      boxShadow: '0 0 16px #00eaff55',
      border: 'none',
      letterSpacing: '0.04em',
      transition: 'background 0.2s',
    },
    formButtonPrimary__hover: {
      background: 'linear-gradient(90deg, #00b8d4 0%, #6a1fd6 100%)',
    },
    socialButtonsBlockButton: {
      border: '1.5px solid #00eaff55',
      borderRadius: '14px',
      background: 'rgba(0, 212, 255, 0.08)',
      color: '#e0eaff',
      fontWeight: 600,
      marginBottom: '0.7rem',
      '&:hover': {
        background: 'rgba(0, 212, 255, 0.18)',
      },
    },
    formFieldLabel: {
      color: '#00eaff',
      fontWeight: 600,
      fontSize: '1.05rem',
      marginBottom: '0.3rem',
      letterSpacing: '0.01em',
    },
    formFieldHintText: {
      color: '#b0eaff',
      fontSize: '0.98rem',
      marginTop: '-0.7rem',
      marginBottom: '0.7rem',
    },
    footerAction: {
      color: '#00eaff',
      fontWeight: 600,
      fontSize: '1.05rem',
      marginTop: '1.2rem',
    },
    identityPreviewText: {
      color: '#e0eaff',
      fontWeight: 500,
    },
    dividerText: {
      color: '#00eaff',
      fontWeight: 600,
      fontSize: '1.05rem',
    },
    alertText: {
      color: '#ff3b6b',
      fontWeight: 600,
      fontSize: '1.05rem',
    },
  },
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      appearance={clerkAppearance}
      afterSignOutUrl="/"
    >
      <App />
    </ClerkProvider>
  </React.StrictMode>,
)
