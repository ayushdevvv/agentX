import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(<App />);

// Scroll-reveal: cards, panels and steps fade up as they enter the viewport.
const SELECTOR = '.landing-capability, .flow-step, .landing-stat-strip > div, .trust-stack > div, .landing-section-heading, .landing-trust, .panel, .data-stat-card, .metric-card';
const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
const arm = (root) => root.querySelectorAll?.(SELECTOR).forEach((el, i) => { if (!el.classList.contains('rv')) { el.classList.add('rv'); el.style.setProperty('--rv-delay', `${(i % 6) * 70}ms`); io.observe(el); } });
new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches?.(SELECTOR)) arm(n.parentNode); arm(n); } }))).observe(document.getElementById('root'), { childList: true, subtree: true });
