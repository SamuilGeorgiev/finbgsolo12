// Enhanced OCR module with Azure Form Recognizer integration
(function(){
  class EnhancedOcrManager {
    constructor() {
      this.state = {
        processing: false,
        file: null,
        imageUrl: null,
        ocrText: '',
        structured: null,
        extraction: null,
        error: null,
        lastFileName: 'extracted'
      };

      // Google Cloud Vision configuration via Supabase function
      this.visionConfig = {
        supabaseFunctionUrl: '/functions/v1/vision-ocr'
      };
    }

    render(container) {
      container.innerHTML = [
        '<section class="py-6">',
        '  <h1 class="text-2xl font-semibold mb-4">Enhanced OCR - Google Cloud Vision</h1>',
        '  <div class="enhanced-ocr-grid">',
        '    <div class="space-y-4">',
        '      <label class="block">',
        '        <span class="text-sm text-gray-300">Upload Invoice (PDF/JPG/PNG)</span>',
        '        <input id="enhanced-file-input" type="file" accept=".pdf,.png,.jpg,.jpeg" class="mt-1 block w-full text-sm input" />',
        '      </label>',
        '      <div class="flex gap-2">',
        '        <button id="enhanced-ocr-btn" class="btn btn-primary">Extract with Google Vision</button>',
        '        <button id="enhanced-save-btn" class="btn btn-secondary">Save to Supabase</button>',
        '      </div>',
        '      <div id="enhanced-error" class="text-red-400 text-sm"></div>',
        '      <div class="enhanced-ocr-container">',
        '        <div class="text-xs text-slate-400 mb-2">Preview</div>',
        '        <div id="enhanced-preview" class="enhanced-ocr-preview">',
        '          <div class="text-slate-500">No image</div>',
        '        </div>',
        '      </div>',
        '    </div>',
        '    <div class="space-y-4">',
        '      <div class="enhanced-ocr-container">',
        '        <div class="flex items-center justify-between mb-2">',
        '          <div class="text-xs text-slate-400">Extracted Text (Google Vision)</div>',
        '        <div id="enhanced-ocr-provider" class="badge badge-info">Google Vision</div>',
        '        </div>',
        '        <pre id="enhanced-ocr-text" class="enhanced-ocr-text">No text extracted yet</pre>',
        '      </div>',
        '      <div class="enhanced-ocr-container">',
        '        <div class="text-xs text-slate-400 mb-2">Structured Fields</div>',
        '        <div id="enhanced-fields" class="enhanced-ocr-fields">No data</div>',
        '      </div>',
        '    </div>',
        '  </div>',
        '  <div class="mt-6">',
        '    <h2 class="text-xl font-semibold mb-4">Invoice Details (Structured)</h2>',
        '    <div id="enhanced-invoice-details" class="enhanced-ocr-invoice-details">',
        '      <div class="enhanced-ocr-invoice-grid">',
        '        <div><span class="text-slate-400 text-sm">Supplier:</span><div id="inv_supplier" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Customer:</span><div id="inv_customer" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Invoice ID:</span><div id="inv_invoiceId" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Invoice Date:</span><div id="inv_invoiceDate" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Due Date:</span><div id="inv_dueDate" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Purchase Order:</span><div id="inv_purchaseOrder" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Subtotal:</span><div id="inv_subtotal" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Tax:</span><div id="inv_tax" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Total:</span><div id="inv_total" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Amount Due:</span><div id="inv_amountDue" class="font-medium">—</div></div>',
        '        <div><span class="text-slate-400 text-sm">Currency:</span><div id="inv_currency" class="font-medium">—</div></div>',
        '      </div>',
        '      <div class="mb-4">',
        '        <div><span class="text-slate-400 text-sm">Billing Address:</span><div id="inv_billingAddress" class="font-medium">—</div></div>',
        '      </div>',
        '      <div class="mb-4">',
        '        <div><span class="text-slate-400 text-sm">Shipping Address:</span><div id="inv_shippingAddress" class="font-medium">—</div></div>',
        '      </div>',
        '      <div class="enhanced-ocr-line-items">',
        '        <h3 class="text-lg font-medium mb-2">Line Items</h3>',
        '        <table>',
        '          <thead>',
        '            <tr>',
        '              <th>Description</th>',
        '              <th>Qty</th>',
        '              <th>Unit Price</th>',
        '              <th>Amount</th>',
        '            </tr>',
        '          </thead>',
        '          <tbody id="inv_lineItems"></tbody>',
        '        </table>',
        '      </div>',
        '    </div>',
        '  </div>',
        '  <div class="enhanced-ocr-actions">',
        '    <button id="enhanced-copy-btn" class="btn btn-secondary">Copy Text</button>',
        '    <button id="enhanced-download-btn" class="btn btn-secondary">Download .txt</button>',
        '  </div>',
        '</section>'
      ].join('\n');

      this.bind(container);
      this.updateButtons(container);
    }

    bind(container) {
      const fileInput = container.querySelector('#enhanced-file-input');
      fileInput.addEventListener('change', (e) => this.onFileSelected(e));

      const ocrBtn = container.querySelector('#enhanced-ocr-btn');
      ocrBtn.addEventListener('click', () => this.runGoogleVisionOcr(container));

      const saveBtn = container.querySelector('#enhanced-save-btn');
      saveBtn.addEventListener('click', () => this.saveToSupabase(container));

      const copyBtn = container.querySelector('#enhanced-copy-btn');
      copyBtn.addEventListener('click', () => this.copyText());

      const downloadBtn = container.querySelector('#enhanced-download-btn');
      downloadBtn.addEventListener('click', () => this.downloadText());
    }

    updateButtons(container) {
      const { file, processing } = this.state;
      const ocrBtn = container.querySelector('#enhanced-ocr-btn');
      const saveBtn = container.querySelector('#enhanced-save-btn');
      const copyBtn = container.querySelector('#enhanced-copy-btn');
      const downloadBtn = container.querySelector('#enhanced-download-btn');
      
      if (ocrBtn) ocrBtn.disabled = !file || processing;
      if (saveBtn) saveBtn.disabled = !file || processing || !this.state.extraction;
      if (copyBtn) copyBtn.disabled = !this.state.ocrText;
      if (downloadBtn) downloadBtn.disabled = !this.state.ocrText;
    }

    setError(container, msg) {
      const el = container.querySelector('#enhanced-error');
      if (el) el.textContent = msg || '';
    }

    onFileSelected(e) {
      const file = e.target.files && e.target.files[0];
      this.state.file = file || null;
      this.state.ocrText = '';
      this.state.structured = null;
      this.state.extraction = null;
      this.state.error = null;
      this.state.lastFileName = file ? file.name.replace(/\.[^.]+$/, "") : 'extracted';

      const preview = document.getElementById('enhanced-preview');
      if (preview) {
        if (file && file.type.startsWith('image/')) {
          const url = URL.createObjectURL(file);
          this.state.imageUrl = url;
          preview.innerHTML = '<img src="' + url + '" class="max-w-full max-h-60 rounded border border-slate-700" />';
        } else if (file && file.type === 'application/pdf') {
          this.state.imageUrl = null;
          preview.innerHTML = '<div class="w-40 min-h-40 bg-slate-800 rounded flex items-center justify-center text-slate-500">PDF: ' + file.name + '</div>';
        } else {
          this.state.imageUrl = null;
          preview.innerHTML = '<div class="w-40 min-h-40 bg-slate-800 rounded flex items-center justify-center text-slate-500">' + (file ? 'File selected' : 'No file') + '</div>';
        }
      }

      const ocrTextEl = document.getElementById('enhanced-ocr-text');
      if (ocrTextEl) ocrTextEl.textContent = '';
      const fieldsEl = document.getElementById('enhanced-fields');
      if (fieldsEl) fieldsEl.innerHTML = 'No data';

      this.clearInvoiceDetails();
      const container = document.getElementById('route-container');
      this.updateButtons(container);
    }

    clearInvoiceDetails() {
      const fields = ["inv_supplier", "inv_customer", "inv_invoiceId", "inv_invoiceDate", "inv_dueDate", 
                      "inv_purchaseOrder", "inv_billingAddress", "inv_shippingAddress", "inv_subtotal", 
                      "inv_tax", "inv_total", "inv_amountDue", "inv_currency"];
      fields.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = "—";
      });
      
      const tbody = document.getElementById("inv_lineItems");
      if (tbody) tbody.innerHTML = "";
    }

    // Helper to view first bytes of the uploaded file for debugging
    bufferToHex(uint8arr) {
      return Array.from(uint8arr)
        .map(b => b.toString(16).padStart(2, "0"))
        .join(" ");
    }

    // Poll the operation URL until analysis completes
    async pollOperation(opUrl, apiKey, { intervalMs = 1500, timeoutMs = 60000 } = {}) {
      const start = Date.now();
      while (true) {
        const res = await fetch(opUrl, {
          method: "GET",
          headers: { "Ocp-Apim-Subscription-Key": apiKey }
        });
        const text = await res.text();
        let body = {};
        try { body = text ? JSON.parse(text) : {}; } catch {}
        console.log("Poll status:", res.status, body.status || "<no status>");
        if (!res.ok) {
          throw new Error(`Polling failed: ${res.status} ${res.statusText} - ${text}`);
        }
        if (body.status === "succeeded" || body.status === "failed" || body.status === "partiallySucceeded") {
          return body;
        }
        if (Date.now() - start > timeoutMs) {
          throw new Error("Polling timed out");
        }
        await new Promise(r => setTimeout(r, intervalMs));
      }
    }

    // Helper: POST to Azure analyze endpoint with buffer
    async analyzeWithAzure(buffer, contentType, useAltPath = false) {
      const baseUrl = this.azureConfig.analyzeUrl;
      const url = useAltPath ? baseUrl.replace('/formrecognizer/', '/documentintelligence/') : baseUrl;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': this.azureConfig.apiKey,
          'Content-Type': contentType || 'application/octet-stream',
          'Accept': 'application/json'
        },
        body: buffer
      });
      return res;
    }

    // Helper: parse Azure error JSON if present
    async parseAzureError(res) {
      const raw = await res.text().catch(() => '');
      try { return { json: raw ? JSON.parse(raw) : null, raw }; } catch { return { json: null, raw }; }
    }

    // Helper: convert image File/Blob to JPEG ArrayBuffer
    async convertImageFileToJpegArrayBuffer(file, quality = 0.92) {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) throw new Error('Failed to re-encode image as JPEG');
      const ab = await blob.arrayBuffer();
      return ab;
    }

    // Generate JWT for Google service account authentication
    async getGoogleAccessToken(serviceAccount) {
      const header = { alg: 'RS256', typ: 'JWT' };
      const now = Math.floor(Date.now() / 1000);
      const claimSet = {
        iss: serviceAccount.client_email,
        scope: 'https://www.googleapis.com/auth/cloud-platform',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      };

      // Base64URL encode
      const base64url = (str) => btoa(str).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

      const encodedHeader = base64url(JSON.stringify(header));
      const encodedClaimSet = base64url(JSON.stringify(claimSet));
      const unsignedToken = `${encodedHeader}.${encodedClaimSet}`;

      // Import private key
      const pem = serviceAccount.private_key;
      const pemContents = pem.replace(/-----BEGIN PRIVATE KEY-----/, '').replace(/-----END PRIVATE KEY-----/, '').replace(/\s/g, '');
      const binaryDer = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));

      const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        binaryDer,
        {
          name: 'RSASSA-PKCS1-v1_5',
          hash: 'SHA-256',
        },
        false,
        ['sign']
      );

      // Sign the token
      const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(unsignedToken));
      const encodedSignature = base64url(String.fromCharCode(...new Uint8Array(signature)));
      const jwt = `${unsignedToken}.${encodedSignature}`;

      // Exchange JWT for access token
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: jwt,
        }),
      });

      if (!tokenResponse.ok) {
        throw new Error('Failed to get access token');
      }

      const tokenData = await tokenResponse.json();
      return tokenData.access_token;
    }

    async runGoogleVisionOcr(container) {
      this.setError(container, '');
      const { file } = this.state;
      if (!file) {
        this.setError(container, 'Please select a file first!');
        return;
      }

      this.state.processing = true;
      this.updateButtons(container);

      const ocrTextEl = container.querySelector('#enhanced-ocr-text');
      if (ocrTextEl) ocrTextEl.textContent = 'Processing...';

      try {
        const isImage = file.type.startsWith('image/');
        if (!isImage) {
          throw new Error('Google Cloud Vision only supports image files (JPG, PNG, etc.)');
        }

        // Convert file to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

        // Get service account credentials from the JSON file
        const response = await fetch('annular-garage-382115-6d07e06bf58e.json');
        if (!response.ok) {
          throw new Error('Failed to load service account credentials');
        }
        const serviceAccount = await response.json();

        // Generate JWT and get access token
        const accessToken = await this.getGoogleAccessToken(serviceAccount);

        // Call Google Vision API directly
        const visionResponse = await fetch('https://vision.googleapis.com/v1/images:annotate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            requests: [{
              image: {
                content: base64
              },
              features: [{
                type: 'DOCUMENT_TEXT_DETECTION'
              }]
            }]
          })
        });

        if (!visionResponse.ok) {
          const errorData = await visionResponse.json();
          throw new Error(`Google Vision API error: ${visionResponse.status} ${visionResponse.statusText}`);
        }

        const visionData = await visionResponse.json();
        const text = visionData.responses?.[0]?.fullTextAnnotation?.text || '';

        if (!text) {
          throw new Error('No text extracted from the image.');
        }

        const trimmedText = text.trim();
        this.state.ocrText = trimmedText;
        this.state.structured = visionData;
        this.state.extraction = this.extractInvoiceDataFromText(trimmedText);

        if (ocrTextEl) ocrTextEl.textContent = trimmedText;
        this.renderFieldsSummary(container, { documents: [] });
        this.populateInvoiceDetailsFromText(trimmedText);

        this.setError(container, '✅ OCR completed successfully!');
      } catch (err) {
        console.error(err);
        this.setError(container, 'Error processing the file: ' + err.message);
        if (ocrTextEl) ocrTextEl.textContent = 'Error occurred during processing.';
      } finally {
        this.state.processing = false;
        this.updateButtons(container);
      }
    }

    renderFieldsSummary(container, ar) {
      const fieldsEl = container.querySelector('#enhanced-fields');
      if (!fieldsEl) return;
      
      const doc = ar?.documents && ar.documents[0];
      if (!doc || !doc.fields || Object.keys(doc.fields).length === 0) {
        fieldsEl.innerHTML = "<em>No invoice fields detected.</em>";
        return;
      }
      
      const rows = Object.entries(doc.fields).map(([k, v]) => {
        const val = v?.value ?? v?.content ?? "";
        const conf = typeof v?.confidence === "number" ? ` (${(v.confidence * 100).toFixed(1)}%)` : "";
        return `<tr><th style="text-align:left; padding:4px 8px;">${k}</th><td style="padding:4px 8px;">${typeof val === 'object' ? JSON.stringify(val) : String(val)}</td><td style="color:#888;">${conf}</td></tr>`;
      }).join("");
      
      fieldsEl.innerHTML = `<table style="width:100%; border-collapse:collapse;"><tbody>${rows}</tbody></table>`;
    }

    // === Structured Invoice Mapping ===
    fieldText(f) {
      if (!f) return "";
      if (typeof f === "string") return f;
      const v = f.value ?? f.content ?? f.text ?? null;
      if (!v) return "";
      if (typeof v === "object") {
        if (f.content) return f.content; // Address/content fallback
        try { return JSON.stringify(v); } catch { return String(v); }
      }
      return String(v);
    }

    normalizeItems(itemsField) {
      if (!itemsField) return [];
      const arr = Array.isArray(itemsField.valueArray)
        ? itemsField.valueArray
        : (Array.isArray(itemsField.value) ? itemsField.value : []);
      return arr.map(it => it?.valueObject || it || {});
    }

    populateInvoiceDetailsFromText(text) {
      const extraction = this.extractInvoiceDataFromText(text);

      this.setElText("inv_supplier", extraction.vendor || "—");
      this.setElText("inv_customer", extraction.customer || "—");
      this.setElText("inv_invoiceId", extraction.invoice_id || extraction.invoice_number || "—");
      this.setElText("inv_invoiceDate", extraction.date || "—");
      this.setElText("inv_dueDate", extraction.due_date || "—");
      this.setElText("inv_purchaseOrder", extraction.purchase_order || "—");
      this.setElText("inv_billingAddress", extraction.billing_address || "—");
      this.setElText("inv_shippingAddress", extraction.shipping_address || "—");
      this.setElText("inv_subtotal", extraction.subtotal ? extraction.subtotal.toString() : "—");
      this.setElText("inv_tax", extraction.tax ? extraction.tax.toString() : "—");
      this.setElText("inv_total", extraction.total ? extraction.total.toString() : "—");
      this.setElText("inv_amountDue", extraction.total ? extraction.total.toString() : "—");
      this.setElText("inv_currency", extraction.currency || "—");

      const tbody = document.getElementById("inv_lineItems");
      if (tbody) {
        if (!extraction.items || !extraction.items.length) {
          tbody.innerHTML = "";
          return;
        }
        const rows = extraction.items.map(item => {
          return `<tr>
            <td style="padding:4px 6px;">${item.description || ''}</td>
            <td style="padding:4px 6px; text-align:right;">${item.quantity || ''}</td>
            <td style="padding:4px 6px; text-align:right;">${item.unit_price || ''}</td>
            <td style="padding:4px 6px; text-align:right;">${item.amount || ''}</td>
          </tr>`;
        }).join("");
        tbody.innerHTML = rows;
      }
    }

    setElText(id, v) {
      const node = document.getElementById(id);
      if (node) node.textContent = v || "—";
    }

    // Extract invoice data from plain text using regex patterns
    extractInvoiceDataFromText(text) {
      try {
        const lines = text.split('\n').map(line => line.trim()).filter(line => line);
        const data = {
          vendor: null,
          customer: null,
          invoice_id: null,
          invoice_number: null,
          date: null,
          due_date: null,
          total: null,
          subtotal: null,
          tax: null,
          currency: null,
          purchase_order: null,
          billing_address: null,
          shipping_address: null,
          items: [],
          raw_text: text
        };

        // Common patterns for invoice fields
        const patterns = {
          invoice_id: /(?:invoice\s*(?:no\.?|number|#)\s*:?\s*)([A-Z0-9\-]+)/i,
          invoice_number: /(?:invoice\s*(?:no\.?|number|#)\s*:?\s*)([A-Z0-9\-]+)/i,
          date: /(?:date\s*:?\s*)([\d\/\-\.]+)/i,
          due_date: /(?:due\s*date\s*:?\s*)([\d\/\-\.]+)/i,
          total: /(?:total\s*:?\s*[\$€£]?)([\d,]+\.?\d*)/i,
          subtotal: /(?:subtotal\s*:?\s*[\$€£]?)([\d,]+\.?\d*)/i,
          tax: /(?:tax\s*:?\s*[\$€£]?)([\d,]+\.?\d*)/i,
          currency: /[\$€£](?=\d)/,
          vendor: /(?:from|supplier|vendor)\s*:?\s*(.+)/i,
          customer: /(?:to|customer|client|bill\s*to)\s*:?\s*(.+)/i
        };

        // Extract fields using patterns
        for (const line of lines) {
          for (const [field, pattern] of Object.entries(patterns)) {
            const match = line.match(pattern);
            if (match) {
              if (field === 'currency') {
                data.currency = match[0];
              } else if (['total', 'subtotal', 'tax'].includes(field)) {
                data[field] = parseFloat(match[1].replace(',', ''));
              } else {
                data[field] = match[1].trim();
              }
            }
          }
        }

        // Try to extract line items (basic pattern)
        const itemPattern = /^(.+?)\s+(\d+(?:\.\d+)?)\s+[\$€£]?(\d+(?:,\d+)*(?:\.\d+)?)\s+[\$€£]?(\d+(?:,\d+)*(?:\.\d+)?)$/;
        for (const line of lines) {
          const match = line.match(itemPattern);
          if (match) {
            data.items.push({
              description: match[1].trim(),
              quantity: parseFloat(match[2]),
              unit_price: parseFloat(match[3].replace(',', '')),
              amount: parseFloat(match[4].replace(',', ''))
            });
          }
        }

        return data;
      } catch (e) {
        console.warn('Error extracting invoice data from text:', e);
        return { items: [], raw_text: text };
      }
    }

    async copyText() {
      try {
        await navigator.clipboard.writeText(this.state.ocrText || "");
        const copyBtn = document.getElementById('enhanced-copy-btn');
        if (copyBtn) {
          const old = copyBtn.textContent;
          copyBtn.textContent = "Copied!";
          setTimeout(() => (copyBtn.textContent = old), 1200);
        }
      } catch (e) {
        console.error("Copy failed", e);
      }
    }

    downloadText() {
      const blob = new Blob([this.state.ocrText || ""], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${this.state.lastFileName}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    async saveToSupabase(container) {
      this.setError(container, '');
      const { extraction, structured } = this.state;
      if (!extraction) {
        this.setError(container, 'No extraction data to save.');
        return;
      }
      
      if (!window.supabaseApi || !window.supabaseApi.client) {
        this.setError(container, 'Supabase is not configured.');
        return;
      }

      try {
        // Map extracted data to invoice table structure - only use existing columns
        const invoiceData = {
          number: extraction.invoice_id || extraction.invoice_number || 'OCR-' + Date.now(),
          date: this.parseDate(extraction.date) || new Date().toISOString().split('T')[0],
          client: extraction.customer || extraction.client || extraction.vendor || 'Unknown',
          amount: extraction.total || extraction.amount || 0
        };

        // Insert directly into invoices table
        const { data, error } = await window.supabaseApi.client
          .from('invoices')
          .insert([invoiceData])
          .select();

        if (error) {
          throw new Error(`Supabase insert failed: ${error.message}`);
        }

        this.setError(container, `✅ Invoice saved to Supabase! Invoice ID: ${data[0]?.id || 'Unknown'}`);
        
        // Update the invoice ID display if we have it
        if (data[0]?.id) {
          const invoiceIdEl = document.getElementById('inv_invoiceId');
          if (invoiceIdEl) {
            invoiceIdEl.textContent = data[0].id;
          }
        }
      } catch (e) {
        console.error(e);
        this.setError(container, 'Error saving to Supabase: ' + (e.message || e));
      }
    }

    // Helper method to parse various date formats
    parseDate(dateString) {
      if (!dateString) return null;
      
      try {
        // Try to parse common date formats
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return null;
        
        // Return in YYYY-MM-DD format for Supabase date column
        return date.toISOString().split('T')[0];
      } catch (e) {
        return null;
      }
    }
  }

  window.EnhancedOcrManager = EnhancedOcrManager;
})();
