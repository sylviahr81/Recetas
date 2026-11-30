(function () {
  const $ = (s) => document.querySelector(s);
  const vista = $("#vista");
  const listaCat = $("#categorias");
  const buscar = $("#buscar");

  // Normaliza texto: minúsculas y sin tildes, para buscar "budin" y encontrar "Budín".
  const norm = (t) =>
    t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  const slug = (t) =>
    norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const esc = (t) =>
    String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Lista plana de ingredientes (acepta lista simple o con secciones)
  const ingredientesPlanos = (r) =>
    r.ingredientes.flatMap((i) => (typeof i === "string" ? [i] : i.items));

  const recetas = RECETAS.map((r) => ({
    ...r,
    id: slug(r.titulo),
    _titulo: norm(r.titulo),
    _texto: norm([r.titulo, ...ingredientesPlanos(r), ...r.pasos, r.nota || ""].join(" ")),
  })).sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));

  const estado = { categoria: "Todas", q: "" };

  // ---------- Menú de categorías ----------
  function pintarMenu() {
    const items = ["Todas", ...CATEGORIAS].map((c) => {
      const n = c === "Todas" ? recetas.length : recetas.filter((r) => r.categorias.includes(c)).length;
      const activo = c === estado.categoria ? " activo" : "";
      return `<li><button class="cat${activo}" data-cat="${esc(c)}"><span>${esc(c)}</span><span class="n">${n}</span></button></li>`;
    });
    listaCat.innerHTML = items.join("");
  }

  listaCat.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-cat]");
    if (!b) return;
    estado.categoria = b.dataset.cat;
    if (location.hash && location.hash !== "#") history.pushState(null, "", location.pathname);
    render();
  });

  // ---------- Búsqueda ----------
  let t;
  buscar.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      estado.q = buscar.value.trim();
      if (location.hash && location.hash !== "#") history.pushState(null, "", location.pathname);
      render();
    }, 120);
  });

  // ---------- Vistas ----------
  function filtrar() {
    const palabras = norm(estado.q).split(/\s+/).filter(Boolean);
    return recetas
      .filter((r) => estado.categoria === "Todas" || r.categorias.includes(estado.categoria))
      .filter((r) => palabras.every((p) => r._texto.includes(p)))
      .sort((a, b) => {
        // Si hay búsqueda, primero las que coinciden en el título
        if (!palabras.length) return 0;
        const ta = palabras.every((p) => a._titulo.includes(p)) ? 0 : 1;
        const tb = palabras.every((p) => b._titulo.includes(p)) ? 0 : 1;
        return ta - tb || a.titulo.localeCompare(b.titulo, "es");
      });
  }

  function resaltar(texto) {
    const palabras = norm(estado.q).split(/\s+/).filter(Boolean);
    if (!palabras.length) return esc(texto);
    const n = norm(texto);
    const marcas = new Array(texto.length).fill(false);
    palabras.forEach((p) => {
      let i = n.indexOf(p);
      while (i !== -1) { for (let k = i; k < i + p.length; k++) marcas[k] = true; i = n.indexOf(p, i + 1); }
    });
    let out = "", abierto = false;
    for (let k = 0; k < texto.length; k++) {
      if (marcas[k] && !abierto) { out += "<mark>"; abierto = true; }
      if (!marcas[k] && abierto) { out += "</mark>"; abierto = false; }
      out += esc(texto[k]);
    }
    return out + (abierto ? "</mark>" : "");
  }

  function vistaLista() {
    const lista = filtrar();
    const titulo = estado.categoria === "Todas" ? "Todas las recetas" : estado.categoria;
    const sub = estado.q
      ? `${lista.length} ${lista.length === 1 ? "receta" : "recetas"} con “${esc(estado.q)}”`
      : `${lista.length} ${lista.length === 1 ? "receta" : "recetas"}`;

    if (!lista.length) {
      vista.innerHTML = `<h1 class="h-lista">${esc(titulo)}</h1>
        <p class="vacio">No encontré recetas con “${esc(estado.q)}”. Prueba con otra palabra o elige “Todas”.</p>`;
      return;
    }

    const tarjetas = lista.map((r) => {
      const ings = ingredientesPlanos(r);
      let pista = "";
      if (estado.q) {
        const palabras = norm(estado.q).split(/\s+/).filter(Boolean);
        const hit = ings.find((i) => palabras.some((p) => norm(i).includes(p)));
        if (hit && !palabras.every((p) => r._titulo.includes(p))) pista = `<p class="pista">Lleva: ${resaltar(hit)}</p>`;
      }
      return `<li><a class="tarjeta" href="#/${r.id}">
        <h3>${resaltar(r.titulo)}</h3>
        <p class="etiquetas">${r.categorias.map((c) => `<span>${esc(c)}</span>`).join("")}</p>
        ${pista}
        <p class="meta">${ings.length} ingredientes</p>
      </a></li>`;
    });

    vista.innerHTML = `<h1 class="h-lista">${esc(titulo)}</h1><p class="sub">${sub}</p><ul class="grid">${tarjetas.join("")}</ul>`;
  }

  function vistaReceta(r) {
    const ings = r.ingredientes.map((i) =>
      typeof i === "string"
        ? `<li>${esc(i)}</li>`
        : `<li class="seccion"><h4>${esc(i.seccion)}</h4><ul>${i.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></li>`
    ).join("");

    const pasos = r.pasos.length
      ? `<ol class="pasos">${r.pasos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>`
      : "";

    vista.innerHTML = `
      <article class="receta">
        <a href="#" class="volver">← Volver a las recetas</a>
        <p class="etiquetas">${r.categorias.map((c) => `<button data-ircat="${esc(c)}">${esc(c)}</button>`).join("")}</p>
        <h1>${esc(r.titulo)}</h1>
        ${r.porciones ? `<p class="porciones">Rinde: ${esc(r.porciones)}</p>` : ""}
        <div class="cols">
          <section class="ingredientes">
            <h2>Ingredientes</h2>
            <ul class="checks">${ings}</ul>
          </section>
          <section class="preparacion">
            ${r.pasos.length ? "<h2>Preparación</h2>" : ""}
            ${pasos}
            ${r.nota ? `<p class="nota">${esc(r.nota)}</p>` : ""}
          </section>
        </div>
        <button class="imprimir" onclick="window.print()">Imprimir receta</button>
      </article>`;

    vista.querySelectorAll("[data-ircat]").forEach((b) =>
      b.addEventListener("click", () => {
        estado.categoria = b.dataset.ircat;
        estado.q = ""; buscar.value = "";
        history.pushState(null, "", location.pathname);
        render();
      })
    );
    // Marcar ingredientes mientras se cocina
    vista.querySelectorAll(".checks li:not(.seccion)").forEach((li) =>
      li.addEventListener("click", () => li.classList.toggle("listo"))
    );
    window.scrollTo(0, 0);
  }

  function render() {
    pintarMenu();
    const m = location.hash.match(/^#\/(.+)$/);
    const r = m && recetas.find((x) => x.id === decodeURIComponent(m[1]));
    if (r) {
      document.title = `${r.titulo} · El recetario de mamá`;
      vistaReceta(r);
    } else {
      document.title = "El recetario de mamá";
      vistaLista();
    }
  }

  window.addEventListener("hashchange", render);
  window.addEventListener("popstate", render);
  render();
})();
