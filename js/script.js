'use strict';
// Para recibir los mensajes por correo
const URL_FORMSPREE = '';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// localStorage puede estar bloqueado en algunos navegadores
const memoria = {
  leer(clave) { try { return localStorage.getItem(clave); } catch { return null; } },
  guardar(clave, valor) { try { localStorage.setItem(clave, valor); } catch { /* sin almacenamiento */ } }
};

/* 1. Tema claro / oscuro */
function iniciarTema() {
  const boton = $('#btnTema');
  const aplicar = (tema) => {
    document.documentElement.setAttribute('data-bs-theme', tema);
    boton.textContent = tema === 'dark' ? '☀️ Modo claro' : '🌙 Modo oscuro';
    boton.setAttribute('aria-pressed', String(tema === 'dark'));
  };
  aplicar(memoria.leer('tema') || 'light');
  boton.addEventListener('click', () => {
    const nuevo = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
    aplicar(nuevo);
    memoria.guardar('tema', nuevo);
  });
}

/* 2. Modales con contenido dinámico (programas y galería) */
function iniciarModales() {
  const modal = $('#modalPrograma');
  if (modal) {
    modal.addEventListener('show.bs.modal', (evento) => {
      const d = evento.relatedTarget.dataset;
      $('#modalTitulo').textContent = d.nombre;
      // Usa la misma foto de la tarjeta, sin importar su nombre o formato
      $('#modalImg').src = evento.relatedTarget.closest('.card').querySelector('img').getAttribute('src');
      $('#modalImg').alt = `Foto del programa ${d.nombre}`;
      $('#modalEdad').textContent = d.edad;
      $('#modalHorario').textContent = d.horario;
      $('#modalPrecio').textContent = d.precio;
      $('#modalTemas').replaceChildren(...d.temas.split('|').map((tema) => {
        const li = document.createElement('li');
        li.textContent = tema;
        return li;
      }));
      $('#modalInscribir').href = `contacto.html?programa=${d.id}`;
    });
  }
  const galeria = $('#modalGaleria');
  if (galeria) {
    galeria.addEventListener('show.bs.modal', (evento) => {
      const d = evento.relatedTarget.dataset;
      $('#galeriaTitulo').textContent = d.titulo;
      $('#galeriaImg').src = d.src;
      $('#galeriaImg').alt = d.titulo;
    });
  }
}

/* 3. Cotizador de mensualidades */
function iniciarCotizador() {
  const form = $('#formCotizador');
  if (!form) return;
  const calcular = () => {
    const precio = Number($('#cPrograma').value);
    const meses = Number($('#cMeses').value);
    const personas = Math.min(10, Math.max(1, Math.floor(Number($('#cPersonas').value)) || 1));
    let descuento = meses === 6 ? 0.10 : meses === 3 ? 0.05 : 0;
    if (personas >= 2) descuento += 0.05;
    const uniforme = $('#cUniforme').checked ? 120 * personas : 0;
    const total = precio * meses * personas * (1 - descuento) + uniforme;
    $('#resultado').innerHTML =
      `Total estimado<strong>Bs ${total.toFixed(2)}</strong>` +
      `${personas} inscrito(s) · ${meses} mes(es) · descuento aplicado: ${Math.round(descuento * 100)} %`;
  };
  form.addEventListener('input', calcular);
  form.addEventListener('submit', (e) => e.preventDefault());
  calcular();
}

/* 4. Validación del formulario con alertas dinámicas */
const REGLAS = {
  nombre: (v) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’-]{2,}(\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’-]{2,})+$/.test(v),
  correo: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
  telefono: (v) => /^[67]\d{7}$/.test(v.replace(/[\s-]/g, '')),
  edad: (v) => /^\d+$/.test(v) && Number(v) >= 5 && Number(v) <= 60,
  programa: (v) => v !== '',
  mensaje: (v) => v.length >= 10,
  acepto: (v, campo) => campo.checked
};

function validarCampo(campo) {
  const valido = REGLAS[campo.id](campo.value.trim(), campo);
  campo.classList.toggle('is-valid', valido);
  campo.classList.toggle('is-invalid', !valido);
  campo.setAttribute('aria-invalid', String(!valido));
  return valido;
}

