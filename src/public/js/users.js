document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.member-status').forEach((select) => {
    select.addEventListener('change', async () => {
      const row = select.closest('[data-member-id]');
      if (!row) return;
      select.disabled = true;
      try {
        await axios.post('/admin/user/edit', {
          _id: row.dataset.memberId,
          memberStatus: select.value,
        });
      } catch (error) {
        window.alert('Could not update this member status. Please try again.');
        window.location.reload();
      } finally {
        select.disabled = false;
      }
    });
  });
});
