import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import OverlayApp from './OverlayApp'
import LiveOverlayApp from './LiveOverlayApp'
import './styles.css'

const params = new URLSearchParams(window.location.search)
const root = params.get('overlay') === 'game'
  ? <LiveOverlayApp />
  : params.get('overlay') === '1'
    ? <OverlayApp />
    : <App />

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{root}</React.StrictMode>
)
