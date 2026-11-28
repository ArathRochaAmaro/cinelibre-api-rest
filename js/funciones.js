// CONFIGURACIÓN Y LLAVES DE LOCALSTORAGE / SESSIONSTORAGE
const API_CINELIBRE_URL = "https://ghibliapi.vercel.app/films";
const KEY_USUARIOS = "cinelibre_usuarios";
const KEY_PELICULAS = "cinelibre_peliculas";
const KEY_VENTAS = "cinelibre_ventas";
const KEY_SESION = "cinelibre_sesion";

const POSTER_RESPALDO = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420">
    <rect width="300" height="420" fill="#1b4965"/>
    <text x="150" y="195" font-family="sans-serif" font-size="22" font-weight="bold" fill="#ffffff" text-anchor="middle">CineLibre</text>
    <text x="150" y="225" font-family="sans-serif" font-size="14" fill="#bee9e8" text-anchor="middle">Cartelera</text>
  </svg>`
);

// INICIO DE LA APLICACIÓN SEGÚN LA VISTA ACTIVA
document.addEventListener("DOMContentLoaded", async () => {
  localStorage.setItem("Grupo", "LDSM402");
  inicializarUsuariosBase();

  const paginaActual = document.body.dataset.pagina;
  if (document.getElementById("formLogin")) {
    await asegurarCatalogoApi(false);
    configurarLogin();
  } else if (paginaActual === "admin") {
    await configurarVistaAdmin();
  } else if (paginaActual === "usuario") {
    await configurarVistaUsuario();
  }
});

// USUARIOS Y CONTROL DE ACCESO POR URL (SESSIONSTORAGE)
function inicializarUsuariosBase() {
  const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS));
  const formatoValido = Array.isArray(usuarios) && usuarios.length > 0 && usuarios.every(
    (u) => u && u.user && u.pass && u.url && (u.rol === "Administrador" || u.rol === "Usuario final") && !("id" in u)
  );

  if (!formatoValido) {
    const base = [
      { user: 'admin', pass: '1234', rol: 'Administrador', url: 'admin.html' },
      { user: 'usuario', pass: '1234', rol: 'Usuario final', url: 'cartelera.html' }
    ];
    localStorage.setItem(KEY_USUARIOS, JSON.stringify(base));
  }
}

function obtenerSesionActiva() {
  const raw = sessionStorage.getItem(KEY_SESION);
  if (!raw) return null;

  const sesion = JSON.parse(raw);
  const esValida = sesion && sesion.user && (sesion.rol === "Administrador" || sesion.rol === "Usuario final") && !("id" in sesion);
  if (!esValida) {
    sessionStorage.removeItem(KEY_SESION);
    return null;
  }
  return sesion;
}

function cerrarSesion() {
  sessionStorage.removeItem(KEY_SESION);
  window.location.replace("index.html");
}

function mostrarAlerta(contenedorId, mensaje, tipo = "success") {
  const box = document.getElementById(contenedorId);
  if (!box) return;
  box.innerHTML = `<div class="alert alert-${tipo} alert-dismissible fade show py-2 small" role="alert">
    ${mensaje}<button type="button" class="btn-close btn-sm" data-bs-dismiss="alert" aria-label="Cerrar"></button>
  </div>`;
}

// LOGIN Y REGISTRO DE USUARIOS (INDEX.HTML)
function configurarLogin() {
  const sesion = obtenerSesionActiva();
  if (sesion) {
    window.location.replace(sesion.rol === "Administrador" ? "admin.html" : "cartelera.html");
    return;
  }

  // Validación de inicio de sesión y guardado en sessionStorage
  document.getElementById("formLogin").addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("loginUsuario").value.trim();
    const pass = document.getElementById("loginPassword").value.trim();

    if (!user || !pass) {
      mostrarAlerta("alertaAuth", "Ingresa tu usuario y contraseña.", "warning");
      return;
    }

    const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS)) || [];
    const encontrado = usuarios.find((u) => u.user === user && u.pass === pass);

    if (!encontrado) {
      mostrarAlerta("alertaAuth", "Usuario o contraseña incorrectos.", "danger");
      return;
    }

    sessionStorage.setItem(KEY_SESION, JSON.stringify(encontrado));
    window.location.href = encontrado.url;
  });

  // Registro de nuevo usuario en localStorage
  document.getElementById("formRegistro").addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("regUsuario").value.trim();
    const pass = document.getElementById("regPassword").value.trim();
    const rol = document.getElementById("regRol").value;
    const url = rol === "Administrador" ? "admin.html" : "cartelera.html";

    if (!user || pass.length < 4) {
      mostrarAlerta("alertaAuth", "Completa los campos (contraseña mínimo 4 caracteres).", "warning");
      return;
    }

    const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS)) || [];
    if (usuarios.some((u) => u.user.toLowerCase() === user.toLowerCase())) {
      mostrarAlerta("alertaAuth", "Ese nombre de usuario ya está en uso.", "danger");
      return;
    }

    usuarios.push({ user, pass, rol, url });
    localStorage.setItem(KEY_USUARIOS, JSON.stringify(usuarios));
    e.target.reset();
    mostrarAlerta("alertaAuth", "Cuenta creada correctamente. Inicia sesión.", "success");
    document.getElementById("login-tab").click();
  });
}

// CONSULTA DE API REST JSON Y PERSISTENCIA EN LOCALSTORAGE
async function asegurarCatalogoApi(restaurarTodo = false) {
  let peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  const nuevas = peliculas.filter((p) => p.origen === "nueva");
  if (peliculas.length > 0 && !restaurarTodo) return peliculas;

  try {
    const respuesta = await fetch(API_CINELIBRE_URL);
    const datos = await respuesta.json();
    const deApi = datos.map((film, i) => ({
      id: film.id,
      title: film.title,
      original_title: film.original_title || "",
      director: film.director,
      release_date: film.release_date,
      running_time: film.running_time,
      rt_score: film.rt_score,
      description: film.description || "Sin descripción.",
      image: film.image || POSTER_RESPALDO,
      precio: 80 + (i % 4) * 5,
      cupo: 35,
      origen: "api"
    }));

    peliculas = deApi.concat(nuevas);
    localStorage.setItem(KEY_PELICULAS, JSON.stringify(peliculas));
    return peliculas;
  } catch (error) {
    mostrarAlerta("alertaGlobal", "No se pudo consultar la API. Revisa tu conexión.", "warning");
    return nuevas;
  }
}

// VISTA ADMINISTRADOR: SEGURIDAD DE URL, CRUD PELÍCULAS, USUARIOS Y VENTAS
async function configurarVistaAdmin() {
  const sesion = obtenerSesionActiva();
  if (!sesion) {
    alert("Acceso denegado. Inicia sesión primero.");
    window.location.replace("index.html");
    return;
  }
  if (sesion.rol !== "Administrador") {
    alert("Acceso restringido: ruta exclusiva para Administrador.");
    window.location.replace(sesion.rol === "Usuario final" ? "cartelera.html" : "index.html");
    return;
  }

  document.getElementById("infoSesion").innerHTML = `<i class="bi bi-person-circle me-1"></i>${sesion.user} <span class="badge bg-warning text-dark ms-1">${sesion.rol}</span>`;
  document.getElementById("btnCerrarSesion").addEventListener("click", cerrarSesion);

  await asegurarCatalogoApi(false);
  renderizarTablasAdmin();
  renderizarUsuariosAdmin();
  renderizarVentasAdmin();

  document.getElementById("buscadorAdmin").addEventListener("input", renderizarTablasAdmin);

  // Restaurar películas originales de la API (si existe el botón en la vista)
  const btnRestaurarApi = document.getElementById("btnRestaurarApi");
  if (btnRestaurarApi) {
    btnRestaurarApi.addEventListener("click", async () => {
      if (confirm("¿Restaurar las películas originales de la API?")) {
        await asegurarCatalogoApi(true);
        renderizarTablasAdmin();
        mostrarAlerta("alertaGlobal", "Catálogo base de la API restaurado.", "info");
      }
    });
  }

  // Limpiar formulario modal para nueva película
  document.getElementById("btnNuevaPelicula").addEventListener("click", () => {
    document.getElementById("formPelicula").reset();
    document.getElementById("peliculaId").value = "";
    document.getElementById("peliculaOrigen").value = "nueva";
    document.getElementById("tituloModalPelicula").textContent = "Agregar Película Nueva";
  });

  // Alta y modificación de películas (CRUD)
  document.getElementById("formPelicula").addEventListener("submit", (e) => {
    e.preventDefault();
    const peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
    const idEditando = document.getElementById("peliculaId").value;
    const origen = document.getElementById("peliculaOrigen").value || "nueva";

    const registro = {
      id: idEditando || "nueva-" + Date.now(),
      title: document.getElementById("peliculaTitulo").value.trim(),
      original_title: document.getElementById("peliculaOriginal").value.trim(),
      director: document.getElementById("peliculaDirector").value.trim(),
      release_date: document.getElementById("peliculaAnio").value.trim(),
      running_time: document.getElementById("peliculaDuracion").value.trim(),
      rt_score: document.getElementById("peliculaScore").value.trim(),
      precio: parseFloat(document.getElementById("peliculaPrecio").value),
      cupo: parseInt(document.getElementById("peliculaCupo").value, 10),
      image: document.getElementById("peliculaImagen").value.trim() || POSTER_RESPALDO,
      description: document.getElementById("peliculaDescripcion").value.trim(),
      origen
    };

    if (idEditando) {
      const idx = peliculas.findIndex((p) => p.id === idEditando);
      if (idx !== -1) peliculas[idx] = registro;
      mostrarAlerta("alertaGlobal", `Película "${registro.title}" actualizada.`, "success");
    } else {
      peliculas.push(registro);
      mostrarAlerta("alertaGlobal", `Película "${registro.title}" agregada.`, "success");
    }

    localStorage.setItem(KEY_PELICULAS, JSON.stringify(peliculas));
    bootstrap.Modal.getInstance(document.getElementById("modalPelicula")).hide();
    renderizarTablasAdmin();
  });

  // Alta de usuarios desde el módulo Administrador
  document.getElementById("formAdminUsuario").addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("adminRegUsuario").value.trim();
    const pass = document.getElementById("adminRegPass").value.trim();
    const rol = document.getElementById("adminRegRol").value;
    const url = rol === "Administrador" ? "admin.html" : "cartelera.html";

    const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS)) || [];
    if (usuarios.some((u) => u.user.toLowerCase() === user.toLowerCase())) {
      mostrarAlerta("alertaGlobal", "Ese usuario ya existe.", "danger");
      return;
    }

    usuarios.push({ user, pass, rol, url });
    localStorage.setItem(KEY_USUARIOS, JSON.stringify(usuarios));
    e.target.reset();
    renderizarUsuariosAdmin();
    mostrarAlerta("alertaGlobal", `Usuario "${user}" registrado.`, "success");
  });
}

function construirFilasTablaAdmin(lista, mensajeVacio) {
  if (lista.length === 0) {
    return `<tr><td colspan="7" class="text-center text-muted py-3 small">${mensajeVacio}</td></tr>`;
  }
  return lista.map((p) => `
    <tr>
      <td><img src="${p.image}" alt="${p.title}" class="poster-thumb" onerror="this.src='${POSTER_RESPALDO}'"></td>
      <td>
        <div class="fw-semibold">${p.title}</div>
        <small class="text-muted">${p.original_title || ""}</small>
        <div class="mt-1">
          <button class="btn btn-link btn-sm p-0 text-decoration-none btn-desplegar" type="button" data-bs-toggle="collapse" data-bs-target="#admin-desc-${p.id}" aria-expanded="false">Ver descripción</button>
          <div class="collapse mt-1" id="admin-desc-${p.id}">
            <div class="p-2 bg-light rounded small text-secondary border">${p.description}</div>
          </div>
        </div>
      </td>
      <td class="small">${p.director}</td>
      <td class="small">${p.release_date}</td>
      <td class="fw-semibold">$${Number(p.precio).toFixed(2)}</td>
      <td class="small">${p.cupo}</td>
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-sm btn-outline-primary me-1" onclick="abrirEditarPelicula('${p.id}')">Editar</button>
        <button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarPelicula('${p.id}')">Eliminar</button>
      </td>
    </tr>`).join("");
}

function renderizarTablasAdmin() {
  const peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  const texto = document.getElementById("buscadorAdmin").value.toLowerCase();
  const filtradas = peliculas.filter((p) => p.title.toLowerCase().includes(texto) || p.director.toLowerCase().includes(texto));
  const deApi = filtradas.filter((p) => p.origen !== "nueva");
  const nuevas = filtradas.filter((p) => p.origen === "nueva");

  document.getElementById("totalPeliculasBadge").textContent = peliculas.length;
  document.getElementById("contadorApiAdmin").textContent = `${deApi.length} películas`;
  document.getElementById("contadorNuevasAdmin").textContent = `${nuevas.length} películas`;
  document.getElementById("tablaApiPeliculas").innerHTML = construirFilasTablaAdmin(deApi, "No hay películas del catálogo API que coincidan.");
  document.getElementById("tablaNuevasPeliculas").innerHTML = construirFilasTablaAdmin(nuevas, "Aún no has agregado películas nuevas.");
}

window.abrirEditarPelicula = function (id) {
  const peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  const p = peliculas.find((item) => item.id === id);
  if (!p) return;

  document.getElementById("tituloModalPelicula").textContent = "Editar Película";
  document.getElementById("peliculaId").value = p.id;
  document.getElementById("peliculaOrigen").value = p.origen || "api";
  document.getElementById("peliculaTitulo").value = p.title;
  document.getElementById("peliculaOriginal").value = p.original_title || "";
  document.getElementById("peliculaDirector").value = p.director;
  document.getElementById("peliculaAnio").value = p.release_date;
  document.getElementById("peliculaDuracion").value = p.running_time;
  document.getElementById("peliculaScore").value = p.rt_score;
  document.getElementById("peliculaPrecio").value = p.precio;
  document.getElementById("peliculaCupo").value = p.cupo;
  document.getElementById("peliculaImagen").value = p.image === POSTER_RESPALDO ? "" : p.image;
  document.getElementById("peliculaDescripcion").value = p.description;
  new bootstrap.Modal(document.getElementById("modalPelicula")).show();
};

window.eliminarPelicula = function (id) {
  if (!confirm("¿Eliminar esta película?")) return;
  let peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  peliculas = peliculas.filter((p) => p.id !== id);
  localStorage.setItem(KEY_PELICULAS, JSON.stringify(peliculas));
  renderizarTablasAdmin();
  mostrarAlerta("alertaGlobal", "Película eliminada.", "warning");
};

function renderizarUsuariosAdmin() {
  const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS)) || [];
  const sesion = obtenerSesionActiva();
  document.getElementById("totalUsuariosBadge").textContent = usuarios.length;

  document.getElementById("tablaAdminUsuarios").innerHTML = usuarios.map((u, index) => `
    <tr>
      <td class="fw-semibold">${u.user}</td>
      <td><span class="badge ${u.rol === "Administrador" ? "bg-dark" : "bg-secondary"}">${u.rol}</span></td>
      <td class="small text-muted"><code>${u.url}</code></td>
      <td class="text-end">
        ${u.user === sesion.user ? '<span class="text-muted small">Activa</span>' : `<button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarUsuario(${index})">Eliminar</button>`}
      </td>
    </tr>`).join("");
}

window.eliminarUsuario = function (index) {
  if (!confirm("¿Eliminar este usuario?")) return;
  const usuarios = JSON.parse(localStorage.getItem(KEY_USUARIOS)) || [];
  usuarios.splice(index, 1);
  localStorage.setItem(KEY_USUARIOS, JSON.stringify(usuarios));
  renderizarUsuariosAdmin();
};

function renderizarVentasAdmin() {
  const ventas = JSON.parse(localStorage.getItem(KEY_VENTAS)) || [];
  document.getElementById("totalVentasBadge").textContent = ventas.length;
  const tbody = document.getElementById("tablaVentasGlobales");

  if (ventas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-3 small">Sin ventas registradas aún.</td></tr>`;
    return;
  }
  tbody.innerHTML = ventas.map((v) => `
    <tr>
      <td><code>${v.folio}</code></td>
      <td class="small">${v.fecha}</td>
      <td>${v.clienteNombre}</td>
      <td>${v.peliculaTitulo}</td>
      <td>${v.cantidad}</td>
      <td class="fw-bold text-success">$${v.total.toFixed(2)}</td>
    </tr>`).join("");
}

