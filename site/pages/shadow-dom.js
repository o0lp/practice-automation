import { say } from '/assets/site.js';

const STYLE = '<style>:host{display:block}input,button{font:inherit;padding:.4rem .7rem;margin:.3rem 0}label{display:block;font-weight:600}</style>';

customElements.define('practice-greeting', class extends HTMLElement {
  connectedCallback() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `${STYLE}<label for="name" data-testid="shadow-name-label">Name</label><input id="name" data-testid="shadow-name"> <button type="button" data-testid="shadow-greet">Greet</button><p role="status" data-testid="shadow-result"></p><p data-testid="shadow-slot"><slot></slot></p>`;
    root.querySelector('button').addEventListener('click', () => { root.querySelector('[role=status]').textContent = `Hello, ${root.querySelector('input').value || 'stranger'}.`; });
  }
});
customElements.define('practice-inner', class extends HTMLElement {
  connectedCallback() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `${STYLE}<button type="button" data-testid="deep-button">Two roots deep</button><p role="status" data-testid="deep-result"></p>`;
    root.querySelector('button').addEventListener('click', () => { root.querySelector('[role=status]').textContent = 'You went two roots deep.'; });
  }
});
customElements.define('practice-outer', class extends HTMLElement {
  connectedCallback() { this.attachShadow({ mode: 'open' }).innerHTML = `${STYLE}<p data-testid="outer-root-text">Outer root</p><practice-inner data-testid="inner-host"></practice-inner>`; }
});
customElements.define('practice-closed', class extends HTMLElement {
  connectedCallback() {
    const root = this.attachShadow({ mode: 'closed' });
    root.innerHTML = `${STYLE}<button type="button" data-testid="closed-button">Closed button</button>`;
    root.querySelector('button').addEventListener('click', () => say('closed-result', 'You pressed the closed button.'));
  }
});
