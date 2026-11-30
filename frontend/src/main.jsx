import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const root = document.getElementById('root');
ReactDOM.createRoot(root).render(<App />);

// Display clean: snake_case values become plain words and the old brand name is retired.
const SKIP = new Set(['PRE', 'CODE', 'TEXTAREA', 'SCRIPT', 'STYLE', 'INPUT']);
const SNAKE = /\b[a-z]+(?:_[a-z0-9]+)+\b/g;
const clean = (node) => {
  const t = node.nodeValue;
  if (!t || (!t.includes('_') && !t.includes('AgentX'))) return;
  if (node.parentNode && SKIP.has(node.parentNode.nodeName)) return;
  const next = t.replace(/AgentX/g, 'NEGOTRIX').replace(SNAKE, (m) => m.replace(/_/g, ' '));
  if (next !== t) node.nodeValue = next;
};
const sweep = (el) => {
  if (el.nodeType === 3) return clean(el);
  if (el.nodeType !== 1 || SKIP.has(el.nodeName)) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) clean(n);
};
let queued = false;
new MutationObserver((muts) => {
  if (queued) return; queued = true;
  requestAnimationFrame(() => { queued = false; muts.forEach((m) => { if (m.type === 'characterData') clean(m.target); else m.addedNodes.forEach(sweep); }); });
}).observe(root, { childList: true, subtree: true, characterData: true });
