import axios from "axios";

axios.defaults.withCredentials = true;
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;
if (csrfToken) {
    axios.defaults.headers.common["X-CSRF-TOKEN"] = csrfToken;
}

export default document.addEventListener("alpine:init", () => {
    Alpine.data("planesCapacAppNew", () => ({
        pdfUrl: "",
        open: false,
        openConsultas: false,
        planes: [],
        loadingPlanes: false,
        selectedCodigo: null,
        selectedPlan: null,
        selectedAbreviatura: null,
        cursos: [],
        loadingCursos: false,
        filtroSistema: "",
        filtroArea: "",
        filtroCliente: "",
        filtroMes: "",
        filtroAnio: "",
        paginaActual: 1,
        cursosPorPagina: 5,
        openSeleccionCliente: false,
        pcaAccion: "ver",
        clientesPCA: [],
        loadingClientesPCA: false,
        selectedClientePCA: "",
        pdfTitulo: "Plan de Capacitación Estándar (PCE)",
        pdfDownloadNombre: "Plan_Capacitacion_Estandar_PCE_" + new Date().getFullYear() + ".pdf",
        pdfTipo: "PCE",
        pdfCodCliente: "",
        pdfClienteNombre: "",
        pdfMeta: null,
        eliminandoPdf: false,

        // Estado de los PDFs subidos a la carpeta compartida
        infoPdfPce: null,
        loadingInfoPce: false,
        infoPdfPca: null,
        loadingInfoPca: false,
        infoPdfSubida: null,
        loadingInfoSubida: false,

        // Historial global de planes subidos
        openHistorial: false,
        historialPdf: [],
        loadingHistorial: false,
        filtroHistorialTipo: "TODOS",

        // Modal de actualización de PDF
        openSubirPdf: false,
        subirPdfTipo: "PCE",
        subirPdfCodCliente: "",
        subirPdfClienteNombre: "",
        archivoPdf: null,
        subiendoPdf: false,
        progresoSubida: 0,
        dragActivo: false,
        errorPdf: "",

        async abrirPDF() {
            this.pdfTipo = "PCE";
            this.pdfCodCliente = "";
            this.pdfClienteNombre = "";
            this.pdfTitulo = "Plan de Capacitación Estándar (PCE)";
            this.pdfDownloadNombre =
                "Plan_Capacitacion_Estandar_PCE_" + new Date().getFullYear() + ".pdf";

            await this.cargarInfoPce();
            this.pdfMeta = this.infoPdfPce;

            await this.cargarPdfPlan("pce", { cerrarSeleccion: false });
        },

        async fetchPdfBlob(url) {
            const { data } = await axios.get(url, { responseType: "blob" });
            return data instanceof Blob
                ? data
                : new Blob([data], { type: "application/pdf" });
        },

        mostrarPdfBlob(blob, { cerrarSeleccion = true } = {}) {
            if (this.pdfUrl && this.pdfUrl.startsWith("blob:")) {
                URL.revokeObjectURL(this.pdfUrl);
            }

            this.pdfUrl = URL.createObjectURL(blob);
            if (cerrarSeleccion) this.openSeleccionCliente = false;
            this.open = true;
        },

        async cargarPdfPlan(tipo, { cerrarSeleccion = true, silencioso = false } = {}) {
            if (!silencioso) {
                Swal.fire({
                    title: "Cargando PDF...",
                    allowOutsideClick: false,
                    didOpen: () => Swal.showLoading(),
                });
            }

            try {
                const blob = await this.fetchPdfBlob(
                    `${VITE_URL_APP}/api/planes-capacitacion/pdf/${tipo}`,
                );

                this.mostrarPdfBlob(blob, { cerrarSeleccion });
                if (!silencioso) Swal.close();
                return true;
            } catch (e) {
                if (!silencioso) {
                    Swal.close();
                    console.error(e);
                    Swal.fire({
                        icon: "error",
                        title: "PDF no disponible",
                        text: "No se pudo obtener el PDF del plan. Es posible que aún no se haya cargado.",
                    });
                }
                return false;
            }
        },

        async obtenerInfoPdf(tipo, codCliente = "") {
            const params = { tipo };
            if (tipo === "PCA") params.cod_cliente = codCliente;

            const { data } = await axios.get(
                `${VITE_URL_APP}/api/planes-capacitacion/pdf/info`,
                { params },
            );

            if (!data?.success) {
                throw new Error(data?.message || "No se pudo consultar el PDF.");
            }

            return data;
        },

        async cargarInfoPce() {
            this.loadingInfoPce = true;
            try {
                this.infoPdfPce = await this.obtenerInfoPdf("PCE");
            } catch (e) {
                console.error(e);
                this.infoPdfPce = null;
            } finally {
                this.loadingInfoPce = false;
            }
        },

        async cargarInfoPca() {
            if (!this.selectedClientePCA) {
                this.infoPdfPca = null;
                return;
            }

            this.loadingInfoPca = true;
            try {
                this.infoPdfPca = await this.obtenerInfoPdf(
                    "PCA",
                    this.selectedClientePCA,
                );
            } catch (e) {
                console.error(e);
                this.infoPdfPca = null;
            } finally {
                this.loadingInfoPca = false;
            }
        },

        async abrirHistorial() {
            this.openHistorial = true;
            this.filtroHistorialTipo = "TODOS";
            await this.cargarHistorial();
        },

        cerrarHistorial() {
            this.openHistorial = false;
        },

        async cargarHistorial() {
            this.loadingHistorial = true;
            try {
                const { data } = await axios.get(
                    `${VITE_URL_APP}/api/planes-capacitacion/pdf/historial`,
                );
                this.historialPdf =
                    data?.success && Array.isArray(data.items)
                        ? data.items
                        : [];
            } catch (e) {
                console.error(e);
                this.historialPdf = [];
                Swal.fire({
                    icon: "error",
                    title: "Historial no disponible",
                    text: "No se pudo cargar el historial de planes subidos.",
                });
            } finally {
                this.loadingHistorial = false;
            }
        },

        get historialFiltrado() {
            if (this.filtroHistorialTipo === "TODOS") {
                return this.historialPdf;
            }
            return this.historialPdf.filter(
                (item) => item.tipo === this.filtroHistorialTipo,
            );
        },

        get historialVigentes() {
            return this.historialFiltrado.filter((item) => item.habilitado)
                .length;
        },

        async previsualizarHistorial(item) {
            if (!item?.id) return;

            const nombre =
                item.nombre_archivo || `${item.tipo}_${item.id}.pdf`;

            this.pdfTipo = item.tipo;
            this.pdfCodCliente = item.cod_cliente || "";
            this.pdfClienteNombre = item.cliente || "";
            this.pdfTitulo = `${item.tipo} · ${item.cliente || "Plan"}`;
            this.pdfDownloadNombre = nombre;
            this.pdfMeta = {
                ...item,
                origen: item.habilitado ? "subido" : "historial",
            };

            await this.cargarPdfPlan(`version/${item.id}`, {
                cerrarSeleccion: false,
                silencioso: false,
            });
        },

        abrirSubirPdf(tipo, codCliente = "", nombreCliente = "") {
            this.subirPdfTipo = tipo;
            this.subirPdfCodCliente = codCliente || "";
            this.subirPdfClienteNombre = nombreCliente || "";
            this.archivoPdf = null;
            this.progresoSubida = 0;
            this.errorPdf = "";
            this.dragActivo = false;
            this.infoPdfSubida = null;
            this.openSubirPdf = true;
            this.cargarInfoSubida();
        },

        abrirSubirPdfPca() {
            if (!this.selectedClientePCA) return;

            const cliente = this.clientesPCA.find(
                (c) => String(c.cod_legacy) === String(this.selectedClientePCA),
            );

            this.abrirSubirPdf(
                "PCA",
                this.selectedClientePCA,
                cliente?.descripcion || "",
            );
        },

        cerrarSubirPdf() {
            if (this.subiendoPdf) return;
            this.openSubirPdf = false;
            this.archivoPdf = null;
            this.progresoSubida = 0;
            this.errorPdf = "";
            this.dragActivo = false;
            this.infoPdfSubida = null;
        },

        async cargarInfoSubida() {
            this.loadingInfoSubida = true;
            try {
                this.infoPdfSubida = await this.obtenerInfoPdf(
                    this.subirPdfTipo,
                    this.subirPdfCodCliente,
                );
            } catch (e) {
                console.error(e);
                this.infoPdfSubida = null;
            } finally {
                this.loadingInfoSubida = false;
            }
        },

        seleccionarArchivoPdf(event) {
            const archivo = event.target.files?.[0];
            this.asignarArchivoPdf(archivo);
            if (event.target) event.target.value = "";
        },

        soltarArchivoPdf(event) {
            const archivo = event.dataTransfer?.files?.[0];
            this.asignarArchivoPdf(archivo);
        },

        asignarArchivoPdf(archivo) {
            if (!archivo) return;

            this.errorPdf = "";

            const esPdf =
                archivo.type === "application/pdf" ||
                /\.pdf$/i.test(archivo.name);

            if (!esPdf) {
                this.archivoPdf = null;
                this.errorPdf = "El archivo seleccionado no es un PDF válido.";
                return;
            }

            if (archivo.size > 20 * 1024 * 1024) {
                this.archivoPdf = null;
                this.errorPdf = "El PDF supera el tamaño máximo permitido de 20 MB.";
                return;
            }

            this.archivoPdf = archivo;
            this.progresoSubida = 0;
        },

        formatearTamano(bytes) {
            if (!bytes || bytes <= 0) return "0 KB";
            if (bytes >= 1048576) {
                return (bytes / 1048576).toFixed(2) + " MB";
            }
            return Math.round(bytes / 1024) + " KB";
        },

        async subirPdf() {
            if (!this.archivoPdf || this.subiendoPdf) return;

            const formData = new FormData();
            formData.append("tipo", this.subirPdfTipo);
            if (this.subirPdfTipo === "PCA") {
                formData.append("cod_cliente", this.subirPdfCodCliente);
            }
            formData.append("archivo", this.archivoPdf);

            this.subiendoPdf = true;
            this.progresoSubida = 0;
            this.errorPdf = "";

            try {
                const { data } = await axios.post(
                    `${VITE_URL_APP}/api/planes-capacitacion/pdf/subir`,
                    formData,
                    {
                        headers: {
                            "Content-Type": "multipart/form-data",
                            Accept: "application/json",
                        },
                        onUploadProgress: (evento) => {
                            if (!evento.total) return;
                            this.progresoSubida = Math.round(
                                (evento.loaded * 100) / evento.total,
                            );
                        },
                    },
                );

                if (!data?.success) {
                    throw new Error(
                        data?.message || "No se pudo guardar el PDF.",
                    );
                }

                this.progresoSubida = 100;

                await Swal.fire({
                    icon: "success",
                    title: "PDF actualizado",
                    text: data.message || "El PDF se guardó correctamente.",
                    timer: 1600,
                    showConfirmButton: false,
                });

                const tipo = this.subirPdfTipo;
                const codCliente = this.subirPdfCodCliente;

                this.openSubirPdf = false;
                this.archivoPdf = null;

                if (tipo === "PCE") {
                    await this.cargarInfoPce();
                    await this.abrirPDF();
                } else {
                    this.selectedClientePCA = codCliente;
                    this.openSeleccionCliente = true;
                    await this.obtenerPDF_PCA();
                }
            } catch (e) {
                console.error(e);
                const mensaje =
                    e?.response?.data?.message ||
                    e?.message ||
                    "No se pudo subir el PDF.";
                Swal.fire({
                    icon: "error",
                    title: "Error al subir el PDF",
                    text: mensaje,
                });
            } finally {
                this.subiendoPdf = false;
            }
        },

        async refrescarEstadoPdf(tipo, codCliente = "") {
            if (tipo === "PCE") {
                await this.cargarInfoPce();
                this.pdfMeta = this.infoPdfPce;
            } else {
                if (
                    !this.selectedClientePCA ||
                    String(this.selectedClientePCA) === String(codCliente)
                ) {
                    this.selectedClientePCA = codCliente;
                }
                await this.cargarInfoPca();
                this.pdfMeta = this.infoPdfPca;
            }

            const enModalSubida =
                this.openSubirPdf &&
                this.subirPdfTipo === tipo &&
                String(this.subirPdfCodCliente) === String(codCliente);

            if (enModalSubida) {
                await this.cargarInfoSubida();
                this.archivoPdf = null;
                this.progresoSubida = 0;
                this.errorPdf = "";
            }

            if (this.openHistorial) {
                await this.cargarHistorial();
            }
        },

        async eliminarPdf(tipo, codCliente = "", { cerrarVisor = false } = {}) {
            const esPca = tipo === "PCA";
            const nombre = esPca ? "este cliente" : "el plan PCE";

            const confirmacion = await Swal.fire({
                icon: "warning",
                title: "¿Eliminar el PDF?",
                html:
                    `Se eliminará el PDF vigente de ${nombre}.<br>` +
                    '<span style="font-size:12px;color:#8a8f9c">Las versiones anteriores del historial se conservan.</span>',
                showCancelButton: true,
                confirmButtonText: "Sí, eliminar",
                cancelButtonText: "Cancelar",
                confirmButtonColor: "#dc2626",
                reverseButtons: true,
                focusCancel: true,
            });

            if (!confirmacion.isConfirmed) return false;

            this.eliminandoPdf = true;

            try {
                const params = { tipo };
                if (esPca) params.cod_cliente = codCliente;

                const { data } = await axios.delete(
                    `${VITE_URL_APP}/api/planes-capacitacion/pdf/eliminar`,
                    { params },
                );

                if (!data?.success) {
                    throw new Error(
                        data?.message || "No se pudo eliminar el PDF.",
                    );
                }

                if (cerrarVisor) {
                    if (this.pdfUrl && this.pdfUrl.startsWith("blob:")) {
                        URL.revokeObjectURL(this.pdfUrl);
                    }
                    this.pdfUrl = "";
                    this.open = false;
                    this.pdfMeta = null;
                }

                await this.refrescarEstadoPdf(tipo, codCliente);

                Swal.fire({
                    icon: "success",
                    title: "PDF eliminado",
                    text: data.message || "El PDF se eliminó correctamente.",
                    timer: 1500,
                    showConfirmButton: false,
                });

                return true;
            } catch (e) {
                console.error(e);
                Swal.fire({
                    icon: "error",
                    title: "No se pudo eliminar",
                    text:
                        e?.response?.data?.message ||
                        e?.message ||
                        "Intente nuevamente.",
                });
                return false;
            } finally {
                this.eliminandoPdf = false;
            }
        },

        async eliminarPdfPce() {
            await this.eliminarPdf("PCE", "");
        },

        async eliminarPdfPca() {
            if (!this.selectedClientePCA) return;
            await this.eliminarPdf("PCA", this.selectedClientePCA);
        },

        async eliminarPdfVisor() {
            await this.eliminarPdf(this.pdfTipo, this.pdfCodCliente, {
                cerrarVisor: true,
            });
        },

        async eliminarPdfSubida() {
            await this.eliminarPdf(this.subirPdfTipo, this.subirPdfCodCliente);
        },

        abrirSubirDesdeVisor() {
            this.abrirSubirPdf(
                this.pdfTipo,
                this.pdfCodCliente,
                this.pdfClienteNombre,
            );
        },

        get sistemasUnicos() {
            return [...new Set(this.cursos.map(c => c.Sistema).filter(Boolean))].sort();
        },

        get areasUnicas() {
            return [...new Set(this.cursos.map(c => c.Area).filter(Boolean))].sort();
        },

        get clientesUnicos() {
            return [...new Set(this.cursos.map(c => c.Cliente).filter(Boolean))].sort();
        },

        get hayVigentes() {
            return this.cursosFiltrados.some(c => c.Vigente);
        },

        _parseFecha(fecha) {
            if (!fecha) return null;
            const partes = fecha.split('/');
            if (partes.length < 3) return null;
            const dia = +partes[0];
            const mes = +partes[1] - 1;
            const anioHora = partes[2].split(' ');
            return new Date(+anioHora[0], mes, dia);
        },

        _meses: [
            { valor: '1', label: 'Enero' }, { valor: '2', label: 'Febrero' },
            { valor: '3', label: 'Marzo' }, { valor: '4', label: 'Abril' },
            { valor: '5', label: 'Mayo' }, { valor: '6', label: 'Junio' },
            { valor: '7', label: 'Julio' }, { valor: '8', label: 'Agosto' },
            { valor: '9', label: 'Setiembre' }, { valor: '10', label: 'Octubre' },
            { valor: '11', label: 'Noviembre' }, { valor: '12', label: 'Diciembre' },
        ],

        get mesesUnicos() {
            const meses = new Set();
            this.cursos.forEach(c => {
                const d = this._parseFecha(c.Fecha_Creacion);
                if (d) meses.add(d.getMonth() + 1);
            });
            return [...meses].sort((a, b) => a - b).map(m => ({
                valor: String(m),
                label: this._meses[m - 1].label,
            }));
        },

        get aniosUnicos() {
            const anios = new Set();
            this.cursos.forEach(c => {
                const d = this._parseFecha(c.Fecha_Creacion);
                if (d) anios.add(d.getFullYear());
            });
            return [...anios].sort((a, b) => b - a);
        },

        get cursosFiltrados() {
            return this.cursos.filter(c => {
                if (this.filtroSistema && c.Sistema !== this.filtroSistema) return false;
                if (this.filtroArea && c.Area !== this.filtroArea) return false;
                if (this.filtroCliente && c.Cliente !== this.filtroCliente) return false;
                if (this.filtroMes || this.filtroAnio) {
                    const d = this._parseFecha(c.Fecha_Creacion);
                    if (!d) return false;
                    if (this.filtroMes && String(d.getMonth() + 1) !== this.filtroMes) return false;
                    if (this.filtroAnio && String(d.getFullYear()) !== this.filtroAnio) return false;
                }
                return true;
            });
        },

        get totalPaginas() {
            return Math.max(1, Math.ceil(this.cursosFiltrados.length / this.cursosPorPagina));
        },

        get paginaClamp() {
            return Math.min(this.paginaActual, this.totalPaginas);
        },

        get cursosPaginados() {
            const inicio = (this.paginaClamp - 1) * this.cursosPorPagina;
            return this.cursosFiltrados.slice(inicio, inicio + this.cursosPorPagina);
        },

        get paginasVisibles() {
            const total = this.totalPaginas;
            const actual = this.paginaClamp;
            const ventana = 5;
            let inicio = Math.max(1, actual - 2);
            let fin = Math.min(total, inicio + ventana - 1);
            inicio = Math.max(1, fin - ventana + 1);
            const paginas = [];
            for (let p = inicio; p <= fin; p++) paginas.push(p);
            return paginas;
        },

        irAPagina(n) {
            if (n >= 1 && n <= this.totalPaginas) this.paginaActual = n;
        },

        abrirConsultas() {
            this.openConsultas = true;
            if (this.planes.length === 0) {
                this.cargarPlanes();
            }
        },

        cerrarConsultas() {
            this.openConsultas = false;
            this.selectedCodigo = null;
            this.selectedPlan = null;
            this.selectedAbreviatura = null;
            this.cursos = [];
            this.filtroSistema = "";
            this.filtroArea = "";
            this.filtroCliente = "";
            this.filtroMes = "";
            this.filtroAnio = "";
            this.paginaActual = 1;
        },

        async abrirSeleccionCliente(accion = "ver") {
            this.openSeleccionCliente = true;
            this.pcaAccion = accion;
            this.selectedClientePCA = "";
            this.infoPdfPca = null;
            if (this.clientesPCA.length === 0) {
                this.loadingClientesPCA = true;
                try {
                    const { data } = await axios.get(
                        `${VITE_URL_APP}/api/get-clientes-pac`,
                    );
                    this.clientesPCA = Array.isArray(data) ? data : [];
                } catch (e) {
                    console.error(e);
                    this.clientesPCA = [];
                } finally {
                    this.loadingClientesPCA = false;
                }
            }
        },

        cerrarSeleccionCliente() {
            this.openSeleccionCliente = false;
            this.pcaAccion = "ver";
            this.selectedClientePCA = "";
            this.infoPdfPca = null;
        },

        async obtenerPDF_PCA() {
            const codLegacy = this.selectedClientePCA;
            if (!codLegacy) return;

            const cliente = this.clientesPCA.find(
                (c) => String(c.cod_legacy) === String(codLegacy),
            );
            const nombreCliente = (
                (cliente ? cliente.descripcion : "") || codLegacy
            ).toUpperCase();

            this.pdfTipo = "PCA";
            this.pdfCodCliente = String(codLegacy);
            this.pdfClienteNombre = nombreCliente;
            this.pdfTitulo = `Plan de Capacitación Aliado | ${nombreCliente}`;
            this.pdfDownloadNombre =
                "Plan_Capacitacion_Aliado_" +
                nombreCliente.replace(/\s+/g, "_") +
                ".pdf";

            await this.cargarInfoPca();
            this.pdfMeta = this.infoPdfPca;

            // 1) Cualquier cliente puede tener un PDF subido a la carpeta compartida.
            const subido = await this.cargarPdfPlan(`pca/${codLegacy}`, {
                cerrarSeleccion: false,
                silencioso: true,
            });

            if (subido) {
                this.openSeleccionCliente = false;
                return;
            }

            // 2) Respaldo: PDFs estáticos históricos de COSCO y MLL2.
            if (String(codLegacy).trim() === "10535") {
                this.pdfDownloadNombre = "Plan_Capacitacion_Aliado_COSCO.pdf";
                await this.cargarPdfPlan("pca-cosco");
                return;
            }

            if (String(codLegacy).trim() === "36628") {
                this.pdfDownloadNombre = "Plan_Capacitacion_Aliado_MLL2.pdf";
                await this.cargarPdfPlan("pca-mll2");
                return;
            }

            // 3) Sin PDF subido: no se genera dinámicamente.
            this.pcaAccion = "subir";
            Swal.fire({
                icon: "warning",
                title: "Plan no disponible",
                text: "Aún no hay un PDF cargado para este cliente. Puede subirlo con el botón \"Subir PDF\".",
            });
        },

        async cargarPlanes() {
            this.loadingPlanes = true;
            try {
                const { data } = await axios.get(
                    `${VITE_URL_APP}/api/obtener-tipos-curso-new`,
                );
                this.planes = data.Tipos || [];
            } catch (e) {
                console.error(e);
                this.planes = [];
            } finally {
                this.loadingPlanes = false;
            }
        },

        async seleccionarPlan(plan) {
            this.selectedCodigo = plan.Codigo;
            this.selectedPlan = plan.Nombre;
            this.selectedAbreviatura = plan.Abreviatura;
            this.filtroSistema = "";
            this.filtroArea = "";
            this.filtroCliente = "";
            this.filtroMes = "";
            this.filtroAnio = "";
            this.paginaActual = 1;
            this.loadingCursos = true;
            this.cursos = [];
            try {
                const { data } = await axios.get(`${VITE_URL_APP}/api/obtener-cursos-por-plan-new/${plan.Codigo}`);
                this.cursos = data.Cursos || [];
            } catch (e) {
                console.error(e);
                this.cursos = [];
            } finally {
                this.loadingCursos = false;
            }
        },

        cerrar() {
            this.open = false;
            if (this.pdfUrl && this.pdfUrl.startsWith("blob:")) {
                URL.revokeObjectURL(this.pdfUrl);
            }
            this.pdfUrl = "";
        },
    }));
});
