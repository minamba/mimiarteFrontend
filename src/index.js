import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { I18nProvider } from './lib/i18n/I18nProvider';
import store from './lib/stores/store';
import App from './App';
import ScrollToTop from './components/ScrollToTop';
import { installNavigationGuard } from './lib/analytics/navigationGuard';
import './index.css';

// AVANT le rendu (donc avant tout script tiers) : une page à jeton vit dans son propre document.
installNavigationGuard();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ScrollToTop />
        <I18nProvider><App /></I18nProvider>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);
