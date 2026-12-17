(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const MAX_BYTES = 10 * 1024 * 1024;
  const BUCKET = "clinical-cases";
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  const DEFAULT_CATEGORIES = [
    { name: "Restorative Dentistry", summary: "A restorative dental case focused on restoring tooth structure, function, and natural appearance through appropriate restorative treatment." },
    { name: "Endodontics", summary: "An endodontic case focused on managing pulpal and periapical conditions to preserve the natural tooth." },
    { name: "Prosthodontics", summary: "A prosthodontic case focused on restoring oral function, comfort, and aesthetics through dental rehabilitation." },
    { name: "Periodontics", summary: "A periodontal case focused on the management of periodontal conditions and the maintenance of supporting tissues." },
    { name: "Orthodontics", summary: "An orthodontic case focused on improving dental alignment, occlusion, and overall smile harmony." },
    { name: "Oral Surgery", summary: "An oral surgery case documenting the management of an oral or dentoalveolar condition through a surgical approach." },
    { name: "Pediatric Dentistry", summary: "A pediatric dental case focused on maintaining or restoring oral health and function in a child patient." },
    { name: "Aesthetic Dentistry", summary: "An aesthetic dental case focused on improving smile appearance while maintaining appropriate dental function." },
    { name: "Dental Implant", summary: "An implant dentistry case focused on replacing missing teeth and restoring oral function and aesthetics." },
    { name: "Preventive Dentistry", summary: "A preventive dental case focused on maintaining oral health and reducing the risk of future dental disease." }
  ];
  const SUMMARY_BY_CATEGORY = Object.fromEntries(DEFAULT_CATEGORIES.map(item => [item.name.toLowerCase(), item.summary]));
  const FIELD_GUIDANCE = {
    "restorative dentistry": {
      diagnosis: "Describe the affected tooth/teeth, extent of structural damage, clinical findings, and relevant diagnostic findings.",
      treatment: "Describe the restorative procedure, materials used, isolation, preparation, and key treatment steps.",
      outcome: "Describe the restoration's appearance, marginal integrity, function, patient response, and follow-up if available."
    },
    "endodontics": {
      diagnosis: "Document the pulpal and periapical diagnosis, relevant symptoms, clinical tests, and radiographic findings.",
      treatment: "Describe the endodontic procedure, canal preparation and disinfection, obturation, and coronal restoration where applicable.",
      outcome: "Document symptom resolution, clinical or radiographic review findings, healing status, and follow-up plan."
    },
    "prosthodontics": {
      diagnosis: "Describe the missing or compromised teeth, condition of supporting structures, occlusion, and functional or aesthetic concerns.",
      treatment: "Describe the prosthesis or rehabilitation provided, design, materials, clinical stages, and relevant laboratory steps.",
      outcome: "Describe fit, retention, stability, occlusion, comfort, aesthetics, and patient adaptation at review."
    },
    "periodontics": {
      diagnosis: "Document periodontal findings such as probing depths, attachment levels, bleeding, mobility, and relevant radiographic findings.",
      treatment: "Describe periodontal therapy performed, instrumentation or procedures, oral hygiene measures, and maintenance plan.",
      outcome: "Document changes in periodontal parameters, tissue response, inflammation control, and maintenance recommendations."
    },
    "orthodontics": {
      diagnosis: "Describe the malocclusion, dental alignment, arch relationships, and relevant clinical or cephalometric findings.",
      treatment: "Describe the orthodontic appliance or mechanics used, treatment objectives, and key stages completed.",
      outcome: "Describe changes in alignment and occlusion, progress toward treatment objectives, and retention or follow-up plan."
    },
    "oral surgery": {
      diagnosis: "Describe the oral or dentoalveolar condition, clinical findings, relevant imaging, and indication for surgery.",
      treatment: "Describe the surgical procedure and key steps, relevant technique, and postoperative instructions.",
      outcome: "Document healing, symptom changes, complications if any, and postoperative review findings."
    },
    "pediatric dentistry": {
      diagnosis: "Describe the child's dental condition, affected teeth, relevant clinical findings, and caries or developmental assessment.",
      treatment: "Describe the procedure, materials or preventive measures used, and any child-specific behavior guidance provided.",
      outcome: "Document treatment response, restoration or preventive result, child/parent feedback, and recall plan."
    },
    "aesthetic dentistry": {
      diagnosis: "Describe the patient's aesthetic concerns, tooth condition, smile characteristics, and relevant functional considerations.",
      treatment: "Describe the aesthetic procedure, treatment planning, materials or techniques used, and conservative considerations.",
      outcome: "Describe the aesthetic changes, symmetry, shade or contour result, function, and patient feedback."
    },
    "dental implant": {
      diagnosis: "Describe the edentulous site, bone and soft-tissue condition, prosthetic considerations, and relevant imaging or assessment.",
      treatment: "Describe the implant or prosthetic stages completed, planning approach, components used, and relevant surgical or restorative steps.",
      outcome: "Document healing or integration assessment, prosthetic function, soft-tissue response, and maintenance or follow-up plan."
    },
    "preventive dentistry": {
      diagnosis: "Describe the patient's oral health risk factors, plaque or caries risk, periodontal status, and relevant clinical findings.",
      treatment: "Describe preventive interventions such as oral hygiene instruction, fluoride, sealants, dietary counselling, or professional cleaning.",
      outcome: "Document the patient's response, preventive findings at review, behavior changes, and recommended recall interval."
    }
  };
  let db, categories = [], cases = [], editing = null;
  let existingBefore = null, existingAfter = null;

  const message = (text, error = false) => {
    $("case-message").textContent = text;
    $("case-message").classList.toggle("error", error);
  };
  const slugify = (value) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 140);
  const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const publicUrl = (path) => path ? db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : "";
  const setPreview = (id, path) => {
    const el = $(id);
    el.innerHTML = path ? '<img alt="Current clinical image" src="' + escapeHtml(publicUrl(path)) + '">' : '<span class="muted">No image uploaded</span>';
  };

  async function initCases() {
    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_PUBLISHABLE_KEY) return;
    db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;
    const { data: allowed, error } = await db.rpc("is_admin");
    if (error || allowed !== true) return;
    bindUI();
    try {
      await ensureDefaultCategories();
      await loadAll();
    } catch (err) {
      message("Could not prepare case categories: " + (err.message || "Unknown error"), true);
    }
  }

  function bindUI() {
    document.querySelectorAll(".dash-nav button").forEach(btn => btn.addEventListener("click", () => {
      document.querySelectorAll(".dash-nav button").forEach(b => b.classList.toggle("active", b === btn));
      $("cases-panel").hidden = btn.dataset.panel !== "cases-panel";
      $("categories-panel").hidden = btn.dataset.panel !== "categories-panel";
      $("case-editor").hidden = true;
    }));
    $("add-case").addEventListener("click", () => openEditor());
    $("cancel-case").addEventListener("click", closeEditor);
    $("case-filter").addEventListener("change", renderCases);
    $("case-title").addEventListener("input", () => { if (!$("case-id").value || !$("case-slug").dataset.touched) $("case-slug").value = slugify($("case-title").value); });
    $("case-slug").addEventListener("input", () => $("case-slug").dataset.touched = "1");
    $("case-form").addEventListener("submit", saveCase);
    $("case-category").addEventListener("change", autofillSummary);
    $("case-summary").addEventListener("input", () => {
      $("case-summary").dataset.autofilled = "false";
    });
    $("category-form").addEventListener("submit", addCategory);
    $("case-before").addEventListener("change", () => previewFile("case-before", "before-preview"));
    $("case-after").addEventListener("change", () => previewFile("case-after", "after-preview"));
    $("case-list").addEventListener("click", async e => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const item = cases.find(c => c.id === btn.dataset.id);
      if (!item) return;
      if (btn.dataset.action === "edit") openEditor(item);
      if (btn.dataset.action === "delete") await deleteCase(item);
      if (btn.dataset.action === "toggle") await togglePublish(item);
    });
    $("category-list").addEventListener("click", async e => {
      const btn = e.target.closest("button[data-id]");
      if (btn) await deleteCategory(btn.dataset.id);
    });
  }

  async function ensureDefaultCategories() {
    const { data, error } = await db.from("case_categories").select("name,slug");
    if (error) throw error;
    const existing = new Set((data || []).map(item => item.name.trim().toLowerCase()));
    const missing = DEFAULT_CATEGORIES
      .filter(item => !existing.has(item.name.toLowerCase()))
      .map((item, index) => ({
        name: item.name,
        slug: slugify(item.name),
        sort_order: (data || []).length + index
      }));
    if (!missing.length) return;
    const { error: insertError } = await db.from("case_categories").insert(missing);
    if (insertError) throw insertError;
  }

  function autofillSummary() {
    const selected = categories.find(item => item.id === $("case-category").value);
    const key = selected ? selected.name.trim().toLowerCase() : "";
    const summary = SUMMARY_BY_CATEGORY[key] || "";
    const field = $("case-summary");
    if (summary && (!field.value.trim() || field.dataset.autofilled === "true")) {
      field.value = summary;
      field.dataset.autofilled = "true";
    }
    updateFieldGuidance(key);
  }

  function updateFieldGuidance(key) {
    const guidance = FIELD_GUIDANCE[key] || {};
    $("case-diagnosis").placeholder = guidance.diagnosis || "Describe the clinical diagnosis and relevant findings.";
    $("case-treatment").placeholder = guidance.treatment || "Describe the treatment performed, materials, and key clinical steps.";
    $("case-outcome").placeholder = guidance.outcome || "Describe the documented clinical outcome and follow-up findings.";
  }

  async function loadAll() {
    message("Loading cases…");
    const [catRes, caseRes] = await Promise.all([
      db.from("case_categories").select("*").order("sort_order").order("name"),
      db.from("clinical_cases").select("*").order("sort_order").order("created_at", {ascending:false})
    ]);
    if (catRes.error || caseRes.error) {
      message("Could not load data: " + (catRes.error || caseRes.error).message, true);
      return;
    }
    categories = catRes.data || [];
    cases = caseRes.data || [];
    renderCategories();
    renderCategoryOptions();
    renderCases();
  }

  function renderCases() {
    const filter = $("case-filter").value;
    const visible = cases.filter(c => filter === "all" || (filter === "published" ? c.published : !c.published));
    $("case-list").innerHTML = visible.length ? visible.map(c => {
      const cat = categories.find(x => x.id === c.category_id);
      const image = publicUrl(c.after_image_path || c.before_image_path);
      return '<article class="case-item"><img class="case-thumb" src="' + escapeHtml(image) + '" alt="" onerror="this.style.visibility=\'hidden\'"><div><h3>' + escapeHtml(c.title) + '</h3><div class="case-meta">' + escapeHtml(cat?.name || "Uncategorized") + ' · ' + (c.featured ? "Featured · " : "") + '<span class="case-status ' + (c.published ? "live" : "") + '">' + (c.published ? "PUBLISHED" : "DRAFT / PRIVATE") + '</span></div></div><div class="case-actions"><button class="case-btn" data-action="edit" data-id="' + c.id + '">Edit</button><button class="case-btn" data-action="toggle" data-id="' + c.id + '">' + (c.published ? "Unpublish" : "Publish") + '</button><button class="case-btn danger" data-action="delete" data-id="' + c.id + '">Delete</button></div></article>';
    }).join("") : '<div class="case-empty">No clinical cases in this filter yet. Select “Add New Case” to create one.</div>';
    if (visible.length) message(visible.length + " case(s) shown.");
  }

  function renderCategories() {
    $("category-list").innerHTML = categories.length ? categories.map(c => '<div class="category-row"><span>' + escapeHtml(c.name) + '</span><button class="case-btn danger" type="button" data-id="' + c.id + '">Delete</button></div>').join("") : '<p class="muted">No categories yet.</p>';
  }
  function renderCategoryOptions(selected = "") {
    $("case-category").innerHTML = '<option value="">Uncategorized</option>' + categories.map(c => '<option value="' + c.id + '">' + escapeHtml(c.name) + '</option>').join("");
    $("case-category").value = selected || "";
  }

  async function addCategory(e) {
    e.preventDefault();
    const name = $("category-name").value.trim();
    if (!name) return;
    const slug = slugify(name);
    const { error } = await db.from("case_categories").insert({name, slug, sort_order: categories.length});
    if (error) return alert("Category could not be saved: " + error.message);
    $("category-name").value = "";
    await loadAll();
  }
  async function deleteCategory(id) {
    const cat = categories.find(c => c.id === id);
    if (!cat || !confirm('Delete category "' + cat.name + '"? Existing cases will become uncategorized.')) return;
    const { error } = await db.from("case_categories").delete().eq("id", id);
    if (error) return alert("Category could not be deleted: " + error.message);
    await loadAll();
  }

  function openEditor(item = null) {
    editing = item;
    $("case-form").reset();
    $("case-id").value = item?.id || "";
    $("editor-title").textContent = item ? "Edit Clinical Case" : "Add Clinical Case";
    $("case-title").value = item?.title || "";
    $("case-slug").value = item?.slug || "";
    $("case-slug").dataset.touched = item ? "1" : "";
    renderCategoryOptions(item?.category_id || "");
    $("case-order").value = item?.sort_order ?? cases.length;
    $("case-summary").value = item?.summary || "";
    $("case-summary").dataset.autofilled = "false";
    $("case-diagnosis").value = item?.diagnosis || "";
    $("case-treatment").value = item?.treatment || "";
    $("case-outcome").value = item?.outcome || "";
    updateFieldGuidance(item?.category_id ? categories.find(cat => cat.id === item.category_id)?.name.toLowerCase() : "");
    $("case-featured").checked = !!item?.featured;
    $("case-published").checked = !!item?.published;
    existingBefore = item?.before_image_path || null;
    existingAfter = item?.after_image_path || null;
    $("case-before").value = "";
    $("case-after").value = "";
    setPreview("before-preview", existingBefore);
    setPreview("after-preview", existingAfter);
    $("editor-message").textContent = "";
    $("cases-panel").hidden = true;
    $("categories-panel").hidden = true;
    $("case-editor").hidden = false;
    document.querySelectorAll(".dash-nav button").forEach(b => b.classList.remove("active"));
    $("editor-title").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function closeEditor() {
    $("case-editor").hidden = true;
    $("cases-panel").hidden = false;
    document.querySelector('[data-panel="cases-panel"]').classList.add("active");
    editing = null;
  }
  function previewFile(inputId, previewId) {
    const file = $(inputId).files[0];
    if (!file) return;
    if (!allowedTypes.includes(file.type) || file.size > MAX_BYTES) {
      alert("Please select a JPG, PNG, or WebP image no larger than 10 MB.");
      $(inputId).value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    $(previewId).innerHTML = '<img alt="Selected image preview" src="' + url + '">';
  }
  async function uploadImage(file, side) {
    if (!file) return null;
    if (!allowedTypes.includes(file.type) || file.size > MAX_BYTES) throw new Error("Images must be JPG, PNG, or WebP and no larger than 10 MB.");
    const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const path = "cases/" + crypto.randomUUID() + "-" + side + "." + ext;
    const { error } = await db.storage.from(BUCKET).upload(path, file, {cacheControl:"3600", upsert:false, contentType:file.type});
    if (error) throw error;
    return path;
  }
  async function saveCase(e) {
    e.preventDefault();
    const btn = $("save-case");
    btn.disabled = true;
    $("editor-message").textContent = "Saving case and uploading selected images…";
    let newBefore = null, newAfter = null;
    try {
      const title = $("case-title").value.trim();
      const slug = slugify($("case-slug").value.trim());
      if (!title || !slug) throw new Error("Title and URL slug are required.");
      const featured = $("case-featured").checked;
      if (featured && !editing?.featured) {
        const count = cases.filter(c => c.featured).length;
        if (count >= 10) throw new Error("A maximum of 10 featured cases is allowed.");
      }
      newBefore = await uploadImage($("case-before").files[0], "before");
      newAfter = await uploadImage($("case-after").files[0], "after");
      const payload = {
        title, slug, category_id: $("case-category").value || null,
        summary: $("case-summary").value.trim() || null,
        diagnosis: $("case-diagnosis").value.trim() || null,
        treatment: $("case-treatment").value.trim() || null,
        outcome: $("case-outcome").value.trim() || null,
        before_image_path: newBefore || existingBefore,
        after_image_path: newAfter || existingAfter,
        featured, published: $("case-published").checked,
        sort_order: Math.max(0, Number.parseInt($("case-order").value || "0", 10))
      };
      const result = editing
        ? await db.from("clinical_cases").update(payload).eq("id", editing.id)
        : await db.from("clinical_cases").insert(payload);
      if (result.error) throw result.error;
      const replaced = [];
      if (newBefore && existingBefore) replaced.push(existingBefore);
      if (newAfter && existingAfter) replaced.push(existingAfter);
      if (replaced.length) await db.storage.from(BUCKET).remove(replaced);
      await loadAll();
      closeEditor();
    } catch (err) {
      const orphaned = [newBefore,newAfter].filter(Boolean);
      if (orphaned.length) await db.storage.from(BUCKET).remove(orphaned);
      $("editor-message").textContent = err.message || "Unable to save this case.";
    } finally {
      btn.disabled = false;
    }
  }

  async function togglePublish(item) {
    if (!item.published && !confirm("Publish this case to the public portfolio? Ensure all images are consented and anonymized.")) return;
    const { error } = await db.from("clinical_cases").update({published:!item.published}).eq("id",item.id);
    if (error) return alert("Publication status could not be changed: " + error.message);
    await loadAll();
  }
  async function deleteCase(item) {
    if (!confirm('Permanently delete "' + item.title + '" and its uploaded images?')) return;
    const { error } = await db.from("clinical_cases").delete().eq("id",item.id);
    if (error) return alert("Case could not be deleted: " + error.message);
    const paths = [item.before_image_path,item.after_image_path].filter(Boolean);
    if (paths.length) {
      const { error: storageError } = await db.storage.from(BUCKET).remove(paths);
      if (storageError) alert("Case deleted, but an image file could not be removed from Storage: " + storageError.message);
    }
    await loadAll();
  }
  document.addEventListener("DOMContentLoaded", initCases);
})();