// VISTA USUARIO FINAL: CARTELERA, COMPRA DE BOLETOS Y FACTURA DIGITAL
async function configurarVistaUsuario() {
  const sesion = obtenerSesionActiva();
  if (!sesion) {
    alert("Acceso denegado. Inicia sesión primero.");
    window.location.replace("index.html");
    return;
  }
  if (sesion.rol !== "Usuario final") {
    alert("Ya tienes una cuenta iniciada");
    window.location.replace(sesion.rol === "Administrador" ? "admin.html" : "index.html");
    return;
  }

  document.getElementById("infoSesion").innerHTML = `<i class="bi bi-person-circle me-1"></i>${sesion.user} <span class="badge bg-warning text-dark ms-1">${sesion.rol}</span>`;
  document.getElementById("btnCerrarSesion").addEventListener("click", cerrarSesion);

  await asegurarCatalogoApi(false);
  renderizarCarteleraUsuario();
  actualizarHistorialUsuario(sesion);

  document.getElementById("buscadorUsuario").addEventListener("input", renderizarCarteleraUsuario);
  document.getElementById("filtroOrden").addEventListener("change", renderizarCarteleraUsuario);
  document.getElementById("compraCantidad").addEventListener("input", actualizarCalculoCompra);

  // Confirmar compra, descontar boletos en localStorage y emitir factura
  document.getElementById("formCompra").addEventListener("submit", (e) => {
    e.preventDefault();
    const peliculaId = document.getElementById("compraPeliculaId").value;
    const cantidad = parseInt(document.getElementById("compraCantidad").value, 10);
    const sala = document.getElementById("compraSala").value;
    const rfc = document.getElementById("compraRfc").value.trim() || "XAXX010101000";

    const peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
    const idx = peliculas.findIndex((p) => p.id === peliculaId);
    if (idx === -1) return;

    const pelicula = peliculas[idx];
    if (cantidad < 1 || cantidad > pelicula.cupo) {
      alert("Cantidad inválida o mayor al cupo disponible.");
      return;
    }

    peliculas[idx].cupo -= cantidad;
    localStorage.setItem(KEY_PELICULAS, JSON.stringify(peliculas));

    const subtotal = pelicula.precio * cantidad;
    const iva = subtotal * 0.16;
    const factura = {
      folio: "GHB-" + Math.floor(100000 + Math.random() * 900000),
      fecha: new Date().toLocaleString("es-MX"),
      clienteUsuario: sesion.user,
      clienteNombre: sesion.user,
      rfc,
      peliculaTitulo: pelicula.title,
      sala,
      cantidad,
      subtotal,
      iva,
      total: subtotal + iva
    };

    const ventas = JSON.parse(localStorage.getItem(KEY_VENTAS)) || [];
    ventas.unshift(factura);
    localStorage.setItem(KEY_VENTAS, JSON.stringify(ventas));

    bootstrap.Modal.getInstance(document.getElementById("modalCompra")).hide();
    renderizarCarteleraUsuario();
    actualizarHistorialUsuario(sesion);
    mostrarFacturaDigital(factura);
  });
}

