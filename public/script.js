document.addEventListener('DOMContentLoaded', () => {
  const mainImage = document.getElementById('mainImage');
  const randomBtn = document.getElementById('randomBtn');
  const progressBar = document.getElementById('progressBar');
  const hairTitle = document.getElementById('hairTitle');
  const hairReason = document.getElementById('hairReason');

  function showLoader(show) {
    loader.style.display = show ? 'flex' : 'none';
  }

  function startProgress() {
    progressBar.style.width = '5%';
    let width = 5;
    // Fake progress until server returns; accelerates then slows
    window.__progressTimer = setInterval(() => {
      width += Math.max(0.2, (100 - width) * 0.02);
      if (width > 95) width = 95;
      progressBar.style.width = width + '%';
    }, 200);
  }

  function finishProgress() {
    clearInterval(window.__progressTimer);
    progressBar.style.width = '100%';
    setTimeout(() => { progressBar.style.width = '0%'; }, 400);
  }

  async function randomHaircut() {
    startProgress();
    try {
      const res = await fetch('/api/random-haircut-gpt', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      if (!data.imageUrl) throw new Error('No image returned');
      mainImage.src = data.imageUrl;
      if (data.hairstyle) hairTitle.textContent = `Frisur: ${data.hairstyle}`;
      if (data.reason) hairReason.textContent = data.reason;
    } catch (err) {
      alert('Fehler: ' + err.message);
    } finally {
      finishProgress();
    }
  }

  randomBtn.addEventListener('click', randomHaircut);
});


