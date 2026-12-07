import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/egsa-tokens.css';
import App from './App.jsx';
import './features/public/styles.css';
import './styles/rtl.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