function mostrarAlerta(tipo, texto) {
  const alerta = document.createElement('div');
  alerta.className = `alert alert-${tipo} alert-dismissible fade show`;
  alerta.setAttribute('role', 'alert');
  alerta.textContent = texto; // textContent evita inyección de HTML
  const cerrar = document.createElement('button');
  cerrar.type = 'button';
  cerrar.className = 'btn-close';
  cerrar.dataset.bsDismiss = 'alert';
  cerrar.setAttribute('aria-label', 'Cerrar');
  alerta.appendChild(cerrar);
  $('#alertas').replaceChildren(alerta);
  alerta.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function iniciarFormulario() {
  const form = $('#formContacto');
  if (!form) return;
  const campos = Object.keys(REGLAS).map((id) => $(`#${id}`));
  const contar = () => { $('#cuentaMensaje').textContent = $('#mensaje').value.length; };

  // Programa preseleccionado al llegar desde un modal
  const elegido = new URLSearchParams(location.search).get('programa');
  if ([...$('#programa').options].some((o) => o.value === elegido)) $('#programa').value = elegido;

  campos.forEach((campo) => {
    campo.addEventListener('blur', () => validarCampo(campo));
    campo.addEventListener('input', () => { if (campo.classList.contains('is-invalid')) validarCampo(campo); });
  });
  $('#mensaje').addEventListener('input', contar);

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const errores = campos.filter((campo) => !validarCampo(campo));
    if (errores.length) {
      mostrarAlerta('danger', `Revisa el formulario: hay ${errores.length} campo(s) por corregir.`);
      errores[0].focus({ preventScroll: true });
      return;
    }
    const boton = form.querySelector('[type="submit"]');
    const nombre = $('#nombre').value.trim().split(/\s+/)[0];
    boton.disabled = true;
    try {
      if (URL_FORMSPREE) {
        const respuesta = await fetch(URL_FORMSPREE, {
          method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }
        });
        if (!respuesta.ok) throw new Error('Error de envío');
      }
      mostrarAlerta('success', `¡Gracias, ${nombre}! Tu mensaje fue enviado, te contactamos pronto.`);
      form.reset();
      contar();
      campos.forEach((c) => c.classList.remove('is-valid', 'is-invalid'));
    } catch {
      mostrarAlerta('warning', 'No se pudo enviar la solicitud. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      boton.disabled = false;
    }
  });
}

/* 5. Contadores animados */
function iniciarContadores() {
  const numeros = $$('[data-contador]');
  if (!numeros.length || !('IntersectionObserver' in window)) return;
  const observador = new IntersectionObserver((entradas) => entradas.forEach((entrada) => {
    if (!entrada.isIntersecting) return;
    const el = entrada.target;
    const meta = Number(el.dataset.contador);
    let actual = 0;
    const reloj = setInterval(() => {
      el.textContent = ++actual;
      if (actual >= meta) clearInterval(reloj);
    }, 900 / meta);
    observador.unobserve(el);
  }), { threshold: 0.6 });
  numeros.forEach((n) => observador.observe(n));
}

/* 6. Botón volver arriba y año actual */
function iniciarUtilidades() {
  const arriba = $('#btnArriba');
  window.addEventListener('scroll', () => arriba.classList.toggle('visible', window.scrollY > 400), { passive: true });
  arriba.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  $$('.anio').forEach((el) => { el.textContent = new Date().getFullYear(); });
}

/* 7. Aparición de bloques al hacer scroll */
function iniciarEfectos() {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observador = new IntersectionObserver((entradas) => entradas.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('visto'); observador.unobserve(e.target); }
  }), { threshold: 0.1 });
  $$('.section-head, .feature, .step').forEach((el) => { el.classList.add('revelar'); observador.observe(el); });
}

/* 8. Filtro de horarios por día */
function iniciarHorarios() {
  const botones = $$('[data-dia]');
  botones.forEach((boton) => boton.addEventListener('click', () => {
    botones.forEach((b) => {
      b.classList.toggle('active', b === boton);
      b.setAttribute('aria-pressed', String(b === boton));
    });
    $$('[data-dias]').forEach((fila) => {
      fila.classList.toggle('d-none', boton.dataset.dia !== 'todos' && !fila.dataset.dias.includes(boton.dataset.dia));
    });
  }));
}

/* 9. Videos YouTube */
function iniciarVideos() {
  if (location.protocol !== 'file:') return; // publicado: reproductor normal
  $$('iframe[src*="youtube"]').forEach((video) => {
    const id = video.src.split('/embed/')[1].split('?')[0];
    const enlace = document.createElement('a');
    enlace.className = 'video-local';
    enlace.href = `https://www.youtube.com/watch?v=${id}`;
    enlace.target = '_blank';
    enlace.rel = 'noopener';
    enlace.style.backgroundImage = `url("https://i.ytimg.com/vi/${id}/hqdefault.jpg")`;
    enlace.setAttribute('aria-label', `Ver en YouTube: ${video.title}`);
    enlace.innerHTML = '<span>▶ Ver en YouTube</span>';
    video.replaceWith(enlace);
  });
}

iniciarTema();
iniciarVideos();
iniciarModales();
iniciarCotizador();
iniciarFormulario();
iniciarContadores();
iniciarUtilidades();
iniciarEfectos();
iniciarHorarios();