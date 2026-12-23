import axios from "axios";
import Swal from "sweetalert2";
import html2pdf from "html2pdf.js";
import { TabulatorFull as Tabulator } from "tabulator-tables";
import "tabulator-tables/dist/css/tabulator_simple.min.css";
let usuarioActual = null;
let pageSizePersonas = 10;
let personaSeleccionada = null;
let filaFolioEnEdicion = null;
let claveFolioEnEdicion = null;
let snapshotEdicionFolio = null;
let folioRegistroActual = null;
let pdfJsCvPromise = null;
const REQUISITO_POR_FOLIO = { 1: 88, 2: 24, 3: 19, 4: 21, 5: 20, 11: 30, 21: 1, 8: 7, 65: 18, 81: 41 };
const archivoInput = document.getElementById("archivoInput");
const btnSeleccionar = document.getElementById("btnSeleccionar");
const listaArchivos = document.getElementById("listaArchivos");
btnSeleccionar.addEventListener("click", () => archivoInput.click());
(async () => {
  usuarioActual = await getUsuario();
  getPersonal();
  const init = () => {
    seleccionarPrimeraSucursalValida();
    setTimeout(() => {
      reloadTabla();
      cargarIndicadores();
    }, 100);
  };
  if (document.readyState === "complete" || document.readyState === "interactive") {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
const tblPersonas = new Tabulator("#tblPersonas", {
  height: "100%",
  layout: "fitColumns",
  responsiveLayout: "collapse",
  ajaxConfig: "GET",
  pagination: true,
  paginationMode: "remote",
  paginationSize: pageSizePersonas,
  paginationDataSent: { page: "page", size: "size" },
  paginationDataReceived: { data: "data", last_page: "last_page", last_row: "total" },
  paginationElement: document.getElementById("tablaPaginacion"),
  rowHeader: { formatter: "responsiveCollapse", width: 30, minWidth: 30, hozAlign: "center", resizable: false, headerSort: false },
  locale: "es",
  langs: {
    es: { pagination: { first: "\xAB", prev: "\u2039", next: "\u203A", last: "\xBB" } }
  },
  ajaxResponse: function(url, params, response) {
    this._totalFiltrado = response.total;
    return response;
  },
  ajaxURLGenerator: function(url, config, params) {
    let codSucursal = document.getElementById("sucursal").value;
    if (!codSucursal || codSucursal === "-Seleccionar-" || codSucursal === "00") codSucursal = "0";
    params.search = document.getElementById("buscarPersonal").value.trim();
    params.codSucursal = codSucursal;
    params.tipo_per = document.getElementById("tipo_per")?.value || "TODOS";
    params.vigencia = document.getElementById("filtroVigencia")?.value || "";
    const filtroDJ = document.getElementById("filtroDJ")?.value || "TODOS";
    if (filtroDJ === "SI") params.tiene_folio_25 = "1";
    else if (filtroDJ === "NO") params.tiene_folio_25 = "0";
    const url_final = `${url}?${new URLSearchParams(params).toString()}`;
    console.log("URL generada:", url_final);
    return url_final;
  },
  rowFormatter: function(row) {
    const vigente = row.getData().PERS_VIGENCIA;
    if (vigente !== "SI") {
      row.getElement().style.backgroundColor = "#ffe5e5";
      row.getElement().style.color = "#7a1f1f";
    }
  },
  columns: [
    {
      title: "N\xB0",
      field: "nro_fila_estatico",
      // Asignamos un identificador para llamarlo luego
      formatter: function() {
        return "";
      },
      // Lo dejamos vacío porque lo inyectaremos post-render
      hozAlign: "center",
      width: 45,
      headerSort: false,
      responsive: false
    },
    { title: "C\xF3d.", field: "CODI_PERS", hozAlign: "center", width: 75, responsive: false },
    {
      title: "Apellidos",
      field: "apellidos",
      hozAlign: "left",
      minWidth: 105,
      widthGrow: 1,
      responsive: false,
      formatter: function(cell) {
        let val = cell.getValue() || "";
        return val.toLowerCase().split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
      }
    },
    {
      title: "Nombres",
      field: "nombres",
      hozAlign: "left",
      minWidth: 110,
      widthGrow: 1,
      responsive: false,
      formatter: function(cell) {
        let val = cell.getValue() || "";
        const nombre = val.toLowerCase().split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        return `<span>${nombre}</span>`;
      }
    },
    { title: "Nro Doc.", field: "nroDoc", hozAlign: "center", width: 95, responsive: false },
    { title: "Sucursal", field: "sucursal", hozAlign: "center", minWidth: 90, widthGrow: 1, responsive: 0 },
    {
      title: "Tipo",
      field: "TIPOTRAB2",
      hozAlign: "center",
      minWidth: 145,
      widthGrow: 1,
      formatter: function(cell) {
        let val = cell.getValue() || "";
        val = val.replace("OPER", "OPERATIVO").replace("ADMIN", "ADMINISTRATIVO");
        let color = "bg-gray-100 border-gray-300 text-gray-800 shadow-sm";
        if (val.toUpperCase().includes("OPERATIVO")) {
          color = "bg-blue-100 border-blue-400 text-blue-800 shadow-sm";
        } else if (val.toUpperCase().includes("ADMINISTRATIVO")) {
          color = "bg-purple-100 border-purple-500 text-purple-800 shadow-sm";
        } else if (val.toUpperCase().includes("ESPECIAL")) {
          color = "bg-orange-100 border-orange-500 text-orange-800 shadow-sm";
        }
        return val ? `<span class="inline-flex items-center justify-center rounded-full border ${color} px-2 py-1 text-[10px] font-bold tracking-wider whitespace-nowrap">${val}</span>` : "\u2014";
      }
    },
    {
      title: "Acciones",
      field: "acciones",
      width: 150,
      minWidth: 145,
      hozAlign: "center",
      headerSort: false,
      responsive: false,
      formatter: function() {
        let html = `<button type="button" class="btn rounded-full docs-btn bg-success/25 text-success hover:bg-success hover:text-white px-2 py-1 text-xs">Folios</button>`;
        if (usuarioActual?.tipo_rol != 8) {
          html += ` <button type="button" class="btn rounded-full legajo-btn bg-warning/25 text-warning hover:bg-warning hover:text-white px-2 py-1 text-xs">Legajos</button>`;
          html += ` <button type="button" class="hidden btn rounded-full bio-btn bg-info/25 text-info hover:bg-info hover:text-white"><i class="fa fa-fingerprint bio-btn"></i></button>`;
        }
        return html;
      },
      cellClick: function(e, cell) {
        const registro = cell.getRow().getData();
        const codigo = registro.CODI_PERS;
        const persona = obtenerNombreCompleto(registro);
        document.getElementById("codPersonal").value = codigo;
        updateCardTitle(persona);
        if (e.target.classList.contains("docs-btn")) {
          personaSeleccionada = registro;
          document.getElementById("selectTipoFolio").value = "TODOS";
          document.getElementById("buscarFolio").value = "";
          getDocsObligatorios(codigo);
          document.getElementById("btn-modal-folios").click();
          setTimeout(() => tblDocs.redraw(true), 300);
        } else if (e.target.classList.contains("bio-btn")) {
          verBiometrico(codigo, persona);
        } else if (e.target.classList.contains("legajo-btn")) {
          document.getElementById("btn-modal-legajos").click();
          setTimeout(() => tblLegajos.redraw(true), 300);
        }
      }
    }
  ]
});
tblPersonas.on("dataLoaded", function() {
  const total = this._totalFiltrado || 0;
  const page = this.getPage();
  const size = this.getPageSize();
  const start = (page - 1) * size + 1;
  const end = Math.min(page * size, total);
  document.getElementById("tablaInfo").innerText = `${start}-${end} de ${total} registros`;
});
tblPersonas.on("renderComplete", function() {
  if (this._ultimoFiltro) resaltarTexto(this._ultimoFiltro);
  const page = this.getPage() || 1;
  const size = this.getPageSize() || 10;
  const offset = (page - 1) * size;
  this.getRows("active").forEach((row, index) => {
    const cell = row.getCell("nro_fila_estatico");
    if (cell) {
      cell.getElement().innerHTML = `<span class="text-gray-700 font-medium">${offset + index + 1}</span>`;
    }
  });
});
const tblDocs = new Tabulator("#tblDocs", {
  height: "100%",
  layout: "fitDataFill",
  responsiveLayout: "collapse",
  pagination: true,
  paginationSize: 10,
  locale: "es",
  langs: {
    es: {
      pagination: { first: "Primero", last: "\xDAltimo", prev: "Anterior", next: "Siguiente", all: "Todo" },
      data: { empty: "No hay datos disponibles" }
    }
  },
  columns: [
    { title: "Folio", field: "documento", hozAlign: "left", width: "30%" },
    {
      title: "Obligatorio",
      field: "tipo_folio",
      hozAlign: "center",
      width: "10%",
      formatter: function(cell) {
        const val = cell.getValue();
        if (!val) return "\u2014";
        const isPrincipal = val.toUpperCase() === "PRINCIPAL";
        const color = isPrincipal ? "bg-blue-100 border-blue-400 text-blue-800 shadow-sm" : "bg-purple-100 border-purple-500 text-purple-800 shadow-sm";
        const label = isPrincipal ? "SI" : "NO";
        return `<span class="inline-flex items-center rounded-full border px-3 py-0.5 text-[10px] font-bold tracking-wider uppercase ${color}">${label}</span>`;
      }
    },
    {
      title: "Emisi\xF3n",
      field: "fecha_emision",
      hozAlign: "center",
      width: "20%",
      formatter: function(cell) {
        const val = formatearFechaInput(cell.getValue());
        return !val ? '<span class="rounded-full bg-warning/25">&nbsp;&nbsp;PENDIENTE&nbsp;&nbsp;</span>' : val;
      }
    },
    {
      title: "Caducidad",
      field: "fecha_caducidad",
      hozAlign: "center",
      width: "20%",
      formatter: function(cell) {
        const data = cell.getRow().getData();
        const fechaCaducidad = formatearFechaInput(cell.getValue());
        const vigente = parseInt(data.vigente);
        if (!fechaCaducidad && data.vencimiento == 1) return '<span class="rounded-full bg-warning/25">&nbsp;&nbsp;PENDIENTE&nbsp;&nbsp;</span>';
        if (!fechaCaducidad && data.vencimiento != 1) return '<span class="rounded-full bg-black/10">&nbsp;&nbsp;NO TIENE&nbsp;&nbsp;</span>';
        return vigente === 1 ? `<span class="text-vigente-800 font-bold">${fechaCaducidad}</span>` : `<span class="text-vencido-800 font-bold">${fechaCaducidad}</span>`;
      }
    },
    {
      title: "Acciones",
      field: "acciones",
      hozAlign: "center",
      width: "20%",
      headerSort: false,
      formatter: function(cell) {
        const data = cell.getRow().getData();
        const registrado = !!(data.fecha_emision || parseInt(data.vigente) === 1 || parseInt(data.vigente) === 0);
        const editarBtn = registrado ? `
                    <button type="button" class="btn rounded-full edit-folio-btn bg-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white" title="Editar/Ver">
                        <i class="fa fa-pencil edit-folio-btn"></i>
                    </button>` : "";
        return `
                    <button type="button" class="btn rounded-full charge-btn bg-success/25 text-success hover:bg-success hover:text-white" title="Subir archivo">
                        <i class="fa fa-cloud-upload charge-btn"></i>
                    </button>
                    <button type="button" class="btn rounded-full viewdoc-btn bg-warning/25 text-warning hover:bg-warning hover:text-white" title="Ver archivo">
                        <i class="fa fa-eye viewdoc-btn"></i>
                    </button>${editarBtn}`;
      },
      cellClick: function(e, cell) {
        const dataTbl = cell.getRow().getData();
        const codFolio = parseInt(dataTbl.codFolio);
        const esDJ = codFolio === 25;
        const esCV = codFolio === 65;
        if (e.target.classList.contains("charge-btn")) {
          window.parentModalToReopen = "modal-folios-personal";
          document.querySelector("#modal-file h3.modal-title").textContent = `Documento: ${dataTbl.documento}`;
          document.getElementById("codFolioActual").value = codFolio;
          if (esDJ) {
            archivoInput.setAttribute("accept", "application/pdf");
            archivoInput.multiple = false;
            mostrarAvisoTipo("Solo se permite PDF. M\xE1x. 1 MB.");
            if (dataTbl.vencimiento == 0) {
              document.getElementById("divCaducidad").classList.add("hidden");
              document.getElementById("fecha_caducidad").removeAttribute("required");
            } else {
              document.getElementById("divCaducidad").classList.remove("hidden");
              document.getElementById("fecha_caducidad").setAttribute("required", "required");
            }
            limpiarModalDj();
          } else {
            const cantHojas = parseInt(dataTbl.cantidad_hojas || 1);
            console.log("CANTIDAD DE HOJAS ", dataTbl.cantidad_hojas);
            console.log("CANTIDAD DE HOJAS mensaje ->  ", cantHojas);
            archivoInput.setAttribute("accept", esCV ? ".jpg,.jpeg,.png,.pdf" : "image/jpeg");
            archivoInput.multiple = esCV || cantHojas > 1;
            console.log("CANTIDAD DE HOJAS mensaje ->  ", cantHojas > 1);
            console.log("NPUT SUBIR ->  ", archivoInput);
            if (esCV) {
              mostrarAvisoTipo("CV: puedes cargar una imagen, varias p\xE1ginas o un PDF. M\xE1x. 1.2 MB por archivo.");
            } else if (cantHojas > 1) {
              mostrarAvisoTipo(`Se requieren ${cantHojas} im\xE1genes JPG. M\xE1x. 1 MB cada una.`);
            } else {
              mostrarAvisoTipo("Solo im\xE1genes JPG. M\xE1x. 1 MB.");
            }
            document.querySelector("#txtPeriodo").textContent = dataTbl.periodo ?? "";
            document.querySelector("#txtCantHojas").textContent = cantHojas;
            document.getElementById("cantArchivos").value = cantHojas;
            document.getElementById("codFolio").value = codFolio;
            document.getElementById("meses").value = dataTbl.meses ?? "";
            if (dataTbl.vencimiento == 0) {
              document.getElementById("divCaducidad").classList.add("hidden");
              document.getElementById("fecha_caducidad").removeAttribute("required");
            } else {
              document.getElementById("divCaducidad").classList.remove("hidden");
              document.getElementById("fecha_caducidad").setAttribute("required", "required");
            }
            limpiarModal();
          }
          const elFechaEmision = document.getElementById("fecha_emision");
          const elFechaCad = document.getElementById("fecha_caducidad");
          if (elFechaEmision && dataTbl.fecha_emision)
            elFechaEmision.value = formatearFechaInput(dataTbl.fecha_emision);
          if (elFechaCad && dataTbl.fecha_caducidad)
            elFechaCad.value = formatearFechaInput(dataTbl.fecha_caducidad);
          document.getElementById("btn-modal-docs").click();
        }
        if (e.target.classList.contains("viewdoc-btn")) {
          window.parentModalToReopen = "modal-folios-personal";
          if (normalizarTexto(dataTbl.documento) === "CURRICULUM VITAE DOCUMENTADO") {
            abrirPrevisualizacionCV(dataTbl);
            return;
          }
          if (normalizarTexto(dataTbl.documento) === "VERIFICACION DOMICILIARIA") {
            abrirPrevisualizacionVerificacionDomiciliaria(dataTbl);
            return;
          }
          if (normalizarTexto(dataTbl.documento) === "EVALUACION DEL POSTULANTE") {
            abrirFolioRegistrado(dataTbl, cell.getRow());
            return;
          }
          if (esDJ) {
            window.open(`${VITE_URL_APP}/ver-dj/${dataTbl.codPersonal}`, "_blank");
          } else {
            axios.get(`${VITE_URL_APP}/api/get-view-documents/${dataTbl.codPersonal}/${codFolio}`).then((response) => {
              if (response.data.success !== true) {
                Swal.fire({ title: "No se encontraron documentos v\xE1lidos", icon: "info" });
                return;
              }
              document.querySelector("#modal-view-docs .modal-title").textContent = dataTbl.personal ?? "";
              document.querySelector("#modal-view-docs #txtDocSelec").textContent = dataTbl.documento ?? "";
              const visor = document.getElementById("visorDocs");
              visor.innerHTML = "";
              const rutas = response.data.rutas;
              const esFotocontrol = codFolio === 7 || normalizarTexto(dataTbl.documento || "").includes("FOTOCONTROL");
              // Fotocontrol: mostrar anverso + reverso juntos (lado a lado), no uno debajo del otro
              const ladoALado = esFotocontrol && rutas.length === 2;
              visor.className = ladoALado
                ? "grid grid-cols-1 sm:grid-cols-2 gap-3 px-5 py-4"
                : "flex flex-col gap-3 px-5 py-4";
              rutas.forEach((ruta, indice) => {
                const rutaCompleta = /^https?:\/\//i.test(ruta) ? ruta : `http://${String(ruta).replace(/^\/+/, "")}`;
                const contenedor = document.createElement("div");
                contenedor.className = "w-full";
                if (esFotocontrol) {
                  const etiqueta = document.createElement("p");
                  etiqueta.className = "text-xs font-semibold uppercase text-gray-500 mb-1";
                  etiqueta.textContent = indice === 0 ? "Anverso" : (indice === 1 ? "Reverso" : `Parte ${indice + 1}`);
                  contenedor.appendChild(etiqueta);
                }
                if (/\.pdf(?:[?#]|$)/i.test(rutaCompleta)) {
                  const pdf = document.createElement("iframe");
                  pdf.src = rutaCompleta;
                  pdf.title = `Documento de ${dataTbl.documento ?? "folio"}`;
                  pdf.className = "w-full h-[75vh] min-h-[500px] rounded-md border";
                  contenedor.appendChild(pdf);
                } else {
                  const imagen = document.createElement("img");
                  imagen.src = rutaCompleta;
                  imagen.alt = `Documento de ${dataTbl.documento ?? "folio"}`;
                  imagen.className = ladoALado ? "w-full rounded-md" : "w-full max-w-[700px] rounded-md";
                  contenedor.appendChild(imagen);
                }
                visor.appendChild(contenedor);
              });
              document.getElementById("btn-modal-view-docs").click();
            }).catch(() => Swal.fire({ title: "Problema al encontrar documentos", icon: "error" }));
          }
          return;
        }
        if (e.target.classList.contains("edit-folio-btn")) {
          abrirFolioRegistrado(dataTbl, cell.getRow());
          return;
        }
      }
    }
  ]
});
async function abrirPrevisualizacionCV(folio) {
  try {
    const codPersonal = folio.codPersonal || document.getElementById("codPersonal").value;
    const { data } = await axios.get(`${VITE_URL_APP}/api/cv-personal/${encodeURIComponent(codPersonal)}`);
    let registroCV = {};
    if (folio.codFolio && folio.codRequisito) {
      try {
        const urlRegistro = `${VITE_URL_APP}/api/get-folio-registrado/${encodeURIComponent(codPersonal)}/${encodeURIComponent(folio.codFolio)}/${encodeURIComponent(folio.codRequisito)}`;
        const respuestaRegistro = await axios.get(urlRegistro);
        registroCV = respuestaRegistro.data || {};
      } catch (errorRegistro) {
        console.warn("No se pudieron consultar las secciones registradas del CV:", errorRegistro);
      }
    }
    const valores = {
      nombres: data.nombres,
      apellidos: data.apellidos,
      documento: data.documento,
      pais: data.pais,
      fecha_nacimiento: data.fecha_nacimiento,
      edad: data.edad,
      direccion: data.direccion,
      departamento: data.departamento,
      provincia: data.provincia,
      distrito: data.distrito,
      telefono: data.telefono,
      correo: data.correo,
      emergencia: data.emergencia
    };
    document.querySelectorAll("[data-cv-preview]").forEach((element) => {
      const valor = valores[element.dataset.cvPreview];
      element.textContent = valor === null || valor === void 0 || String(valor).trim() === "" ? "\u2014" : String(valor).trim();
    });
    renderizarSeccionPreviaCV("academica", registroCV.formacion_academica || []);
    renderizarSeccionPreviaCV("profesional", registroCV.formacion_profesional || []);
    renderizarSeccionPreviaCV("experiencia", registroCV.experiencia_laboral || []);
    renderizarReferenciasPreviaCV(registroCV.referencias_actuales || [], registroCV.referencias_anteriores || []);
    try {
      const { data: certificados } = await axios.get(`${VITE_URL_APP}/api/cv-certificados/${encodeURIComponent(codPersonal)}`);
      renderizarCertificadosCV("estudios", certificados.certificados_estudios || []);
      renderizarCertificadosCV("laborales", certificados.certificados_laborales || []);
    } catch (errorCertificados) {
      console.warn("No se pudieron consultar los certificados del CV:", errorCertificados);
      renderizarCertificadosCV("estudios", []);
      renderizarCertificadosCV("laborales", []);
    }
    const foto = document.getElementById("cv-preview-photo");
    const placeholderFoto = document.getElementById("cv-preview-photo-placeholder");
    foto.classList.add("hidden");
    placeholderFoto.classList.remove("hidden");
    foto.onload = () => {
      foto.classList.remove("hidden");
      placeholderFoto.classList.add("hidden");
    };
    foto.onerror = () => {
      foto.classList.add("hidden");
      placeholderFoto.classList.remove("hidden");
    };
    foto.src = `${VITE_URL_APP}/api/cv-media/foto/${encodeURIComponent(codPersonal)}`;
    document.getElementById("btn-modal-cv-preview").click();
  } catch (error) {
    const mensaje = error.response?.data?.message || "No se pudieron cargar los datos del curr\xEDculum.";
    Swal.fire({ title: "No se pudo generar la previsualizaci\xF3n", text: mensaje, icon: "error" });
  }
}
async function abrirPrevisualizacionVerificacionDomiciliaria(folio) {
  try {
    const codPersonal = folio.codPersonal || document.getElementById("codPersonal").value;
    if (!folio.codRequisito) throw new Error("No se encontr\xF3 la relaci\xF3n del folio para esta persona.");
    const url = `${VITE_URL_APP}/api/get-folio-registrado/${encodeURIComponent(codPersonal)}/${encodeURIComponent(folio.codFolio)}/${encodeURIComponent(folio.codRequisito)}`;
    const { data: registro } = await axios.get(url);
    const verificador = (registro.verificadores || []).find(
      (item) => String(item.codigo) === String(registro.verificador_codigo)
    );
    const nombreVerificador = verificador?.nombre || registro.verificador_nombre || "";
    const codigoPersonalVerificador = verificador?.cod_personal || registro.verificador_cod_personal;
    const firma = document.getElementById("vdo-preview-signature");
    const firmaPlaceholder = document.getElementById("vdo-preview-signature-placeholder");
    const nombreResponsable = document.getElementById("vdo-preview-responsable");
    nombreResponsable.textContent = nombreVerificador || "\u2014";
    firma.onload = () => {
      firma.classList.remove("hidden");
      firmaPlaceholder.classList.add("hidden");
    };
    firma.onerror = () => {
      firma.classList.add("hidden");
      firmaPlaceholder.classList.remove("hidden");
    };
    if (codigoPersonalVerificador) {
      firma.src = `${VITE_URL_APP}/api/cv-media/firma/${encodeURIComponent(codigoPersonalVerificador)}`;
    } else {
      firma.removeAttribute("src");
      firma.classList.add("hidden");
      firmaPlaceholder.classList.remove("hidden");
    }
    const valorFecha = fechaParaVistaVDO(registro.fecha_emision);
    const campos = {
      "Fecha": valorFecha,
      "Nombres y apellidos": registro.nombres_apellidos,
      "Doc. de Identidad": registro.documento,
      "Cargo": registro.cargo_personal,
      "Direcci\xF3n": registro.domicilio,
      "Dpto. / Prov. / Dist.": registro.ubicacion,
      "Tel\xE9fono": registro.telefono,
      "Estado civil": registro.estado_civil
    };
    document.querySelector('[data-vdo-preview="fecha"]').textContent = valorFecha || "\u2014";
    const contenedor = document.getElementById("vdo-preview-sections");
    contenedor.replaceChildren();
    agregarSeccionPreviaVDO(contenedor, "Datos personales", Object.entries(campos).slice(1));
    agregarSeccionPreviaVDO(contenedor, "De la c\xF3nyuge", [
      ["Nombres y apellidos", registro.conyuge_nombre],
      ["Profesi\xF3n / Ocupaci\xF3n", registro.conyuge_profesion],
      ["Comparte domicilio permanentemente", marcarOpcionVDO(registro.conyuge_comparte_domicilio, { SI: "S\xED ( X )   No (   )", NO: "S\xED (   )   No ( X )" })],
      ["Empresa", registro.conyuge_empresa],
      ["Tel\xE9fono", registro.conyuge_telefono],
      ["Problemas de salud", registro.conyuge_salud]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Vulnerabilidad en el acceso y entorno a la vivienda", [
      ["V\xEDas de acceso", textoOpcionVDO(registro.vias_acceso, { SI: "S\xED", NO: "No" })],
      ["Iluminaci\xF3n", textoOpcionVDO(registro.iluminacion, { 1: "Buena", 2: "Mala", 3: "Regular" })],
      ["Entorno", registro.entorno],
      ["Puesto de polic\xEDa o vigilancia cerca", textoOpcionVDO(registro.vigilancia, { SI: "S\xED", NO: "No" })],
      ["Otros", registro.otros_acceso]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Vulnerabilidad de la vivienda", [
      ["Material de construcci\xF3n de la vivienda", textoOpcionVDO(registro.casa_material, { 1: "Noble", 2: "R\xFAstico" })],
      ["Seguridad en puertas, ventanas y techos", textoOpcionVDO(registro.casa_segura, { 1: "Buena", 2: "Mala", 3: "Regular" })],
      ["Tel\xE9fono u otro medio de comunicaci\xF3n", registro.casa_telefono],
      ["Espacio para quienes viven all\xED", textoOpcionVDO(registro.casa_espacio, { 1: "Muy c\xF3modo", 2: "C\xF3modo", 3: "Inc\xF3modo", 4: "Muy inc\xF3modo" })]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Informaci\xF3n del medio familiar", [
      ["Enfermos a su cargo", registro.enfermos],
      ["Discapacitados a su cargo", registro.discapacitado],
      ["Drogadicci\xF3n y alcoholismo", registro.drogas]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Comodidades", [
      ["Nevera", siNoDesdeBooleanoVDO(registro.nevera)],
      ["Loza y cubiertos", siNoDesdeBooleanoVDO(registro.loza)],
      ["Tipo de cocina", textoOpcionVDO(registro.cocina, { 1: "Gas", 2: "El\xE9ctrica", 3: "Otro" })],
      ["Nro. televisores", registro.televisores],
      ["Nro. veh\xEDculos", registro.vehiculos],
      ["Otras comodidades", registro.comodidades]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Informaci\xF3n econ\xF3mica", [
      ["\xBFCu\xE1les son los bienes que aspira tener la familia?", registro.bienes_familia]
    ]);
    agregarSeccionPreviaVDO(contenedor, "Notoriedad social", [
      ["\xBFEs l\xEDder o participa activamente en grupos pol\xEDticos, religiosos, deportivos, etc.?", registro.lider_social],
      ["\xBFLo conocen los vecinos?", textoOpcionVDO(registro.conocido_vecinos, { SI: "S\xED", NO: "No" })]
    ], { preguntasYRespuestas: true });
    agregarSeccionPreviaVDO(contenedor, "Actividades de bienestar, recreaci\xF3n y deportes", [
      ["\xBFCu\xE1les han sido las tres \xFAltimas actividades m\xE1s importantes en las que ha participado?", registro.actividades],
      ["\xBFQu\xE9 es lo que m\xE1s le gustar\xEDa hacer a la familia?", registro.gusto_familia]
    ], { preguntasYRespuestas: true });
    agregarSeccionPreviaVDO(contenedor, "Conclusiones", [
      ["Principales fortalezas para no acceder a la presi\xF3n o al poder de convencimiento de la delincuencia", registro.conclusion_fortalezas],
      ["\xBFUbicar\xEDa a esta persona en un puesto de alto riesgo? \xBFPor qu\xE9?", registro.conclusion_riesgo]
    ], { preguntasYRespuestas: true });
    window.parentModalToReopen = "modal-folios-personal";
    document.getElementById("btn-modal-vdo-preview").click();
  } catch (error) {
    const mensaje = error.response?.data?.message || error.message || "No se pudo generar la previsualizaci\xF3n.";
    Swal.fire({ title: "No se pudo generar la previsualizaci\xF3n", text: mensaje, icon: "error" });
  }
}
function agregarSeccionPreviaVDO(contenedor, titulo, pares, opciones = {}) {
  const seccion = document.createElement("section");
  seccion.className = "vdo-preview-section";
  const encabezado = document.createElement("h3");
  encabezado.className = "mb-1 border-b border-gray-400 pb-2 font-semibold uppercase text-black";
  encabezado.textContent = titulo;
  seccion.appendChild(encabezado);
  if (opciones.preguntasYRespuestas) {
    const lista2 = document.createElement("div");
    lista2.className = "space-y-1 pt-0.5";
    pares.forEach(([pregunta, respuesta]) => {
      const bloque = document.createElement("div");
      bloque.className = "break-inside-avoid";
      const textoPregunta = document.createElement("p");
      textoPregunta.className = "font-normal text-black";
      textoPregunta.style.color = "#000";
      textoPregunta.textContent = pregunta;
      const respuestaBox = document.createElement("p");
      respuestaBox.className = "mt-0 pl-0 text-black font-normal whitespace-pre-wrap break-words";
      respuestaBox.textContent = respuesta === null || respuesta === void 0 || String(respuesta).trim() === "" ? "Sin respuesta registrada" : String(respuesta).trim();
      respuestaBox.style.color = "#000";
      bloque.append(textoPregunta, respuestaBox);
      lista2.appendChild(bloque);
    });
    seccion.appendChild(lista2);
    contenedor.appendChild(seccion);
    return;
  }
  const lista = document.createElement("dl");
  lista.className = "grid grid-cols-[minmax(9rem,auto)_1fr] gap-x-2 gap-y-0";
  pares.forEach(([etiqueta, dato]) => {
    const termino = document.createElement("dt");
    termino.className = "font-normal text-black";
    termino.style.color = "#000";
    termino.textContent = `${etiqueta}:`;
    const valor = document.createElement("dd");
    valor.className = "min-h-[14px] whitespace-pre-wrap break-words";
    valor.style.color = "#000";
    valor.textContent = dato === null || dato === void 0 || String(dato).trim() === "" ? "\u2014" : String(dato).trim();
    lista.append(termino, valor);
  });
  seccion.appendChild(lista);
  contenedor.appendChild(seccion);
}
function textoOpcionVDO(valor, opciones) {
  if (valor === null || valor === void 0 || String(valor).trim() === "") return "";
  const normalizado = normalizarTexto(valor);
  const clave = { S: "SI", N: "NO" }[normalizado] || normalizado;
  return opciones[clave] ?? opciones[String(valor).trim()] ?? String(valor);
}
function marcarOpcionVDO(valor, opciones) {
  const resultado = textoOpcionVDO(valor, opciones);
  return resultado || "";
}
function siNoDesdeBooleanoVDO(valor) {
  if (valor === null || valor === void 0 || String(valor).trim() === "") return "";
  return ["1", "SI", "S", "TRUE"].includes(normalizarTexto(valor)) ? "S\xED" : "No";
}
function fechaParaVistaVDO(valor) {
  if (!valor) return "";
  const texto = String(valor).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const [anio, mes, dia] = texto.split("-");
    return `${dia}/${mes}/${anio}`;
  }
  return texto;
}
document.getElementById("btn-exportar-vdo-pdf")?.addEventListener("click", async () => {
  const contenido = document.getElementById("vdo-preview-document");
  const persona = document.getElementById("codPersonal")?.value || "personal";
  const nombre = (document.querySelector('[data-vdo-preview="fecha"]')?.textContent || "visita").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_");
  try {
    await Promise.all([...contenido.querySelectorAll("img")].map((imagen) => {
      if (imagen.complete) return Promise.resolve();
      return new Promise((resolve) => {
        imagen.addEventListener("load", resolve, { once: true });
        imagen.addEventListener("error", resolve, { once: true });
        setTimeout(resolve, 5e3);
      });
    }));
    await html2pdf().set({
      margin: [6, 8, 6, 8],
      filename: `Verificacion_Domiciliaria_${persona}_${nombre}.pdf`,
      // html2pdf rasteriza el documento; PNG y mayor escala evitan artefactos
      // de compresión en letras y líneas finas.
      image: { type: "png" },
      html2canvas: { scale: 3, useCORS: true, allowTaint: false, backgroundColor: "#ffffff", scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css"], avoid: [".vdo-preview-section", ".vdo-preview-signature-block"] }
    }).from(contenido).save();
  } catch (error) {
    console.error("No se pudo generar el PDF de visita domiciliaria:", error);
    Swal.fire({ title: "No se pudo descargar el PDF", text: error.message || "Int\xE9ntalo nuevamente.", icon: "error" });
  }
});
document.getElementById("btn-exportar-cv-pdf")?.addEventListener("click", exportarPrevisualizacionCvPdf);
async function exportarPrevisualizacionCvPdf() {
  const contenido = document.getElementById("cv-preview-document");
  if (!contenido) return;
  const nombres = document.querySelector('[data-cv-preview="nombres"]')?.textContent?.trim() || "";
  const apellidos = document.querySelector('[data-cv-preview="apellidos"]')?.textContent?.trim() || "";
  const nombreArchivo = `Curriculum_Vitae_${nombres}_${apellidos}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  const contenedor = document.createElement("div");
  contenedor.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1;";
  const copia = contenido.cloneNode(true);
  copia.style.cssText += ";width:100%;max-width:none;min-height:0;margin:0;border:0;box-shadow:none;background:#fff;color:#111827;";
  copia.querySelectorAll("#cv-preview-academica-list, #cv-preview-profesional-list, #cv-preview-experiencia-list, #cv-preview-referencias-actuales, #cv-preview-referencias-anteriores").forEach((lista) => {
    lista.style.color = "#1f2937";
    lista.style.fontWeight = "500";
  });
  copia.querySelectorAll("img").forEach((imagen) => {
    imagen.loading = "eager";
  });
  contenedor.appendChild(copia);
  document.body.appendChild(contenedor);
  try {
    const iframesPdf = [...copia.querySelectorAll("iframe")];
    if (iframesPdf.length) await asegurarPdfJsCV();
    for (const iframe of iframesPdf) {
      const respuesta = await fetch(iframe.src, { credentials: "same-origin" });
      if (!respuesta.ok) throw new Error(`No se pudo cargar un certificado PDF (${respuesta.status}).`);
      const datosPdf = new Uint8Array(await respuesta.arrayBuffer());
      const pdf = await window.pdfjsLib.getDocument({ data: datosPdf }).promise;
      const paginas = document.createElement("div");
      for (let numero = 1; numero <= pdf.numPages; numero++) {
        const pagina = await pdf.getPage(numero);
        const viewport = pagina.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pagina.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
        const imagenPagina = document.createElement("img");
        imagenPagina.src = canvas.toDataURL("image/jpeg", 0.94);
        imagenPagina.alt = `P\xE1gina ${numero} del certificado`;
        paginas.appendChild(crearPaginaCertificadoCV(imagenPagina));
      }
      iframe.replaceWith(paginas);
    }
    ["estudios", "laborales"].forEach((tipo) => {
      const seccion = copia.querySelector(`#cv-preview-cert-${tipo}-section`);
      if (!seccion || seccion.classList.contains("hidden")) return;
      seccion.style.cssText += ";break-before:page;page-break-before:always;margin-top:0;padding-top:0;";
      seccion.querySelectorAll("img").forEach((imagen) => {
        if (imagen.closest(".cv-certificate-page")) return;
        imagen.replaceWith(crearPaginaCertificadoCV(imagen));
      });
      seccion.querySelectorAll(".cv-certificate-page").forEach((pagina, indice) => {
        if (indice > 0) pagina.classList.add("cv-pdf-new-page");
      });
    });
    await Promise.all([...copia.querySelectorAll("img")].map(
      (imagen) => imagen.complete ? Promise.resolve() : new Promise((resolve) => {
        imagen.addEventListener("load", resolve, { once: true });
        imagen.addEventListener("error", resolve, { once: true });
        setTimeout(resolve, 8e3);
      })
    ));
    await html2pdf().set({
      margin: [12, 12, 12, 12],
      filename: `${nombreArchivo || "Curriculum_Vitae"}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, allowTaint: false, backgroundColor: "#ffffff", scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: {
        mode: ["css", "legacy"],
        before: ["#cv-preview-cert-estudios-section", "#cv-preview-cert-laborales-section", ".cv-pdf-new-page"]
      }
    }).from(copia).save();
  } catch (error) {
    console.error("No se pudo generar el PDF del CV:", error);
    Swal.fire({ title: "No se pudo descargar el PDF", text: error.message || "Int\xE9ntalo nuevamente.", icon: "error" });
  } finally {
    contenedor.remove();
  }
}
function crearPaginaCertificadoCV(imagen) {
  const pagina = document.createElement("div");
  pagina.className = "cv-certificate-page";
  pagina.style.cssText = "height:245mm;break-inside:avoid;page-break-inside:avoid;display:flex;align-items:center;justify-content:center;overflow:hidden;";
  const imagenPagina = imagen.cloneNode(true);
  imagenPagina.classList.remove("h-auto", "max-h-[900px]", "w-auto", "max-w-full", "object-contain");
  imagenPagina.style.cssText += ";display:block;width:auto;height:auto;max-width:100%;max-height:235mm;object-fit:contain;border:1px solid #d1d5db;";
  pagina.appendChild(imagenPagina);
  return pagina;
}
async function asegurarPdfJsCV() {
  if (window.pdfjsLib) return;
  if (!pdfJsCvPromise) {
    pdfJsCvPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = () => {
        if (!window.pdfjsLib) return reject(new Error("PDF.js no est\xE1 disponible."));
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve();
      };
      script.onerror = () => reject(new Error("No se pudo cargar el lector de certificados PDF."));
      document.head.appendChild(script);
    });
  }
  await pdfJsCvPromise;
}
function renderizarSeccionPreviaCV(nombre, registros) {
  const seccion = document.getElementById(`cv-preview-${nombre}-section`);
  if (!seccion) return;
  const filas = Array.isArray(registros) ? registros.filter((registro) => {
    const campos = nombre === "experiencia" ? ["empresa", "cargo", "tiempo", "fecha_inicio", "fecha_cese"] : nombre === "profesional" ? ["curso_capacitacion", "descripcion", "fecha", "lugar", "vigencia"] : Object.keys(registro || {});
    return campos.some((campo) => registro?.[campo] !== null && String(registro?.[campo] ?? "").trim() !== "");
  }) : [];
  seccion.classList.toggle("hidden", filas.length === 0);
  if (nombre === "experiencia") {
    const lista2 = document.getElementById("cv-preview-experiencia-list");
    lista2.replaceChildren();
    filas.forEach((registro) => {
      const item = document.createElement("li");
      item.className = "space-y-1";
      [
        ["EMPRESA", registro.empresa],
        ["CARGO", registro.cargo],
        ["TIEMPO", obtenerTiempoExperienciaCV(registro)]
      ].forEach(([etiqueta, valor]) => {
        const linea = document.createElement("div");
        const nombreCampo = document.createElement("strong");
        nombreCampo.className = "mr-2 font-semibold";
        nombreCampo.textContent = etiqueta;
        const contenido = document.createElement("span");
        contenido.textContent = valor === null || valor === void 0 || String(valor).trim() === "" ? "\u2014" : String(valor).trim();
        linea.append(nombreCampo, document.createTextNode(": "), contenido);
        item.appendChild(linea);
      });
      lista2.appendChild(item);
    });
    return;
  }
  if (nombre === "profesional") {
    const lista2 = document.getElementById("cv-preview-profesional-list");
    lista2.replaceChildren();
    filas.forEach((registro) => {
      const item = document.createElement("li");
      item.className = "space-y-0.5";
      const curso = document.createElement("div");
      curso.className = "uppercase";
      const tituloCurso = registro.curso_capacitacion || registro.descripcion || "\u2014";
      const anio = String(registro.fecha || "").match(/\b(19|20)\d{2}\b/)?.[0];
      curso.textContent = `${tituloCurso}${anio ? ` (${anio})` : ""}`;
      const lugar = document.createElement("div");
      lugar.className = "uppercase";
      lugar.textContent = registro.lugar || "\u2014";
      item.append(curso, lugar);
      lista2.appendChild(item);
    });
    return;
  }
  const lista = document.getElementById("cv-preview-academica-list");
  if (!lista) return;
  lista.replaceChildren();
  const obtenerAnio = (valor) => String(valor || "").match(/\b(19|20)\d{2}\b/)?.[0] || "";
  filas.forEach((registro) => {
    const item = document.createElement("li");
    item.className = "space-y-1";
    const grado = document.createElement("strong");
    grado.className = "block font-semibold uppercase";
    grado.textContent = registro.grado_academico || "Formaci\xF3n acad\xE9mica";
    const detalle = document.createElement("p");
    const anioInicio = obtenerAnio(registro.fecha_inicio);
    const anioFin = obtenerAnio(registro.fecha_fin);
    const periodo = anioInicio || anioFin ? ` (${anioInicio || "****"} - ${anioFin || "ACTUALIDAD"})` : "";
    detalle.textContent = `${registro.descripcion || "\u2014"}${periodo}`;
    item.append(grado, detalle);
    lista.appendChild(item);
  });
}
function obtenerTiempoExperienciaCV(registro) {
  const anio = (valor) => String(valor || "").match(/\b(19|20)\d{2}\b/)?.[0] || "";
  const anioInicio = anio(registro?.fecha_inicio);
  const anioCese = anio(registro?.fecha_cese);
  if (anioInicio || anioCese) {
    const inicio = anioInicio || "****";
    const fin = anioCese || (normalizarTexto(registro?.vigencia) === "NO" ? "****" : "ACTUALIDAD");
    return `${inicio} - ${fin}`;
  }
  return registro?.tiempo && String(registro.tiempo).trim() ? String(registro.tiempo).trim() : "\u2014";
}
function renderizarReferenciasPreviaCV(actuales, anteriores) {
  const seccion = document.getElementById("cv-preview-referencias-section");
  const actualesBlock = document.getElementById("cv-preview-referencias-actuales-block");
  const anterioresBlock = document.getElementById("cv-preview-referencias-anteriores-block");
  const listas = [
    { datos: actuales, bloque: actualesBlock, lista: document.getElementById("cv-preview-referencias-actuales") },
    { datos: anteriores, bloque: anterioresBlock, lista: document.getElementById("cv-preview-referencias-anteriores") }
  ];
  let total = 0;
  listas.forEach(({ datos, bloque, lista }) => {
    const registros = Array.isArray(datos) ? datos.filter(
      (registro) => ["nombre", "cargo", "telefono", "correo"].some((campo) => String(registro?.[campo] ?? "").trim() !== "")
    ) : [];
    total += registros.length;
    bloque.classList.toggle("hidden", registros.length === 0);
    lista.replaceChildren();
    registros.forEach((registro) => {
      const item = document.createElement("li");
      item.className = "space-y-1";
      [
        ["NOMBRE", registro.nombre],
        ["CARGO", registro.cargo],
        ["CELULAR", registro.telefono],
        ["CORREO", registro.correo]
      ].forEach(([etiqueta, valor]) => {
        if (valor === null || valor === void 0 || String(valor).trim() === "") return;
        const linea = document.createElement("div");
        const nombreCampo = document.createElement("strong");
        nombreCampo.className = "mr-2 font-semibold";
        nombreCampo.textContent = etiqueta;
        const contenido = document.createElement("span");
        contenido.textContent = String(valor).trim();
        linea.append(nombreCampo, document.createTextNode(": "), contenido);
        item.appendChild(linea);
      });
      lista.appendChild(item);
    });
  });
  seccion.classList.toggle("hidden", total === 0);
}
function renderizarCertificadosCV(tipo, archivos) {
  const seccion = document.getElementById(`cv-preview-cert-${tipo}-section`);
  const contenedor = document.getElementById(`cv-preview-cert-${tipo}`);
  if (!seccion || !contenedor) return;
  const documentos = Array.isArray(archivos) ? archivos : [];
  contenedor.replaceChildren();
  seccion.classList.toggle("hidden", documentos.length === 0);
  documentos.forEach((documento, indice) => {
    const esPdf = String(documento.tipo || documento.url || "").toLowerCase().includes("pdf");
    const vista = esPdf ? document.createElement("iframe") : document.createElement("img");
    vista.src = documento.url;
    vista.title = `Certificado de ${tipo} ${indice + 1}`;
    vista.className = esPdf ? "h-[700px] w-full rounded border border-gray-200 bg-white" : "mx-auto block h-auto max-h-[900px] w-auto max-w-full border border-gray-200 bg-white object-contain shadow-sm";
    if (!esPdf) {
      vista.alt = `Certificado de ${tipo} ${indice + 1}`;
      vista.loading = "lazy";
    }
    contenedor.appendChild(vista);
  });
}
document.getElementById("tblDocs").addEventListener("dblclick", (event) => {
  if (event.target.closest("button, a, input, select")) return;
  const fila = event.target.closest(".tabulator-row");
  if (!fila) return;
  event.preventDefault();
  const row = tblDocs.getRow(fila);
  if (row) abrirFolioRegistrado(row.getData(), row);
});
function formatearFechaInput(fecha) {
  if (!fecha) return "";
  const texto = String(fecha).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
    const [y, m, d] = texto.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) return texto;
  const partes = texto.split("/");
  if (partes.length === 3 && partes[2].length === 4) return `${partes[0].padStart(2, "0")}/${partes[1].padStart(2, "0")}/${partes[2]}`;
  return texto;
}
function fechaAISO(valor) {
  if (!valor) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) return texto.slice(0, 10);
  const m = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return texto || null;
}
const tblLegajos = new Tabulator("#tblDocsLegajo", {
  height: "100%",
  layout: "fitDataFill",
  responsiveLayout: "collapse",
  columns: [
    { title: "Folio", field: "documento", hozAlign: "left", width: "40%" },
    {
      title: "Emisi\xF3n",
      field: "fecha_emision",
      hozAlign: "center",
      width: "20%",
      formatter: function(cell) {
        const val = formatearFechaInput(cell.getValue());
        return !val ? '<span class="rounded-full bg-warning/25">&nbsp;&nbsp;PENDIENTE&nbsp;&nbsp;</span>' : val;
      }
    },
    {
      title: "Caducidad",
      field: "fecha_caducidad",
      hozAlign: "center",
      width: "20%",
      formatter: function(cell) {
        const vigente = cell.getRow().getData().vigente;
        const fechaCaducidad = formatearFechaInput(cell.getValue());
        if (vigente == 1) return `<span class="text-vigente-800 font-bold">${fechaCaducidad || "--"}</span>`;
        if (vigente == 0) return `<span class="text-vencido-800 font-bold">${fechaCaducidad || "--"}</span>`;
        return '<span class="rounded-full bg-warning/25">&nbsp;&nbsp;PENDIENTE&nbsp;&nbsp;</span>';
      }
    },
    {
      title: "Acciones",
      field: "accionesy",
      hozAlign: "center",
      width: "20%",
      headerSort: false,
      formatter: function(cell) {
        const filePath = cell.getRow().getData().ruta_archivo;
        const url = "/storage/" + filePath;
        const viewBtn = filePath ? `<a href="${url}" target="_blank" class="btn rounded-full view-btn bg-info/25 text-info hover:bg-info hover:text-white"><i class="fa fa-eye"></i></a>` : `<a class="pointer-events-none btn rounded-full bg-gray-200 text-gray-400"><i class="fa fa-eye"></i></a>`;
        return `<button type="button" class="btn rounded-full charge-btn-leg bg-success/25 text-success hover:bg-success hover:text-white"><i class="fa fa-cloud-upload charge-btn-leg"></i></button> ${viewBtn}`;
      },
      cellClick: function(e, cell) {
        if (e.target.classList.contains("charge-btn-leg")) {
          window.parentModalToReopen = "modal-legajos-personal";
          const dataTbl = cell.getRow().getData();
          const codFolio = parseInt(dataTbl.codFolio);
          document.querySelector("#modal-file h3.modal-title").textContent = `Documento: ${dataTbl.documento}`;
          document.querySelector("#txtPeriodo").textContent = dataTbl.periodo ?? "";
          document.getElementById("codFolioActual").value = codFolio;
          document.getElementById("codFolio").value = codFolio;
          document.getElementById("meses").value = dataTbl.meses ?? "";
          const cantHojas = parseInt(dataTbl.cantidad_hojas || 1);
          archivoInput.setAttribute("accept", "image/jpeg");
          archivoInput.multiple = cantHojas > 1;
          if (cantHojas > 1) {
            mostrarAvisoTipo(`Se requieren ${cantHojas} im\xE1genes JPG. M\xE1x. 1 MB cada una.`);
          } else {
            mostrarAvisoTipo("Solo im\xE1genes JPG. M\xE1x. 1 MB.");
          }
          document.getElementById("cantArchivos").value = cantHojas;
          if (dataTbl.vencimiento == 0) {
            document.getElementById("divCaducidad").classList.add("hidden");
            document.getElementById("fecha_caducidad").removeAttribute("required");
          } else {
            document.getElementById("divCaducidad").classList.remove("hidden");
            document.getElementById("fecha_caducidad").setAttribute("required", "required");
          }
          limpiarModal();
          const elFechaEmision = document.getElementById("fecha_emision");
          const elFechaCad = document.getElementById("fecha_caducidad");
          if (elFechaEmision && dataTbl.fecha_emision)
            elFechaEmision.value = formatearFechaInput(dataTbl.fecha_emision);
          if (elFechaCad && dataTbl.fecha_caducidad)
            elFechaCad.value = formatearFechaInput(dataTbl.fecha_caducidad);
          document.getElementById("btn-modal-docs").click();
        }
      }
    }
  ]
});
const tblPersonasCN = new Tabulator("#tblPersonasCN", {
  height: "100%",
  layout: "fitDataFill",
  responsiveLayout: "collapse",
  columns: [
    { title: "C\xF3digo", field: "CODI_PERS", hozAlign: "center", width: "10%" },
    { title: "Personal", field: "personal", hozAlign: "left", width: "30%" },
    { title: "Nro Documento", field: "nroDoc", hozAlign: "center", width: "15%" },
    { title: "Sucursal", field: "sucursal", hozAlign: "center", width: "18%" }
  ]
});
function limpiarModal() {
  document.getElementById("fecha_emision").value = "";
  document.getElementById("fecha_caducidad").value = "";
  window.archivosSeleccionados = [];
  listaArchivos.innerHTML = "";
  archivoInput.value = "";
}
function limpiarModalDj() {
  document.getElementById("fecha_emision").value = "";
  document.getElementById("fecha_caducidad").value = "";
  archivoInput.value = "";
  listaArchivos.innerHTML = "";
}
function calcularFechaCaducidad(fechaEmision) {
  const meses = parseInt(document.getElementById("meses").value);
  if (meses > 1) {
    const fecha = new Date(fechaEmision);
    fecha.setMonth(fecha.getMonth() + meses);
    const anio = fecha.getFullYear();
    const mes = ("0" + (fecha.getMonth() + 1)).slice(-2);
    const dia = ("0" + fecha.getDate()).slice(-2);
    return `${anio}-${mes}-${dia}`;
  }
  return "";
}
function mostrarAvisoTipo(mensaje) {
  const aviso = document.getElementById("aviso-tipo-archivo");
  if (aviso) aviso.innerHTML = mensaje;
}
function esArchivoCvPermitido(archivo) {
  return ["image/jpeg", "image/png", "application/pdf"].includes(archivo.type) || /\.(jpe?g|png|pdf)$/i.test(archivo.name || "");
}
archivoInput.addEventListener("change", function() {
  const archivos = Array.from(this.files);
  if (!archivos.length) return;
  const codFolio = parseInt(document.getElementById("codFolioActual").value || "0");
  const esDJ = codFolio === 25;
  const esCV = codFolio === 65;
  const maxSize = 1.2 * 1024 * 1024;
  const cantEsperada = parseInt(document.getElementById("cantArchivos")?.value || "1");
  const limpiar = () => {
    this.value = "";
    window.archivosSeleccionados = [];
    listaArchivos.innerHTML = "";
  };
  for (const archivo of archivos) {
    if (esDJ) {
      if (archivo.type !== "application/pdf") {
        Swal.fire({ title: "Solo se permite PDF para el DJ", icon: "warning" });
        limpiar();
        return;
      }
    } else if (esCV) {
      if (!esArchivoCvPermitido(archivo)) {
        Swal.fire({ title: "Para el CV selecciona JPG, PNG o PDF", icon: "warning" });
        limpiar();
        return;
      }
    } else {
      if (archivo.type !== "image/jpeg") {
        Swal.fire({ title: "Solo se permiten im\xE1genes JPG", icon: "warning" });
        limpiar();
        return;
      }
    }
    if (archivo.size > maxSize) {
      Swal.fire({
        title: "Archivo demasiado grande",
        text: `"${archivo.name}" pesa ${(archivo.size / 1024 / 1024).toFixed(2)} MB. L\xEDmite: 1.2 MB por archivo.`,
        icon: "warning"
      });
      limpiar();
      return;
    }
  }
  if (!esDJ && !esCV && archivos.length !== cantEsperada) {
    Swal.fire({
      title: cantEsperada === 1 ? "Solo se permite 1 archivo" : `Se requieren exactamente ${cantEsperada} archivos`,
      text: `Seleccionaste ${archivos.length}. Este documento requiere ${cantEsperada} imagen${cantEsperada > 1 ? "es" : ""}.`,
      icon: "warning"
    });
    limpiar();
    return;
  }
  window.archivosSeleccionados = archivos;
  listaArchivos.innerHTML = archivos.map((a) => `
        <li class="flex items-center gap-2 text-sm text-gray-700">
            <i class="fa fa-file text-success"></i>
            <span>${a.name}</span>
            <span class="text-gray-400">(${(a.size / 1024).toFixed(1)} KB)</span>
        </li>
    `).join("");
});
document.getElementById("formFolioPersonal").addEventListener("submit", function(event) {
  event.preventDefault();
  const fechaEmision = document.getElementById("fecha_emision").value;
  const codigoPer = document.getElementById("codPersonal").value;
  const codFolio = parseInt(document.getElementById("codFolioActual").value || "0");
  const esDJ = codFolio === 25;
  const esCV = codFolio === 65;
  const maxSize = 1.2 * 1024 * 1024;
  const cantEsperada = parseInt(document.getElementById("cantArchivos")?.value || "1");
  const archivos = esDJ ? archivoInput?.files?.[0] ? [archivoInput.files[0]] : [] : window.archivosSeleccionados?.length ? window.archivosSeleccionados : archivoInput?.files?.[0] ? [archivoInput.files[0]] : [];
  if (!fechaEmision) {
    Swal.fire({ title: "Ingrese la fecha de emisi\xF3n", icon: "warning" });
    return;
  }
  if (!archivos.length) {
    Swal.fire({ title: "Seleccione un archivo", icon: "warning" });
    return;
  }
  for (const a of archivos) {
    if (esDJ && a.type !== "application/pdf") {
      Swal.fire({ title: "Para el DJ solo se permite PDF", icon: "warning" });
      return;
    }
    if (esCV && !esArchivoCvPermitido(a)) {
      Swal.fire({ title: "Para el CV selecciona JPG, PNG o PDF", icon: "warning" });
      return;
    }
    if (!esDJ && !esCV && a.type !== "image/jpeg") {
      Swal.fire({ title: "Solo se permiten im\xE1genes JPG", icon: "warning" });
      return;
    }
    if (a.size > maxSize) {
      Swal.fire({ title: "Archivo demasiado grande", text: `"${a.name}" pesa ${(a.size / 1024 / 1024).toFixed(2)} MB. L\xEDmite: 1.2 MB.`, icon: "warning" });
      return;
    }
  }
  if (!esDJ && !esCV && archivos.length !== cantEsperada) {
    Swal.fire({
      title: `Se requieren ${cantEsperada} archivo${cantEsperada > 1 ? "s" : ""}`,
      text: `Seleccionaste ${archivos.length}.`,
      icon: "warning"
    });
    return;
  }
  if (esDJ) {
    const formData = new FormData();
    formData.append("fecha_emision", fechaEmision);
    formData.append("codPersonal", codigoPer);
    formData.append("pdf", archivos[0]);
    axios.post(`${VITE_URL_APP}/save-dj-folio-2`, formData, { headers: { "Accept": "application/json" } }).then(() => {
      document.getElementById("btn-modal-docs-close").click();
      getDocsObligatorios(codigoPer);
      limpiarModalDj();
      Swal.fire({ title: "DJ guardado correctamente", icon: "success", timer: 2e3, showConfirmButton: false });
    }).catch((error) => {
      const msg = error.response?.data?.error || error.response?.data?.message || "Error al guardar el DJ";
      Swal.fire({ title: msg, icon: "error" });
    });
  } else {
    const fechaCaducidad = document.getElementById("fecha_caducidad").value;
    const codFolioHidden = document.getElementById("codFolio").value;
    const formData = new FormData();
    formData.append("fecha_emision", fechaEmision);
    formData.append("fecha_caducidad", fechaCaducidad);
    formData.append("codFolio", codFolioHidden);
    formData.append("codPersonal", codigoPer);
    archivos.forEach((a) => formData.append("imagenes[]", a));
    axios.post(`${VITE_URL_APP}/api/save_folio_persona`, formData, {
      headers: { "Content-Type": "multipart/form-data" }
    }).then(() => {
      document.getElementById("btn-modal-docs-close").click();
      getDocsObligatorios(codigoPer);
      getLegajos();
      limpiarModal();
      Swal.fire({ title: "Documento guardado correctamente", icon: "success", timer: 2e3, showConfirmButton: false });
    }).catch((error) => {
      const msg = error.response?.data?.error || error.response?.data?.message || "Error al guardar el documento";
      Swal.fire({ title: msg, icon: "error" });
    });
  }
});
document.getElementById("page-size-personas").addEventListener("change", function() {
  pageSizePersonas = parseInt(this.value);
  tblPersonas.setPageSize(pageSizePersonas);
  reloadTabla();
});
document.getElementById("sucursal").addEventListener("change", () => {
  reloadTabla();
  cargarIndicadores();
});
document.getElementById("tipo_per")?.addEventListener("change", () => {
  reloadTabla();
  cargarIndicadores();
});
document.getElementById("filtroVigencia")?.addEventListener("change", () => {
  reloadTabla();
  cargarIndicadores();
});
document.getElementById("buscarPersonal").addEventListener("keyup", () => reloadTabla());
document.getElementById("filtroDJ")?.addEventListener("change", () => reloadTabla());
document.getElementById("selectTipoFolio")?.addEventListener("change", filterTableByTipoFolio);
document.getElementById("buscarFolio")?.addEventListener("keyup", filterTableByTipoFolio);
document.getElementById("filtroTipoFolio")?.addEventListener("change", () => {
  ocultarTodosLosFormulariosFolio();
  folioRegistroActual = null;
  setBotonesFolio(false, false);
  actualizarOpcionesFoliosPorTipo();
});
document.getElementById("filtroFolioTipo")?.addEventListener("change", actualizarFormularioSeleccionado);
document.getElementById("btn-abrir-agregar-folio")?.addEventListener("click", () => {
  mostrarSeleccionFormulario();
});
function setBotonesFolio(mostrarGuardar, mostrarActualizar) {
  document.getElementById("btn-guardar-folio-formulario")?.classList.toggle("hidden", !mostrarGuardar);
  document.getElementById("btn-actualizar-folio-formulario")?.classList.toggle("hidden", !mostrarActualizar);
  document.getElementById("btn-modificar-folio")?.classList.add("hidden");
  document.getElementById("btn-volver-folio")?.classList.add("hidden");
  document.getElementById("btn-guardar-cambios-folio")?.classList.add("hidden");
}
function ocultarTodosLosFormulariosFolio() {
  ocultarFormularioCertificado();
  ocultarFormularioCUL();
  ocultarFormularioAntecedentes();
  ocultarFormularioVacunaCovid();
  ocultarFormularioCV();
  ocultarFormularioDomicilio();
  ocultarFormularioEvaluacion();
  ocultarFormularioFotocontrol();
}
function tipoFormularioActivo() {
  const formFotocontrol = document.getElementById("formulario-fotocontrol");
  if (formFotocontrol && !formFotocontrol.classList.contains("hidden")) return "fotocontrol";
  if (!document.getElementById("formulario-cul").classList.contains("hidden")) return "certificado";
  if (!document.getElementById("formulario-antecedentes-policiales").classList.contains("hidden")) return "certificado";
  if (!document.getElementById("formulario-vacuna-covid").classList.contains("hidden")) return "certificado";
  if (!document.getElementById("formulario-cv").classList.contains("hidden")) return "cv";
  if (!document.getElementById("formulario-visita-domiciliaria").classList.contains("hidden")) return "domicilio";
  if (!document.getElementById("formulario-evaluacion-postulante").classList.contains("hidden")) return "evaluacion";
  if (!document.getElementById("formulario-certificado-examen-medico").classList.contains("hidden")) return "certificado";
  return null;
}
function leerFormularioActivo() {
  const tipo = tipoFormularioActivo();
  if (!tipo) return null;
  if (tipo === "fotocontrol") {
    const data = {
      fecha_emision: fechaAISO(document.getElementById("fotocontrol-fecha-emision").value),
      fecha_caducidad: fechaAISO(document.getElementById("fotocontrol-fecha-caducidad").value)
    };
    const fec = data.fecha_emision ? /* @__PURE__ */ new Date(`${data.fecha_emision}T12:00:00`) : null;
    if (fec && !Number.isNaN(fec.getTime())) {
      fec.setFullYear(fec.getFullYear() + 1);
      data.fecha_caducidad = fec.toISOString().slice(0, 10);
    }
    const frente = document.getElementById("fotocontrol-frente")?.files?.[0] || null;
    const dorso = document.getElementById("fotocontrol-dorso")?.files?.[0] || null;
    return { tipo: "fotocontrol", data: { ...data, frente, dorso } };
  }
  if (tipo === "certificado") {
    const cul = !document.getElementById("formulario-cul").classList.contains("hidden");
    const ant = !document.getElementById("formulario-antecedentes-policiales").classList.contains("hidden");
    const covid = !document.getElementById("formulario-vacuna-covid").classList.contains("hidden");
    const pref = cul ? "cul" : ant ? "antecedentes" : covid ? "covid" : "certificado";
    if (covid) return {
      tipo: "certificado",
      data: {
        entidad: document.getElementById("covid-entidad").value,
        fecha_emision: fechaAISO(document.getElementById("covid-dosis-1").value),
        fecha_caducidad: null,
        dosis_1: fechaAISO(document.getElementById("covid-dosis-1").value),
        dosis_2: fechaAISO(document.getElementById("covid-dosis-2").value),
        dosis_3: fechaAISO(document.getElementById("covid-dosis-3").value),
        dosis_4: fechaAISO(document.getElementById("covid-dosis-4").value),
        positivo: document.querySelector('input[name="covid-apto"]:checked')?.value || null,
        observacion: document.getElementById("covid-observacion").value,
        cert_tipo: "COVID"
      }
    };
    const esTox = normalizarTexto(document.getElementById(`${pref}-folio-nombre`).value) === "CERTIFICADO DE EXAMEN TOXICOLOGICO EXTERNO";
    const radio = cul ? "cul-sin-observaciones" : ant ? "antecedentes-registra" : esTox ? "certificado-positivo" : "certificado-apto";
    return {
      tipo: "certificado",
      data: {
        entidad: document.getElementById(`${pref}-entidad`).value,
        fecha_emision: fechaAISO(document.getElementById(`${pref}-fecha-emision`).value),
        fecha_caducidad: fechaAISO(document.getElementById(`${pref}-fecha-caducidad`).value),
        dosis_1: null,
        dosis_2: null,
        dosis_3: null,
        dosis_4: null,
        positivo: document.querySelector(`input[name="${radio}"]:checked`)?.value || null,
        observacion: document.getElementById(`${pref}-observacion`).value,
        cert_tipo: cul ? "CUL" : ant ? "ANTECEDENTES" : esTox ? "TOXICOLOGICO" : "MEDICO"
      }
    };
  }
  if (tipo === "domicilio") {
    const d = obtenerValoresVisitaDomiciliaria();
    d.fecha_emision = fechaAISO(d.fecha_emision);
    const fec = d.fecha_emision ? /* @__PURE__ */ new Date(`${d.fecha_emision}T12:00:00`) : null;
    if (fec && !Number.isNaN(fec.getTime())) {
      fec.setFullYear(fec.getFullYear() + 1);
      d.fecha_caducidad = fec.toISOString().slice(0, 10);
    }
    return { tipo: "domicilio", data: d };
  }
  if (tipo === "evaluacion") {
    const radio = (n) => document.querySelector(`input[name="evaluacion-${n}"]:checked`)?.value || null;
    return { tipo: "evaluacion", data: {
      fecha_emision: fechaAISO(document.getElementById("evaluacion-fecha").value),
      area_codigo: document.getElementById("evaluacion-area").value || null,
      cargo_codigo: document.getElementById("evaluacion-cargo").value || null,
      vacante: radio("vacante"),
      educacion: radio("educacion"),
      formacion: radio("formacion"),
      experiencia: radio("experiencia"),
      habilidad: radio("habilidad"),
      fortalezas: document.getElementById("evaluacion-fortalezas").value,
      debilidades: document.getElementById("evaluacion-debilidades").value,
      apto: radio("apto"),
      considera_otro_proceso: radio("considera"),
      motivo_otro_proceso: document.getElementById("evaluacion-considera-razon").value,
      evaluador_1: document.getElementById("evaluacion-evaluador-1").value || null,
      evaluador_2: document.getElementById("evaluacion-evaluador-2").value || null
    } };
  }
  if (tipo === "cv") return { tipo: "cv", data: {
    nivel_idiomas: document.querySelector('input[name="cv-idiomas"]:checked')?.value || null,
    nivel_computacion: document.querySelector('input[name="cv-computacion"]:checked')?.value || null,
    otras_capacidades: document.getElementById("cv-otras-capacidades").value,
    formacion_academica: leerColeccionCV("academica"),
    formacion_profesional: leerColeccionCV("profesional"),
    experiencia_laboral: leerColeccionCV("experiencia")
  } };
  return null;
}
async function guardarOActualizarFolio(esActualizacion) {
  const codPersonal = personaSeleccionada?.CODI_PERS || document.getElementById("codPersonal").value;
  const codFolio = parseInt(folioRegistroActual?.codFolio || document.getElementById("filtroFolioTipo").value, 10);
  if (!codPersonal || !codFolio) return Swal.fire({ icon: "warning", title: "Selecciona una persona y un folio." });
  const codRequisito = folioRegistroActual?.codRequisito || REQUISITO_POR_FOLIO[codFolio] || 0;
  const payload = leerFormularioActivo();
  if (!payload) return Swal.fire({ icon: "warning", title: "No hay un formulario activo para guardar." });
  if (payload.tipo === "certificado" && payload.data.cert_tipo === "MEDICO") {
    const apto = payload.data.positivo;
    const obs = (payload.data.observacion || "").trim();
    if (!["SI", "NO", "CON RESTRICCIONES"].includes(apto)) {
      return Swal.fire({ icon: "warning", title: "Campo obligatorio", text: "Selecciona si el resultado es Apto: S\xED, No o Con restricciones." });
    }
    if (apto === "CON RESTRICCIONES" && !obs) {
      await Swal.fire({ icon: "warning", title: "Observaci\xF3n obligatoria", text: "Ingresa la observaci\xF3n cuando el resultado es Con restricciones." });
      document.getElementById("certificado-observacion")?.focus();
      return;
    }
  }
  if (payload.tipo === "fotocontrol") {
    const confirmFotocontrol = await Swal.fire({ title: "\xBFGuardar fotocontrol?", text: "Se crear\xE1 el registro del fotocontrol.", icon: "question", showCancelButton: true, confirmButtonText: "S\xED, guardar", cancelButtonText: "Cancelar" });
    if (!confirmFotocontrol.isConfirmed) return;
    const btn2 = document.getElementById("btn-guardar-folio-formulario");
    const txt2 = btn2.textContent;
    btn2.disabled = true;
    btn2.textContent = "Guardando...";
    try {
      const formData = new FormData();
      formData.append("codPersonal", codPersonal);
      formData.append("fecha_emision", payload.data.fecha_emision || "");
      if (payload.data.frente) formData.append("fotocontrol_frente", payload.data.frente);
      if (payload.data.dorso) formData.append("fotocontrol_dorso", payload.data.dorso);
      const { data } = await axios.post(`${VITE_URL_APP}/api/save-fotocontrol`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      if (data.error) throw new Error(data.error);
      await Swal.fire({ icon: "success", title: data.message || "Guardado", timer: 1400, showConfirmButton: false });
      folioRegistroActual = { ...folioRegistroActual || {}, codigo_registro: null, codFolio: 7, tipoFormulario: "fotocontrol" };
      getDocsObligatorios(codPersonal);
      cerrarFormularioYVolverAFolios();
    } catch (error) {
      Swal.fire({ icon: "error", title: "No se pudo guardar", text: error.response?.data?.error || error.message || "Error inesperado" });
    } finally {
      btn2.disabled = false;
      btn2.textContent = txt2;
    }
    return;
  }
  const confirm = await Swal.fire({ title: esActualizacion ? "\xBFActualizar folio?" : "\xBFGuardar folio?", text: esActualizacion ? "Se actualizar\xE1 el registro existente." : "Se crear\xE1 un nuevo registro.", icon: "question", showCancelButton: true, confirmButtonText: esActualizacion ? "S\xED, actualizar" : "S\xED, guardar", cancelButtonText: "Cancelar" });
  if (!confirm.isConfirmed) return;
  const btn = document.getElementById(esActualizacion ? "btn-actualizar-folio-formulario" : "btn-guardar-folio-formulario");
  const txt = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Guardando...";
  try {
    const { data } = await axios.post(`${VITE_URL_APP}/api/save-folio-formulario`, {
      codPersonal,
      codFolio,
      codRequisito,
      codigo_registro: esActualizacion ? folioRegistroActual?.codigo_registro : null,
      data: payload.data
    });
    if (!data.success) throw new Error(data.message || "Error");
    await Swal.fire({ icon: "success", title: data.message || "Guardado", timer: 1400, showConfirmButton: false });
    folioRegistroActual = { ...folioRegistroActual || {}, codigo_registro: data.codigo_registro, codFolio, codRequisito, tipoFormulario: payload.tipo };
    getDocsObligatorios(codPersonal);
    cerrarFormularioYVolverAFolios();
  } catch (error) {
    Swal.fire({ icon: "error", title: "No se pudo guardar", text: error.response?.data?.message || error.message || "Error inesperado" });
  } finally {
    btn.disabled = false;
    btn.textContent = txt;
  }
}
document.getElementById("btn-guardar-folio-formulario")?.addEventListener("click", () => guardarOActualizarFolio(false));
document.getElementById("btn-actualizar-folio-formulario")?.addEventListener("click", () => guardarOActualizarFolio(true));
document.getElementById("btn-modificar-folio")?.addEventListener("click", () => {
  const nombreFolio = folioRegistroActual?.nombreFolio || document.getElementById("filtroFolioTipo")?.selectedOptions[0]?.textContent || "Folio";
  establecerFormularioSoloLectura(false);
  document.getElementById("titulo-modal-agregar-folio").textContent = `Folio registrado: ${nombreFolio.trim()}`;
  setBotonesFolio(false, true);
});
document.getElementById("btn-volver-folio")?.addEventListener("click", () => {
  const valores = snapshotEdicionFolio;
  if (valores) aplicarValoresFormularioFolio(valores);
  establecerFormularioSoloLectura(true);
  const nombreFolio = folioRegistroActual?.nombreFolio || valores?.nombreFolio || "";
  document.getElementById("titulo-modal-agregar-folio").textContent = `Folio registrado: ${nombreFolio}`;
  document.getElementById("btn-volver-folio").classList.add("hidden");
  setBotonesFolio(false, false);
  document.getElementById("btn-modificar-folio").classList.remove("hidden");
  snapshotEdicionFolio = null;
});
document.getElementById("btn-cancelar-agregar-folio")?.addEventListener("click", () => {
  cerrarFormularioYVolverAFolios();
});
const definicionesColeccionesCV = {
  academica: [
    { campo: "descripcion", etiqueta: "Descripci\xF3n" },
    { campo: "grado_academico", etiqueta: "Grado acad\xE9mico" },
    { campo: "fecha_inicio", etiqueta: "Fecha inicio", tipo: "date" },
    { campo: "fecha_fin", etiqueta: "Fecha fin", tipo: "date" },
    { campo: "lugar", etiqueta: "Lugar" },
    { campo: "vigencia", etiqueta: "Vigencia", tipo: "vigencia" }
  ],
  profesional: [
    { campo: "curso_capacitacion", etiqueta: "Curso / capacitaci\xF3n" },
    { campo: "fecha", etiqueta: "Fecha", tipo: "date" },
    { campo: "lugar", etiqueta: "Lugar" },
    { campo: "vigencia", etiqueta: "Vigencia", tipo: "vigencia" }
  ],
  experiencia: [
    { campo: "empresa", etiqueta: "Empresa" },
    { campo: "cargo", etiqueta: "Cargo" },
    { campo: "fecha_inicio", etiqueta: "Fecha inicio", tipo: "date" },
    { campo: "fecha_cese", etiqueta: "Fecha cese", tipo: "date" },
    { campo: "motivo_cese", etiqueta: "Motivo cese" },
    { campo: "referencia", etiqueta: "Referencia" },
    { campo: "referencia_cargo", etiqueta: "Referencia cargo" },
    { campo: "referencia_correo", etiqueta: "Referencia correo", tipo: "email" },
    { campo: "referencia_telefono", etiqueta: "Referencia tel\xE9fono", tipo: "tel" },
    { campo: "vigencia", etiqueta: "Vigencia", tipo: "vigencia" }
  ]
};
document.getElementById("formulario-cv")?.addEventListener("click", (event) => {
  const botonToggle = event.target.closest("[data-cv-toggle]");
  if (botonToggle) {
    const panel = document.getElementById(botonToggle.getAttribute("aria-controls"));
    if (!panel) return;
    const expandido = botonToggle.getAttribute("aria-expanded") !== "true";
    botonToggle.setAttribute("aria-expanded", String(expandido));
    panel.classList.toggle("hidden", !expandido);
    const chevron = botonToggle.querySelector("[data-cv-chevron]");
    if (chevron) chevron.textContent = expandido ? "\u25BE" : "\u25B8";
    return;
  }
  const botonAgregar = event.target.closest("[data-cv-add-row]");
  if (botonAgregar) {
    agregarFilaColeccionCV(botonAgregar.dataset.cvAddRow);
    return;
  }
  const botonQuitar = event.target.closest("[data-cv-remove-row]");
  if (botonQuitar) {
    botonQuitar.closest("tr")?.remove();
    renumerarColeccionCV(botonQuitar.dataset.cvRemoveRow);
    actualizarContadorColeccionCV(botonQuitar.dataset.cvRemoveRow);
  }
});
function actualizarContadorColeccionCV(nombre) {
  const tbody = document.getElementById(`cv-${nombre}-rows`);
  const fieldset = tbody?.closest("[data-cv-collection]");
  const contador = fieldset?.querySelector("[data-cv-count]");
  if (contador) contador.textContent = String(tbody.rows.length);
}
function agregarFilaColeccionCV(nombre, datos = {}) {
  const definicion = definicionesColeccionesCV[nombre];
  const tbody = document.getElementById(`cv-${nombre}-rows`);
  if (!definicion || !tbody) return;
  const fila = document.createElement("tr");
  fila.className = "border-b border-gray-200";
  const numero = document.createElement("td");
  numero.className = "border p-2 text-center";
  numero.dataset.cvRowNumber = "";
  fila.appendChild(numero);
  definicion.forEach(({ campo, etiqueta, tipo }) => {
    const celda = document.createElement("td");
    celda.className = "border p-1";
    let control;
    if (tipo === "vigencia") {
      control = document.createElement("select");
      control.className = "form-select min-w-24";
      control.add(new Option("SI", "SI"));
      control.add(new Option("NO", "NO"));
      control.value = String(datos[campo] ?? "SI").toUpperCase() === "NO" ? "NO" : "SI";
    } else {
      control = document.createElement("input");
      control.type = tipo || "text";
      control.className = "form-input min-w-[9rem]";
      control.value = datos[campo] ?? "";
      control.setAttribute("aria-label", etiqueta);
    }
    control.dataset.cvField = campo;
    celda.appendChild(control);
    fila.appendChild(celda);
  });
  const acciones = document.createElement("td");
  acciones.className = "border p-1 text-center";
  const quitar = document.createElement("button");
  quitar.type = "button";
  quitar.dataset.cvRemoveRow = nombre;
  quitar.className = "rounded border border-red-300 px-2 py-1 text-red-600 hover:bg-red-50";
  quitar.textContent = "Quitar";
  acciones.appendChild(quitar);
  fila.appendChild(acciones);
  tbody.appendChild(fila);
  renumerarColeccionCV(nombre);
  actualizarContadorColeccionCV(nombre);
}
function renderizarColeccionCV(nombre, registros = []) {
  const tbody = document.getElementById(`cv-${nombre}-rows`);
  if (!tbody) return;
  tbody.replaceChildren();
  (Array.isArray(registros) ? registros : []).forEach((registro) => agregarFilaColeccionCV(nombre, registro));
  actualizarContadorColeccionCV(nombre);
}
function renumerarColeccionCV(nombre) {
  const tbody = document.getElementById(`cv-${nombre}-rows`);
  if (!tbody) return;
  [...tbody.rows].forEach((fila, indice) => {
    fila.querySelector("[data-cv-row-number]").textContent = String(indice + 1);
  });
}
function leerColeccionCV(nombre) {
  const tbody = document.getElementById(`cv-${nombre}-rows`);
  if (!tbody) return [];
  return [...tbody.rows].map((fila) => Object.fromEntries(
    [...fila.querySelectorAll("[data-cv-field]")].map((control) => [control.dataset.cvField, control.value])
  ));
}
function establecerLecturaColeccionesCV(soloLectura) {
  Object.keys(definicionesColeccionesCV).forEach((nombre) => {
    const tbody = document.getElementById(`cv-${nombre}-rows`);
    const fieldset = tbody?.closest("fieldset");
    if (!fieldset) return;
    fieldset.querySelectorAll("[data-cv-field]").forEach((control) => {
      if (control.tagName === "SELECT") control.disabled = soloLectura;
      else control.readOnly = soloLectura;
    });
    fieldset.querySelectorAll("[data-cv-add-row], [data-cv-remove-row]").forEach((button) => {
      button.classList.toggle("hidden", soloLectura);
      button.disabled = soloLectura;
    });
  });
}
function actualizarVistaEntidad(select) {
  const contenedor = select.closest("[data-entidad-select]");
  if (!contenedor) return;
  const etiqueta = contenedor.querySelector("[data-entidad-label]");
  const opcion = select.selectedOptions[0];
  etiqueta.textContent = opcion?.value ? opcion.textContent.trim() : "Seleccionar entidad";
  contenedor.querySelector("[data-entidad-trigger]").disabled = select.disabled;
}
function obtenerValoresFormularioFolio() {
  const cul = !document.getElementById("formulario-cul").classList.contains("hidden");
  const antecedentes = !document.getElementById("formulario-antecedentes-policiales").classList.contains("hidden");
  const covid = !document.getElementById("formulario-vacuna-covid").classList.contains("hidden");
  const cv = !document.getElementById("formulario-cv").classList.contains("hidden");
  const domicilio = !document.getElementById("formulario-visita-domiciliaria").classList.contains("hidden");
  const evaluacion = !document.getElementById("formulario-evaluacion-postulante").classList.contains("hidden");
  const prefijo = cul ? "cul" : antecedentes ? "antecedentes" : covid ? "covid" : cv ? "cv" : domicilio ? "dom" : "certificado";
  const radioName = cul ? "cul-sin-observaciones" : antecedentes ? "antecedentes-registra" : covid ? "covid-apto" : "certificado-positivo";
  const radioAlternativo = !cul && !antecedentes && !covid && !cv ? "certificado-apto" : null;
  if (evaluacion) {
    const radio = (nombre) => document.querySelector(`input[name="evaluacion-${nombre}"]:checked`)?.value || null;
    return {
      evaluacion: true,
      nombreFolio: "EVALUACION DEL POSTULANTE",
      fecha: document.getElementById("evaluacion-fecha").value,
      area_codigo: document.getElementById("evaluacion-area").value,
      cargo_codigo: document.getElementById("evaluacion-cargo").value,
      vacante: radio("vacante"),
      educacion: radio("educacion"),
      formacion: radio("formacion"),
      experiencia: radio("experiencia"),
      habilidad: radio("habilidad"),
      fortalezas: document.getElementById("evaluacion-fortalezas").value,
      debilidades: document.getElementById("evaluacion-debilidades").value,
      apto: radio("apto"),
      considera_otro_proceso: radio("considera"),
      motivo_otro_proceso: document.getElementById("evaluacion-considera-razon").value,
      evaluador_1: document.getElementById("evaluacion-evaluador-1").value,
      evaluador_2: document.getElementById("evaluacion-evaluador-2").value
    };
  }
  const valores = {
    cul,
    antecedentes,
    covid,
    cv,
    domicilio,
    nombreFolio: document.getElementById(`${prefijo}-folio-nombre`).value
  };
  if (domicilio) return { ...valores, ...obtenerValoresVisitaDomiciliaria() };
  if (covid) {
    return {
      ...valores,
      entidad: document.getElementById("covid-entidad").value,
      dosis_1: document.getElementById("covid-dosis-1").value,
      dosis_2: document.getElementById("covid-dosis-2").value,
      dosis_3: document.getElementById("covid-dosis-3").value,
      dosis_4: document.getElementById("covid-dosis-4").value,
      observacion: document.getElementById("covid-observacion").value,
      positivo: document.querySelector('input[name="covid-apto"]:checked')?.value || null
    };
  }
  if (cv) {
    return {
      ...valores,
      residencia: document.getElementById("cv-residencia").value,
      direccion: document.getElementById("cv-direccion").value,
      telefono: document.getElementById("cv-telefono").value,
      nivel_idiomas: document.querySelector('input[name="cv-idiomas"]:checked')?.value || null,
      nivel_computacion: document.querySelector('input[name="cv-computacion"]:checked')?.value || null,
      otras_capacidades: document.getElementById("cv-otras-capacidades").value,
      formacion_academica: leerColeccionCV("academica"),
      formacion_profesional: leerColeccionCV("profesional"),
      experiencia_laboral: leerColeccionCV("experiencia")
    };
  }
  return {
    ...valores,
    entidad: document.getElementById(`${prefijo}-entidad`).value,
    fecha_emision: document.getElementById(`${prefijo}-fecha-emision`).value,
    fecha_caducidad: document.getElementById(`${prefijo}-fecha-caducidad`).value,
    observacion: document.getElementById(`${prefijo}-observacion`).value,
    positivo: document.querySelector(`input[name="${radioName}"]:checked`)?.value || (radioAlternativo ? document.querySelector(`input[name="${radioAlternativo}"]:checked`)?.value : null) || null
  };
}
function aplicarValoresFormularioFolio(valores) {
  if (valores.evaluacion) {
    document.getElementById("evaluacion-fecha").value = valores.fecha || "";
    document.getElementById("evaluacion-area").value = valores.area_codigo || "";
    document.getElementById("evaluacion-cargo").value = valores.cargo_codigo || "";
    document.getElementById("evaluacion-fortalezas").value = valores.fortalezas || "";
    document.getElementById("evaluacion-debilidades").value = valores.debilidades || "";
    document.getElementById("evaluacion-considera-razon").value = valores.motivo_otro_proceso || "";
    document.getElementById("evaluacion-evaluador-1").value = valores.evaluador_1 || "";
    document.getElementById("evaluacion-evaluador-2").value = valores.evaluador_2 || "";
    ["vacante", "educacion", "formacion", "experiencia", "habilidad", "apto", "considera"].forEach((nombre) => {
      marcarRadio(`evaluacion-${nombre}`, valores[nombre === "considera" ? "considera_otro_proceso" : nombre]);
    });
    actualizarPuntajeEvaluacion();
    return;
  }
  const prefijo = valores.cul ? "cul" : valores.antecedentes ? "antecedentes" : valores.covid ? "covid" : valores.cv ? "cv" : valores.domicilio ? "dom" : "certificado";
  if (valores.domicilio) {
    aplicarValoresVisitaDomiciliaria(valores);
    return;
  }
  if (valores.cv) {
    document.getElementById("cv-residencia").value = valores.residencia || "";
    document.getElementById("cv-direccion").value = valores.direccion || "";
    document.getElementById("cv-telefono").value = valores.telefono || "";
    document.getElementById("cv-otras-capacidades").value = valores.otras_capacidades || "";
    renderizarColeccionCV("academica", valores.formacion_academica || []);
    renderizarColeccionCV("profesional", valores.formacion_profesional || []);
    renderizarColeccionCV("experiencia", valores.experiencia_laboral || []);
    ["cv-idiomas", "cv-computacion"].forEach((nombre) => {
      document.querySelectorAll(`input[name="${nombre}"]`).forEach((control) => {
        const valor = nombre === "cv-idiomas" ? valores.nivel_idiomas : valores.nivel_computacion;
        control.checked = control.value === valor;
      });
    });
    return;
  }
  if (valores.covid) {
    seleccionarEntidad("covid-entidad", valores.entidad);
    ["1", "2", "3", "4"].forEach((numero) => {
      document.getElementById(`covid-dosis-${numero}`).value = valores[`dosis_${numero}`] || "";
    });
    document.getElementById("covid-observacion").value = valores.observacion || "";
    document.querySelectorAll('input[name="covid-apto"]').forEach((control) => {
      control.checked = control.value === valores.positivo;
    });
    return;
  }
  seleccionarEntidad(`${prefijo}-entidad`, valores.entidad);
  document.getElementById(`${prefijo}-fecha-emision`).value = valores.fecha_emision || "";
  document.getElementById(`${prefijo}-fecha-caducidad`).value = valores.fecha_caducidad || "";
  document.getElementById(`${prefijo}-observacion`).value = valores.observacion || "";
  if (valores.antecedentes) actualizarMarcaVigenciaAntecedentes();
  const nombresRadio = valores.cul ? ["cul-sin-observaciones"] : valores.antecedentes ? ["antecedentes-registra"] : valores.cv ? [] : ["certificado-apto", "certificado-positivo"];
  nombresRadio.forEach((nombre) => {
    document.querySelectorAll(`input[name="${nombre}"]`).forEach((control) => {
      control.checked = control.value === valores.positivo;
    });
  });
}
function calcularCaducidadMeses(fechaStr, meses) {
  const iso = fechaAISO(fechaStr);
  if (!iso) return "";
  const d = /* @__PURE__ */ new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.getDate();
  d.setMonth(d.getMonth() + meses);
  if (d.getDate() !== dia) d.setDate(0);
  return formatearFechaInput(d.toISOString().slice(0, 10));
}
function calcularCaducidadAnios(fechaStr, anios) {
  const iso = fechaAISO(fechaStr);
  if (!iso) return "";
  const d = /* @__PURE__ */ new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.getDate();
  d.setFullYear(d.getFullYear() + anios);
  if (d.getDate() !== dia) d.setDate(0);
  return formatearFechaInput(d.toISOString().slice(0, 10));
}
function syncCaducidadCUL() {
  const emi = document.getElementById("cul-fecha-emision")?.value || "";
  const cad = document.getElementById("cul-fecha-caducidad");
  if (!cad) return;
  cad.value = calcularCaducidadMeses(emi, 3);
}
function esFormularioMedicoActivo() {
  if (document.getElementById("formulario-certificado-examen-medico")?.classList.contains("hidden")) return false;
  const nombre = normalizarTexto(document.getElementById("certificado-folio-nombre")?.value || "");
  return nombre === "CERTIFICADO DE EXAMEN MEDICO";
}
function obtenerAniosCaducidadMedico() {
  const tipo = normalizarTexto(personaSeleccionada?.TIPOTRAB || personaSeleccionada?.TIPOTRAB2 || "");
  if (tipo.includes("ADMIN")) return 2;
  if (tipo.includes("OPER")) return 1;
  const pt = String(personaSeleccionada?.PERS_TIPOTRAB || "").trim();
  if (pt === "05") return 2;
  if (["01", "03"].includes(pt)) return 1;
  return null;
}
function syncCaducidadMedico() {
  const cad = document.getElementById("certificado-fecha-caducidad");
  if (!cad) return;
  const anios = obtenerAniosCaducidadMedico();
  const ayuda = document.getElementById("certificado-caducidad-ayuda");
  if (ayuda) ayuda.textContent = anios ? `(autom\xE1tica: +${anios} a\xF1o${anios > 1 ? "s" : ""})` : "";
  if (!anios) return;
  const emi = document.getElementById("certificado-fecha-emision")?.value || "";
  cad.value = calcularCaducidadAnios(emi, anios);
}
function configurarCaducidadCertificado(esMedico2) {
  const cad = document.getElementById("certificado-fecha-caducidad");
  if (!cad) return;
  const ayuda = document.getElementById("certificado-caducidad-ayuda");
  if (esMedico2) {
    cad.readOnly = true;
    cad.tabIndex = -1;
    cad.classList.add("bg-slate-100", "cursor-not-allowed");
    cad.classList.remove("folio-fecha-input");
    syncCaducidadMedico();
  } else {
    cad.readOnly = false;
    cad.tabIndex = 0;
    cad.classList.remove("bg-slate-100", "cursor-not-allowed");
    if (!cad.classList.contains("folio-fecha-input")) cad.classList.add("folio-fecha-input");
    if (ayuda) ayuda.textContent = "";
  }
}
function initFolioFechaInputs() {
  const formatFechaMask = (digits) => {
    const d = digits.slice(0, 8);
    if (d.length > 4) return d.slice(0, 2) + "/" + d.slice(2, 4) + "/" + d.slice(4);
    if (d.length > 2) return d.slice(0, 2) + "/" + d.slice(2);
    return d;
  };
  const caretPorDigitos = (valor, digitosAntes) => {
    if (digitosAntes <= 0) return 0;
    let vistos = 0;
    for (let i = 0; i < valor.length; i++) {
      if (/\d/.test(valor[i])) vistos++;
      if (vistos >= digitosAntes) return i + 1;
    }
    return valor.length;
  };
  document.querySelectorAll(".folio-fecha-input").forEach((input) => {
    if (input.dataset.fechaInit) return;
    input.dataset.fechaInit = "1";
    input.maxLength = 10;
    input.inputMode = "numeric";
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Backspace" && e.key !== "Delete") return;
      const pos = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? pos;
      if (pos !== end) return;
      const val = input.value;
      if (e.key === "Backspace" && pos > 0 && val[pos - 1] === "/") {
        e.preventDefault();
        const digits = val.replace(/\D/g, "").split("");
        const digitosAntes = val.slice(0, pos - 1).replace(/\D/g, "").length;
        if (digitosAntes > 0) digits.splice(digitosAntes - 1, 1);
        const nuevo = formatFechaMask(digits.join(""));
        input.value = nuevo;
        const caret = caretPorDigitos(nuevo, Math.max(0, digitosAntes - 1));
        input.setSelectionRange(caret, caret);
      }
      if (e.key === "Delete" && val[pos] === "/") {
        e.preventDefault();
        const digits = val.replace(/\D/g, "").split("");
        const digitosAntes = val.slice(0, pos).replace(/\D/g, "").length;
        if (digitosAntes < digits.length) digits.splice(digitosAntes, 1);
        const nuevo = formatFechaMask(digits.join(""));
        input.value = nuevo;
        const caret = caretPorDigitos(nuevo, digitosAntes);
        input.setSelectionRange(caret, caret);
      }
    });
    input.addEventListener("input", (e) => {
      const el = e.target;
      const oldVal = el.value;
      const oldPos = el.selectionStart ?? oldVal.length;
      const digitosAntes = oldVal.slice(0, oldPos).replace(/\D/g, "").length;
      const nuevo = formatFechaMask(oldVal.replace(/\D/g, ""));
      el.value = nuevo;
      const caret = caretPorDigitos(nuevo, digitosAntes);
      el.setSelectionRange(caret, caret);
    });
    input.addEventListener("blur", (e) => {
      const iso = fechaAISO(e.target.value);
      e.target.value = iso ? formatearFechaInput(iso) : e.target.value.trim().length === 10 ? e.target.value : "";
    });
  });
}
initFolioFechaInputs();
document.getElementById("cul-fecha-emision")?.addEventListener("input", syncCaducidadCUL);
document.getElementById("cul-fecha-emision")?.addEventListener("change", syncCaducidadCUL);
document.getElementById("certificado-fecha-emision")?.addEventListener("input", syncCaducidadMedico);
document.getElementById("certificado-fecha-emision")?.addEventListener("change", syncCaducidadMedico);
function seleccionarEntidad(idSelect, valor) {
  const select = document.getElementById(idSelect);
  if (!select) return;
  const buscado = normalizarTexto(valor);
  const opcion = [...select.options].find(
    (item) => item.value == valor || item.value && normalizarTexto(item.textContent) === buscado
  );
  select.value = opcion?.value || "";
  actualizarVistaEntidad(select);
}
function inicializarSelectsEntidad() {
  document.querySelectorAll("[data-entidad-select]").forEach((contenedor) => {
    const select = contenedor.querySelector("select");
    const menu = contenedor.querySelector("[data-entidad-menu]");
    const trigger = contenedor.querySelector("[data-entidad-trigger]");
    const busqueda = contenedor.querySelector("[data-entidad-busqueda]");
    const lista = contenedor.querySelector("[data-entidad-opciones]");
    [...select.options].filter((opcion) => opcion.value).forEach((opcion) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "block w-full rounded px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-blue-50 focus:bg-blue-50 focus:outline-none";
      boton.textContent = opcion.textContent.trim();
      boton.addEventListener("click", () => {
        select.value = opcion.value;
        actualizarVistaEntidad(select);
        menu.classList.add("hidden");
        busqueda.value = "";
        lista.querySelectorAll("button").forEach((item) => item.classList.remove("hidden"));
      });
      lista.appendChild(boton);
    });
    trigger.addEventListener("click", () => {
      if (select.disabled) return;
      menu.classList.toggle("hidden");
      if (!menu.classList.contains("hidden")) {
        busqueda.value = "";
        lista.querySelectorAll("button").forEach((item) => item.classList.remove("hidden"));
        busqueda.focus();
      }
    });
    busqueda.addEventListener("input", () => {
      const termino = normalizarTexto(busqueda.value);
      lista.querySelectorAll("button").forEach((item) => {
        item.classList.toggle("hidden", !normalizarTexto(item.textContent).includes(termino));
      });
    });
    actualizarVistaEntidad(select);
  });
  document.addEventListener("click", (event) => {
    document.querySelectorAll("[data-entidad-select]").forEach((contenedor) => {
      if (!contenedor.contains(event.target)) contenedor.querySelector("[data-entidad-menu]").classList.add("hidden");
    });
  });
}
inicializarSelectsEntidad();
async function cerrarFormularioYVolverAFolios() {
  const modalFormulario = document.getElementById("modal-agregar-folio");
  const modalFolios = document.getElementById("modal-folios-personal");
  if (window.HSOverlay) {
    const instanciaFormulario = window.HSOverlay.getInstance(modalFormulario, true);
    if (instanciaFormulario?.element) {
      await instanciaFormulario.element.close(true);
    } else {
      modalFormulario.classList.add("hidden");
    }
    window.HSOverlay.open(modalFolios);
    return;
  }
  modalFormulario.classList.add("hidden");
  modalFolios.classList.remove("hidden");
}
document.addEventListener("DOMContentLoaded", function() {
  const params = new URLSearchParams(window.location.search);
  const codPersonal = params.get("codPersonal");
  const nombre = params.get("nombre");
  if (codPersonal) abrirFoliosDesdeNotificacion(codPersonal, nombre);
  document.getElementById("cargos").addEventListener("change", () => getLegajos());
  document.getElementById("clientes").addEventListener("change", function() {
    getCargos(this.value);
  });
  document.getElementById("fecha_emision").addEventListener("change", function() {
    const codFolio = parseInt(document.getElementById("codFolioActual").value || "0");
    if (codFolio !== 25 && this.value) {
      const fechaCalculada = calcularFechaCaducidad(this.value);
      if (fechaCalculada) document.getElementById("fecha_caducidad").value = fechaCalculada;
    }
  });
});
window.addEventListener("sidebar-toggled", () => tblPersonas?.redraw(true));
function cargarIndicadores() {
  let codSucursal = document.getElementById("sucursal").value;
  if (!codSucursal || codSucursal === "-Seleccionar-" || codSucursal === "00") codSucursal = "0";
  const params = {
    codSucursal,
    tipo_per: document.getElementById("tipo_per")?.value || "TODOS",
    vigencia: document.getElementById("filtroVigencia")?.value || "",
    size: 99999,
    // Traemos todos para la matemática
    page: 1
  };
  axios.get(`${VITE_URL_APP}/get-personal-total`, { params }).then((response) => {
    const data = response.data.data || [];
    const total = data.length;
    const vigentes = data.filter((d) => d.PERS_VIGENCIA === "SI").length;
    const cesados = total - vigentes;
    document.getElementById("countTotal").textContent = total;
    document.getElementById("countVigentes").textContent = vigentes;
    document.getElementById("countCesados").textContent = cesados;
    document.getElementById("barTotal").style.width = total ? "100%" : "0%";
    document.getElementById("barVigentes").style.width = total ? `${vigentes / total * 100}%` : "0%";
    document.getElementById("barCesados").style.width = total ? `${cesados / total * 100}%` : "0%";
  }).catch((error) => console.error("Error al cargar indicadores:", error));
}
function reloadTabla() {
  const search = document.getElementById("buscarPersonal").value.trim();
  tblPersonas.setData(`${VITE_URL_APP}/get-personal-total`, { page: 1, size: pageSizePersonas });
  tblPersonas._ultimoFiltro = search;
  setTimeout(() => resaltarTexto(search), 10);
}
function resaltarTexto(valor) {
  tblPersonas.getRows().forEach((row) => {
    row.getElement().querySelectorAll(".tabulator-cell").forEach((cell, i, cells) => {
      if (i === cells.length - 1) return;
      const text = cell.textContent;
      if (valor && text.toLowerCase().includes(valor)) {
        cell.innerHTML = text.replace(new RegExp(`(${valor})`, "gi"), "<span class='bg-warning/25'>$1</span>");
      } else {
        cell.innerHTML = text;
      }
    });
  });
}
function normalizarTexto(valor = "") {
  return String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
}
function obtenerNombreCompleto(persona = {}) {
  const nombre = [persona.apellidos, persona.nombres].filter(Boolean).join(" ").trim();
  const nombreCompleto = nombre || persona.personal || "";
  return nombreCompleto.toLowerCase().split(/\s+/).map((palabra) => palabra.charAt(0).toUpperCase() + palabra.slice(1)).join(" ");
}
function obtenerNombresYApellidos(persona = {}) {
  const nombre = [persona.nombres, persona.apellidos].filter(Boolean).join(" ").trim();
  const nombreCompleto = nombre || persona.personal || "";
  return nombreCompleto.toLowerCase().split(/\s+/).map((palabra) => palabra.charAt(0).toUpperCase() + palabra.slice(1)).join(" ");
}
function mostrarSeleccionFormulario() {
  document.getElementById("titulo-modal-agregar-folio").textContent = "Crear formulario";
  folioRegistroActual = null;
  snapshotEdicionFolio = null;
  filaFolioEnEdicion = null;
  claveFolioEnEdicion = null;
  setBotonesFolio(false, false);
  document.getElementById("formulario-folio-legend").textContent = "Datos del certificado";
  document.getElementById("filtroTipoFolio").disabled = false;
  document.getElementById("filtroFolioTipo").disabled = false;
  document.getElementById("filtroTipoFolio").value = "";
  ocultarTodosLosFormulariosFolio();
  establecerFormularioSoloLectura(false);
  document.getElementById("certificado-entidad").value = "";
  actualizarVistaEntidad(document.getElementById("certificado-entidad"));
  document.getElementById("certificado-fecha-emision").value = "";
  document.getElementById("certificado-fecha-caducidad").value = "";
  document.getElementById("certificado-observacion").value = "";
  document.querySelectorAll('input[name="certificado-apto"]').forEach((input) => input.checked = false);
  document.querySelectorAll('input[name="certificado-positivo"]').forEach((input) => input.checked = false);
  document.getElementById("cul-entidad").value = "";
  actualizarVistaEntidad(document.getElementById("cul-entidad"));
  document.getElementById("cul-fecha-emision").value = "";
  document.getElementById("cul-fecha-caducidad").value = "";
  document.getElementById("cul-observacion").value = "";
  document.querySelectorAll('input[name="cul-sin-observaciones"]').forEach((input) => input.checked = false);
  document.getElementById("antecedentes-entidad").value = "";
  actualizarVistaEntidad(document.getElementById("antecedentes-entidad"));
  document.getElementById("antecedentes-fecha-emision").value = "";
  document.getElementById("antecedentes-fecha-caducidad").value = "";
  document.getElementById("antecedentes-observacion").value = "";
  document.querySelectorAll('input[name="antecedentes-registra"]').forEach((input) => input.checked = false);
  document.getElementById("covid-entidad").value = "";
  actualizarVistaEntidad(document.getElementById("covid-entidad"));
  ["covid-dosis-1", "covid-dosis-2", "covid-dosis-3", "covid-dosis-4", "covid-observacion"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.querySelectorAll('input[name="covid-apto"]').forEach((input) => input.checked = false);
  document.getElementById("cv-folio-nombre").value = "CURRICULUM VITAE DOCUMENTADO";
  ["cv-nombre-personal", "cv-documento-personal", "cv-edad", "cv-residencia", "cv-direccion", "cv-telefono", "cv-otras-capacidades", "cv-usuario-registro", "cv-usuario-modificacion", "cv-fecha-registro", "cv-fecha-modificacion"].forEach((id) => document.getElementById(id).value = "");
  document.querySelectorAll('input[name="cv-idiomas"], input[name="cv-computacion"]').forEach((input) => input.checked = false);
  renderizarColeccionCV("academica", []);
  renderizarColeccionCV("profesional", []);
  renderizarColeccionCV("experiencia", []);
  actualizarOpcionesFoliosPorTipo();
}
function prepararNuevoFolioFormulario(nombreFolio) {
  const codFolio = parseInt(document.getElementById("filtroFolioTipo").value, 10);
  folioRegistroActual = { codigo_registro: null, codFolio, codRequisito: REQUISITO_POR_FOLIO[codFolio] || null, tipoFormulario: null, nombreFolio, vencido: false };
  document.getElementById("titulo-modal-agregar-folio").textContent = `Crear formulario: ${nombreFolio}`;
  document.getElementById("filtroTipoFolio").disabled = false;
  document.getElementById("filtroFolioTipo").disabled = false;
  establecerFormularioSoloLectura(false);
  snapshotEdicionFolio = null;
  setBotonesFolio(true, false);
}
function mostrarFormularioCertificado(nombreFolio, esToxicologico = false) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const fechaRegistro = (/* @__PURE__ */ new Date()).toLocaleString("es-PE", { hour12: false });
  document.getElementById("certificado-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("certificado-documento-personal").value = persona.nroDoc || "";
  document.getElementById("certificado-folio-nombre").value = nombreFolio;
  const entidadPorDefecto = esToxicologico ? 'POLICLINICO "JESUS VIDA"' : "CLINICA SOSMA SAC";
  seleccionarEntidad("certificado-entidad", entidadPorDefecto);
  document.getElementById("certificado-usuario-registro").value = usuario;
  document.getElementById("certificado-fecha-registro").value = fechaRegistro;
  document.getElementById("certificado-usuario-modificacion").value = "";
  document.getElementById("certificado-fecha-modificacion").value = "";
  document.getElementById("formulario-folio-legend").textContent = "Datos del certificado";
  ocultarTodosLosFormulariosFolio();
  document.getElementById("certificado-apto-container").classList.toggle("hidden", esToxicologico);
  document.getElementById("certificado-positivo-container").classList.toggle("hidden", !esToxicologico);
  configurarCaducidadCertificado(esMedico);
  document.getElementById("formulario-certificado-examen-medico").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "certificado";
}
function mostrarFormularioVacunaCovid(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const selectEntidad = document.getElementById("covid-entidad");
  const opcionEntidad = [...selectEntidad.options].find((opcion) => normalizarTexto(opcion.textContent).includes("MINISTERIO DE SALUD"));
  document.getElementById("covid-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("covid-documento-personal").value = persona.nroDoc || "";
  document.getElementById("covid-folio-nombre").value = nombreFolio;
  seleccionarEntidad("covid-entidad", opcionEntidad?.value || "");
  ["covid-dosis-1", "covid-dosis-2", "covid-dosis-3", "covid-dosis-4"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.getElementById("covid-observacion").value = "";
  document.querySelectorAll('input[name="covid-apto"]').forEach((control) => {
    control.checked = control.value === "SI";
  });
  document.getElementById("covid-usuario-registro").value = usuario;
  document.getElementById("covid-fecha-registro").value = (/* @__PURE__ */ new Date()).toLocaleString("es-PE", { hour12: false });
  document.getElementById("covid-usuario-modificacion").value = "";
  document.getElementById("covid-fecha-modificacion").value = "";
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-vacuna-covid").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "certificado";
}
function mostrarFormularioCUL(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  document.getElementById("cul-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("cul-documento-personal").value = persona.nroDoc || "";
  document.getElementById("cul-folio-nombre").value = nombreFolio;
  const opcionMinisterio = [...document.getElementById("cul-entidad").options].find((opcion) => normalizarTexto(opcion.textContent).includes("MINISTERIO DE TRABAJO Y PROMOCION DEL EMPLEO"));
  seleccionarEntidad("cul-entidad", opcionMinisterio?.value || "");
  document.getElementById("cul-fecha-emision").value = "";
  document.getElementById("cul-fecha-caducidad").value = "";
  document.getElementById("cul-observacion").value = "";
  document.querySelectorAll('input[name="cul-sin-observaciones"]').forEach((input) => input.checked = false);
  document.getElementById("cul-usuario-registro").value = usuario;
  document.getElementById("cul-fecha-registro").value = (/* @__PURE__ */ new Date()).toLocaleString("es-PE", { hour12: false });
  document.getElementById("cul-usuario-modificacion").value = "";
  document.getElementById("cul-fecha-modificacion").value = "";
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-cul").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "certificado";
}
function mostrarFormularioAntecedentes(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const folioNormalizado = normalizarTexto(nombreFolio);
  const entidadPorDefecto = folioNormalizado === "CERTIFICADO DE ANTECEDENTES PENALES" ? "PODER JUDICIAL" : folioNormalizado === "CERTIFICADO DE ANTECEDENTES JUDICIALES" ? "MINISTERIO DE TRABAJO Y PROMOCION DEL EMPLEO" : "POLICIA NACIONAL DEL PERU";
  const opcionEntidad = [...document.getElementById("antecedentes-entidad").options].find((opcion) => normalizarTexto(opcion.textContent).includes(entidadPorDefecto));
  document.getElementById("antecedentes-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("antecedentes-documento-personal").value = persona.nroDoc || "";
  document.getElementById("antecedentes-folio-nombre").value = nombreFolio;
  seleccionarEntidad("antecedentes-entidad", opcionEntidad?.value || "");
  document.getElementById("antecedentes-fecha-emision").value = "";
  document.getElementById("antecedentes-fecha-caducidad").value = "";
  actualizarMarcaVigenciaAntecedentes();
  document.getElementById("antecedentes-observacion").value = "";
  document.querySelectorAll('input[name="antecedentes-registra"]').forEach((input) => input.checked = input.value === "NO");
  document.getElementById("antecedentes-usuario-registro").value = usuario;
  document.getElementById("antecedentes-fecha-registro").value = (/* @__PURE__ */ new Date()).toLocaleString("es-PE", { hour12: false });
  document.getElementById("antecedentes-usuario-modificacion").value = "";
  document.getElementById("antecedentes-fecha-modificacion").value = "";
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-antecedentes-policiales").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "certificado";
}
function ocultarFormularioDomicilio() {
  document.getElementById("formulario-visita-domiciliaria")?.classList.add("hidden");
}
function llenarSelectVerificadores(verificadores = [], seleccionado = "") {
  const select = document.getElementById("dom-verificador");
  if (!select) return;
  select.innerHTML = '<option value="">Seleccionar responsable</option>';
  verificadores.forEach((verificador) => {
    select.add(new Option(verificador.nombre, verificador.codigo));
  });
  if (seleccionado && ![...select.options].some((option) => String(option.value) === String(seleccionado))) {
    select.add(new Option("Responsable registrado", seleccionado));
  }
  select.value = seleccionado ? String(seleccionado) : "";
}
function aplicarDatosVisitaDomiciliaria(registro = {}) {
  const valores = {
    "dom-fecha": fechaParaInput(registro.fecha_emision),
    "dom-nombre": registro.nombres_apellidos || obtenerNombresYApellidos(personaSeleccionada || {}),
    "dom-documento": registro.documento || personaSeleccionada?.nroDoc || "",
    "dom-cargo": registro.cargo_personal || "",
    "dom-domicilio": registro.domicilio || "",
    "dom-ubicacion": registro.ubicacion || "",
    "dom-telefono": registro.telefono || "",
    "dom-estado-civil": registro.estado_civil || "",
    "dom-conyuge-nombre": registro.conyuge_nombre || "",
    "dom-conyuge-profesion": registro.conyuge_profesion || "",
    "dom-conyuge-empresa": registro.conyuge_empresa || "",
    "dom-conyuge-telefono": registro.conyuge_telefono || "",
    "dom-conyuge-salud": registro.conyuge_salud || "",
    "dom-entorno": registro.entorno || "",
    "dom-otros-acceso": registro.otros_acceso || "",
    "dom-casa-telefono": registro.casa_telefono || "",
    "dom-enfermos": registro.enfermos || "",
    "dom-discapacitado": registro.discapacitado || "",
    "dom-drogas": registro.drogas || "",
    "dom-televisores": registro.televisores ?? "",
    "dom-vehiculos": registro.vehiculos ?? "",
    "dom-comodidades": registro.comodidades || "",
    "dom-bienes-familia": registro.bienes_familia || "",
    "dom-lider-social": registro.lider_social || "",
    "dom-actividades": registro.actividades || "",
    "dom-gusto-familia": registro.gusto_familia || "",
    "dom-conclusion-fortalezas": registro.conclusion_fortalezas || "",
    "dom-conclusion-riesgo": registro.conclusion_riesgo || "",
    "dom-usuario-registro": registro.usuario_registro || "",
    "dom-fecha-registro": fechaHoraParaVista(registro.fecha_registro),
    "dom-usuario-modificacion": registro.usuario_modificacion || "",
    "dom-fecha-modificacion": fechaHoraParaVista(registro.fecha_modificacion)
  };
  Object.entries(valores).forEach(([id, valor]) => {
    const control = document.getElementById(id);
    if (control) control.value = valor;
  });
  [
    ["dom-conyuge-comparte", registro.conyuge_comparte_domicilio],
    ["dom-vias", registro.vias_acceso],
    ["dom-iluminacion", registro.iluminacion],
    ["dom-vigilancia", registro.vigilancia],
    ["dom-material", registro.casa_material],
    ["dom-seguridad", registro.casa_segura],
    ["dom-espacio", registro.casa_espacio],
    ["dom-cocina", registro.cocina],
    ["dom-conocido", registro.conocido_vecinos]
  ].forEach(([nombre, valor]) => marcarRadio(nombre, valor));
  document.getElementById("dom-nevera").checked = ["1", "SI", "S"].includes(String(registro.nevera || "").toUpperCase());
  document.getElementById("dom-loza").checked = ["1", "SI", "S"].includes(String(registro.loza || "").toUpperCase());
  llenarSelectVerificadores(registro.verificadores || [], registro.verificador_codigo);
}
function obtenerValoresVisitaDomiciliaria() {
  const valor = (id) => document.getElementById(id)?.value || "";
  const radio = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value || null;
  return {
    fecha_emision: valor("dom-fecha"),
    nombres_apellidos: valor("dom-nombre"),
    documento: valor("dom-documento"),
    cargo_personal: valor("dom-cargo"),
    domicilio_personal: valor("dom-domicilio"),
    ubicacion_personal: valor("dom-ubicacion"),
    telefono_personal: valor("dom-telefono"),
    estado_civil_personal: valor("dom-estado-civil"),
    conyuge_nombre: valor("dom-conyuge-nombre"),
    conyuge_profesion: valor("dom-conyuge-profesion"),
    conyuge_empresa: valor("dom-conyuge-empresa"),
    conyuge_telefono: valor("dom-conyuge-telefono"),
    conyuge_salud: valor("dom-conyuge-salud"),
    conyuge_comparte_domicilio: radio("dom-conyuge-comparte"),
    vias_acceso: radio("dom-vias"),
    iluminacion: radio("dom-iluminacion"),
    entorno: valor("dom-entorno"),
    vigilancia: radio("dom-vigilancia"),
    otros_acceso: valor("dom-otros-acceso"),
    casa_material: radio("dom-material"),
    casa_segura: radio("dom-seguridad"),
    casa_telefono: valor("dom-casa-telefono"),
    casa_espacio: radio("dom-espacio"),
    enfermos: valor("dom-enfermos"),
    discapacitado: valor("dom-discapacitado"),
    drogas: valor("dom-drogas"),
    nevera: document.getElementById("dom-nevera").checked ? "1" : "0",
    loza: document.getElementById("dom-loza").checked ? "1" : "0",
    cocina: radio("dom-cocina"),
    televisores: valor("dom-televisores"),
    vehiculos: valor("dom-vehiculos"),
    comodidades: valor("dom-comodidades"),
    bienes_familia: valor("dom-bienes-familia"),
    lider_social: valor("dom-lider-social"),
    conocido_vecinos: radio("dom-conocido"),
    actividades: valor("dom-actividades"),
    gusto_familia: valor("dom-gusto-familia"),
    conclusion_fortalezas: valor("dom-conclusion-fortalezas"),
    conclusion_riesgo: valor("dom-conclusion-riesgo"),
    verificador_codigo: valor("dom-verificador"),
    usuario_registro: valor("dom-usuario-registro"),
    fecha_registro: valor("dom-fecha-registro"),
    usuario_modificacion: valor("dom-usuario-modificacion"),
    fecha_modificacion: valor("dom-fecha-modificacion")
  };
}
function aplicarValoresVisitaDomiciliaria(valores = {}) {
  aplicarDatosVisitaDomiciliaria({
    ...valores,
    domicilio: valores.domicilio_personal,
    ubicacion: valores.ubicacion_personal,
    telefono: valores.telefono_personal,
    estado_civil: valores.estado_civil_personal
  });
}
function mostrarFormularioDomicilio(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const hoy = /* @__PURE__ */ new Date();
  document.getElementById("dom-legend").textContent = "Verificaci\xF3n domiciliaria";
  document.querySelectorAll("#formulario-visita-domiciliaria input:not([readonly]), #formulario-visita-domiciliaria textarea").forEach((control) => {
    if (control.type === "checkbox" || control.type === "radio") control.checked = false;
    else control.value = "";
  });
  document.getElementById("dom-verificador").innerHTML = '<option value="">Seleccionar responsable</option>';
  document.getElementById("dom-folio-nombre").value = nombreFolio;
  aplicarDatosVisitaDomiciliaria({ fecha_emision: formatearFechaInput(hoy.toISOString().slice(0, 10)), nombres_apellidos: obtenerNombresYApellidos(persona), documento: persona.nroDoc || "", usuario_registro: usuario, fecha_registro: hoy });
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-visita-domiciliaria").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "domicilio";
  const codPersonal = persona.CODI_PERS || document.getElementById("codPersonal").value;
  axios.get(`${VITE_URL_APP}/api/cv-personal/${encodeURIComponent(codPersonal)}`).then(({ data }) => {
    if (document.getElementById("formulario-visita-domiciliaria").classList.contains("hidden") || String(document.getElementById("codPersonal").value) !== String(codPersonal)) return;
    aplicarDatosVisitaDomiciliaria({ fecha_emision: document.getElementById("dom-fecha").value, usuario_registro: usuario, fecha_registro: hoy, verificadores: [], nombres_apellidos: data.nombres_apellidos, documento: data.documento, cargo_personal: data.cargo, domicilio: data.direccion, ubicacion: data.residencia, telefono: data.telefono, estado_civil: data.estado_civil, conyuge_nombre: data.conyuge_nombre });
  }).catch((error) => console.error("No se pudieron cargar los datos personales de la visita:", error));
  axios.get(`${VITE_URL_APP}/api/get-verificadores-domiciliarios`).then(({ data }) => llenarSelectVerificadores(data || [])).catch((error) => console.error("No se pudieron cargar los responsables de visita:", error));
}
function mostrarFormularioCV(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const hoy = /* @__PURE__ */ new Date();
  const fechaNac = persona.FECH_NACI || persona.fechaNacimiento || persona.fecha_nacimiento;
  const edad = fechaNac ? Math.floor((hoy - new Date(fechaNac)) / 315576e5) : "";
  document.getElementById("cv-folio-nombre").value = nombreFolio;
  document.getElementById("cv-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("cv-documento-personal").value = persona.nroDoc || persona.NRO_DOCU_IDEN || "";
  document.getElementById("cv-edad").value = edad;
  document.getElementById("cv-residencia").value = [persona.DEPARTAMENTO, persona.PROVINCIA, persona.DISTRITO].filter(Boolean).join(" / ");
  document.getElementById("cv-direccion").value = persona.DIRECCION || persona.PERS_DIREC_DNI || "";
  document.getElementById("cv-telefono").value = persona.PERS_TELEFONO || "";
  document.querySelectorAll('input[name="cv-idiomas"]').forEach((input) => input.checked = input.value === "N");
  document.querySelectorAll('input[name="cv-computacion"]').forEach((input) => input.checked = input.value === "N");
  document.getElementById("cv-otras-capacidades").value = "";
  document.getElementById("cv-usuario-registro").value = usuario;
  document.getElementById("cv-usuario-modificacion").value = "";
  document.getElementById("cv-fecha-registro").value = hoy.toLocaleString("es-PE", { hour12: false });
  document.getElementById("cv-fecha-modificacion").value = "";
  renderizarColeccionCV("academica", []);
  renderizarColeccionCV("profesional", []);
  renderizarColeccionCV("experiencia", []);
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-cv").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "cv";
  const codPersonal = persona.CODI_PERS || document.getElementById("codPersonal").value;
  axios.get(`${VITE_URL_APP}/api/cv-personal/${encodeURIComponent(codPersonal)}`).then(({ data }) => {
    if (document.getElementById("formulario-cv").classList.contains("hidden") || String(document.getElementById("codPersonal").value) !== String(codPersonal)) return;
    document.getElementById("cv-nombre-personal").value = data.nombres_apellidos || document.getElementById("cv-nombre-personal").value;
    document.getElementById("cv-documento-personal").value = data.documento || document.getElementById("cv-documento-personal").value;
    document.getElementById("cv-edad").value = data.edad ?? "";
    document.getElementById("cv-residencia").value = data.residencia || "";
    document.getElementById("cv-direccion").value = data.direccion || "";
    document.getElementById("cv-telefono").value = data.telefono || "";
  }).catch((error) => console.error("No se pudieron cargar los datos personales del CV:", error));
}
function actualizarMarcaVigenciaAntecedentes() {
  const iso = fechaAISO(document.getElementById("antecedentes-fecha-caducidad").value);
  const vencido = iso && /* @__PURE__ */ new Date(`${iso}T23:59:59`) < /* @__PURE__ */ new Date();
  document.getElementById("antecedentes-no-vigente").classList.toggle("hidden", !vencido);
}
document.getElementById("antecedentes-fecha-caducidad")?.addEventListener("change", actualizarMarcaVigenciaAntecedentes);
function ocultarFormularioCertificado() {
  document.getElementById("formulario-certificado-examen-medico").classList.add("hidden");
}
function ocultarFormularioCUL() {
  document.getElementById("formulario-cul").classList.add("hidden");
}
function ocultarFormularioAntecedentes() {
  document.getElementById("formulario-antecedentes-policiales").classList.add("hidden");
}
function ocultarFormularioVacunaCovid() {
  document.getElementById("formulario-vacuna-covid").classList.add("hidden");
}
function ocultarFormularioCV() {
  document.getElementById("formulario-cv").classList.add("hidden");
}
function establecerFormularioSoloLectura(soloLectura) {
  document.querySelectorAll("#formulario-evaluacion-postulante input, #formulario-evaluacion-postulante select, #formulario-evaluacion-postulante textarea").forEach((control) => {
    if (["evaluacion-personal", "evaluacion-documento", "evaluacion-estado-civil", "evaluacion-edad", "evaluacion-hijos", "evaluacion-lugar-nacimiento", "evaluacion-telefono", "evaluacion-puntaje", "evaluacion-promedio", "evaluacion-usuario-registro", "evaluacion-fecha-registro", "evaluacion-usuario-modificacion", "evaluacion-fecha-modificacion"].includes(control.id)) return;
    if (control.type === "radio" || control.tagName === "SELECT") control.disabled = soloLectura;
    else control.readOnly = soloLectura;
  });
  document.querySelectorAll("#formulario-visita-domiciliaria input, #formulario-visita-domiciliaria select, #formulario-visita-domiciliaria textarea").forEach((control) => {
    if (["dom-nombre", "dom-documento", "dom-cargo", "dom-domicilio", "dom-ubicacion", "dom-telefono", "dom-estado-civil", "dom-usuario-registro", "dom-fecha-registro", "dom-usuario-modificacion", "dom-fecha-modificacion"].includes(control.id)) return;
    if (control.type === "radio" || control.type === "checkbox" || control.tagName === "SELECT") control.disabled = soloLectura;
    else control.readOnly = soloLectura;
  });
  ["certificado-fecha-emision", "certificado-fecha-caducidad", "certificado-observacion"].forEach((id) => {
    const control = document.getElementById(id);
    control.readOnly = soloLectura;
  });
  document.getElementById("certificado-entidad").disabled = soloLectura;
  actualizarVistaEntidad(document.getElementById("certificado-entidad"));
  document.querySelectorAll('input[name="certificado-apto"], input[name="certificado-positivo"]').forEach((control) => control.disabled = soloLectura);
  ["cul-fecha-emision", "cul-fecha-caducidad", "cul-observacion"].forEach((id) => document.getElementById(id).readOnly = soloLectura);
  document.getElementById("cul-entidad").disabled = soloLectura;
  actualizarVistaEntidad(document.getElementById("cul-entidad"));
  document.querySelectorAll('input[name="cul-sin-observaciones"]').forEach((control) => control.disabled = soloLectura);
  ["antecedentes-fecha-emision", "antecedentes-fecha-caducidad", "antecedentes-observacion"].forEach((id) => document.getElementById(id).readOnly = soloLectura);
  document.getElementById("antecedentes-entidad").disabled = soloLectura;
  actualizarVistaEntidad(document.getElementById("antecedentes-entidad"));
  document.querySelectorAll('input[name="antecedentes-registra"]').forEach((control) => control.disabled = soloLectura);
  ["covid-dosis-1", "covid-dosis-2", "covid-dosis-3", "covid-dosis-4", "covid-observacion"].forEach((id) => document.getElementById(id).readOnly = soloLectura);
  document.getElementById("covid-entidad").disabled = soloLectura;
  actualizarVistaEntidad(document.getElementById("covid-entidad"));
  document.querySelectorAll('input[name="covid-apto"]').forEach((control) => control.disabled = soloLectura);
  ["cv-residencia", "cv-direccion", "cv-telefono", "cv-otras-capacidades"].forEach((id) => document.getElementById(id).readOnly = soloLectura);
  document.querySelectorAll('input[name="cv-idiomas"], input[name="cv-computacion"]').forEach((control) => control.disabled = soloLectura);
  establecerLecturaColeccionesCV(soloLectura);
}
function fechaParaInput(valor) {
  return formatearFechaInput(valor);
}
function formatearFechaTabla(valor) {
  return formatearFechaInput(valor) || null;
}
function claveTemporalFolio(folio) {
  return [folio.codPersonal, folio.codFolio, folio.codRequisito].join("|");
}
function ocultarFormularioEvaluacion() {
  document.getElementById("formulario-evaluacion-postulante")?.classList.add("hidden");
}
function ocultarFormularioFotocontrol() {
  document.getElementById("formulario-fotocontrol")?.classList.add("hidden");
}
function mostrarFormularioFotocontrol(nombreFolio) {
  const persona = personaSeleccionada || {};
  const usuario = usuarioActual?.usuario || usuarioActual?.USUARIO || "\u2014";
  const fechaRegistro = (/* @__PURE__ */ new Date()).toLocaleString("es-PE", { hour12: false });
  document.getElementById("fotocontrol-nombre-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("fotocontrol-documento-personal").value = persona.nroDoc || "";
  document.getElementById("fotocontrol-folio-nombre").value = nombreFolio;
  document.getElementById("fotocontrol-fecha-emision").value = formatearFechaInput((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const fec = /* @__PURE__ */ new Date();
  fec.setFullYear(fec.getFullYear() + 1);
  document.getElementById("fotocontrol-fecha-caducidad").value = formatearFechaInput(fec.toISOString().slice(0, 10));
  document.getElementById("fotocontrol-usuario-registro").value = usuario;
  document.getElementById("fotocontrol-fecha-registro").value = fechaRegistro;
  document.getElementById("fotocontrol-estado-caducidad").textContent = document.getElementById("fotocontrol-fecha-caducidad").value ? "VIGENTE" : "NO VIGENTE";
  ocultarTodosLosFormulariosFolio();
  document.getElementById("formulario-fotocontrol").classList.remove("hidden");
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "fotocontrol";
}
function mostrarFormularioEvaluacion(nombreFolio) {
  ocultarTodosLosFormulariosFolio();
  const form = document.getElementById("formulario-evaluacion-postulante");
  form.querySelectorAll("input:not([readonly]), textarea, select").forEach((control) => {
    if (control.type === "radio") control.checked = false;
    else if (control.tagName === "SELECT") control.selectedIndex = 0;
    else control.value = "";
  });
  const hoy = /* @__PURE__ */ new Date();
  document.getElementById("evaluacion-fecha").value = formatearFechaInput(hoy.toISOString().slice(0, 10));
  document.getElementById("evaluacion-legend").textContent = "Evaluaci\xF3n del postulante";
  ["evaluacion-usuario-registro", "evaluacion-fecha-registro", "evaluacion-usuario-modificacion", "evaluacion-fecha-modificacion"].forEach((id) => document.getElementById(id).value = "");
  document.getElementById("formulario-evaluacion-postulante").classList.remove("hidden");
  actualizarPuntajeEvaluacion();
  prepararNuevoFolioFormulario(nombreFolio);
  folioRegistroActual.tipoFormulario = "evaluacion";
  const persona = personaSeleccionada || {};
  const codPersonal = persona.CODI_PERS || document.getElementById("codPersonal")?.value;
  document.getElementById("evaluacion-personal").value = obtenerNombresYApellidos(persona);
  document.getElementById("evaluacion-documento").value = persona.nroDoc || persona.NRO_DOCU_IDEN || "";
  if (!codPersonal) return;
  axios.get(`${VITE_URL_APP}/api/evaluacion-postulante/personal/${encodeURIComponent(codPersonal)}`).then(({ data }) => aplicarDatosPersonalesEvaluacion(data)).catch((error) => Swal.fire({ title: "No se pudieron cargar los datos personales", text: error.response?.data?.message || "Intenta nuevamente.", icon: "error" }));
}
function aplicarDatosPersonalesEvaluacion(datos = {}) {
  document.getElementById("evaluacion-personal").value = datos.nombres_apellidos || document.getElementById("evaluacion-personal").value;
  document.getElementById("evaluacion-documento").value = datos.documento || document.getElementById("evaluacion-documento").value;
  document.getElementById("evaluacion-estado-civil").value = datos.estado_civil || "";
  document.getElementById("evaluacion-edad").value = datos.edad ?? "";
  document.getElementById("evaluacion-hijos").value = datos.numero_hijos ?? "";
  document.getElementById("evaluacion-lugar-nacimiento").value = datos.lugar_nacimiento || "";
  document.getElementById("evaluacion-telefono").value = datos.telefono || "";
}
function actualizarPuntajeEvaluacion() {
  const ids = ["educacion", "formacion", "experiencia", "habilidad"];
  const values = ids.map((campo) => document.querySelector(`input[name="evaluacion-${campo}"]:checked`)?.value);
  const total = values.reduce((suma, valor) => suma + (Number(valor) || 0), 0);
  document.getElementById("evaluacion-puntaje").value = total;
  document.getElementById("evaluacion-promedio").value = (total / 4).toFixed(2);
}
document.querySelectorAll('#formulario-evaluacion-postulante input[type="radio"]').forEach((control) => {
  control.addEventListener("change", actualizarPuntajeEvaluacion);
});
function fechaHoraParaVista(valor) {
  if (!valor) return "";
  const fecha = new Date(String(valor).replace(" ", "T"));
  return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toLocaleString("es-PE", { hour12: false });
}
function marcarRadio(nombre, valor) {
  const normalizado = normalizarTexto(valor);
  const controles = [...document.querySelectorAll(`input[name="${nombre}"]`)];
  const coincidenciaExacta = controles.find((control) => normalizarTexto(control.value) === normalizado);
  if (coincidenciaExacta) {
    coincidenciaExacta.checked = true;
    return;
  }
  const valorRadio = ["S", "SI", "1", "TRUE", "POSITIVO", "APTO"].includes(normalizado) ? "SI" : ["N", "NO", "0", "FALSE", "NEGATIVO", "NO APTO"].includes(normalizado) ? "NO" : ["C", "CON RESTRICCIONES", "CON_RESTRICCIONES", "RESTRICCIONES"].includes(normalizado) ? "CON RESTRICCIONES" : normalizado;
  const radio = controles.find((control) => normalizarTexto(control.value) === valorRadio);
  if (radio) radio.checked = true;
}
async function abrirFolioRegistrado(folio, fila = null) {
  const nombreFolio = normalizarTexto(folio.documento);
  const esMedico2 = nombreFolio === "CERTIFICADO DE EXAMEN MEDICO";
  const esToxicologico = nombreFolio === "CERTIFICADO DE EXAMEN TOXICOLOGICO EXTERNO";
  const esCUL = nombreFolio === "CERTIFICADO UNICO LABORAL - CUL";
  const esAntecedentesPoliciales = nombreFolio === "CERTIFICADO DE ANTECEDENTES POLICIALES";
  const esAntecedentesJudiciales = nombreFolio === "CERTIFICADO DE ANTECEDENTES JUDICIALES";
  const esAntecedentesPenales = nombreFolio === "CERTIFICADO DE ANTECEDENTES PENALES";
  const esAntecedentes = esAntecedentesPoliciales || esAntecedentesJudiciales || esAntecedentesPenales;
  const esVacunaCovid = nombreFolio === "CARNET DE VACUNA COVID";
  const esCV = nombreFolio === "CURRICULUM VITAE DOCUMENTADO";
  const esDomicilio = nombreFolio === "VERIFICACION DOMICILIARIA";
  const esEvaluacion = nombreFolio === "EVALUACION DEL POSTULANTE";
  if (!esMedico2 && !esToxicologico && !esCUL && !esAntecedentes && !esVacunaCovid && !esCV && !esDomicilio && !esEvaluacion) {
    Swal.fire({
      title: "Formulario pendiente de configurar",
      text: `Todav\xEDa no est\xE1 definido el formulario para ${folio.documento}.`,
      icon: "info"
    });
    return;
  }
  if (!folio.codRequisito) {
    Swal.fire({ title: "No se encontr\xF3 la relaci\xF3n del folio", icon: "info" });
    return;
  }
  try {
    const url = `${VITE_URL_APP}/api/get-folio-registrado/${encodeURIComponent(folio.codPersonal)}/${encodeURIComponent(folio.codFolio)}/${encodeURIComponent(folio.codRequisito)}`;
    const { data: registro } = await axios.get(url);
    const claveTemporal = claveTemporalFolio(folio);
    document.getElementById("btn-abrir-agregar-folio").click();
    filaFolioEnEdicion = fila;
    claveFolioEnEdicion = claveTemporal;
    const selectTipo = document.getElementById("filtroTipoFolio");
    selectTipo.value = registro.tipo_codigo;
    await actualizarOpcionesFoliosPorTipo(registro.cod_folio);
    const mostrarApto = esMedico2;
    const mostrarResultado = esToxicologico;
    const vencidoFolio = folioEstaVencido({ ...folio, ...registro });
    folioRegistroActual = { codigo_registro: registro.codigo_registro || null, codFolio: folio.codFolio, codRequisito: folio.codRequisito, tipoFormulario: esEvaluacion ? "evaluacion" : esDomicilio ? "domicilio" : esCV ? "cv" : "certificado", nombreFolio: registro.folio_nombre || folio.documento, vencido: vencidoFolio };
    ocultarTodosLosFormulariosFolio();
    if (esCUL) {
      document.getElementById("cul-nombre-personal").value = obtenerNombresYApellidos(personaSeleccionada || {});
      document.getElementById("cul-documento-personal").value = personaSeleccionada?.nroDoc || "";
      document.getElementById("cul-folio-nombre").value = registro.folio_nombre || folio.documento;
      const selectEntidadCUL = document.getElementById("cul-entidad");
      const opcionEntidadCUL = [...selectEntidadCUL.options].find(
        (opcion) => opcion.value == registro.entidad || opcion.value == registro.cod_institucion || normalizarTexto(opcion.textContent) === normalizarTexto(registro.entidad)
      );
      seleccionarEntidad("cul-entidad", opcionEntidadCUL?.value || "");
      document.getElementById("cul-fecha-emision").value = fechaParaInput(registro.fecha_emision);
      syncCaducidadCUL();
      document.getElementById("cul-observacion").value = registro.observacion || registro.nota || "";
      document.getElementById("cul-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("cul-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("cul-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("cul-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      document.querySelectorAll('input[name="cul-sin-observaciones"]').forEach((control) => control.checked = false);
      marcarRadio("cul-sin-observaciones", registro.sin_observaciones ?? registro.positivo ?? (registro.observacion || registro.nota ? "NO" : "SI"));
      document.getElementById("formulario-cul-legend").textContent = "Datos registrados";
      document.getElementById("formulario-cul").classList.remove("hidden");
    } else if (esAntecedentes) {
      document.getElementById("antecedentes-nombre-personal").value = obtenerNombresYApellidos(personaSeleccionada || {});
      document.getElementById("antecedentes-documento-personal").value = personaSeleccionada?.nroDoc || "";
      document.getElementById("antecedentes-folio-nombre").value = registro.folio_nombre || folio.documento;
      const selectEntidadAntecedentes = document.getElementById("antecedentes-entidad");
      const opcionEntidadAntecedentes = [...selectEntidadAntecedentes.options].find(
        (opcion) => opcion.value == registro.entidad || opcion.value == registro.cod_institucion || normalizarTexto(opcion.textContent) === normalizarTexto(registro.entidad)
      );
      seleccionarEntidad("antecedentes-entidad", opcionEntidadAntecedentes?.value || "");
      document.getElementById("antecedentes-fecha-emision").value = fechaParaInput(registro.fecha_emision);
      document.getElementById("antecedentes-fecha-caducidad").value = fechaParaInput(registro.fecha_caducidad);
      actualizarMarcaVigenciaAntecedentes();
      document.getElementById("antecedentes-observacion").value = registro.observacion || registro.nota || "";
      document.getElementById("antecedentes-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("antecedentes-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("antecedentes-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("antecedentes-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      document.querySelectorAll('input[name="antecedentes-registra"]').forEach((control) => control.checked = false);
      marcarRadio("antecedentes-registra", registro.registra_antecedentes ?? registro.positivo);
      document.getElementById("formulario-antecedentes-legend").textContent = "Datos registrados";
      document.getElementById("formulario-antecedentes-policiales").classList.remove("hidden");
    } else if (esVacunaCovid) {
      document.getElementById("covid-nombre-personal").value = obtenerNombresYApellidos(personaSeleccionada || {});
      document.getElementById("covid-documento-personal").value = personaSeleccionada?.nroDoc || "";
      document.getElementById("covid-folio-nombre").value = registro.folio_nombre || folio.documento;
      const selectEntidadCovid = document.getElementById("covid-entidad");
      const opcionEntidadCovid = [...selectEntidadCovid.options].find(
        (opcion) => opcion.value == registro.entidad || opcion.value == registro.cod_institucion || normalizarTexto(opcion.textContent) === normalizarTexto(registro.entidad)
      );
      seleccionarEntidad("covid-entidad", opcionEntidadCovid?.value || "");
      document.getElementById("covid-dosis-1").value = fechaParaInput(registro.dosis_1 || registro.fecha_dosis_1 || registro.fecha_emision);
      document.getElementById("covid-dosis-2").value = fechaParaInput(registro.dosis_2 || registro.fecha_dosis_2);
      document.getElementById("covid-dosis-3").value = fechaParaInput(registro.dosis_3 || registro.fecha_dosis_3);
      document.getElementById("covid-dosis-4").value = fechaParaInput(registro.dosis_4 || registro.fecha_dosis_4);
      document.getElementById("covid-observacion").value = registro.observacion || registro.nota || "";
      document.getElementById("covid-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("covid-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("covid-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("covid-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      document.querySelectorAll('input[name="covid-apto"]').forEach((control) => {
        control.checked = false;
      });
      marcarRadio("covid-apto", registro.apto ?? registro.positivo);
      document.getElementById("formulario-vacuna-covid-legend").textContent = "Datos registrados";
      document.getElementById("formulario-vacuna-covid").classList.remove("hidden");
    } else if (esDomicilio) {
      document.getElementById("dom-folio-nombre").value = registro.folio_nombre || folio.documento;
      aplicarDatosVisitaDomiciliaria(registro);
      document.getElementById("dom-legend").textContent = "Datos registrados";
      document.getElementById("formulario-visita-domiciliaria").classList.remove("hidden");
    } else if (esEvaluacion) {
      aplicarDatosPersonalesEvaluacion(registro);
      document.getElementById("evaluacion-fecha").value = fechaParaInput(registro.fecha_emision);
      document.getElementById("evaluacion-area").value = registro.area_codigo || "";
      document.getElementById("evaluacion-cargo").value = registro.cargo_codigo || "";
      document.getElementById("evaluacion-fortalezas").value = registro.fortalezas || "";
      document.getElementById("evaluacion-debilidades").value = registro.debilidades || "";
      document.getElementById("evaluacion-considera-razon").value = registro.motivo_otro_proceso || "";
      document.getElementById("evaluacion-evaluador-1").value = registro.evaluador_1 || "";
      document.getElementById("evaluacion-evaluador-2").value = registro.evaluador_2 || "";
      marcarRadio("evaluacion-vacante", registro.vacante);
      marcarRadio("evaluacion-educacion", registro.educacion);
      marcarRadio("evaluacion-formacion", registro.formacion);
      marcarRadio("evaluacion-experiencia", registro.experiencia);
      marcarRadio("evaluacion-habilidad", registro.habilidad);
      marcarRadio("evaluacion-apto", registro.apto);
      marcarRadio("evaluacion-considera", registro.considera_otro_proceso);
      document.getElementById("evaluacion-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("evaluacion-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("evaluacion-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("evaluacion-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      document.getElementById("evaluacion-legend").textContent = "Datos registrados";
      document.getElementById("formulario-evaluacion-postulante").classList.remove("hidden");
      actualizarPuntajeEvaluacion();
    } else if (esCV) {
      document.getElementById("cv-folio-nombre").value = registro.folio_nombre || folio.documento;
      document.getElementById("cv-nombre-personal").value = registro.nombres_apellidos || obtenerNombresYApellidos(personaSeleccionada || {});
      document.getElementById("cv-documento-personal").value = registro.documento || personaSeleccionada?.nroDoc || "";
      document.getElementById("cv-edad").value = registro.edad ?? "";
      document.getElementById("cv-residencia").value = registro.residencia || "";
      document.getElementById("cv-direccion").value = registro.direccion || "";
      document.getElementById("cv-telefono").value = registro.telefono || "";
      document.getElementById("cv-otras-capacidades").value = registro.otras_capacidades || "";
      document.getElementById("cv-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("cv-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("cv-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("cv-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      marcarRadio("cv-idiomas", registro.nivel_idiomas);
      marcarRadio("cv-computacion", registro.nivel_computacion);
      renderizarColeccionCV("academica", registro.formacion_academica || []);
      renderizarColeccionCV("profesional", registro.formacion_profesional || []);
      renderizarColeccionCV("experiencia", registro.experiencia_laboral || []);
      document.getElementById("formulario-cv-legend").textContent = "Datos registrados";
      document.getElementById("formulario-cv").classList.remove("hidden");
    } else {
      document.getElementById("certificado-nombre-personal").value = obtenerNombresYApellidos(personaSeleccionada || {});
      document.getElementById("certificado-documento-personal").value = personaSeleccionada?.nroDoc || "";
      document.getElementById("certificado-folio-nombre").value = registro.folio_nombre || folio.documento;
      seleccionarEntidad("certificado-entidad", registro.entidad || registro.cod_institucion || "");
      document.getElementById("certificado-fecha-emision").value = fechaParaInput(registro.fecha_emision);
      document.getElementById("certificado-fecha-caducidad").value = fechaParaInput(registro.fecha_caducidad);
      configurarCaducidadCertificado(esMedico2);
      document.getElementById("certificado-observacion").value = registro.observacion || registro.nota || "";
      document.getElementById("certificado-usuario-registro").value = registro.usuario_registro || "";
      document.getElementById("certificado-fecha-registro").value = fechaHoraParaVista(registro.fecha_registro);
      document.getElementById("certificado-usuario-modificacion").value = registro.usuario_modificacion || "";
      document.getElementById("certificado-fecha-modificacion").value = fechaHoraParaVista(registro.fecha_modificacion);
      document.querySelectorAll('input[name="certificado-apto"], input[name="certificado-positivo"]').forEach((control) => control.checked = false);
      document.getElementById("certificado-apto-container").classList.toggle("hidden", !mostrarApto);
      document.getElementById("certificado-positivo-container").classList.toggle("hidden", !mostrarResultado);
      if (mostrarResultado) marcarRadio("certificado-positivo", registro.positivo);
      else marcarRadio("certificado-apto", registro.positivo);
      document.getElementById("formulario-folio-legend").textContent = "Datos registrados";
      document.getElementById("formulario-certificado-examen-medico").classList.remove("hidden");
    }
    document.getElementById("titulo-modal-agregar-folio").textContent = `Folio registrado: ${registro.folio_nombre || folio.documento}`;
    document.getElementById("filtroTipoFolio").disabled = true;
    document.getElementById("filtroFolioTipo").disabled = true;
    if (vencidoFolio) {
      establecerFormularioSoloLectura(true);
      folioRegistroActual.codigo_registro = null;
      setBotonesFolio(true, false);
    } else {
      establecerFormularioSoloLectura(false);
      setBotonesFolio(false, true);
    }
    snapshotEdicionFolio = null;
  } catch (error) {
    const mensaje = error.response?.data?.message || "No se pudo cargar el folio registrado.";
    Swal.fire({ title: "No se pudo abrir el folio", text: mensaje, icon: "error" });
  }
}
function actualizarFormularioSeleccionado() {
  ocultarFormularioEvaluacion();
  ocultarFormularioFotocontrol();
  const selectTipo = document.getElementById("filtroTipoFolio");
  const selectFolio = document.getElementById("filtroFolioTipo");
  const tipoTexto = normalizarTexto(selectTipo.selectedOptions[0]?.textContent);
  const folioTexto = normalizarTexto(selectFolio.selectedOptions[0]?.textContent);
  if (tipoTexto === "DOCUMENTO" && folioTexto === "CERTIFICADO UNICO LABORAL - CUL") {
    mostrarFormularioCUL(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (tipoTexto === "DOCUMENTO" && [
    "CERTIFICADO DE ANTECEDENTES POLICIALES",
    "CERTIFICADO DE ANTECEDENTES JUDICIALES",
    "CERTIFICADO DE ANTECEDENTES PENALES"
  ].includes(folioTexto)) {
    mostrarFormularioAntecedentes(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (folioTexto === "CARNET DE VACUNA COVID") {
    mostrarFormularioVacunaCovid(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (["DOCUMENTO", "FORMATO"].includes(tipoTexto) && folioTexto === "CURRICULUM VITAE DOCUMENTADO") {
    mostrarFormularioCV(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (["DOCUMENTO", "FORMATO"].includes(tipoTexto) && folioTexto === "EVALUACION DEL POSTULANTE") {
    mostrarFormularioEvaluacion(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (["DOCUMENTO", "FORMATO"].includes(tipoTexto) && folioTexto === "VERIFICACION DOMICILIARIA") {
    mostrarFormularioDomicilio(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (["DOCUMENTO", "FORMATO"].includes(tipoTexto) && folioTexto === "FOTOCONTROL") {
    mostrarFormularioFotocontrol(selectFolio.selectedOptions[0].textContent.trim());
    return;
  }
  if (tipoTexto === "CERTIFICADO" && [
    "CERTIFICADO DE EXAMEN MEDICO",
    "CERTIFICADO DE EXAMEN TOXICOLOGICO EXTERNO"
  ].includes(folioTexto)) {
    const esToxicologico = folioTexto === "CERTIFICADO DE EXAMEN TOXICOLOGICO EXTERNO";
    mostrarFormularioCertificado(selectFolio.selectedOptions[0].textContent.trim(), esToxicologico);
  } else {
    ocultarFormularioCertificado();
    ocultarFormularioCUL();
    ocultarFormularioAntecedentes();
    ocultarFormularioVacunaCovid();
    ocultarFormularioCV();
    ocultarFormularioDomicilio();
    ocultarFormularioEvaluacion();
    ocultarFormularioFotocontrol();
  }
}
function filterTableByTipoFolio() {
  const tipo = document.getElementById("selectTipoFolio").value;
  const busqueda = document.getElementById("buscarFolio").value.toLowerCase().trim();
  tblDocs.clearFilter();
  if (tipo !== "TODOS") {
    const tipoFolio = tipo === "SI" ? "PRINCIPAL" : "ADICIONAL";
    tblDocs.addFilter("tipo_folio", "=", tipoFolio);
  }
  if (busqueda !== "") {
    tblDocs.addFilter("documento", "like", busqueda);
  }
}
function actualizarOpcionesFoliosPorTipo(folioSeleccionado = "") {
  const selectTipo = document.getElementById("filtroTipoFolio");
  const selectFolio = document.getElementById("filtroFolioTipo");
  if (!selectTipo || !selectFolio) return Promise.resolve();
  const codTipo = selectTipo.value;
  selectFolio.innerHTML = "";
  if (!codTipo) {
    selectFolio.add(new Option("Selecciona un tipo primero", ""));
    selectFolio.disabled = true;
    selectFolio.dataset.loading = "false";
    return Promise.resolve();
  }
  selectFolio.add(new Option("Cargando folios...", ""));
  selectFolio.disabled = true;
  selectFolio.dataset.loading = "true";
  return axios.get(`${VITE_URL_APP}/api/get-folios-tipo/${encodeURIComponent(codTipo)}`).then((response) => {
    if (selectTipo.value !== codTipo) return;
    const folios = Array.isArray(response.data) ? response.data : [];
    selectFolio.innerHTML = "";
    if (!folios.length) {
      selectFolio.add(new Option("No hay folios de este tipo", ""));
      selectFolio.disabled = true;
      selectFolio.dataset.loading = "false";
      return;
    }
    selectFolio.add(new Option("Seleccionar folio", ""));
    folios.forEach((folio) => {
      if (folioTieneVigente(folio.codigo)) return;
      selectFolio.add(new Option(folio.nombre, folio.codigo));
    });
    if (selectFolio.options.length === 1) {
      selectFolio.options[0].textContent = "No hay folios disponibles para registrar";
    }
    selectFolio.disabled = false;
    selectFolio.dataset.loading = "false";
    if (folioSeleccionado && [...selectFolio.options].some((option) => option.value === String(folioSeleccionado))) {
      selectFolio.value = String(folioSeleccionado);
    }
  }).catch((error) => {
    if (selectTipo.value !== codTipo) return;
    selectFolio.innerHTML = "";
    selectFolio.add(new Option("Error al cargar los folios", ""));
    selectFolio.disabled = true;
    selectFolio.dataset.loading = "false";
    console.error("Error al cargar folios por tipo:", error);
  });
}
function seleccionarPrimeraSucursalValida() {
  const select = document.getElementById("sucursal");
  if (!select) return;
  const opciones = [...select.options].filter(
    (opt) => opt.value && opt.value !== "-Seleccionar-" && opt.value !== "\u2014 Seleccionar \u2014" && !opt.disabled
  );
  const sucursalChimbote = opciones.find((opt) => opt.textContent.trim().toUpperCase().includes("CHIMBOTE"));
  if (sucursalChimbote) {
    select.value = sucursalChimbote.value;
  } else if (opciones.length > 0) {
    select.value = opciones[0].value;
  }
}
function updateCardTitle(nombrePersona) {
  document.querySelector(".nombrePersDocs").textContent = `Folios de ${nombrePersona}`;
  document.querySelector(".nombrePersLeg").textContent = `Legajos para ${nombrePersona}`;
}
function abrirFoliosDesdeNotificacion(codPersonal, nombre) {
  document.getElementById("codPersonal").value = codPersonal;
  getDocsObligatorios(codPersonal);
  updateCardTitle(nombre);
  document.getElementById("btn-modal-folios").click();
  setTimeout(() => tblDocs.redraw(true), 300);
}
let todosDocsPersona = [];
function folioEstaVencido(folio) {
  const caducidad = folio?.fecha_caducidad;
  if (!caducidad) return false;
  const texto = String(caducidad).trim();
  let fecha = null;
  const iso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    fecha = /* @__PURE__ */ new Date(`${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}T23:59:59`);
  } else {
    const dmy = texto.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmy) {
      fecha = /* @__PURE__ */ new Date(`${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}T23:59:59`);
    }
  }
  if (fecha && !Number.isNaN(fecha.getTime())) return fecha < /* @__PURE__ */ new Date();
  return parseInt(folio?.vigente) === 0;
}
function folioTieneVigente(codFolio) {
  return (todosDocsPersona || []).some((f) => {
    if (parseInt(f.codFolio) !== parseInt(codFolio)) return false;
    const tieneRegistro = f.fecha_emision != null || f.fecha_caducidad != null;
    return tieneRegistro && !folioEstaVencido(f);
  });
}
function getDocsObligatorios(codigo) {
  return axios.get(`${VITE_URL_APP}/get-documentos/${codigo}`).then((response) => {
    const documentos = Array.isArray(response.data) ? response.data : [];
    todosDocsPersona = documentos;
    let datosFiltrados = documentos.filter((folio) => !folioEstaVencido(folio));
    datosFiltrados = datosFiltrados.filter((folio) => {
      const esFotocontrol = parseInt(folio.codFolio) === 7 || String(folio.documento || "").toUpperCase().includes("FOTOCONTROL");
      if (!esFotocontrol) return true;
      const tieneRegistro = folio.fecha_emision != null || folio.fecha_caducidad != null;
      return tieneRegistro && !folioEstaVencido(folio);
    });
    tblDocs.setData(datosFiltrados);
    filterTableByTipoFolio();
    if (document.getElementById("filtroTipoFolio")?.value) actualizarOpcionesFoliosPorTipo(document.getElementById("filtroFolioTipo")?.value);
  }).catch((error) => console.error("Error al obtener documentos:", error));
}
function getPersonal() {
  axios.get(`${VITE_URL_APP}/api/get-personal`).catch((error) => console.error("Error al obtener personal:", error));
}
function getLegajos() {
  tblLegajos.clearData();
  document.getElementById("tblDocsLegajo").classList.remove("hidden");
  axios.get(`${VITE_URL_APP}/api/get-legajos`, {
    params: {
      cliente: document.getElementById("clientes").value,
      cargo: document.getElementById("cargos").value,
      codigo: document.getElementById("codPersonal").value
    }
  }).then((response) => {
    tblLegajos.setData(response.data);
    setTimeout(() => tblLegajos.redraw(true), 150);
  }).catch((error) => console.error("Error al obtener legajos:", error));
}
function getCargos(clienteLeg) {
  axios.get(`${VITE_URL_APP}/api/get-cargos`, { params: { cliente: clienteLeg } }).then((response) => {
    const select = document.getElementById("cargos");
    select.innerHTML = "<option disabled selected>-Seleccionar-</option>";
    response.data.forEach((cargo) => {
      const option = document.createElement("option");
      option.value = cargo.codigo;
      option.textContent = cargo.nombre;
      select.appendChild(option);
    });
  }).catch((error) => console.error("Error al obtener cargos:", error));
}
function getCoincidencias(cliente, cargo) {
  axios.get(`${VITE_URL_APP}/api/get-coincidencias`, { params: { cliente, cargo } }).then((response) => tblPersonasCN.setData(response.data)).catch((error) => console.error("Error al obtener coincidencias:", error));
}
async function getUsuario() {
  try {
    const response = await axios.get(`${VITE_URL_APP}/usuario`);
    return response.data;
  } catch (error) {
    console.error("Error al obtener usuario:", error.message);
    return null;
  }
}
function verBiometrico(codigo, persona) {
  Swal.fire({ title: "Cargando...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  axios.get(`${VITE_URL_APP}/api/get-biometrico/${codigo}`).then((response) => {
    Swal.close();
    const data = response.data;
    document.getElementById("modal-bio-title").textContent = persona;
    document.getElementById("bio-huella-antigua").innerHTML = renderImagen(data.huella_antigua);
    document.getElementById("bio-huella-nueva").innerHTML = renderImagen(data.huella_nueva);
    document.getElementById("bio-firma-antigua").innerHTML = renderImagen(data.firma_antigua);
    document.getElementById("bio-firma-nueva").innerHTML = renderImagen(data.firma_nueva);
    document.getElementById("bio-doc-dni-antiguo").innerHTML = renderImagen(data.dni_anverso_antigua, true, data.dni_reverso_antigua);
    document.getElementById("bio-doc-firma-nueva").innerHTML = renderImagen(data.firma_nueva);
    document.getElementById("bio-doc-huella-nueva").innerHTML = renderImagen(data.huella_nueva);
    bioSwitchTab("fh");
    window.HSOverlay?.open(document.getElementById("modal-biometrico"));
  }).catch(() => Swal.fire({ title: "Error al obtener biom\xE9trico", icon: "error" }));
}
window.bioSwitchTab = function(tab) {
  const esFH = tab === "fh";
  document.getElementById("bio-panel-fh").style.display = esFH ? "flex" : "none";
  document.getElementById("bio-panel-doc").style.display = esFH ? "none" : "block";
  document.getElementById("bio-tab-fh").classList.toggle("border-indigo-500", esFH);
  document.getElementById("bio-tab-fh").classList.toggle("text-indigo-600", esFH);
  document.getElementById("bio-tab-fh").classList.toggle("border-transparent", !esFH);
  document.getElementById("bio-tab-fh").classList.toggle("text-gray-500", !esFH);
  document.getElementById("bio-tab-doc").classList.toggle("border-indigo-500", !esFH);
  document.getElementById("bio-tab-doc").classList.toggle("text-indigo-600", !esFH);
  document.getElementById("bio-tab-doc").classList.toggle("border-transparent", esFH);
  document.getElementById("bio-tab-doc").classList.toggle("text-gray-500", esFH);
};
function renderImagen(img, esDni = false, reverso = null) {
  if (!img || typeof img !== "string" || !img.startsWith("data:")) {
    return `
            <div style="width:100%;${esDni ? "height:420px;" : "height:180px;"}
                display:flex;flex-direction:column;align-items:center;justify-content:center;
                background:#f8fafc;border:1.5px dashed #e2e8f0;border-radius:12px;color:#94a3b8;gap:8px;">
                <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
                    <rect x="3" y="3" width="18" height="18" rx="3"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <path d="m21 15-5-5L5 21"/>
                </svg>
                <span style="font-size:12px;font-weight:500;">Sin imagen</span>
            </div>`;
  }
  const id = "img_" + Math.random().toString(36).substr(2, 9);
  let mostrandoReverso = false;
  const toggleBtn = esDni ? `
        <button onclick="toggleDni_${id}()" id="toggleBtn_${id}" style="
            width:100%;font-size:12px;padding:7px 0;background:#f1f5f9;border:none;
            border-top:1px solid #e2e8f0;border-radius:0 0 12px 12px;
            cursor:pointer;color:#475569;font-weight:500;transition:background .15s;">
            <svg style="display:inline;vertical-align:-2px;margin-right:4px;" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
            </svg>Ver reverso
        </button>` : "";
  setTimeout(() => {
    if (esDni) {
      window[`toggleDni_${id}`] = function() {
        mostrandoReverso = !mostrandoReverso;
        document.getElementById(id).src = mostrandoReverso ? reverso || img : img;
        const badge = document.getElementById("badge_" + id);
        if (badge) badge.textContent = mostrandoReverso ? "REVERSO" : "ANVERSO";
        document.getElementById("toggleBtn_" + id).innerHTML = mostrandoReverso ? `<svg style="display:inline;vertical-align:-2px;margin-right:4px;" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg> Ver anverso` : `<svg style="display:inline;vertical-align:-2px;margin-right:4px;" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg> Ver reverso`;
      };
    }
    const btn = document.getElementById("toggleBtn_" + id);
    if (btn) {
      btn.onmouseover = () => btn.style.background = "#e2e8f0";
      btn.onmouseout = () => btn.style.background = "#f1f5f9";
    }
  }, 0);
  const btnAccion = esDni ? `<button onclick="abrirLightbox('${id}')" style="
                position:absolute;bottom:8px;right:8px;background:rgba(99,102,241,0.9);color:white;
                border:none;border-radius:8px;padding:5px 10px;font-size:11px;font-weight:500;
                cursor:pointer;z-index:11;display:flex;align-items:center;gap:5px;
                box-shadow:0 2px 8px rgba(99,102,241,0.4);transition:background .15s;"
                onmouseover="this.style.background='#4f46e5'" onmouseout="this.style.background='rgba(99,102,241,0.9)'">
                <svg width="12" height="12" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24">
                    <path d="M15 3h6m0 0v6m0-6-7 7M9 21H3m0 0v-6m0 6 7-7"/>
                </svg>Ver
           </button>` : `<button onclick="toggleLupa('${id}')" id="lupaBtn_${id}" style="
                position:absolute;bottom:8px;right:8px;background:rgba(99,102,241,0.9);color:white;
                border:none;border-radius:50%;width:30px;height:30px;cursor:pointer;z-index:11;
                display:flex;align-items:center;justify-content:center;
                box-shadow:0 2px 8px rgba(99,102,241,0.4);transition:transform .15s,background .15s;"
                onmouseover="this.style.transform='scale(1.1)';this.style.background='#4f46e5'"
                onmouseout="this.style.transform='scale(1)';this.style.background='rgba(99,102,241,0.9)'"
                title="Activar lupa">
                <svg width="13" height="13" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
                </svg>
           </button>`;
  const lupaDiv = !esDni ? `
        <div id="lupa_${id}" style="
            display:none;position:absolute;width:130px;height:130px;border-radius:50%;
            border:2.5px solid #6366f1;box-shadow:0 0 0 3px rgba(99,102,241,0.15);
            pointer-events:none;background-repeat:no-repeat;z-index:10;"></div>` : "";
  return `
        <div style="border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,0.06);width:100%;">
            <div id="cont_${id}" class="m-0 p-0" style="position:relative;width:100%;
                ${esDni ? "height:420px;" : "height:180px;"}
                background:#f8fafc;overflow:hidden;
                display:flex;align-items:center;justify-content:center;
                ${!esDni ? "cursor:crosshair;" : ""}">
                <img id="${id}" src="${img}"
                     style="max-width:100%;max-height:100%;width:95%;height:auto;object-fit:contain;display:block;cursor:${esDni ? "zoom-in" : "crosshair"};"
                     ${esDni ? `onclick="abrirLightbox('${id}')"` : ""}
                     onerror="this.parentElement.innerHTML='<div style='width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px;flex-direction:column;gap:6px;'><svg width=32 height=32 fill=none stroke=currentColor stroke-width=1.5 viewBox='0 0 24 24'><rect x=3 y=3 width=18 height=18 rx=3/><circle cx=8.5 cy=8.5 r=1.5/><path d='m21 15-5-5L5 21'/></svg>Sin imagen</div>'" />
                ${lupaDiv}
                ${esDni ? `<span id="badge_${id}" style="position:absolute;top:8px;left:8px;background:rgba(99,102,241,0.9);color:#fff;font-size:10px;font-weight:600;padding:3px 8px;border-radius:20px;letter-spacing:0.5px;z-index:5;">ANVERSO</span>` : ""}
                ${btnAccion}
            </div>
            ${toggleBtn}
        </div>`;
}
window.toggleLupa = function(id) {
  const lupa = document.getElementById("lupa_" + id);
  const img = document.getElementById(id);
  const cont = document.getElementById("cont_" + id);
  if (!lupa || !img || !cont) return;
  const activa = lupa.style.display === "block";
  if (!activa) {
    lupa.style.display = "block";
    cont.style.overflow = "visible";
    cont.onmousemove = function(e) {
      const contRect = cont.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      const cx = e.clientX - contRect.left;
      const cy = e.clientY - contRect.top;
      const ix = e.clientX - imgRect.left;
      const iy = e.clientY - imgRect.top;
      const lw = lupa.offsetWidth, lh = lupa.offsetHeight, scale = 2.8;
      lupa.style.left = cx - lw / 2 + "px";
      lupa.style.top = cy - lh / 2 + "px";
      lupa.style.backgroundImage = `url('${img.src}')`;
      lupa.style.backgroundSize = `${imgRect.width * scale}px ${imgRect.height * scale}px`;
      lupa.style.backgroundPosition = `${-(ix * scale - lw / 2)}px ${-(iy * scale - lh / 2)}px`;
    };
    cont.onmouseleave = function() {
      lupa.style.display = "none";
      cont.style.overflow = "hidden";
      cont.onmousemove = cont.onmouseleave = null;
    };
  } else {
    lupa.style.display = "none";
    cont.style.overflow = "hidden";
    cont.onmousemove = cont.onmouseleave = null;
  }
};
(function() {
  const lb = document.createElement("div");
  lb.id = "lb-overlay";
  lb.style.cssText = `display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.92);flex-direction:column;align-items:center;justify-content:center;`;
  lb.innerHTML = `
        <div style="width:100%;padding:10px 20px;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);">
            <span id="lb-titulo" style="color:#e5e7eb;font-size:13px;font-weight:500;">Vista de imagen</span>
            <button id="lb-close-top" style="background:rgba(220,38,38,0.7);border:1px solid rgba(220,38,38,0.5);color:white;border-radius:8px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;">
                <svg width="14" height="14" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
        </div>
        <div id="lb-canvas" style="flex:1;width:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:grab;user-select:none;position:relative;">
            <img id="lb-img" style="max-width:90vw;max-height:75vh;transform-origin:center center;pointer-events:none;display:block;"/>
            <div style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.65);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,0.15);border-radius:12px;padding:8px 14px;display:flex;align-items:center;gap:8px;">
                <button id="lb-zout" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:white;border-radius:7px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s;">
                    <svg width="15" height="15" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M8 11h6"/></svg>
                </button>
                <span id="lb-zoom-label" style="color:#e5e7eb;font-size:12px;font-weight:600;min-width:40px;text-align:center;">100%</span>
                <button id="lb-zin" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:white;border-radius:7px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s;">
                    <svg width="15" height="15" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>
                </button>
                <div style="width:1px;height:24px;background:rgba(255,255,255,0.2);"></div>
                <button id="lb-reset" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:white;border-radius:7px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s;">
                    <svg width="14" height="14" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                </button>
                <div style="width:1px;height:24px;background:rgba(255,255,255,0.2);"></div>
                <button id="lb-fullscreen" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:white;border-radius:7px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s;">
                    <svg id="lb-fs-icon" width="14" height="14" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><path d="M15 3h6m0 0v6m0-6-7 7M9 21H3m0 0v-6m0 6 7-7"/></svg>
                </button>
            </div>
        </div>`;
  document.body.appendChild(lb);
  let scale = 1, posX = 0, posY = 0, dragging = false, startX = 0, startY = 0;
  const lbImg = document.getElementById("lb-img");
  const lbCanvas = document.getElementById("lb-canvas");
  const lbLabel = document.getElementById("lb-zoom-label");
  const applyTransform = () => {
    lbImg.style.transform = `translate(${posX}px, ${posY}px) scale(${scale})`;
    lbLabel.textContent = Math.round(scale * 100) + "%";
  };
  const resetView = () => {
    scale = 1;
    posX = 0;
    posY = 0;
    applyTransform();
  };
  lbCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    scale = Math.min(Math.max(scale + (e.deltaY > 0 ? -0.15 : 0.15), 0.3), 8);
    applyTransform();
  }, { passive: false });
  lbCanvas.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    startX = e.clientX - posX;
    startY = e.clientY - posY;
    lbCanvas.style.cursor = "grabbing";
  });
  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    posX = e.clientX - startX;
    posY = e.clientY - startY;
    applyTransform();
  });
  document.addEventListener("mouseup", () => {
    dragging = false;
    lbCanvas.style.cursor = "grab";
  });
  document.getElementById("lb-zin").onclick = () => {
    scale = Math.min(scale + 0.25, 8);
    applyTransform();
  };
  document.getElementById("lb-zout").onclick = () => {
    scale = Math.max(scale - 0.25, 0.3);
    applyTransform();
  };
  document.getElementById("lb-reset").onclick = resetView;
  document.getElementById("lb-close-top").onclick = cerrarLightbox;
  document.getElementById("lb-fullscreen").onclick = () => {
    if (!document.fullscreenElement) {
      lb.requestFullscreen?.();
      document.getElementById("lb-fs-icon").innerHTML = `<path d="M8 3H3m0 0v5m0-5 7 7M16 21h5m0 0v-5m0 5-7-7"/>`;
    } else {
      document.exitFullscreen?.();
      document.getElementById("lb-fs-icon").innerHTML = `<path d="M15 3h6m0 0v6m0-6-7 7M9 21H3m0 0v-6m0 6 7-7"/>`;
    }
  };
  document.addEventListener("keydown", (e) => {
    if (lb.style.display === "none") return;
    if (e.key === "Escape") cerrarLightbox();
    if (e.key === "+" || e.key === "=") {
      scale = Math.min(scale + 0.25, 8);
      applyTransform();
    }
    if (e.key === "-") {
      scale = Math.max(scale - 0.25, 0.3);
      applyTransform();
    }
    if (e.key === "0") resetView();
  });
  ["lb-zin", "lb-zout", "lb-reset", "lb-fullscreen"].forEach((id) => {
    const b = document.getElementById(id);
    b.onmouseover = () => b.style.background = "rgba(255,255,255,0.25)";
    b.onmouseout = () => b.style.background = "rgba(255,255,255,0.12)";
  });
  window.abrirLightbox = function(imgId) {
    const imgEl = document.getElementById(imgId);
    if (!imgEl) return;
    lbImg.src = imgEl.src;
    lb.style.display = "flex";
    resetView();
  };
  function cerrarLightbox() {
    lb.style.display = "none";
    lbImg.src = "";
    if (document.fullscreenElement) document.exitFullscreen?.();
  }
})();
