console.log('Basic frontend javascript file');

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('img[data-fallback]').forEach((image) => {
    image.addEventListener('error', () => {
      const fallbackUrl = new URL(image.dataset.fallback, window.location.origin).href;
      if (image.src !== fallbackUrl) image.src = image.dataset.fallback;
    }, { once: true });
  });
});