function construirTarjetasPeliculas(lista, etiquetaBadge) {
  return lista.map((p) => `
    <div class="col-12 col-sm-6 col-lg-4">
      <article class="card h-100 border-0 shadow-sm card-pelicula">
        <img src="${p.image}" class="poster-card" alt="${p.title}" onerror="this.src='${POSTER_RESPALDO}'">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge bg-light text-dark border">${p.release_date} • ${p.running_time} min</span>
            <span class="badge ${etiquetaBadge === "Nueva" ? "bg-success" : "bg-primary"}">${etiquetaBadge} • ${p.rt_score}%</span>
          </div>
          <h3 class="h6 fw-bold mb-0">${p.title}</h3>
          <p class="small text-muted mb-2">${p.original_title ? p.original_title + " — " : ""}Dir. ${p.director}</p>
          <div class="mb-3">
            <button class="btn btn-light btn-sm border w-100 text-center btn-desplegar" type="button" data-bs-toggle="collapse" data-bs-target="#desc-${p.id}" aria-expanded="false">Ver descripción</button>
            <div class="collapse mt-2" id="desc-${p.id}">
              <p class="small text-secondary bg-light p-2 rounded border mb-0">${p.description}</p>
            </div>
          </div>
          <div class="mt-auto pt-2 border-top d-flex justify-content-between align-items-center">
            <div>
              <span class="fw-bold fs-6">$${Number(p.precio).toFixed(2)} MXN</span>
              <small class="d-block text-muted">${p.cupo} disponibles</small>
            </div>
            <button type="button" class="btn btn-cinelibre btn-sm px-3" ${p.cupo <= 0 ? "disabled" : ""} onclick="abrirModalCompra('${p.id}')">${p.cupo > 0 ? "Comprar" : "Agotado"}</button>
          </div>
        </div>
      </article>
    </div>`).join("");
}

