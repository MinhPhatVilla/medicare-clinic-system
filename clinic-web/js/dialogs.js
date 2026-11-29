/* Native <dialog> modals for forms, dynamic CLS indicators, confirmations, detail views & 42-col thermal printing. */
import { escapeHtml, icon, renderQrElements } from './ui.js';

function createIcons(root) {
  if (typeof window !== 'undefined' && window.lucide) {
    window.lucide.createIcons({ root });
  }
}

function renderDialogField(field) {
  const id = `dialog-${field.name}`;
  const attrs = [
    `id="${escapeHtml(id)}"`,
    `name="${escapeHtml(field.name)}"`,
    'class="form-input"',
    field.required ? 'required' : '',
    field.readonly ? 'readonly' : '',
    field.disabled ? 'disabled' : '',
    field.min !== undefined ? `min="${escapeHtml(field.min)}"` : '',
    field.max !== undefined ? `max="${escapeHtml(field.max)}"` : '',
    field.minlength !== undefined ? `minlength="${escapeHtml(field.minlength)}"` : '',
    field.maxlength !== undefined ? `maxlength="${escapeHtml(field.maxlength)}"` : '',
    field.step !== undefined ? `step="${escapeHtml(field.step)}"` : '',
    field.pattern ? `pattern="${escapeHtml(field.pattern)}"` : '',
    field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '',
  ]
    .filter(Boolean)
    .join(' ');

  let control;
  if (field.options) {
    control = `<select ${attrs}>${field.options
      .map(
        option =>
          `<option value="${escapeHtml(option.value)}" ${String(option.value) === String(field.value ?? '') ? 'selected' : ''}>${escapeHtml(option.label)}</option>`,
      )
      .join('')}</select><p class="selected-option-detail" aria-hidden="true"></p>`;
  } else if (field.type === 'textarea') {
    control = `<textarea ${attrs} rows="${field.rows || 3}">${escapeHtml(field.value ?? '')}</textarea>`;
  } else {
    control = `<input ${attrs} type="${escapeHtml(field.type || 'text')}" value="${escapeHtml(field.value ?? '')}">`;
  }

  return /* HTML */ `<div class="field ${field.compact ? 'compact-field' : ''}">
    <label for="${escapeHtml(id)}">${escapeHtml(field.label)}</label>
    ${control}
    ${field.hint ? `<small class="muted">${escapeHtml(field.hint)}</small>` : ''}
  </div>`;
}

function renderIndicatorRowHtml(ind = {}) {
  return /* HTML */ `<div class="indicator-editor-row" data-indicator-row>
    <input
      type="text"
      class="form-input"
      data-ind-field="name"
      placeholder="Tên chỉ số (VD: WBC)"
      value="${escapeHtml(ind.name || '')}"
      required
    />
    <input
      type="text"
      class="form-input"
      data-ind-field="value"
      placeholder="Giá trị"
      value="${escapeHtml(ind.value ?? '')}"
      required
    />
    <input
      type="text"
      class="form-input"
      data-ind-field="unit"
      placeholder="Đơn vị"
      value="${escapeHtml(ind.unit || '')}"
    />
    <input
      type="text"
      class="form-input"
      data-ind-field="normalRange"
      placeholder="Tham chiếu"
      value="${escapeHtml(ind.normalRange || '')}"
    />
    <label class="row small" style="gap:6px;white-space:nowrap;">
      <input type="checkbox" data-ind-field="isAbnormal" ${ind.isAbnormal ? 'checked' : ''} />
      <span>Bất thường</span>
    </label>
    <button type="button" class="icon-btn" data-remove-indicator aria-label="Xóa chỉ số" title="Xóa chỉ số">
      ${icon('trash-2')}
    </button>
  </div>`;
}

let dialogSeq = 0;

