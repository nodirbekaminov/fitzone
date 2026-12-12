document.addEventListener('DOMContentLoaded', () => {
  const imageInput = document.getElementById('memberImage');
  const imagePreview = document.getElementById('profile-image-preview');
  const imageName = document.getElementById('profile-image-name');
  const form = document.querySelector('.profile-form');
  const saveButton = form?.querySelector('.profile-save-button');

  imageInput?.addEventListener('change', () => {
    const file = imageInput.files?.[0];
    if (!file) {
      imageName.textContent = 'No new photo selected';
      return;
    }

    imageName.textContent = file.name;
    if (imagePreview && file.type.startsWith('image/')) {
      imagePreview.src = URL.createObjectURL(file);
    }
  });

  form?.addEventListener('submit', () => {
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Saving...';
    }
  });
});