function renderizarCarteleraUsuario() {
  let peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  const texto = document.getElementById("buscadorUsuario").value.toLowerCase();
  const orden = document.getElementById("filtroOrden").value;

  peliculas = peliculas.filter((p) => p.title.toLowerCase().includes(texto) || p.director.toLowerCase().includes(texto));
  if (orden === "score") peliculas.sort((a, b) => Number(b.rt_score) - Number(a.rt_score));
  if (orden === "year") peliculas.sort((a, b) => Number(b.release_date) - Number(a.release_date));
  if (orden === "price") peliculas.sort((a, b) => Number(a.precio) - Number(b.precio));

  const deApi = peliculas.filter((p) => p.origen !== "nueva");
  const nuevas = peliculas.filter((p) => p.origen === "nueva");

  document.getElementById("contadorCatalogoApi").textContent = `${deApi.length} películas`;
  document.getElementById("contadorCatalogoNuevas").textContent = `${nuevas.length} películas`;
  document.getElementById("gridPeliculasApi").innerHTML = deApi.length > 0 ? construirTarjetasPeliculas(deApi, "API") : `<div class="col-12 text-muted small">No se encontraron películas en el catálogo base.</div>`;
  document.getElementById("gridPeliculasNuevas").innerHTML = nuevas.length > 0 ? construirTarjetasPeliculas(nuevas, "Nueva") : `<div class="col-12"><div class="p-3 bg-white rounded border text-muted small">Aún no se han agregado películas nuevas en cartelera.</div></div>`;
}

