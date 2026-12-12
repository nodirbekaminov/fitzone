document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.getElementById('member-dialog');
  const openDialogButton = document.getElementById('open-member-dialog');
  const memberSearch = document.getElementById('member-search');
  const table = document.getElementById('members-table');
  const searchEmptyRow = document.getElementById('member-search-empty');
  const createForm = dialog?.querySelector('.member-create-form');
  const createButton = createForm?.querySelector('[type="submit"]');
  if (dialog) dialog.hidden = true;
  const closeMemberDialog = () => {
    if (!dialog) return;
    dialog.hidden = true;
    document.body.classList.remove('member-dialog-open');
    openDialogButton?.focus();
  };

  openDialogButton?.addEventListener('click', () => {
    if (!dialog) return;
    dialog.hidden = false;
    document.body.classList.add('member-dialog-open');
    dialog.querySelector('#new-member-name')?.focus();
  });

  dialog?.querySelectorAll('[data-close-member-dialog]').forEach((button) => {
    button.addEventListener('click', closeMemberDialog);
  });

  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) closeMemberDialog();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dialog && !dialog.hidden) closeMemberDialog();
  });

  const passwordInput = dialog?.querySelector('#new-member-password');
  const passwordToggle = dialog?.querySelector('[data-toggle-member-password]');
  passwordToggle?.addEventListener('click', () => {
    const reveal = passwordInput.type === 'password';
    passwordInput.type = reveal ? 'text' : 'password';
    passwordToggle.setAttribute('aria-pressed', String(reveal));
    passwordToggle.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    passwordToggle.innerHTML = `<i class="fas fa-eye${reveal ? '-slash' : ''}" aria-hidden="true"></i>`;
  });

  createForm?.addEventListener('submit', () => {
    if (createButton) {
      createButton.disabled = true;
      createButton.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Creating...';
    }
  });

  memberSearch?.addEventListener('input', () => {
    const query = memberSearch.value.trim().toLocaleLowerCase();
    const rows = Array.from(table?.querySelectorAll('tbody tr[data-member-id]') || []);
    let visibleCount = 0;

    rows.forEach((row) => {
      const matches = row.textContent.toLocaleLowerCase().includes(query);
      row.hidden = !matches;
      if (matches) {
        visibleCount += 1;
        const numberCell = row.querySelector('.member-row-number');
        if (numberCell) numberCell.textContent = String(visibleCount);
      }
    });

    if (searchEmptyRow) searchEmptyRow.hidden = rows.length === 0 || query.length === 0 || visibleCount > 0;
  });

  document.getElementById('export-members')?.addEventListener('click', () => {
    const rows = Array.from(table?.querySelectorAll('tbody tr[data-member-id]:not([hidden])') || []);
    const delimiter = ';';
    const escapeCsv = (value) => {
      let text = String(value ?? '');
      if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const lines = [
      `sep=${delimiter}`,
      ['No', 'Username', 'Phone', 'Status'].map(escapeCsv).join(delimiter),
      ...rows.map((row, index) => {
        const cells = row.querySelectorAll('td');
        return [index + 1, cells[1]?.innerText.trim(), cells[2]?.innerText.trim(), row.querySelector('.member-status')?.value]
          .map(escapeCsv)
          .join(delimiter);
      }),
    ];
    const file = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'fitzone-members.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
  });

  document.querySelectorAll('.member-status').forEach((select) => {
    select.dataset.savedStatus = select.value;
    select.addEventListener('change', async () => {
      const row = select.closest('[data-member-id]');
      if (!row) return;
      select.disabled = true;
      const previousStatus = select.dataset.savedStatus;
      try {
        await axios.post('/admin/user/edit', {
          _id: row.dataset.memberId,
          memberStatus: select.value,
        });
        select.dataset.savedStatus = select.value;
      } catch (error) {
        select.value = previousStatus;
        window.alert('Could not update this member status. Please try again.');
        window.location.reload();
      } finally {
        select.disabled = false;
      }
    });
  });
});
