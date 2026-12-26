document.querySelector('button').addEventListener('click', () => { document.querySelector('[role=status]').textContent = 'You reached the inner frame.'; });
document.documentElement.dataset.ready = 'true';