window.abrirModalCompra = function (id) {
  const peliculas = JSON.parse(localStorage.getItem(KEY_PELICULAS)) || [];
  const p = peliculas.find((item) => item.id === id);
  if (!p) return;

  document.getElementById("compraPeliculaId").value = p.id;
  document.getElementById("compraTituloPelicula").textContent = `${p.title} (${p.release_date})`;
  document.getElementById("compraInfoExtra").textContent = `Director: ${p.director} • Precio: $${Number(p.precio).toFixed(2)} MXN`;

  const inputCant = document.getElementById("compraCantidad");
  inputCant.value = 1;
  inputCant.max = p.cupo;
  inputCant.dataset.precio = p.precio;
  document.getElementById("compraCupoTexto").textContent = `Disponibles: ${p.cupo} boletos.`;

  actualizarCalculoCompra();
  new bootstrap.Modal(document.getElementById("modalCompra")).show();
};

function actualizarCalculoCompra() {
  const inputCant = document.getElementById("compraCantidad");
  const subtotal = parseFloat(inputCant.dataset.precio || 0) * parseInt(inputCant.value || 0, 10);
  const iva = subtotal * 0.16;
  document.getElementById("resumenSubtotal").textContent = `$${subtotal.toFixed(2)}`;
  document.getElementById("resumenIva").textContent = `$${iva.toFixed(2)}`;
  document.getElementById("resumenTotal").textContent = `$${(subtotal + iva).toFixed(2)}`;
}

