document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.dish-container');
  const openButton = document.querySelector('#process-btn');
  const cancelButton = document.querySelector('#cancel-btn');
  const productCategory = form?.querySelector('.product-collection');
  const volumeFrame = form?.querySelector('#product-volume');
  const volumeSelect = volumeFrame?.querySelector('.product-volume');
  const volumeCategories = new Set(['SUPPLEMENT', 'PROTEIN', 'VITAMIN']);

  const updateVolumeVisibility = () => {
    if (!productCategory || !volumeFrame || !volumeSelect) return;
    const showVolume = volumeCategories.has(productCategory.value);
    volumeFrame.hidden = !showVolume;
    volumeSelect.disabled = !showVolume;

    if (!showVolume) {
      volumeSelect.value = '';
    } else if (!volumeSelect.value) {
      volumeSelect.value = '1';
    }
  };

  updateVolumeVisibility();
  productCategory?.addEventListener('change', updateVolumeVisibility);
  form?.addEventListener('reset', () =>
    requestAnimationFrame(updateVolumeVisibility)
  );

  if (form && openButton && cancelButton) {
    form.hidden = true;
    openButton.addEventListener('click', () => {
      form.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      form
        .querySelector('[name="productName"]')
        ?.focus({ preventScroll: true });
    });
    cancelButton.addEventListener('click', () => {
      form.reset();
      form.hidden = true;
      openButton.focus();
    });
  }

  document
    .querySelectorAll('.upload-img-box input[type="file"]')
    .forEach((input) => {
      input.addEventListener('change', () => {
        const file = input.files?.[0];
        const preview = input.parentElement?.querySelector('img');
        if (!file || !preview) return;
        preview.src = URL.createObjectURL(file);
        preview.alt = file.name;
        preview.classList.add('has-preview');
      });
    });

  document.querySelectorAll('select.product-status').forEach((select) => {
    select.addEventListener('change', async () => {
      select.disabled = true;
      try {
        await axios.post(`/admin/product/${select.dataset.id}`, {
          productStatus: select.value,
        });
      } catch (error) {
        window.alert('Could not update this product status. Please try again.');
        window.location.reload();
      } finally {
        select.disabled = false;
      }
    });
  });
});