export function requestForm({
  title,
  description = '',
  fields = [],
  customHtml = '',
  dynamicIndicators = null,
  confirmLabel = 'Lưu',
  danger = false,
  size = '',
  onMount = null,
  onSubmit = null,
}) {
  const previous = document.activeElement;
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialogSeq += 1;
    const titleId = `dialog-title-${Date.now()}-${dialogSeq}`;
    dialog.className = `form-dialog ${size === 'lg' ? 'detail-dialog' : ''}`;
    dialog.setAttribute('aria-labelledby', titleId);

    const indicatorSectionHtml = dynamicIndicators
      ? `<div class="field">
          <div class="section-heading wrap" style="margin-bottom:8px;">
            <label>Chỉ số xét nghiệm / đo lường chi tiết</label>
            <button type="button" class="btn btn-secondary small" data-add-indicator>
              ${icon('plus')}<span>Thêm chỉ số</span>
            </button>
          </div>
          <div class="indicator-editor-list" data-indicators-container>
            ${(dynamicIndicators.length ? dynamicIndicators : [{}]).map(renderIndicatorRowHtml).join('')}
          </div>
        </div>`
      : '';

    dialog.innerHTML = /* HTML */ `<form method="dialog">
      <header class="dialog-header">
        <div>
          <h2 id="${titleId}">${escapeHtml(title)}</h2>
          ${description ? `<p class="muted small">${escapeHtml(description)}</p>` : ''}
        </div>
        <button type="button" class="icon-btn" aria-label="Đóng" data-dismiss>${icon('x')}</button>
      </header>
      <div class="dialog-body ${!fields.length && !customHtml && !dynamicIndicators ? 'dialog-confirm' : ''}">
        ${customHtml}
        ${fields.map(renderDialogField).join('')}
        ${indicatorSectionHtml}
        <p class="alert alert-danger field" data-dialog-error hidden role="alert" style="margin:0;"></p>
      </div>
      <footer class="dialog-actions">
        <button type="button" class="btn btn-secondary" data-dismiss>Hủy</button>
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-dialog-submit>
          ${icon(danger ? 'trash-2' : 'check')}<span>${escapeHtml(confirmLabel)}</span>
        </button>
      </footer>
    </form>`;

    let result = null;
    const form = dialog.querySelector('form');
    const errorEl = dialog.querySelector('[data-dialog-error]');
    const submitBtn = dialog.querySelector('[data-dialog-submit]');

    dialog.querySelectorAll('input, textarea').forEach(input =>
      input.addEventListener('input', () => {
        input.dataset.edited = 'true';
      }),
    );

    fields
      .filter(field => field.options)
      .forEach(field => {
        const select = dialog.querySelector(`[name="${field.name}"]`);
        if (!select) return;
        const detail = select.parentElement.querySelector('.selected-option-detail');
        const update = () => {
          if (detail) detail.textContent = select.selectedOptions[0]?.textContent || '';
          field.onChange?.(select.value, form);
        };
        select.addEventListener('change', update);
        update();
      });

    if (dynamicIndicators) {
      const container = dialog.querySelector('[data-indicators-container]');
      dialog.querySelector('[data-add-indicator]')?.addEventListener('click', () => {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = renderIndicatorRowHtml({});
        const row = wrapper.firstElementChild;
        container?.appendChild(row);
        createIcons(row);
        row.querySelector('[data-ind-field="name"]')?.focus();
      });
      container?.addEventListener('click', event => {
        const removeBtn = event.target.closest('[data-remove-indicator]');
        if (!removeBtn) return;
        removeBtn.closest('[data-indicator-row]')?.remove();
      });
    }

    dialog.querySelectorAll('[data-dismiss]').forEach(el => el.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        ) {
          dialog.close();
        }
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
      }
      const data = Object.fromEntries(new FormData(form));
      if (dynamicIndicators) {
        const rows = Array.from(dialog.querySelectorAll('[data-indicator-row]'));
        data.indicators = rows
          .map(row => ({
            name: row.querySelector('[data-ind-field="name"]')?.value.trim() || '',
            value: row.querySelector('[data-ind-field="value"]')?.value.trim() || '',
            unit: row.querySelector('[data-ind-field="unit"]')?.value.trim() || '',
            normalRange: row.querySelector('[data-ind-field="normalRange"]')?.value.trim() || '',
            isAbnormal: Boolean(row.querySelector('[data-ind-field="isAbnormal"]')?.checked),
          }))
          .filter(item => item.name && item.value !== '');
      }

      if (onSubmit) {
        if (submitBtn) submitBtn.disabled = true;
        try {
          const outcome = await onSubmit(data, form, errorEl);
          if (outcome === false) {
            if (submitBtn) submitBtn.disabled = false;
            return;
          }
          result = outcome === undefined ? data : outcome;
          dialog.close();
        } catch (err) {
          if (errorEl) {
            errorEl.textContent = err?.message || 'Thao tác chưa thành công. Vui lòng thử lại.';
            errorEl.hidden = false;
          }
          if (submitBtn) submitBtn.disabled = false;
        }
      } else {
        result = data;
        dialog.close();
      }
    });

    dialog.addEventListener(
      'close',
      () => {
        dialog.remove();
        if (previous?.isConnected) previous.focus({ preventScroll: true });
        resolve(result);
      },
      { once: true },
    );

    document.body.appendChild(dialog);
    createIcons(dialog);
    onMount?.(dialog, form, errorEl);
    dialog.showModal();
    (dialog.querySelector('input, select, textarea') || dialog.querySelector('[data-dismiss]'))?.focus();
  });
}

export function confirmAction(title, description, confirmLabel = 'Xác nhận') {
  return requestForm({ title, description, confirmLabel, danger: true }).then(Boolean);
}

export function openDetailDialog({ title, subtitle = '', bodyHtml = '', footerHtml = '', size = 'lg', onMount = null }) {
  const previous = document.activeElement;
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    const titleId = `detail-title-${Date.now()}`;
    dialog.className = `form-dialog ${size === 'lg' ? 'detail-dialog' : ''}`;
    dialog.setAttribute('aria-labelledby', titleId);

    dialog.innerHTML = /* HTML */ `<div style="display:flex;flex-direction:column;max-height:calc(100dvh - 42px);">
      <header class="dialog-header">
        <div>
          <h2 id="${titleId}">${escapeHtml(title)}</h2>
          ${subtitle ? `<p class="muted small">${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <button type="button" class="icon-btn" aria-label="Đóng" data-dismiss>${icon('x')}</button>
      </header>
      <div class="detail-dialog-body">${bodyHtml}</div>
      <footer class="dialog-actions">
        ${footerHtml}
        <button type="button" class="btn btn-secondary" data-dismiss>Đóng</button>
      </footer>
    </div>`;

    dialog.querySelectorAll('[data-dismiss]').forEach(el => el.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        ) {
          dialog.close();
        }
      }
    });
    dialog.addEventListener(
      'close',
      () => {
        dialog.remove();
        if (previous?.isConnected) previous.focus({ preventScroll: true });
        resolve();
      },
      { once: true },
    );

    document.body.appendChild(dialog);
    createIcons(dialog);
    renderQrElements(dialog);
    onMount?.(dialog);
    dialog.showModal();
    dialog.querySelector('[data-dismiss]')?.focus();
  });
}

export function printThermalContent(text) {
  let target = document.getElementById('thermalPrintTarget');
  if (!target) {
    target = document.createElement('pre');
    target.id = 'thermalPrintTarget';
    target.className = 'thermal-print-target';
    document.body.appendChild(target);
  }
  target.textContent = text;
  document.body.classList.add('printing-thermal');
  const cleanup = () => {
    document.body.classList.remove('printing-thermal');
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}