function mostrarFacturaDigital(factura) {
  document.getElementById("contenidoFacturaImprimible").innerHTML = `
    <div class="border rounded p-3 bg-white">
      <div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
        <div><h3 class="h6 fw-bold text-primary mb-0">CineLibre</h3><small class="text-muted">Comprobante de Compra</small></div>
        <span class="badge bg-dark">${factura.folio}</span>
      </div>
      <div class="small mb-3">
        <p class="mb-1"><strong>Fecha:</strong> ${factura.fecha}</p>
        <p class="mb-1"><strong>Cliente:</strong> ${factura.clienteNombre}</p>
        <p class="mb-0"><strong>RFC:</strong> ${factura.rfc}</p>
      </div>
      <table class="table table-sm table-bordered small">
        <thead class="table-light"><tr><th>Película</th><th class="text-center">Cant.</th><th class="text-end">Subtotal</th></tr></thead>
        <tbody>
          <tr>
            <td><strong>${factura.peliculaTitulo}</strong><br><span class="text-muted">${factura.sala}</span></td>
            <td class="text-center">${factura.cantidad}</td>
            <td class="text-end">$${factura.subtotal.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <div class="text-end small">
        <p class="mb-1">Subtotal: $${factura.subtotal.toFixed(2)}</p>
        <p class="mb-1">IVA (16%): $${factura.iva.toFixed(2)}</p>
        <p class="fs-6 text-success fw-bold mb-0">Total: $${factura.total.toFixed(2)} MXN</p>
      </div>
    </div>`;
  new bootstrap.Modal(document.getElementById("modalFactura")).show();
}

