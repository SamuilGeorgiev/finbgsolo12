// Documents module: upload, client-side OCR (Tesseract.js), parse, and review
(function(){
  class DocumentsManager {
    constructor() {
      this.state = {
        uploading: false,
        ocrRunning: false,
        file: null,
        imageUrl: null,
        ocrText: '',
        ocrProvider: null,
        extraction: null,
        error: null,
        structured: null,
      };
    }

    render(container) {
      container.innerHTML = [
        '<section class="py-6">',
        '  <h1 class="text-2xl font-semibold mb-4">Документи</h1>',
        '  <div class="grid md:grid-cols-2 gap-6">',
        '    <div class="space-y-4">',
        '      <label class="block">',
        '        <span class="text-sm text-gray-300">Качи документ (PDF/JPG/PNG)</span>',
        '        <input id="doc-file-input" type="file" accept="image/*,application/pdf" class="mt-1 block w-full text-sm" />',
        '      </label>',
        '      <div class="flex gap-2">',
        '        <button id="doc-ocr-btn" class="px-3 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50">OCR / Разпознаване</button>',
        '        <button id="doc-upload-btn" class="px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50">Запази извлечението</button>',
        '      </div>',
        '      <div id="doc-error" class="text-red-400 text-sm"></div>',
        '      <div class="border border-slate-700 rounded p-3 min-h-[220px] bg-slate-900">',
        '        <div class="text-xs text-slate-400 mb-2">Преглед</div>',
        '        <div id="doc-preview" class="flex items-start gap-3">',
        '          <div class="w-40 min-h-40 bg-slate-800 rounded flex items-center justify-center text-slate-500">Няма изображение</div>',
        '        </div>',
        '      </div>',
        '    </div>',
        '    <div class="space-y-4">',
        '      <div class="border border-slate-700 rounded p-3 bg-slate-900">',
        '        <div class="flex items-center justify-between mb-2">',
        '          <div class="text-xs text-slate-400">Разпознат текст (OCR)</div>',
        '          <div id="doc-ocr-provider" class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">—</div>',
        '        </div>',
        '        <pre id="doc-ocr-text" class="whitespace-pre-wrap text-xs text-slate-200 max-h-64 overflow-auto"></pre>',
        '      </div>',
        '      <div class="border border-slate-700 rounded p-3 bg-slate-900">',
        '        <div class="text-xs text-slate-400 mb-2">Извлечени полета</div>',
        '        <div id="doc-fields" class="text-sm text-slate-200">Няма данни</div>',
        '        <div id="doc-structured" class="text-xs text-slate-300 mt-3"></div>',
        '      </div>',
        '    </div>',
        '  </div>',
        '</section>'
      ].join('\n');

      this.bind(container);
      this.updateButtons(container);
    }

    bind(container) {
      const fileInput = container.querySelector('#doc-file-input');
      fileInput.addEventListener('change', (e) => this.onFileSelected(e));

      const ocrBtn = container.querySelector('#doc-ocr-btn');
      ocrBtn.addEventListener('click', () => this.runOcr(container));

      const uploadBtn = container.querySelector('#doc-upload-btn');
      uploadBtn.addEventListener('click', () => this.saveToCloud(container));
    }

    updateButtons(container) {
      const { file, ocrRunning, uploading } = this.state;
      const ocrBtn = container.querySelector('#doc-ocr-btn');
      const uploadBtn = container.querySelector('#doc-upload-btn');
      if (ocrBtn) ocrBtn.disabled = !file || ocrRunning;
      if (uploadBtn) uploadBtn.disabled = !file || uploading;
    }

    setError(container, msg) {
      const el = container.querySelector('#doc-error');
      if (el) el.textContent = msg || '';
    }

    onFileSelected(e) {
      const file = e.target.files && e.target.files[0];
      this.state.file = file || null;
      this.state.ocrText = '';
      this.state.ocrProvider = null;
      this.state.extraction = null;
      this.state.error = null;
      this.state.structured = null;

      const preview = document.getElementById('doc-preview');
      if (preview) {
        if (file && file.type.startsWith('image/')) {
          const url = URL.createObjectURL(file);
          this.state.imageUrl = url;
          preview.innerHTML = '<img src="' + url + '" class="max-w-full max-h-60 rounded border border-slate-700" />';
        } else {
          this.state.imageUrl = null;
          preview.innerHTML = '<div class="w-40 min-h-40 bg-slate-800 rounded flex items-center justify-center text-slate-500">' + (file ? 'Файл избран' : 'Няма изображение') + '</div>';
        }
      }
      const ocrTextEl = document.getElementById('doc-ocr-text');
      if (ocrTextEl) ocrTextEl.textContent = '';
      const provEl = document.getElementById('doc-ocr-provider');
      if (provEl) provEl.textContent = '—';
      const fieldsEl = document.getElementById('doc-fields');
      if (fieldsEl) fieldsEl.innerHTML = 'Няма данни';
      const structEl = document.getElementById('doc-structured');
      if (structEl) structEl.innerHTML = '';

      const container = document.getElementById('route-container');
      this.updateButtons(container);
    }

    async runOcr(container) {
      this.setError(container, '');
      const { file } = this.state;
      if (!file) {
        this.setError(container, 'Моля, изберете файл.');
        return;
      }

      // 1) Опит с Azure OCR през Supabase Edge Function
      const canUseAzure = !!(window.supabaseApi && window.supabaseApi.client && window.supabaseApi.runAzureOcrBase64);
      if (canUseAzure) {
        try {
          this.state.ocrRunning = true;
          this.updateButtons(container);
          const res = await window.supabaseApi.runAzureOcrBase64(file);
          const text = (res && res.text) || '';
          this.state.ocrText = text;
          this.state.ocrProvider = 'Azure';
          this.state.structured = res && res.structured ? res.structured : null;
          const ocrTextEl = container.querySelector('#doc-ocr-text');
          if (ocrTextEl) ocrTextEl.textContent = text.trim();
          const provEl = container.querySelector('#doc-ocr-provider');
          if (provEl) provEl.textContent = 'Azure';
          if (this.state.structured) {
            const mapped = this.mapAzureInvoice(this.state.structured);
            this.state.extraction = mapped;
            this.renderFields(container, mapped);
            this.renderStructured(container, this.state.structured);
          } else {
            const extraction = this.parseFields(text);
            this.state.extraction = extraction;
            this.renderFields(container, extraction);
          }
          this.state.ocrRunning = false;
          this.updateButtons(container);
          return;
        } catch (e) {
          console.warn('Azure OCR failed, trying Google Vision next:', e);
        } finally {
          this.state.ocrRunning = false;
          this.updateButtons(container);
        }
      }

      // 2) Опит с Google Vision през Supabase Edge Function
      const canUseVision = !!(window.supabaseApi && window.supabaseApi.client && window.supabaseApi.runVisionOcrBase64);
      if (canUseVision) {
        try {
          this.state.ocrRunning = true;
          this.updateButtons(container);
          const res = await window.supabaseApi.runVisionOcrBase64(file);
          const text = (res && res.text) || '';
          this.state.ocrText = text;
          this.state.ocrProvider = 'Google Vision';
          const ocrTextEl = container.querySelector('#doc-ocr-text');
          if (ocrTextEl) ocrTextEl.textContent = text.trim();
          const provEl = container.querySelector('#doc-ocr-provider');
          if (provEl) provEl.textContent = 'Google Vision';
          const extraction = this.parseFields(text);
          this.state.extraction = extraction;
          this.renderFields(container, extraction);
          this.state.ocrRunning = false;
          this.updateButtons(container);
          return;
        } catch (e) {
          console.warn('Vision OCR failed, falling back to Tesseract if available:', e);
        } finally {
          this.state.ocrRunning = false;
          this.updateButtons(container);
        }
      }

      // 3) Резервен вариант: Tesseract.js (клиентски)
      if (!window.Tesseract) {
        this.setError(container, 'Няма наличен OCR (Azure/Vision/Tesseract).');
        return;
      }
      try {
        this.state.ocrRunning = true;
        this.updateButtons(container);
        const worker = await window.Tesseract.createWorker();
        await worker.loadLanguage('eng');
        await worker.initialize('eng');
        const { data } = await worker.recognize(file);
        await worker.terminate();
        const text = (data && data.text) || '';
        this.state.ocrText = text;
        this.state.ocrProvider = 'Tesseract';
        const ocrTextEl = container.querySelector('#doc-ocr-text');
        if (ocrTextEl) ocrTextEl.textContent = text.trim();
        const provEl = container.querySelector('#doc-ocr-provider');
        if (provEl) provEl.textContent = 'Tesseract';
        const extraction = this.parseFields(text);
        this.state.extraction = extraction;
        this.renderFields(container, extraction);
      } catch (e) {
        console.error(e);
        this.setError(container, 'OCR грешка: ' + (e.message || e));
      } finally {
        this.state.ocrRunning = false;
        this.updateButtons(container);
      }
    }

    parseFields(text) {
      // Very simple heuristics; replace with provider-normalized JSON when using managed OCR
      const lines = (text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const full = lines.join(' ');

      const currencyMatch = full.match(/\b(BGN|EUR|USD|лв\.?|€|\$)\b/i);
      const currency = currencyMatch ? currencyMatch[1].toUpperCase().replace('ЛВ', 'BGN').replace('€','EUR').replace('$','USD') : null;

      const dateMatch = full.match(/(\d{2}[\.\/-]\d{2}[\.\/-]\d{2,4}|\d{4}[\.\/-]\d{2}[\.\/-]\d{2})/);
      const date = dateMatch ? dateMatch[1] : null;

      const totalMatch = full.match(/\b(TOTAL|ИТОГ|ОБЩО)\s*[:\-]?\s*([0-9]+[\.,][0-9]{2})/i) || full.match(/\b([0-9]+[\.,][0-9]{2})\s*(BGN|EUR|USD|лв\.?|€|\$)\b/i);
      const total = totalMatch ? (totalMatch[2] || totalMatch[1]) : null;

      const taxMatch = full.match(/\b(VAT|ДДС|TAX)\s*[:\-]?\s*([0-9]+[\.,][0-9]{2})/i);
      const tax = taxMatch ? taxMatch[2] : null;

      // Vendor heuristic: first non-empty line that seems like a name (uppercase words)
      let vendor = null;
      for (let i = 0; i < Math.min(5, lines.length); i++) {
        const s = lines[i];
        if (/^[A-ZА-Я0-9][A-ZА-Я0-9\-\s\.&,'"]{3,}$/.test(s) && !/invoice|receipt|фактура|касова|номер/i.test(s)) {
          vendor = s;
          break;
        }
      }

      // Extremely basic line item detection: lines like "desc qty x price = amount"
      const items = [];
      lines.forEach((ln) => {
        const m = ln.match(/^(.+?)\s+(\d+[\.,]?\d*)\s*[x×]\s*(\d+[\.,]?\d*)\s*[=]\s*(\d+[\.,]?\d*)/i);
        if (m) {
          items.push({
            description: m[1].trim(),
            quantity: parseFloat(m[2].replace(',', '.')),
            unit_price: parseFloat(m[3].replace(',', '.')),
            amount: parseFloat(m[4].replace(',', '.')),
          });
        }
      });

      return {
        vendor,
        date,
        total: total ? parseFloat(String(total).replace(',', '.')) : null,
        tax: tax ? parseFloat(String(tax).replace(',', '.')) : null,
        currency: currency || null,
        items,
        raw_text: text,
      };
    }

    // Map Azure Form Recognizer invoice analyzeResult to our extraction shape
    mapAzureInvoice(ar) {
      try {
        const doc = ar && Array.isArray(ar.documents) ? ar.documents[0] : null;
        const f = doc && doc.fields ? doc.fields : {};
        const get = (obj) => {
          if (!obj) return null;
          const v = obj.value ?? obj.content ?? obj.text ?? null;
          return typeof v === 'object' ? JSON.stringify(v) : v;
        };
        const itemsArr = [];
        const srcItems = (f.Items && (Array.isArray(f.Items.valueArray) ? f.Items.valueArray : (Array.isArray(f.Items.value) ? f.Items.value : []))) || [];
        for (const it of srcItems) {
          const o = it && (it.valueObject || it) || {};
          itemsArr.push({
            description: get(o.Description || o.ItemDescription) || '',
            quantity: parseFloat(String(get(o.Quantity || o.Qty) || '').replace(',', '.')) || null,
            unit_price: parseFloat(String(get(o.UnitPrice || o.Price || o.UnitCost) || '').replace(',', '.')) || null,
            amount: parseFloat(String(get(o.Amount || o.LineTotal || o.Total) || '').replace(',', '.')) || null,
          });
        }
        const totalVal = get(f.InvoiceTotal || f.Total);
        const taxVal = get(f.TotalTax || f.Tax);
        return {
          vendor: get(f.VendorName || f.Supplier || f.SupplierName) || null,
          date: get(f.InvoiceDate) || null,
          total: totalVal != null && totalVal !== '' ? parseFloat(String(totalVal).replace(',', '.')) : null,
          tax: taxVal != null && taxVal !== '' ? parseFloat(String(taxVal).replace(',', '.')) : null,
          currency: get(f.Currency) || get(f.InvoiceTotalCurrency || f.TotalCurrency) || null,
          items: itemsArr,
          raw_text: (ar && typeof ar.content === 'string') ? ar.content : (this.state.ocrText || ''),
        };
      } catch (_) {
        return { items: [], raw_text: this.state.ocrText || '' };
      }
    }

    renderFields(container, data) {
      const el = container.querySelector('#doc-fields');
      if (!el) return;
      if (!data) { el.textContent = 'Няма данни'; return; }
      const itemsHtml = (data.items || []).map((it, i) => (
        '<div class="flex justify-between text-xs border-b border-slate-800 py-1">' +
        '<div>' + (i+1) + '. ' + this.escape(it.description) + '</div>' +
        '<div class="text-slate-400">' + it.quantity + ' x ' + it.unit_price + ' = ' + it.amount + '</div>' +
        '</div>'
      )).join('');
      el.innerHTML = [
        '<div class="grid grid-cols-2 gap-3 text-sm">',
        '  <div><span class="text-slate-400">Доставчик:</span> ' + this.escape(data.vendor || '-') + '</div>',
        '  <div><span class="text-slate-400">Дата:</span> ' + this.escape(data.date || '-') + '</div>',
        '  <div><span class="text-slate-400">Валута:</span> ' + this.escape(data.currency || '-') + '</div>',
        '  <div><span class="text-slate-400">Общо:</span> ' + (data.total ?? '-') + '</div>',
        '  <div><span class="text-slate-400">ДДС:</span> ' + (data.tax ?? '-') + '</div>',
        '</div>',
        '<div class="mt-3">',
        '  <div class="text-xs text-slate-400 mb-1">Редове</div>',
        itemsHtml || '<div class="text-xs text-slate-500">—</div>',
        '</div>'
      ].join('\n');
    }

    renderStructured(container, ar) {
      const el = container.querySelector('#doc-structured');
      if (!el) return;
      if (!ar) { el.innerHTML = ''; return; }
      try {
        const doc = ar.documents && ar.documents[0];
        if (!doc || !doc.fields) { el.innerHTML = ''; return; }
        const rows = Object.entries(doc.fields).map(([k, v]) => {
          const val = (v && (v.value ?? v.content ?? v.text)) ?? '';
          const conf = typeof v?.confidence === 'number' ? ` (${(v.confidence*100).toFixed(1)}%)` : '';
          const display = (typeof val === 'object') ? JSON.stringify(val) : String(val);
          return `<tr><th class="text-left px-2 py-1">${k}</th><td class="px-2 py-1">${this.escape(display)}</td><td class="px-2 py-1 text-slate-500">${conf}</td></tr>`;
        }).join('');
        el.innerHTML = `<div class="mt-2"><div class="text-xs text-slate-400 mb-1">Azure полета</div><table class="w-full border-collapse text-[11px]"><tbody>${rows}</tbody></table></div>`;
      } catch (_) {
        el.innerHTML = '';
      }
    }

    escape(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
    }

    async saveToCloud(container) {
      this.setError(container, '');
      const { file, extraction, structured, ocrProvider } = this.state;
      if (!file) { this.setError(container, 'Няма избран файл.'); return; }
      if (!window.supabaseApi || !window.supabaseApi.client) {
        this.setError(container, 'Supabase не е конфигуриран.');
        return;
      }
      try {
        this.state.uploading = true;
        this.updateButtons(container);
        // Save only the extraction (no file upload)
        const payload = structured ? { structured, extraction } : (extraction || null);
        if (!payload) { this.setError(container, 'Няма извлечение за запис.'); return; }
        await window.supabaseApi.saveExtractionOnly(payload, { provider: ocrProvider || 'Azure', confidence: null });
        this.setError(container, '✅ Извлечението е запазено (без качване на файла).');
      } catch (e) {
        console.error(e);
        this.setError(container, 'Грешка при запис: ' + (e.message || e));
      } finally {
        this.state.uploading = false;
        this.updateButtons(container);
      }
    }
  }

  window.DocumentsManager = DocumentsManager;
})();