function actualizarHistorialUsuario(sesion) {
  const ventas = JSON.parse(localStorage.getItem(KEY_VENTAS)) || [];
  const misCompras = ventas.filter((v) => v.clienteUsuario === sesion.user);
  document.getElementById("contadorMisCompras").textContent = misCompras.length;
  const tbody = document.getElementById("tablaMisCompras");

  if (misCompras.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-3 small">Aún no tienes compras.</td></tr>`;
    return;
  }
  tbody.innerHTML = misCompras.map((c, i) => `
    <tr>
      <td><code>${c.folio}</code></td>
      <td>${c.peliculaTitulo}</td>
      <td class="small">${c.sala}</td>
      <td>${c.cantidad}</td>
      <td class="fw-bold">$${c.total.toFixed(2)}</td>
      <td><button type="button" class="btn btn-sm btn-outline-success" onclick="reabrirFacturaUsuario(${i})">Ver</button></td>
    </tr>`).join("");
}

window.reabrirFacturaUsuario = function (index) {
  const sesion = obtenerSesionActiva();
  const ventas = JSON.parse(localStorage.getItem(KEY_VENTAS)) || [];
  const misCompras = ventas.filter((v) => v.clienteUsuario === sesion.user);
  if (misCompras[index]) {
    bootstrap.Modal.getInstance(document.getElementById("modalMisCompras")).hide();
    mostrarFacturaDigital(misCompras[index]);
  }
};
